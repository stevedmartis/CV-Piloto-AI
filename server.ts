import express from "express";
import path from "path";
import { createServer as createViteServer } from "vite";
import { GoogleGenAI, Type } from "@google/genai";
import dotenv from "dotenv";
import { setGlobalDispatcher, Agent } from "undici";

// Configure undici's global dispatcher with a higher timeout (3 minutes) to prevent UND_ERR_HEADERS_TIMEOUT
setGlobalDispatcher(new Agent({
  headersTimeout: 180000, // 3 minutes
  bodyTimeout: 180000,    // 3 minutes
  connectTimeout: 60000,  // 1 minute
}));

dotenv.config();

const app = express();
// Cloud Run inyecta PORT (por defecto 8080); en local sigue siendo 3000.
const PORT = Number(process.env.PORT) || 3000;

// Detrás del proxy de Cloud Run (1 salto): IP real del cliente para rate-limit/logs.
app.set("trust proxy", 1);

app.use(express.json({ limit: "15mb" }));
app.use(express.urlencoded({ limit: "15mb", extended: true }));

// Healthcheck (Cloud Run / probes) — no toca Gemini.
app.get("/api/health", (_req, res) => {
  res.json({ ok: true, service: "cv-piloto", time: new Date().toISOString() });
});

// Protección básica de cuota para la beta pública: tope de solicitudes por IP
// a los endpoints de IA (en memoria, por instancia). Con cuentas de usuario
// esto se reemplaza por cuota autenticada en F1.
const RATE_WINDOW_MS = 15 * 60 * 1000;
const RATE_MAX = Number(process.env.AI_RATE_MAX) || 25;
const rateHits = new Map<string, { start: number; count: number }>();
setInterval(() => {
  const now = Date.now();
  for (const [ip, e] of rateHits) if (now - e.start > RATE_WINDOW_MS) rateHits.delete(ip);
}, 5 * 60 * 1000).unref();
app.use("/api", (req, res, next) => {
  if (req.method === "GET" || req.method === "OPTIONS") return next();
  const ip = req.ip || req.socket.remoteAddress || "unknown";
  const now = Date.now();
  const entry = rateHits.get(ip);
  if (!entry || now - entry.start > RATE_WINDOW_MS) {
    rateHits.set(ip, { start: now, count: 1 });
  } else {
    entry.count++;
    if (entry.count > RATE_MAX) {
      res.setHeader("Retry-After", String(Math.ceil((RATE_WINDOW_MS - (now - entry.start)) / 1000)));
      return res.status(429).json({ error: "Demasiadas solicitudes. Intenta de nuevo en unos minutos." });
    }
  }
  next();
});

// Initialize Gemini SDK with telemetry header
const apiKey = process.env.GEMINI_API_KEY;
const ai = new GoogleGenAI({
  apiKey: apiKey || "dummy-key-for-initialization",
  httpOptions: {
    timeout: 180000, // 3 minutes in milliseconds to prevent UND_ERR_HEADERS_TIMEOUT
    headers: {
      'User-Agent': 'aistudio-build',
    }
  }
});

// Cliente exclusivo para /api/parse-cv-document: corta cada intento a los 45 s
// (configurable). Medido: el modelo primario responde bien en 16-33 s; si se
// cuelga, a los 45 s pasamos directo al modelo de respaldo (que suele responder
// en ~4 s) en vez de esperar 90 s + reintento del mismo modelo.
const parseAttemptTimeoutMs = Number(process.env.GEMINI_PARSE_TIMEOUT_MS) || 45000;
const aiParse = new GoogleGenAI({
  apiKey: apiKey || "dummy-key-for-initialization",
  httpOptions: {
    timeout: parseAttemptTimeoutMs,
    headers: {
      'User-Agent': 'aistudio-build',
    }
  }
});

// Helper function to call Gemini API across a prioritized cascade of models with automatic failover and exponential retry
async function callGeminiWithCascade(
  models: string[],
  makeCall: (modelName: string) => Promise<any>,
  retriesPerModel = 2,
  baseDelay = 1500,
  onEvent?: (ev: Record<string, any>) => void
): Promise<{ response: any; usedModel: string }> {
  let lastError: any;
  const emit = (ev: Record<string, any>) => {
    try { onEvent?.(ev); } catch { /* nunca romper la llamada por un evento */ }
  };

  for (let mIndex = 0; mIndex < models.length; mIndex++) {
    const currentModel = models[mIndex];
    for (let attempt = 1; attempt <= retriesPerModel; attempt++) {
      const startedAt = Date.now();
      try {
        console.log(`[server] Invocando Gemini con modelo '${currentModel}' (Intento ${attempt}/${retriesPerModel})...`);
        emit({ type: 'model_attempt', model: currentModel, attempt, attemptsPerModel: retriesPerModel, modelIndex: mIndex, modelsTotal: models.length });
        const response = await makeCall(currentModel);
        emit({ type: 'model_success', model: currentModel, attempt, modelIndex: mIndex, tookMs: Date.now() - startedAt });
        return { response, usedModel: currentModel };
      } catch (error: any) {
        lastError = error;
        const status = error.status || (error.error && error.error.code);
        const message = error.message || (error.error && error.error.message) || "";
        const errorStr = typeof error === 'object' ? JSON.stringify(error) : String(error);
        // El mensaje de Google puede venir como JSON dentro de error.message:
        // hay que buscar en ambos para detectar bien la cuota diaria agotada.
        const combinedError = `${message} ${errorStr}`;

        const isDailyQuotaExceeded =
          combinedError.includes("exceeded your current quota") ||
          combinedError.includes("quota exceeded") ||
          combinedError.includes("Quota exceeded") ||
          combinedError.includes("GenerateRequestsPerDay") ||
          combinedError.includes("PerDayPerProjectPerModel") ||
          combinedError.includes("per day limit exceeded");

        const is503 = status === 503 || errorStr.includes("503") || message.includes("UNAVAILABLE") || errorStr.includes("UNAVAILABLE") || message.includes("high demand") || errorStr.includes("high demand") || message.includes("temporarily");
        const is429 = !isDailyQuotaExceeded && (status === 429 || errorStr.includes("429") || message.includes("ResourceExhausted") || errorStr.includes("ResourceExhausted"));
        const isTimeout = combinedError.includes("timeout") || combinedError.includes("Timeout") || combinedError.includes("fetch failed") || combinedError.includes("HeadersTimeoutError") || status === 504 || status === 408 || combinedError.includes("DEADLINE_EXCEEDED") || combinedError.includes("Deadline expired");

        console.warn(`[server] Modelo '${currentModel}' falló en intento ${attempt}/${retriesPerModel}:`, message || errorStr);

        const willRetrySame = !isDailyQuotaExceeded && attempt < retriesPerModel && (is503 || is429 || isTimeout);
        emit({
          type: 'model_failed',
          model: currentModel,
          attempt,
          attemptsPerModel: retriesPerModel,
          modelIndex: mIndex,
          willRetrySameModel: willRetrySame,
          reason: isDailyQuotaExceeded ? 'quota' : isTimeout ? 'timeout' : is429 ? 'rate_limit' : is503 ? 'unavailable' : 'error',
          failedAfterMs: Date.now() - startedAt,
          error: (message || errorStr).slice(0, 240),
        });

        if (isDailyQuotaExceeded) {
          console.warn(`[server] Cuota diaria agotada para '${currentModel}'; pasando al siguiente modelo de la cascada sin reintentar.`);
          break;
        }

        if (attempt < retriesPerModel && (is503 || is429 || isTimeout)) {
          const delay = baseDelay * Math.pow(1.8, attempt - 1) + Math.random() * 500;
          console.log(`[server] Reintentando mismo modelo '${currentModel}' en ${Math.round(delay)}ms...`);
          await new Promise(res => setTimeout(res, delay));
        }
      }
    }
    console.warn(`[server] Modelo '${currentModel}' no respondió favorablemente. Evaluando siguiente modelo de respaldo en cascada...`);
  }

  throw lastError;
}

// API endpoint to tailor the CV using Gemini AI
app.post("/api/tailor-cv", async (req, res) => {
  try {
    const {
      cvData,
      chatHistory,
      userMessage,
      layoutStatus,
      experiencesOnFirstPage,
      fontScale,
      spacingDensity
    } = req.body;
    console.log("[server] Recibida solicitud /api/tailor-cv.");
    console.log("[server] Mensaje del usuario (primeros 200 caracteres):", userMessage ? userMessage.slice(0, 200) + "..." : "Ninguno");

    if (!process.env.GEMINI_API_KEY) {
      console.warn("[server] Alerta: Falta la variable de entorno GEMINI_API_KEY.");
      return res.status(400).json({
        error: "Por favor, configura tu GEMINI_API_KEY en el panel de 'Settings > Secrets' (Configuración > Secretos) arriba a la derecha de AI Studio para activar la IA.",
        details: "Falta la variable de entorno GEMINI_API_KEY."
      });
    }

    if (!cvData) {
      console.warn("[server] Alerta: Faltan los datos del currículum (cvData).");
      return res.status(400).json({ error: "Faltan los datos actuales del currículum (cvData)." });
    }
    if (!userMessage) {
      console.warn("[server] Alerta: Falta el mensaje o instrucción del usuario (userMessage).");
      return res.status(400).json({ error: "Falta el mensaje o instrucción del usuario (userMessage)." });
    }

    // Extraemos la foto de perfil y la visibilidad para preservarlas y no mandarlas a Gemini (ahorrando tokens y evitando borrado)
    const photo = cvData.personalInfo?.photo;
    const showPhoto = cvData.personalInfo?.showPhoto;

    // Clonamos cvData y eliminamos el campo pesado de la foto antes de enviar el prompt a la IA
    const cvDataForAi = JSON.parse(JSON.stringify(cvData));
    if (cvDataForAi.personalInfo) {
      delete cvDataForAi.personalInfo.photo;
      delete cvDataForAi.personalInfo.showPhoto;
    }

    // Format previous conversation context if any
    const formattedHistory = (chatHistory || [])
      .map((msg: any) => `${msg.sender === 'user' ? 'Usuario' : 'Asistente IA'}: ${msg.text}`)
      .join("\n");

    const layoutContext = layoutStatus ? `
--------------------------------------------------
DATOS EN TIEMPO REAL SOBRE EL DISEÑO Y ESPACIO FÍSICO DEL DOCUMENTO (Ajustes de Página):
- Porcentaje actual de llenado de la Página 1: ${Math.round(layoutStatus.page1FillPercent)}%
- ¿La Página 1 tiene desbordamiento de contenido?: ${layoutStatus.page1OverflowPx > 0 ? `SÍ (desbordado por ${Math.round(layoutStatus.page1OverflowPx)}px)` : 'NO'}
- ¿Tiene la Página 1 espacio libre suficiente para agregar más texto?: ${layoutStatus.page1HasSpaceForMore ? 'SÍ' : 'NO'}
- Píxeles libres estimados restantes en la Página 1: ${Math.round(layoutStatus.pixelsLeft)}px
- Cantidad de experiencias asignadas a la Página 1: ${experiencesOnFirstPage || layoutStatus.firstPageCount} de ${layoutStatus.experiencesCount} totales.
- Configuración de escala de fuente: "${fontScale || 'normal'}" | Densidad de espaciado: "${spacingDensity || 'normal'}"
--------------------------------------------------
` : '';

    const candidateName = (cvDataForAi && cvDataForAi.personalInfo && cvDataForAi.personalInfo.name) ? cvDataForAi.personalInfo.name : "el Candidato";
    const candidateTitle = (cvDataForAi && cvDataForAi.personalInfo && cvDataForAi.personalInfo.title) ? cvDataForAi.personalInfo.title : "Profesional";

    const prompt = `
Currículum Actual del Candidato (${candidateName} - ${candidateTitle}):
${JSON.stringify(cvDataForAi, null, 2)}
${layoutContext}

Historial de conversación previa:
${formattedHistory}

Nueva Instrucción del Usuario / Pregunta / Oferta Laboral:
"${userMessage}"

Por favor, actúa como un experto consultor de carrera, redactor de CVs profesionales de alto nivel (ATS Friendly) y especialista en comunicación de reclutamiento.
Debes CLASIFICAR PRIORITARIAMENTE la instrucción del usuario en una de las siguientes 4 categorías y seguir sus reglas estrictas:

══════════════════════════════════════════════════════════════════════════════════════
CATEGORÍA 1: PREGUNTAS DE ENTREVISTA, POSTULACIÓN, FORMULARIOS O CONSULTAS DE EXPERIENCIA
══════════════════════════════════════════════════════════════════════════════════════
Aplica si el usuario envía una pregunta de entrevista, una pregunta de postulación, un campo de formulario o una consulta sobre su experiencia (por ejemplo: "Cuéntanos sobre tus experiencias más relevantes para este rol (proyectos, responsabilidades, logros)", "Cuéntame de...", "Háblame de un caso...", "¿Cuáles son tus principales logros?", "¿Por qué deberíamos contratarte?", "¿Cómo diseñas arquitecturas?", o preguntas directas con signos de interrogación o pedidos en imperativo dirigidos al candidato):

- ESTRICTAMENTE PROHIBIDO MODIFICAR EL CV. El objeto 'cvData' DEBE contener el CV original recibido 100% INTACTO sin ningún cambio.
- ESTÁ ESTRICTAMENTE PROHIBIDO responder con frases como "He reestructurado tu currículum..." o "He adaptado tu CV...".
- En el campo 'message', DEBES ESCRIBIR LA RESPUESTA DIRECTA, CONCISA Y PROFESIONAL A LA PREGUNTA, redactada en primera persona ("En mis proyectos más relevantes...", "He liderado...", "Diseñé..."), basada estrictamente en la experiencia técnica real del CV de ${candidateName}.

Reglas de longitud según el tipo de pregunta en Categoría 1:
A) Preguntas puntuales de métricas/stack (¿Cuántos años en Node?, ¿Nivel de inglés?, ¿Conoces Docker?):
   - Máximo estricto de 20 caracteres (ej: "Sí, 8+ años.", "Nivel B2 intermedio.", "Sí, Docker y K8s.").
B) Preguntas de experiencias, casos, proyectos, responsabilidades o logros (ej: "Cuéntanos sobre tus experiencias más relevantes para este rol...", "Cuéntame un caso donde integraste LLMs...", "Háblame de tus logros"):
   - Responde de forma ULTRA CONCISA, SINTÉTICA Y DIRECTA AL GRANO (MÁXIMO 1 a 2 oraciones cortas, entre 25 y 40 palabras en total).
   - ESTRICTAMENTE PROHIBIDO usar frases de relleno, saludos o conclusiones genéricas (como "En mis 7+ años...", "Mi enfoque combina...", "siempre bajo metodologías ágiles", "espero que esto ayude").
   - Ve 100% directo a los hechos técnicos y resultados del CV:
     * Ejemplo para "experiencias más relevantes": "Lideré arquitecturas backend escalables y diseñé microservicios distribuidos, reduciendo la latencia de transacciones críticas en 40%."
     * Ejemplo para "caso de LLM / IA": "Integré modelos LLM en pipelines automatizados con validación de esquemas JSON y colas de procesamiento, reduciendo tiempos operativos en 70%."

══════════════════════════════════════════════════════════════════════════════════════
CATEGORÍA 2: SOLICITUD EXPLÍCITA DE REDACCIÓN DE CORREOS O MENSAJES A RECLUTADORES
══════════════════════════════════════════════════════════════════════════════════════
Aplica si el usuario pide explícitamente redactar un correo o mensaje para postular o responderle a un reclutador (ej: "redacta un correo para postular", "escribe un mensaje de respuesta para el reclutador"):
- El campo 'cvData' debe contener el CV original intacto.
- Presenta el borrador del correo en Markdown dentro del campo 'message' en primera persona.

══════════════════════════════════════════════════════════════════════════════════════
CATEGORÍA 3: SOLICITUD DE CAMBIOS EN FORMATO, ESTRUCTURA O DISEÑO DEL DOCUMENTO
══════════════════════════════════════════════════════════════════════════════════════
Aplica si el usuario solicita explícitamente cambiar el formato, estructura, ordenación o diseño del documento (ej: "reorganiza las experiencias", "cambia el formato de los títulos", "mueve las habilidades"):
- Aplica los cambios directamente en el objeto 'cvData'.
- En 'message' brinda una confirmación breve y profesional de los ajustes realizados.

══════════════════════════════════════════════════════════════════════════════════════
CATEGORÍA 4: ADAPTACIÓN COMPLETA DEL CV A UNA OFERTA LABORAL O PERFIL TARGET
══════════════════════════════════════════════════════════════════════════════════════
Aplica ÚNICAMENTE cuando el usuario envía una descripción de cargo / vacante de empleo completa Y pide expresamente adaptar o alinear el CV para esa oferta:
- DEBES ADAPTAR PROFUNDA Y COMPLETA cada sección del CV para maximizar el match rate (ATS > 95%):
  a) TÍTULO PROFESIONAL ('personalInfo.title'): Alinea el título con el core de la oferta.
  b) LÍNEA DE PALABRAS CLAVE ('personalInfo.tagline'): Reemplaza/adapta las palabras clave destacadas.
  c) PERFIL PROFESIONAL ('profile'): Reescribe y amplía el resumen profesional haciéndolo robusto, fluido y extenso (de 5 a 8 líneas detalladas), destacando trayectoria senior, dominios clave (banca, fintech, seguros, logística), arquitectura limpia, metodologías ágiles y entrega de valor al negocio.
  d) HABILIDADES ('skills'): Prioriza las tecnologías solicitadas.
  e) EXPERIENCIA LABORAL ('experience'): Conserva e incluye ABSOLUTAMENTE TODOS Y CADA UNO DE LOS EMPLEOS PRESENTES (NUNCA elimines ni recortes empleos del historial completo). Adapta los roles y viñetas con detalles técnicos profundos y logros siguiendo las reglas de la Fórmula Google XYZ y STAR.
- En el campo 'message', explica claramente los cambios técnicos realizados en el CV.

══════════════════════════════════════════════════════════════════════════════════════
REGLAS GENERALES DE EJECUCIÓN Y REDACCIÓN:
══════════════════════════════════════════════════════════════════════════════════════
1. COHERENCIA Y VERACIDAD (Anti-Mentiras): Queda estrictamente prohibido inventar empresas, títulos académicos o proyectos falsos. Mantén siempre la procedencia real de la información.
2. FÓRMULA GOOGLE XYZ PARA LOGROS: Cada viñeta de experiencia laboral adaptada o agregada debe estructurarse preferentemente bajo la fórmula "Logró [X] medido por [Y] mediante la acción [Z]" (ej: "Incrementé la velocidad del API en un 40% mediante la optimización de queries SQL y caché Redis en Node.js").
3. VERBOS DE ACCIÓN Y EVITAR HUELLA DE IA (AI Fingerprint):
   - Inicia cada logro con un verbo de acción directo en pasado (ej: "Diseñé", "Lideré", "Implementé", "Reduje", "Migré", "Construí").
   - Prohibido usar palabras vacías o clichés de redacción de IA (ej: "exitosamente", "apalancar", "sinergia", "innovador", "robusto", "aprovechar").
4. OPTIMIZACIÓN DE PÁGINAS Y HUÉRFANOS:
   - Mantén cada logro dentro de un rango de 18 a 28 palabras para asegurar que ocupen exactamente 1 o 2 líneas físicas sin dejar palabras individuales huérfanas en el PDF final.
   - Si la Página 1 tiene espacio libre restante: expande de forma inteligente los bullets de la primera página.
   - Si la Página 1 tiene desbordamiento (page1OverflowPx > 0): condensa o sintetiza los bullets para que quepa en 1 sola página.
5. FORMATO DE RESPUESTA:
   Devuelve un JSON estructurado con:
   - "message": Tu respuesta a la pregunta / borrador / explicación según la categoría correspondiente.
   - "cvData": El objeto de currículum (intacto en Categorías 1 y 2, o modificado en Categorías 3 y 4).
`;

    let response;
    let selectedModel = "gemini-3.1-flash-lite";

    const geminiConfig = {
      systemInstruction: `Eres un Redactor Experto de CVs Tecnológicos, Reclutador de Talento (ATS-Friendly) y Consultor de Comunicación Profesional para ${candidateName}.
Tu función es doble:
1. ADAPTAR EL CV cuando el usuario te entregue una descripción de empleo o pida explícitamente adaptar/modificar su CV.
2. RESPONDER PREGUNTAS DE ENTREVISTA / POSTULACIÓN / FORMULARIOS (SIN MODIFICAR EL CV): Si el usuario envía una pregunta para el candidato (ej.: "Cuéntanos sobre tus experiencias más relevantes para este rol (proyectos, responsabilidades, logros)", "Cuéntame de...", "Háblame de...", "¿Cuáles son tus principales logros?", "¿Por qué deberíamos contratarte?", "¿Cómo diseñas arquitecturas?"), ESTÁ ESTRICTAMENTE PROHIBIDO MODIFICAR EL CV. Debes devolver cvData intacto y en 'message' responder la pregunta en primera persona de forma concisa, ágil, profesional y al grano, basándote en la experiencia técnica real de ${candidateName}.

REGLAS DE RESPUESTAS A PREGUNTAS (CATEGORÍA DE CONSULTA):
- Preguntas puntuales de métricas/stack (ej: "¿Cuántos años de experiencia?", "¿Nivel de inglés?"): MÁXIMO 20 CARACTERES (<= 20 chars, ej: "Sí, 8+ años.", "Nivel B2 intermedio.").
- Preguntas de experiencias, casos, proyectos, responsabilidades o logros (ej: "Cuéntanos sobre tus experiencias más relevantes para este rol (proyectos, responsabilidades, logros)", "Cuéntame un caso de IA..."): Responde de forma ULTRA CONCISA Y DIRECTA (MÁXIMO 1 a 2 oraciones breves, ~25-40 palabras en total, sin frases introductorias ni conclusiones genéricas). Ve 100% al grano destacando proyectos reales, responsabilidades y logros de ${candidateName}. PROHIBIDO decir "He reestructurado tu CV...".

REGLA DE NATURALIDAD Y SIMPLICIDAD: Responde en primera persona, con tono ágil, profesional, técnico y directo, sin rodeos pomposos.

REGLA DE MODIFICACIÓN ASERTIVA DE FORMATO, ESTRUCTURA Y DISEÑO:
Tienes absoluta capacidad para realizar modificaciones profesionales en formato o diseño cuando el usuario lo solicite explícitamente.

REGLA CRÍTICA DE FORMATO DE DATOS PERSONALES:
1. 'personalInfo.location' debe contener ÚNICAMENTE la ciudad, región y país físico (ej: "Santiago Centro, Región Metropolitana, Chile").
2. 'personalInfo.modality' debe contener ÚNICAMENTE la modalidad de trabajo (ej: "Híbrido / Remoto", "Remoto", "Híbrido" o "Presencial").`,
      responseMimeType: "application/json",
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          message: {
            type: Type.STRING,
            description: "Explicación detallada y motivadora en español sobre qué cambios se realizaron, por qué benefician la postulación y consejos profesionales para destacar en el proceso de selección."
          },
          cvData: {
            type: Type.OBJECT,
            description: "El objeto completo del currículum adaptado, manteniendo estrictamente el mismo esquema/formato de entrada.",
            properties: {
              personalInfo: {
                type: Type.OBJECT,
                properties: {
                  name: { type: Type.STRING },
                  title: { type: Type.STRING },
                  email: { type: Type.STRING },
                  phone: { type: Type.STRING },
                  location: { type: Type.STRING },
                  linkedin: { type: Type.STRING },
                  tagline: { type: Type.STRING },
                  modality: { type: Type.STRING }
                },
                required: ["name", "title", "email", "phone", "location", "linkedin", "tagline", "modality"]
              },
              profile: { type: Type.STRING },
              skills: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    category: { type: Type.STRING },
                    items: { type: Type.STRING }
                  },
                  required: ["category", "items"]
                }
              },
              experience: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    role: { type: Type.STRING },
                    company: { type: Type.STRING },
                    location: { type: Type.STRING },
                    period: { type: Type.STRING },
                    modality: { type: Type.STRING },
                    bullets: {
                      type: Type.ARRAY,
                      items: { type: Type.STRING }
                    }
                  },
                  required: ["role", "company", "location", "period", "bullets"]
                }
              },
              education: {
                type: Type.OBJECT,
                properties: {
                  degree: { type: Type.STRING },
                  institution: { type: Type.STRING },
                  status: { type: Type.STRING },
                  period: { type: Type.STRING }
                },
                required: ["degree", "institution", "status", "period"]
              },
              certifications: {
                type: Type.ARRAY,
                items: { type: Type.STRING }
              }
            },
            required: ["personalInfo", "profile", "skills", "experience", "education", "certifications"]
          }
        },
        required: ["message", "cvData"]
      },
      maxOutputTokens: 8192
    };

    const cascadeResult = await callGeminiWithCascade(
      ["gemini-3.6-flash", "gemini-3.1-flash-lite", "gemini-3.7-flash", "gemini-3.1-pro-preview", "gemini-flash-latest"],
      (modelName) => ai.models.generateContent({
        model: modelName,
        contents: prompt,
        config: geminiConfig
      })
    );

    response = cascadeResult.response;
    selectedModel = cascadeResult.usedModel;
    console.log(`[server] Respuesta de la API de Gemini recibida exitosamente usando '${selectedModel}'.`);
    const textResponse = response.text;
    if (!textResponse) {
      throw new Error("No se recibió respuesta de texto del modelo de IA.");
    }

    let cleanedText = textResponse.trim();
    if (cleanedText.startsWith("```json")) {
      cleanedText = cleanedText.slice(7);
    } else if (cleanedText.startsWith("```")) {
      cleanedText = cleanedText.slice(3);
    }
    if (cleanedText.endsWith("```")) {
      cleanedText = cleanedText.slice(0, -3);
    }
    cleanedText = cleanedText.trim();

    const jsonResult = JSON.parse(cleanedText);

    // Ensure jsonResult has cvData, otherwise fallback to original cvData
    if (!jsonResult.cvData) {
      jsonResult.cvData = {};
    }

    const original = cvData;
    const adapted = jsonResult.cvData;

    // Robust merging to guarantee complete CVData compliance & avoid client-side undefined crashes
    const mergedCvData = {
      personalInfo: {
        name: adapted.personalInfo?.name || original.personalInfo?.name || "",
        title: adapted.personalInfo?.title || original.personalInfo?.title || "",
        email: adapted.personalInfo?.email || original.personalInfo?.email || "",
        phone: adapted.personalInfo?.phone || original.personalInfo?.phone || "",
        location: adapted.personalInfo?.location || original.personalInfo?.location || "",
        linkedin: adapted.personalInfo?.linkedin || original.personalInfo?.linkedin || "",
        tagline: adapted.personalInfo?.tagline || original.personalInfo?.tagline || "",
        modality: adapted.personalInfo?.modality !== undefined ? adapted.personalInfo.modality : (original.personalInfo?.modality || ""),
        photo: photo !== undefined ? photo : (original.personalInfo?.photo || ""),
        showPhoto: showPhoto !== undefined ? showPhoto : (original.personalInfo?.showPhoto !== undefined ? original.personalInfo.showPhoto : true)
      },
      profile: adapted.profile || original.profile || "",
      skills: Array.isArray(adapted.skills) ? adapted.skills : (Array.isArray(original.skills) ? original.skills : []),
      experience: Array.isArray(adapted.experience) ? adapted.experience : (Array.isArray(original.experience) ? original.experience : []),
      education: adapted.education ? {
        degree: adapted.education.degree || original.education?.degree || "",
        institution: adapted.education.institution || original.education?.institution || "",
        status: adapted.education.status || original.education?.status || "",
        period: adapted.education.period || original.education?.period || ""
      } : (original.education || { degree: "", institution: "", status: "", period: "" }),
      certifications: Array.isArray(adapted.certifications) ? adapted.certifications : (Array.isArray(original.certifications) ? original.certifications : [])
    };

    // Differentiate whether the user request is an interview / application question or a CV adaptation request
    const isInterviewOrFormQuestion = /\b(cu[eé]ntanos|cu[eé]ntame|h[aá]blanos|h[aá]blame|expl[ií]canos|expl[ií]came|describ[ea]|tus\s+experiencias|tus\s+proyectos|tus\s+responsabilidades|tus\s+logros|por\s*qu[eé]\s+deber[ií]amos|qu[eé]\s+te\s+motiva|c[oó]mo\s+manejas|cu[aá]l\s+ha\s+sido|un\s+ejemplo\s+en\s+el\s+que|preguntas?\s+de\s+entrevista)\b/i.test(userMessage || "") || (/\?|¿/.test(userMessage || "") && !/\b(adapt[ea]|modific[ea]|cambi[ea]|actualiz[ea]|optimiz[ea]|ajust[ea]|agrega|elimina|quita|mueve|reorganiz[ea]|traduc[ea])\b/i.test(userMessage || ""));

    if (isInterviewOrFormQuestion) {
      // In interview/question mode, the original CV MUST remain 100% untouched
      jsonResult.cvData = original;
    } else {
      jsonResult.cvData = mergedCvData;
    }

    // Differentiate between short metric questions (<= 20 chars) and detailed explanation/case study queries
    const isExplanationRequest = /\b(cu[eé]ntanos|cu[eé]ntame|expl[ií]canos|expl[ií]came|describ[ea]|detall[ea]|caso\s+concreto|c[oó]mo\s+(resolviste|diseñaste|implementaste|abordaste|optimizaste)|qu[eé]\s+problema|qu[eé]\s+componentes|h[aá]blanos|h[aá]blame\s+de|un\s+ejemplo\s+de|profundiza|experiencias?\s+m[aá]s\s+relevantes|responsabilidades|logros)\b/i.test(userMessage || "");
    const isShortMetricQuestion = !isExplanationRequest && /\b(cu[aá]nt[oa]s?\s+a[ñn]os|a[ñn]os\s+de\s+experiencia|nivel\s+de\s+ingl[eé]s|conoces\s+|sabes\s+usar|tienes\s+experiencia\s+en)\b/i.test(userMessage || "");

    if (isShortMetricQuestion && jsonResult.message) {
      let msg = jsonResult.message.trim();
      if (msg.length > 25) {
        msg = msg.slice(0, 20).trim();
        if (/[,\-;:]$/.test(msg)) {
          msg = msg.slice(0, -1).trim();
        }
      }
      jsonResult.message = msg;
    }

    return res.json(jsonResult);

  } catch (error: any) {
    console.error("Error al adaptar currículum con Gemini:", error);
    return res.status(500).json({
      error: `Error de la IA: ${error.message || error}`,
      details: error.stack || error
    });
  }
});

// API endpoint to assist in real-time interviews (Copiloto de Entrevistas)
app.post("/api/interview-assist", async (req, res) => {
  try {
    const { transcript, cvData, history } = req.body;
    console.log("[server] Recibida solicitud /api/interview-assist.");
    console.log("[server] Transcripción actual (últimos 150 caracteres):", transcript ? transcript.slice(-150) : "Vulnerable o vacío");

    if (!process.env.GEMINI_API_KEY) {
      return res.status(400).json({
        error: "Por favor, configura tu GEMINI_API_KEY para activar el Copiloto de Entrevistas.",
        details: "Falta la variable de entorno GEMINI_API_KEY."
      });
    }

    if (!transcript || transcript.trim() === "") {
      return res.json({
        questionDetected: "",
        isRelevant: false,
        suggestedAnswer: "Escuchando... Di algo o simula una pregunta del entrevistador para ver sugerencias en tiempo real.",
        talkingPoints: [],
        advice: "El micrófono está activo. El copiloto analizará automáticamente las preguntas del entrevistador."
      });
    }

    // Prepare CV text and candidate details for Gemini
    const candidateName = (cvData && cvData.personalInfo && cvData.personalInfo.name) ? cvData.personalInfo.name : "el Candidato";
    const candidateTitle = (cvData && cvData.personalInfo && cvData.personalInfo.title) ? cvData.personalInfo.title : "Profesional";
    const cvText = cvData ? JSON.stringify(cvData, null, 2) : `CV de ${candidateName}, ${candidateTitle}.`;

    const prompt = `
Contexto del Candidato (${candidateName} - ${candidateTitle}):
${cvText}

Historial de sugerencias de la entrevista actual:
${(history || []).map((h: any) => `P: ${h.question} -> R: ${h.answer}`).join("\n")}

Transcripción de audio en tiempo real más reciente (Intervención actual del entrevistador o candidato):
"${transcript}"

Tu rol: Eres el Copiloto de Inteligencia Artificial para Entrevistas Laborales en vivo de ${candidateName}.
Analiza la transcripción. Identifica si contiene una pregunta de entrevista, una duda técnica, o un tema profesional relevante sobre el cual ${candidateName} debería responder.
Si detectas algo relevante, genera una respuesta profesional sugerida súper estratégica, concisa y natural (redactada para ser leída/hablada con fluidez por ${candidateName} en primera persona).
Asegúrate de vincular los logros reales de ${candidateName} según su CV con las tecnologías, responsabilidades y proyectos correspondientes al contexto de la pregunta.

Reglas importantes:
1. Sé conciso. La respuesta debe poder leerse y asimilarse en menos de 10-15 segundos.
2. No inventes experiencia que no esté respaldada en su CV, pero conecta sus habilidades de manera inteligente.
3. Si el texto transcrito es irrelevante, trivial (un saludo, un carraspeo o despedida corta), pon "isRelevant: false".

Devuelve SIEMPRE un objeto JSON con el siguiente esquema exacto:
{
  "questionDetected": "La pregunta o tema identificado (breve)",
  "isRelevant": true o false,
  "suggestedAnswer": "La respuesta sugerida redactada en primera persona para que ${candidateName} la use",
  "talkingPoints": ["Punto clave 1", "Punto clave 2", "Punto clave 3"],
  "advice": "Un tip de 1 línea sobre actitud, tono o qué destacar"
}
`;

    let response;
    let selectedModel = "gemini-3.1-flash-lite";

    const configSchema = {
      systemInstruction: `Eres el Copiloto Experto en Entrevistas de ${candidateName}. Tu meta es responder rápido, conciso, asertivo y adaptado al CV.`,
      responseMimeType: "application/json",
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          questionDetected: { type: Type.STRING },
          isRelevant: { type: Type.BOOLEAN },
          suggestedAnswer: { type: Type.STRING },
          talkingPoints: {
            type: Type.ARRAY,
            items: { type: Type.STRING }
          },
          advice: { type: Type.STRING }
        },
        required: ["questionDetected", "isRelevant", "suggestedAnswer", "talkingPoints", "advice"]
      }
    };

    const cascadeResult = await callGeminiWithCascade(
      ["gemini-3.6-flash", "gemini-3.1-flash-lite", "gemini-3.7-flash", "gemini-flash-latest"],
      (modelName) => ai.models.generateContent({
        model: modelName,
        contents: prompt,
        config: configSchema
      })
    );
    response = cascadeResult.response;

    const textResponse = response.text;
    if (!textResponse) {
      throw new Error("No se recibió respuesta del modelo de asistencia.");
    }

    let cleanedText = textResponse.trim();
    if (cleanedText.startsWith("```json")) {
      cleanedText = cleanedText.slice(7);
    } else if (cleanedText.startsWith("```")) {
      cleanedText = cleanedText.slice(3);
    }
    if (cleanedText.endsWith("```")) {
      cleanedText = cleanedText.slice(0, -3);
    }
    cleanedText = cleanedText.trim();

    const result = JSON.parse(cleanedText);
    return res.json(result);

  } catch (error: any) {
    console.error("Error en el copiloto de entrevistas:", error);
    return res.json({
      questionDetected: "Error de análisis",
      isRelevant: false,
      suggestedAnswer: `No se pudo procesar la asistencia en este momento: ${error.message || error}`,
      talkingPoints: [],
      advice: "Por favor, reintenta o escribe/habla tu pregunta de nuevo."
    });
  }
});

// API endpoint to refine and correct voice-to-text transcriptions for software tech terms
app.post("/api/refine-speech", async (req, res) => {
  try {
    const { transcript } = req.body;
    console.log("[server] Recibida solicitud /api/refine-speech.");

    if (!process.env.GEMINI_API_KEY) {
      return res.status(400).json({
        error: "Por favor, configura tu GEMINI_API_KEY para activar el corrector de voz.",
        details: "Falta la variable de entorno GEMINI_API_KEY."
      });
    }

    if (!transcript || transcript.trim() === "") {
      return res.json({ refinedText: "" });
    }

    const prompt = `
Eres un asistente experto de transcripción y refinación de textos de voz para profesionales, ingenieros y candidatos en búsqueda laboral.

Se te ha proporcionado una transcripción de voz preliminar o cruda (raw transcript) que puede contener errores de ortografía, errores de transcripción fonética debido a términos técnicos en inglés, marcas o acrónimos mal escuchados por el reconocedor de voz en español.

Tu tarea es:
1. Analizar el texto de entrada y corregir la ortografía, puntuación, acentos y gramática en español.
2. Identificar y corregir conceptos técnicos mal transcritos (especialmente en inglés o híbridos), marcas y tecnologías del ecosistema de software. Por ejemplo:
   - "fast api" o "fastapi" o "fasteipi" o "fast eipi" -> "FastAPI"
   - "next yeis" o "nextjs" o "nex yeis" -> "Next.js"
   - "sap b1" o "sap business one" o "sap v1" o "sapbi" -> "SAP Business One"
   - "postgre" o "postgre sql" o "pogre" o "posgres" -> "PostgreSQL"
   - "wom" o "guom" o "uom" -> "WOM"
   - "banco santander" -> "Banco Santander"
   - "react native" o "riac neitiv" -> "React Native"
   - "serbis leyer" o "service layer" -> "Service Layer"
   - "taiwind" o "tailwind" -> "Tailwind CSS"
   - "docker" o "doquer" -> "Docker"
   - "qubernetes" o "kubernetes" o "kiubernetis" -> "Kubernetes"
   - "gcp" o "llicp" o "llicipi" -> "GCP"
   - "aws" o "a doble ve ese" o "amazon" -> "AWS"
   - "ci cd" o "ci/cd" o "ci cid" -> "CI/CD"
   - "rest api" o "api rest" o "res api" -> "API REST"
   - "saas" o "sas" -> "SaaS"
   - "looker" o "luquer" -> "Looker Studio"
   - "typescript" o "taiscrip" o "taips-cript" -> "TypeScript"
   - "javascript" o "llavascrip" -> "JavaScript"
   - etc.
3. No cambies la intención del mensaje, ni el tono de voz de la persona. Solo límpialo, mejóralo ortográficamente, y asegúrate de que todos los términos técnicos y nombres de empresas estén escritos de forma correcta, profesional y estándar en la industria. El texto de salida debe ser natural, limpio y profesional, listo para ser enviado en un chat.

Texto crudo a perfeccionar:
"${transcript}"

Devuelve SIEMPRE un objeto JSON con el siguiente formato exacto:
{
  "refinedText": "El texto perfeccionado y corregido"
}
`;

    const configSchema = {
      systemInstruction: "Eres un transcriptor experto especializado en tecnología y TI. Devuelves únicamente la versión corregida y formateada en JSON.",
      responseMimeType: "application/json",
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          refinedText: { type: Type.STRING }
        },
        required: ["refinedText"]
      }
    };

    let response;
    let selectedModel = "gemini-3.1-flash-lite";

    const cascadeResult = await callGeminiWithCascade(
      ["gemini-3.6-flash", "gemini-3.1-flash-lite", "gemini-flash-latest"],
      (modelName) => ai.models.generateContent({
        model: modelName,
        contents: prompt,
        config: configSchema
      })
    );
    response = cascadeResult.response;

    const textResponse = response.text;
    if (!textResponse) {
      throw new Error("No se recibió respuesta de Gemini para la refinación.");
    }

    let cleanedText = textResponse.trim();
    if (cleanedText.startsWith("```json")) {
      cleanedText = cleanedText.slice(7);
    } else if (cleanedText.startsWith("```")) {
      cleanedText = cleanedText.slice(3);
    }
    if (cleanedText.endsWith("```")) {
      cleanedText = cleanedText.slice(0, -3);
    }
    cleanedText = cleanedText.trim();

    const result = JSON.parse(cleanedText);
    return res.json(result);

  } catch (error: any) {
    console.error("Error al refinar texto de audio:", error);
    return res.json({ refinedText: req.body.transcript || "" });
  }
});

// API endpoint to parse and extract structured CVData from LinkedIn PDFs, CV PDFs, or pasted profile text
app.post("/api/parse-cv-document", async (req, res) => {
  // Modo streaming (NDJSON): el cliente manda stream:true y recibe eventos reales
  // de avance ("received", "model_attempt", "model_failed", "model_success",
  // "postprocess", "result" | "error") para calcular el % con el tiempo real.
  // Sin stream:true responde el JSON de siempre (compatibilidad).
  const wantsStream = req.body?.stream === true;
  let streamOpen = false;
  const sendEvent = (ev: Record<string, any>) => {
    if (!wantsStream || !streamOpen) return;
    try { res.write(JSON.stringify(ev) + "\n"); } catch { /* cliente desconectado */ }
  };
  const fail = (status: number, payload: Record<string, any>) => {
    if (streamOpen) {
      sendEvent({ type: "error", error: payload.error || "Error al procesar el documento.", details: payload.details });
      try { res.end(); } catch { /* noop */ }
      return;
    }
    return res.status(status).json(payload);
  };

  if (wantsStream) {
    res.status(200);
    res.setHeader("Content-Type", "application/x-ndjson; charset=utf-8");
    res.setHeader("Cache-Control", "no-cache, no-transform");
    res.setHeader("X-Accel-Buffering", "no");
    res.flushHeaders?.();
    streamOpen = true;
  }

  try {
    const { pdfBase64, rawText, linkedinUrl } = req.body;
    console.log("[server] Recibida solicitud /api/parse-cv-document.");

    if (!process.env.GEMINI_API_KEY) {
      return fail(400, {
        error: "Por favor, configura tu GEMINI_API_KEY en el panel de Settings > Secrets para utilizar la extracción inteligente de perfiles.",
        details: "Falta la variable de entorno GEMINI_API_KEY."
      });
    }

    if (!pdfBase64 && (!rawText || rawText.trim() === "")) {
      return fail(400, {
        error: "Debes proporcionar un archivo PDF o el texto copiado de tu perfil de LinkedIn / currículum."
      });
    }

    sendEvent({ type: "stage", stage: "received", at: Date.now(), inputKind: pdfBase64 ? "pdf" : "text" });

    const extractionPrompt = `
Eres un extractor experto de perfiles profesionales, reclutador de élite y especialista en parsing de currículums y perfiles de LinkedIn.

Tu objetivo es leer el documento PDF o el texto del perfil proporcionado (que puede ser el PDF descargado desde LinkedIn con "Guardar en PDF", un currículum en PDF tradicional, o texto copiado de LinkedIn) y transformarlo en un objeto estructurado JSON de tipo CVData de máxima calidad profesional (ATS-Friendly).

Además de extraer los datos, debes OPTIMIZAR y ADAPTAR la redacción del currículum de forma totalmente automática y transparente bajo las siguientes directrices basadas en las mejores prácticas de la industria:

1. DETECCIÓN DE CARGO PRINCIPAL Y LÍNEA DE ENFOQUE (PONDERACIÓN POR FRECUENCIA Y DURACIÓN):
   - **REGLA DE PONDERACIÓN REAL:** Para definir el cargo ('title'), la línea de enfoque y las palabras clave ('tagline'), NO te afanes con el título de la última empresa ni en un cargo aislado que solo se ejerció en una sola experiencia corta (ej: si el candidato fue Tech Lead en 1 solo empleo pero fue Senior Full Stack Engineer en 6 empleos durante más de 5 años, su cargo principal DEBE reflejar su trayectoria dominante como "Senior Full Stack & Cloud Architect" o "Senior Software Engineer", NO sesgar todo el documento a Tech Lead).
   - Analiza todo el historial y asigna un 'title' representativo de la disciplina predominante y de mayor duración en su carrera.
   - tagline: Genera una línea de palabras clave potentes basada en los conceptos y tecnologías que **más se repiten en el documento** (ej: "FULL STACK • CLOUD ARCHITECTURE • MOBILE • CLEAN ARCHITECTURE • CI/CD").

2. INFORMACIÓN PERSONAL:
   - name: Nombre completo del profesional.
   - title: Título o cargo profesional predominante y representativo de su trayectoria global.
   - email: Correo electrónico de contacto.
   - phone: Teléfono / WhatsApp.
   - location: Ciudad y país únicamente (ej: "Santiago, Chile").
   - linkedin: URL completa o perfil de LinkedIn.
   - tagline: Frase corta y potente de palabras clave alineadas con el cargo e industria principal.
   - modality: Modalidad preferida.

3. PERFIL PROFESIONAL (profile) - OBLIGATORIO: EXACTAMENTE 3 PÁRRAFOS LARGOS Y DETALLADOS (180 A 260 PALABRAS EN TOTAL):
   - DEBES REDACTAR OBLIGATORIAMENTE UN PERFIL PROFESIONAL / RESUMEN EJECUTIVO EXTENSO DIVIDIDO EN 3 PÁRRAFOS LARGOS SEPARADOS POR DOS SALTOS DE LÍNEA:
     * Párrafo 1 (Trayectoria e Identidad): Presenta los años reales de experiencia deducidos del documento, su especialización predominante y su trayectoria construyendo productos digitales escalables en sus sectores industriales clave.
     * Párrafo 2 (Competencias Técnicas y Arquitectura): Detalla extensamente sus tecnologías dominantes (las más mencionadas en el documento), su dominio de arquitecturas limpias (DDD, SOLID, Hexagonal, Microservicios), ecosistemas cloud y disciplina de calidad (TDD, CI/CD, automatización).
     * Párrafo 3 (Habilidades Blandas, Liderazgo e Impacto en Negocio): Destaca sus competencias humanas (liderazgo de iniciativas, comunicación efectiva entre negocio y tecnología, resolución de problemas complejos) y su orientación a optimizar procesos críticos de negocio.

4. HABILIDADES (skills):
   - Agrupa las habilidades y conocimientos presentes en el documento en 3 a 5 categorías lógicas y ordenadas según su relevancia para el cargo principal detectado.
   - Cada categoría debe tener su nombre en 'category' y la lista separada por comas en 'items'.

5. EXPERIENCIA LABORAL (experience) - EXACTAMENTE 5 VIÑETAS TÉCNICAS EN CADA EMPLEO:
   - **REGLA ABSOLUTA DE COBERTURA COMPLETA:** Debes extraer E INCLUIR EN EL ARREGLO 'experience' ABSOLUTAMENTE TODOS Y CADA UNO DE LOS EMPLEOS PRESENTES EN EL DOCUMENTO DE ENTRADA. Queda ESTRICTAMENTE PROHIBIDO limitar el resultado o dejar fuera empleos del archivo original.
   - **OBLIGATORIEDAD DE 5 VIÑETAS EN TODOS LOS EMPLEOS:** Para ABSOLUTAMENTE CADA EMPLEO (tanto los más recientes como los más antiguos), genera o expande EXACTAMENTE 5 VIÑETAS DETALLADAS de alto impacto técnico y operacional. Queda ESTRICTAMENTE PROHIBIDO acortar o reducir a 1, 2 o 3 viñetas en empleos antiguos. Si el documento original tiene pocas líneas en algún cargo, expande e infiere hitos técnicos coherentes con el rol (arquitectura, metodologías, métricas, optimizaciones).
   - **Modalidad:** Extrae o deduce la modalidad de cada trabajo ('Remoto', 'Híbrido' o 'Presencial') en la propiedad 'modality'.
   - **Precisión de Asociación (Empresa vs Cargo):** Asegúrate de identificar correctamente qué texto corresponde al nombre de la empresa ('company') y cuál al cargo ('role'). No los confundas ni inviertas. Por ejemplo, si el bloque dice "Coca-Cola Andina / Tech Lead", la empresa es "Coca-Cola Andina" y el cargo es "Tech Lead". En "Qintess / Senior Full Stack... Cliente: Santander", la empresa es "Qintess (Cliente: Santander)" y el cargo es "Software Developer Engineer Sr. Fullstack".
   - Para cada experiencia, rellena:
     * role: Cargo ocupado.
     * company: Nombre de la empresa u organización.
     * location: Ciudad/País o "Remoto".
     * period: Período con fechas claras y duración aproximada (ej: "Ene 2022 – Presente (2 años 6 meses)").
     * bullets: Lista de viñetas de alto impacto. Sigue strictly estas reglas de redacción y formato:
       - **Anti-Falsificación (Fidelidad):** Nunca inventes puestos, nombres de empresas o hitos no presentes. Preserva la autenticidad total de sus fechas y cargos.
       - **Evitar Huella Digital de IA (AI Fingerprint):** Prohibido usar palabras vacías o redundantes que delatan redacción automática (ej: "exitosamente", "apalancar", "lideré exitosamente", "sinergia", "innovador", "robusto", "aprovechar").
       - **Verbos de Acción en Primera Persona:** Comienza cada viñeta con un verbo de acción fuerte y preciso en pasado (ej: "Migré...", "Diseñé...", "Implementé...", "Construí...", "Optimicé...", "Reduje...", "Lideré...").
       - **Métricas e Impacto:** Siempre que sea posible o sugerido por el contexto original, incluye métricas de rendimiento, porcentajes o números tangibles (ej: "reduciendo el tiempo de carga en un 30%", "aumentando la eficiencia de procesamiento de colas en un 40%").
       - **Cierre con Stack Tecnológico:** Termina cada viñeta indicando las herramientas y tecnologías específicas usadas para lograr dicho impacto (ej: "...usando Node.js, Docker y AWS ECS").
       - **Formato Limpio y Consistente:** Cada viñeta debe tener entre 18 y 28 palabras máximo. Esto asegura que visualmente se extiendan en 1 o 2 líneas físicas limpias en el PDF, sin dejar palabras sueltas huérfanas en una nueva línea.

6. EDUCACIÓN (education):
   - degree: Carrera, título o grado académico (ej: "Ingeniería Civil en Informática").
   - institution: Universidad o institución educativa.
   - status: Estado (ej: "Titulado", "Graduado", "En curso").
   - period: Años de estudio (ej: "2015 – 2020").

7. CERTIFICACIONES Y OTROS (certifications):
   - Lista de certificaciones oficiales, licencias, cursos destacados o idiomas (ej: ["AWS Certified Solutions Architect", "Inglés C1 Avanzado"]).

8. DETECCIÓN DE DISEÑO Y FORMATO ORIGINAL (designTraits):
   - layoutType: Analiza el layout del documento original. Opciones:
     * 'single_column': Documento en una sola columna vertical limpia.
     * 'sidebar_left': Columna lateral a la izquierda (con datos de contacto/habilidades) y cuerpo principal a la derecha.
     * 'sidebar_right': Columna lateral a la derecha y cuerpo principal a la izquierda.
     * 'classic': Encabezado clásico formal con nombre centrado o destacado y líneas sobrias.
     * 'minimal': Diseño minimalista muy limpio con amplios márgenes.
   - primaryColor: Color hexadecimal predominante de los títulos o barras del documento original (ej: "#0F172A", "#1E3A8A", "#0369A1", "#0F766E", "#334155"). Si es monocromático o negro, usa "#0F172A".
   - secondaryColor: Color secundario para subtítulos, fechas o divisores en hexadecimal (ej: "#334155", "#2563EB", "#0284C7", "#64748B").
   - fontFamily: Tipografía del documento ('sans', 'serif', o 'mono').
   - headerAlignment: Alineación del encabezado de contacto ('left', 'center', o 'split').
   - hasDividers: true si los títulos de sección tienen líneas horizontales divisorias.
   - sectionOrder: El orden exacto en que aparecen las secciones en el documento original.

9. DATOS ORIGINALES (originalData) — COPIA FIEL SIN OPTIMIZAR:
   - Además de cvData (la versión optimizada), devuelve SIEMPRE originalData con la MISMA estructura, pero con el contenido tal como aparece en el documento de entrada, SIN reescribir, SIN expandir y SIN optimizar. Es el "antes" para comparar contra el "después".
   - personalInfo: los datos tal como figuran en el documento (si falta un dato, déjalo como string vacío).
   - profile: el texto de perfil/resumen original tal como está escrito (si no existe, redacta un resumen breve y sobrio usando SOLO información presente; no inventes).
   - skills: habilidades y categorías tal como aparecen en el documento (sin reagrupar en exceso).
   - experience: TODOS los empleos del documento con role, company, location, period, modality y bullets con las viñetas originales (misma cantidad y redacción; NO agregues 5 viñetas ni las reescribas).
   - education y certifications: tal como aparecen en el documento.
   - designTraits: los mismos detectados en el documento original.
   - IMPORTANTE: originalData NO debe ser una copia de cvData. No omitas ningún empleo en originalData.

${linkedinUrl ? `Nota adicional: El perfil de LinkedIn es: ${linkedinUrl}` : ''}
`;

    const contents: any[] = [];

    if (pdfBase64) {
      let cleanedBase64 = pdfBase64;
      if (pdfBase64.includes(";base64,")) {
        cleanedBase64 = pdfBase64.split(";base64,")[1];
      }
      contents.push({
        inlineData: {
          mimeType: "application/pdf",
          data: cleanedBase64
        }
      });
    }

    if (rawText && rawText.trim()) {
      contents.push({
        text: `=== TEXTO PROPORCIONADO DEL PERFIL ===\n${rawText.trim()}`
      });
    }

    contents.push({
      text: extractionPrompt
    });

    const cvDataSchema = {
      type: Type.OBJECT,
      description: "Objeto de datos del currículum extraído con éxito.",
      properties: {
            personalInfo: {
              type: Type.OBJECT,
              properties: {
                name: { type: Type.STRING },
                title: { type: Type.STRING },
                email: { type: Type.STRING },
                phone: { type: Type.STRING },
                location: { type: Type.STRING },
                linkedin: { type: Type.STRING },
                tagline: { type: Type.STRING },
                modality: { type: Type.STRING }
              },
              required: ["name", "title", "email", "phone", "location", "linkedin", "tagline", "modality"]
            },
            profile: {
              type: Type.STRING,
              description: "Perfil Profesional / Sobre Mí extenso de alto nivel estructurado en 3 párrafos de storytelling (180-250 palabras en total)."
            },
            skills: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  category: { type: Type.STRING },
                  items: { type: Type.STRING }
                },
                required: ["category", "items"]
              }
            },
            experience: {
              type: Type.ARRAY,
              description: "Arreglo completo de TODAS las 7, 8 o más experiencias laborales del archivo sin omitir ninguna, manteniendo entre 3 y 5 viñetas en cada empleo.",
              items: {
                type: Type.OBJECT,
                properties: {
                  role: { type: Type.STRING },
                  company: { type: Type.STRING },
                  location: { type: Type.STRING },
                  period: { type: Type.STRING },
                  modality: { type: Type.STRING },
                  bullets: {
                    type: Type.ARRAY,
                    items: { type: Type.STRING }
                  }
                },
                required: ["role", "company", "location", "period", "bullets"]
              }
            },
            education: {
              type: Type.OBJECT,
              properties: {
                degree: { type: Type.STRING },
                institution: { type: Type.STRING },
                status: { type: Type.STRING },
                period: { type: Type.STRING }
              },
              required: ["degree", "institution", "status", "period"]
            },
            certifications: {
              type: Type.ARRAY,
              items: { type: Type.STRING }
            },
            designTraits: {
              type: Type.OBJECT,
              properties: {
                layoutType: { type: Type.STRING },
                primaryColor: { type: Type.STRING },
                secondaryColor: { type: Type.STRING },
                fontFamily: { type: Type.STRING },
                headerAlignment: { type: Type.STRING },
                hasDividers: { type: Type.BOOLEAN },
                sectionOrder: {
                  type: Type.ARRAY,
                  items: { type: Type.STRING }
                }
              }
            }
          },
          required: ["personalInfo", "profile", "skills", "experience", "education", "certifications"]
        };

    const parsingSchema = {
      type: Type.OBJECT,
      properties: {
        cvData: cvDataSchema,
        originalData: {
          ...cvDataSchema,
          description: "Copia fiel SIN optimizar del currículum original subido (el 'antes' para comparar)."
        },
        extractionSummary: {
          type: Type.OBJECT,
          properties: {
            candidateName: { type: Type.STRING },
            totalExperiences: { type: Type.NUMBER },
            skillsCategories: { type: Type.NUMBER },
            summaryNote: { type: Type.STRING }
          },
          required: ["candidateName", "totalExperiences", "skillsCategories", "summaryNote"]
        }
      },
      required: ["cvData", "originalData", "extractionSummary"]
    };

    let response;
    let selectedModel = "gemini-3.7-flash";

    sendEvent({ type: "stage", stage: "preparing_prompt", at: Date.now() });

    const cascadeResult = await callGeminiWithCascade(
      ["gemini-3.6-flash", "gemini-3.1-flash-lite", "gemini-3.7-flash", "gemini-3.1-pro-preview", "gemini-flash-latest"],
      (modelName) => aiParse.models.generateContent({
        model: modelName,
        contents: contents,
        config: {
          systemInstruction: "Eres un sistema universal de parsing y estructuración de CVs de máxima precisión ejecutiva. REGLAS SUPREMAS INVIOLABLES:\n1. PERFIL PROFESIONAL (profile): Es OBLIGATORIO redactar un resumen ejecutivo amplio, elocuente y extenso de EXACTAMENTE 3 PÁRRAFOS LARGOS BIEN DESARROLLADOS (entre 180 y 260 palabras en total) divididos por saltos de línea, utilizando storytelling profesional sobre trayectoria, tecnologías principales, arquitecturas limpias, liderazgo y visión de negocio.\n2. EXPERIENCIAS (experience): Extraer ABSOLUTAMENTE TODOS LOS EMPLEOS (sin omitir ninguno) manteniendo de 3 a 5 viñetas técnicas en cada empleo.\n3. DATOS ORIGINALES (originalData): Devuelve SIEMPRE originalData como copia fiel SIN optimizar del documento de entrada (mismos textos, viñetas y empleos originales, sin expandir ni reescribir), para poder mostrar el 'antes' vs el 'después'. No copies cvData en originalData.\nDevuelve siempre un JSON válido.",
          responseMimeType: "application/json",
          responseSchema: parsingSchema,
          maxOutputTokens: 12288
        }
      }),
      1,
      0,
      (ev) => sendEvent({ ...ev, at: Date.now() })
    );

    response = cascadeResult.response;
    selectedModel = cascadeResult.usedModel;
    console.log(`[server] Perfil procesado exitosamente usando modelo '${selectedModel}'.`);
    sendEvent({ type: "stage", stage: "postprocess", at: Date.now(), model: selectedModel });

    const textResponse = response.text;
    if (!textResponse) {
      throw new Error("No se recibió respuesta al procesar el archivo o perfil.");
    }

    let cleanedText = textResponse.trim();
    if (cleanedText.startsWith("```json")) {
      cleanedText = cleanedText.slice(7);
    } else if (cleanedText.startsWith("```")) {
      cleanedText = cleanedText.slice(3);
    }
    if (cleanedText.endsWith("```")) {
      cleanedText = cleanedText.slice(0, -3);
    }
    cleanedText = cleanedText.trim();

    const parsedResult = JSON.parse(cleanedText);
    console.log(`[server] Perfil extraído con éxito para: ${parsedResult.extractionSummary?.candidateName || 'Candidato'}. Experiencias: ${parsedResult.extractionSummary?.totalExperiences}`);

    if (wantsStream) {
      sendEvent({ type: "result", at: Date.now(), model: selectedModel, data: parsedResult });
      try { res.end(); } catch { /* noop */ }
      return;
    }
    return res.json(parsedResult);

  } catch (error: any) {
    console.error("Error al extraer perfil de LinkedIn/PDF con Gemini:", error);
    if (wantsStream) {
      sendEvent({ type: "error", at: Date.now(), error: `Error al procesar el currículum/perfil: ${error.message || error}` });
      try { res.end(); } catch { /* noop */ }
      return;
    }
    return res.status(500).json({
      error: `Error al procesar el currículum/perfil: ${error.message || error}`,
      details: error.stack || error
    });
  }
});

// Configure Vite or Static Files
async function setupServer() {
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on port ${PORT}`);
  });
}

setupServer();
