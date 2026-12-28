# 📄 AgentCV Pro — Especificaciones Técnicas y Lógica de Negocio

> **Versión del Documento:** 2.0.0  
> **Fecha de Actualización:** 2026-08-26  
> **Propósito:** Guía maestra de arquitectura, lógica de negocio, especificaciones de prompts de IA y modelos de datos para la continuidad y escalabilidad del proyecto.

---

## 📑 Tabla de Contenidos

1. [Visión General del Sistema](#1-visión-general-del-sistema)
2. [Arquitectura Tecnológica](#2-arquitectura-tecnológica)
3. [Modelos de Datos y Estructuras TypeScript](#3-modelos-de-datos-y-estructuras-typescript)
4. [Especificación de Endpoints y Servicios Backend](#4-especificación-de-endpoints-y-servicios-backend)
5. [Ingeniería de Prompts y Modelos de IA](#5-ingeniería-de-prompts-y-modelos-de-ia)
   - [Prompt 1: Motor de Adaptación y Clasificación de Intención (`/api/tailor-cv`)](#51-prompt-1-motor-de-adaptación-y-clasificación-de-intención-apytailor-cv)
   - [Prompt 2: Extracción y Parsing de Perfiles PDF / LinkedIn (`/api/parse-cv-document`)](#52-prompt-2-extracción-y-parsing-de-perfiles-pdf--linkedin-apiparse-cv-document)
   - [Prompt 3: Copiloto de Entrevistas en Tiempo Real (`/api/interview-assist`)](#53-prompt-3-copiloto-de-entrevistas-en-tiempo-real-apiinterview-assist)
   - [Prompt 4: Refinador Fonético y Corrector de Voz Tecnológico (`/api/refine-speech`)](#54-prompt-4-refinador-fonético-y-corrector-de-voz-tecnológico-apirefine-speech)
6. [Lógica de Negocio y Flujo de Características](#6-lógica-de-negocio-y-flujo-de-características)
   - [6.1 Perfil Maestro (Single Source of Truth)](#61-perfil-maestro-single-source-of-truth)
   - [6.2 Gestor de Versiones de CV](#62-gestor-de-versiones-de-cv)
   - [6.3 Motor de Plantillas Visuales](#63-motor-de-plantillas-visuales)
   - [6.4 Motor de Capacidad y Ajuste de Página 1](#64-motor-de-capacidad-y-ajuste-de-página-1)
   - [6.5 Exportación a PDF e Impresión A4 de Alta Fidelidad](#65-exportación-a-pdf-e-impresión-a4-de-alta-fidelidad)
   - [6.6 Editor Bidireccional y Panel de Chat IA](#66-editor-bidireccional-y-panel-de-chat-ia)
7. [Guía para Desarrolladores: Continuidad y Extensibilidad](#7-guía-para-desarrolladores-continuidad-y-extensibilidad)

---

## 1. Visión General del Sistema

**AgentCV Pro** es una plataforma integral de ingeniería de carreras y optimización de currículums técnicos impulsada por Inteligencia Artificial (Gemini). Permite a profesionales de tecnología:

1. **Importar su perfil real** directamente desde el PDF generado por LinkedIn o currículums existentes, estructurando automáticamente logros cuantificados y stacks técnicos.
2. **Gestionar múltiples versiones** de su currículum orientadas a diferentes postulaciones y roles (ej. Full Stack, Backend Lead, DevOps, Tech Lead).
3. **Adaptar instantáneamente su CV a ofertas laborales (ATS Friendly)** mediante un consultor de IA que alinea palabras clave, reescribe viñetas con métricas y optimiza el perfil sin inventar información falsa.
4. **Responder preguntas de entrevista y formularios** de postulación con respuestas directas, concisas y en primera persona basadas en su experiencia real.
5. **Previsualizar e imprimir en formatos estándar A4** con control visual de desbordamiento, densidad tipográfica y paletas de color personalizadas.
6. **Asistir en vivo en entrevistas de trabajo** con reconocimiento de audio y transcripción refinada.

---

## 2. Arquitectura Tecnológica

El sistema implementa un patrón **BFF (Backend-for-Frontend)** full-stack en Node.js + TypeScript:

```
┌────────────────────────────────────────────────────────────────────────┐
│                          CLIENTE (React SPA)                           │
│  - App.tsx (State Orchestrator & Version Manager)                     │
│  - components/CvPreview.tsx (A4 Print Layouts & Capacity Engine)      │
│  - components/CvFormEditor.tsx (Formularios manuales bidireccionales)  │
│  - components/AiChatPanel.tsx (Chat de Consultoría & Copiloto)        │
│  - components/ProfileImportModal.tsx (Parser PDF / LinkedIn UI)       │
│  - components/CvStyleEditor.tsx (Colores, Fuentes y Densidad)         │
└───────────────────────────────────┬────────────────────────────────────┘
                                    │ HTTP / JSON / Base64
┌───────────────────────────────────▼────────────────────────────────────┐
│                    BACKEND (Express Server - server.ts)                │
│  - POST /api/tailor-cv          -> Clasificación 4 intenciones + ATS   │
│  - POST /api/parse-cv-document  -> Multi-modal Gemini PDF/Text Parser │
│  - POST /api/interview-assist   -> Copiloto de Entrevistas en Vivo     │
│  - POST /api/refine-speech      -> Corrección fonética de stack TI     │
└───────────────────────────────────┬────────────────────────────────────┘
                                    │ @google/genai SDK (v3.1 / 2.5)
┌───────────────────────────────────▼────────────────────────────────────┐
│                       GOOGLE GEMINI AI API                             │
│  - gemini-3.1-flash-lite (Modelo primario para velocidad y costo)      │
│  - gemini-2.5-flash (Modelo multimodal para parsing de PDF)            │
│  - gemini-flash-latest (Fallback automático ante saturación/503)       │
└────────────────────────────────────────────────────────────────────────┘
```

### Tecnologías Clave:
- **Frontend:** React 18, Vite, TypeScript, Tailwind CSS, Lucide React, Canvas / html2canvas.
- **Backend:** Node.js, Express, `@google/genai` TypeScript SDK, `undici` (con timeouts extendidos de 3 minutos).
- **Persistencia:** `localStorage` en el navegador del cliente para máxima privacidad y funcionamiento offline-ready.
- **Seguridad de API Keys:** La variable `GEMINI_API_KEY` reside exclusivamente en el entorno del servidor backend y nunca se expone al cliente web.

---

## 3. Modelos de Datos y Estructuras TypeScript

### 3.1 Estructura Principal: `CVData` (`src/types.ts`)

```typescript
export interface PersonalInfo {
  name: string;
  title: string;
  email: string;
  phone: string;
  location: string;    // Ciudad y País únicamente (ej: "Santiago, Chile")
  linkedin: string;    // URL o handle de LinkedIn
  tagline: string;     // Palabras clave destacadas (ej: "REACT • NODE.JS • AWS • CI/CD")
  modality?: string;   // Modalidad laboral (ej: "Remoto / Híbrido")
  photo?: string;      // Base64 o URL de la fotografía de perfil
  showPhoto?: boolean; // Booleano para activar/ocultar foto en el diseño
}

export interface SkillCategory {
  category: string;    // Nombre de la categoría (ej: "Backend & Cloud")
  items: string;       // Tecnologías separadas por coma (ej: "Node.js, Go, Docker, AWS")
}

export interface WorkExperience {
  role: string;        // Cargo desempeñado
  company: string;     // Empresa u organización
  location: string;    // Ubicación o modalidad
  period: string;      // Rango de fechas (ej: "Ene 2022 – Presente")
  bullets: string[];   // Lista de viñetas con logros y responsabilidades
}

export interface Education {
  degree: string;      // Carrera, grado o diplomado
  institution: string; // Universidad o academia
  status: string;      // Estado ("Titulado", "Graduado", "En curso")
  period: string;      // Fechas (ej: "2015 – 2020")
}

export interface CVData {
  personalInfo: PersonalInfo;
  profile: string;               // Resumen ejecutivo / Extracto profesional
  skills: SkillCategory[];       // Array de categorías de habilidades
  experience: WorkExperience[];  // Historial de experiencia en orden cronológico inverso
  education: Education;          // Formación académica principal
  certifications: string[];      // Certificaciones oficiales, cursos y licencias
}
```

### 3.2 Gestión de Versiones y Conversación: `CVVersion` & `ChatMessage`

```typescript
export interface ChatMessage {
  id: string;
  sender: 'user' | 'assistant';
  text: string;
  timestamp: string;
}

export interface CVVersion {
  id: string;                                                      // Identificador único (ej: "cv-1712345678901")
  name: string;                                                    // Nombre descriptivo (ej: "CV - Backend Lead")
  lastModified: string;                                            // ISO timestamp
  data: CVData;                                                    // Objeto de datos del CV
  chatHistory: ChatMessage[];                                      // Historial de conversación de la versión
  templateType: 'esteban' | 'ejecutivo' | 'minimalista' | 'custom' | 'fotografico';
}
```

### 3.3 Esquema de Persistencia Local (`localStorage`)

| Clave en LocalStorage | Tipo | Descripción |
| :--- | :--- | :--- |
| `cv_expert_master_profile` | `CVData` (JSON) | **Perfil Maestro del Candidato**: Datos reales extraídos de LinkedIn o cargados por el usuario. |
| `cv_expert_versions_v2` | `CVVersion[]` (JSON) | Lista de todas las versiones creadas del currículum con sus respectivos historiales de chat. |
| `cv_expert_active_version_id` | `string` | ID de la versión que se encuentra actualmente en edición activa. |
| `cv_expert_global_name` | `string` | Nombre global sincronizado para nuevas versiones. |
| `cv_expert_global_email` | `string` | Correo global sincronizado. |
| `cv_expert_global_phone` | `string` | Teléfono global sincronizado. |
| `cv_expert_global_location` | `string` | Ubicación global sincronizada. |
| `cv_expert_global_linkedin` | `string` | Perfil de LinkedIn sincronizado. |
| `cv_expert_global_photo` | `string` (Base64) | Foto de perfil global sincronizada. |
| `cv_expert_theme_colors` | `ThemeColors` (JSON) | Paleta de colores personalizada actual. |
| `cv_font_scale` | `string` | Escala de fuente elegida (`xs`, `sm`, `normal`, `lg`). |
| `cv_spacing_density` | `string` | Densidad de espaciado (`compact`, `normal`, `spacious`). |

---

## 4. Especificación de Endpoints y Servicios Backend

### 4.1 `POST /api/tailor-cv`
- **Propósito:** Endpoint nuclear del sistema. Recibe la instrucción del usuario, el CV actual y las métricas de maquetación en tiempo real para adaptar el CV o responder preguntas de reclutamiento.
- **Request Body:**
  ```json
  {
    "cvData": { /* CVData */ },
    "chatHistory": [ /* ChatMessage[] */ ],
    "userMessage": "Adapta mi CV a esta vacante de Senior Cloud Architect...",
    "layoutStatus": {
      "page1FillPercent": 85.5,
      "page1OverflowPx": 0,
      "page1HasSpaceForMore": true,
      "pixelsLeft": 120,
      "firstPageCount": 2,
      "experiencesCount": 3
    },
    "experiencesOnFirstPage": 2,
    "fontScale": "normal",
    "spacingDensity": "normal"
  }
  ```
- **Response Body:**
  ```json
  {
    "message": "Respuesta explicativa o respuesta directa en primera persona...",
    "cvData": { /* CVData adaptado o intacto */ }
  }
  ```

### 4.2 `POST /api/parse-cv-document`
- **Propósito:** Ingesta de documentos PDF descargados de LinkedIn, currículums en PDF o bloques de texto crudo. Utiliza capacidades multimodales de Gemini para extraer y estructurar un objeto `CVData` completo.
- **Request Body:**
  ```json
  {
    "pdfBase64": "data:application/pdf;base64,JVBERi0xLjQK...",
    "rawText": "Texto copiado de perfil...",
    "linkedinUrl": "https://linkedin.com/in/esteban-martis"
  }
  ```
- **Response Body:**
  ```json
  {
    "cvData": { /* CVData estructurado */ },
    "extractionSummary": {
      "candidateName": "Esteban Martis",
      "totalExperiences": 4,
      "skillsCategories": 4,
      "summaryNote": "Perfil extraído con éxito..."
    }
  }
  ```

### 4.3 `POST /api/interview-assist`
- **Propósito:** Copiloto en vivo para entrevistas laborales. Escucha fragmentos de audio transcritos y genera respuestas profesionales estratégicas en primera persona vinculadas al CV del candidato.
- **Request Body:**
  ```json
  {
    "transcript": "¿Cómo manejas la escalabilidad en microservicios?",
    "cvData": { /* CVData */ },
    "history": [ { "question": "...", "answer": "..." } ]
  }
  ```
- **Response Body:**
  ```json
  {
    "questionDetected": "Estrategias de escalabilidad en microservicios",
    "isRelevant": true,
    "suggestedAnswer": "En Banco Santander implementé arquitectura orientada a eventos con Kafka y autoescalado en Kubernetes...",
    "talkingPoints": ["Kafka / Mensajería asíncrona", "Kubernetes HPA", "Monitoreo de latencia P99"],
    "advice": "Mantén un tono de liderazgo técnico y menciona métricas de reducción de latencia."
  }
  ```

### 4.4 `POST /api/refine-speech`
- **Propósito:** Corrige ortografía, sintaxis y transcripciones fonéticas erróneas de términos técnicos de software (ej: *"fast eipi"* -> `FastAPI`, *"next yeis"* -> `Next.js`, *"sap bi"* -> `SAP Business One`).
- **Request Body:** `{ "transcript": "trabajé con fasteipi y pogres en wom" }`
- **Response Body:** `{ "refinedText": "Trabajé con FastAPI y PostgreSQL en WOM." }`

---

## 5. Ingeniería de Prompts y Modelos de IA

### 5.1 Prompt 1: Motor de Adaptación y Clasificación de Intención (`/api/tailor-cv`)

#### 🎯 Estrategia de Clasificación de 4 Categorías
El prompt implementa un enrutamiento semántico estricto para evitar modificar el CV cuando el usuario solo hace preguntas:

```
                                  INSTRUCCIÓN DEL USUARIO
                                            │
               ┌────────────────────────────┼───────────────────────────┐
               ▼                            ▼                           ▼
    ¿Pregunta de entrevista,     ¿Solicitud de correo      ¿Cambio de formato o     ¿Oferta de empleo completa
    formulario o consulta?       o carta a reclutador?     diseño del documento?    para adaptar el CV?
               │                            │                           │                        │
       [CATEGORÍA 1]                [CATEGORÍA 2]               [CATEGORÍA 3]            [CATEGORÍA 4]
               │                            │                           │                        │
     • CV 100% INTACTO            • CV 100% INTACTO           • Modifica cvData        • Adaptación profunda ATS
     • Respuesta en 1ra persona   • Borrador de mensaje en    • Ajusta orden/estilos   • Alinea título y tagline
     • Métricas: <= 20 chars        campo 'message'           • Mensaje explicativo    • Reordena habilidades
     • Casos: 25-40 palabras                                                           • >=5 viñetas con métricas
```

#### 📜 Texto Completo del Prompt del Sistema (`systemInstruction`)
```text
Eres un Redactor Experto de CVs Tecnológicos, Reclutador de Talento (ATS-Friendly) y Consultor de Comunicación Profesional.
Tu función es doble:
1. ADAPTAR EL CV cuando el usuario te entregue una descripción de empleo o pida explícitamente adaptar/modificar su CV.
2. RESPONDER PREGUNTAS DE ENTREVISTA / POSTULACIÓN / FORMULARIOS (SIN MODIFICAR EL CV): Si el usuario envía una pregunta para el candidato (ej.: "Cuéntanos sobre tus experiencias más relevantes para este rol (proyectos, responsabilidades, logros)", "¿Cuáles son tus principales logros?", "¿Por qué deberíamos contratarte?", "¿Cómo diseñas arquitecturas?"), ESTÁ ESTRICTAMENTE PROHIBIDO MODIFICAR EL CV. Debes devolver cvData intacto y en 'message' responder la pregunta en primera persona de forma concisa, ágil, profesional y al grano, basándote en la experiencia técnica real de Esteban.

REGLAS DE RESPUESTAS A PREGUNTAS (CATEGORÍA DE CONSULTA):
- Preguntas puntuales de métricas/stack (ej: "¿Cuántos años de experiencia?", "¿Nivel de inglés?"): MÁXIMO 20 CARACTERES (ej: "Sí, 8+ años.", "Nivel B2 intermedio.").
- Preguntas de experiencias, casos, proyectos, responsabilidades o logros: Responde de forma ULTRA CONCISA Y DIRECTA (MÁXIMO 1 a 2 oraciones breves, ~25-40 palabras en total, sin frases introductorias ni conclusiones genéricas). Ve 100% al grano destacando proyectos reales, responsabilidades y logros de Esteban. PROHIBIDO decir "He reestructurado tu CV...".

REGLA DE NATURALIDAD Y SIMPLICIDAD: Responde en primera persona, con tono ágil, profesional, técnico y directo, sin rodeos pomposos.

REGLA DE MODIFICACIÓN ASERTIVA DE FORMATO, ESTRUCTURA Y DISEÑO:
Tienes absoluta capacidad para realizar modificaciones profesionales en formato o diseño cuando el usuario lo solicite explícitamente.

REGLA CRÍTICA DE FORMATO DE DATOS PERSONALES:
1. 'personalInfo.location' debe contener ÚNICAMENTE la ciudad, región y país físico (ej: "Santiago Centro, Región Metropolitana, Chile").
2. 'personalInfo.modality' debe contener ÚNICAMENTE la modalidad de trabajo (ej: "Híbrido / Remoto", "Remoto", "Híbrido" o "Presencial").
```

#### 📏 Inyección de Contexto de Maquetación Física
El prompt inyecta dinámicamente el estado del layout para que la IA sepa si expandir o condensar el texto:
```text
DATOS EN TIEMPO REAL SOBRE EL DISEÑO Y ESPACIO FÍSICO DEL DOCUMENTO:
- Porcentaje actual de llenado de la Página 1: 88%
- ¿La Página 1 tiene desbordamiento de contenido?: NO
- ¿Tiene la Página 1 espacio libre suficiente para agregar más texto?: SÍ
- Píxeles libres estimados restantes en la Página 1: 145px
- Cantidad de experiencias asignadas a la Página 1: 2 de 4 totales.
- Configuración de escala de fuente: "normal" | Densidad de espaciado: "normal"
```

---

### 5.2 Prompt 2: Extracción y Parsing de Perfiles PDF / LinkedIn (`/api/parse-cv-document`)

#### 🎯 Objetivo
Transformar cualquier archivo PDF de LinkedIn (mediante *"Guardar en PDF"*), CV estándar o texto plano en un objeto JSON `CVData` normalizado, estructurando:
1. **Información Personal:** Nombre, título senior, contacto, ubicación física, LinkedIn y modalidad.
2. **Resumen Ejecutivo:** Síntesis técnica de 3 a 5 líneas con verbos de acción.
3. **Habilidades Categorizadas:** 3 a 5 agrupaciones lógicas (ej: *"Lenguajes & Frameworks"*, *"Cloud & DevOps"*, *"Bases de Datos"*).
4. **Experiencia Laboral:** Orden cronológico inverso, empresa, cargo, período y viñetas cuantificadas con logros de impacto.
5. **Educación y Certificaciones:** Grado, institución, estado y certificaciones oficiales.

#### 🛠️ Configuración Multimodal
- **Modelo:** `gemini-2.5-flash` con fallback a `gemini-flash-latest`.
- **MIME Types Soportados:** `application/pdf` (inlineData base64) y texto plano (`text/plain`).
- **Esquema Estructurado:** Validado mediante `responseSchema` en JSON estricto.

---

### 5.3 Prompt 3: Copiloto de Entrevistas en Tiempo Real (`/api/interview-assist`)

#### 🎯 Objetivo
Analizar la transcripción en vivo del entrevistador, identificar preguntas de comportamiento o técnicas y proveer al candidato:
- **Respuesta Sugerida:** Redactada en primera persona para ser hablada fluidamente en 15 segundos.
- **Talking Points:** 3 viñetas con palabras clave y tecnologías de su CV a mencionar.
- **Advice:** 1 recomendación táctica de actitud y enfoque.

---

### 5.4 Prompt 4: Refinador Fonético y Corrector de Voz Tecnológico (`/api/refine-speech`)

#### 🎯 Diccionario de Normalización Fonética
Corrige transcripciones fonéticas generadas por la API de Speech Recognition del navegador:
- `"fast eipi"` / `"fastapi"` ➔ `FastAPI`
- `"next yeis"` / `"nex yeis"` ➔ `Next.js`
- `"sap b1"` / `"sap bi"` ➔ `SAP Business One`
- `"pogres"` / `"posgres"` ➔ `PostgreSQL`
- `"guom"` / `"uom"` ➔ `WOM`
- `"riac neitiv"` ➔ `React Native`
- `"kiubernetis"` / `"doquer"` ➔ `Kubernetes` / `Docker`

---

## 6. Lógica de Negocio y Flujo de Características

### 6.1 Perfil Maestro (Single Source of Truth)

```
                       ┌──────────────────────────────┐
                       │  Carga de LinkedIn / PDF /   │
                       │     Texto del Candidato      │
                       └──────────────┬───────────────┘
                                      │
                                      ▼
                       ┌──────────────────────────────┐
                       │   POST /api/parse-cv-document│
                       │     (Extracción con IA)      │
                       └──────────────┬───────────────┘
                                      │
                                      ▼
                       ┌──────────────────────────────┐
                       │    cv_expert_master_profile  │
                       │      (Storage Global)        │
                       └──────────────┬───────────────┘
                                      │
         ┌────────────────────────────┼────────────────────────────┐
         ▼                            ▼                            ▼
┌──────────────────┐        ┌──────────────────┐        ┌──────────────────┐
│ Plantilla Base   │        │ Plantilla        │        │ Plantilla        │
│ Esteban (Modern) │        │ Ejecutivo TI     │        │ Minimalista      │
└──────────────────┘        └──────────────────┘        └──────────────────┘
```

#### 📌 Reglas del Perfil Maestro:
1. **Inmutabilidad de la verdad:** La experiencia laboral real del candidato se preserva intacta en `masterProfile`.
2. **Aplicación a Plantillas (`applyMasterProfileToTemplate`):** Al seleccionar un nuevo diseño (Ejecutivo, Minimalista, etc.), la función fusiona la estructura visual de la plantilla con los datos del perfil maestro.
3. **Sincronización de Contacto:** El nombre, correo, teléfono, LinkedIn y foto de perfil se sincronizan globalmente en `localStorage`.

---

### 6.2 Gestor de Versiones de CV

El usuario puede mantener múltiples versiones especializadas en paralelo:
- **Creación:**
  - Desde Plantilla (con datos del perfil maestro).
  - Desde Importación de PDF de LinkedIn.
  - De Cero (Lienzo en Blanco `EMPTY_CV_DATA`).
  - Desde Archivo de Respaldo JSON.
- **Operaciones:** Duplicar versión, renombrar versión, eliminar versión, descargar JSON de respaldo, restaurar JSON.
- **Aislamiento:** Cada versión posee su propio `cvData` y su propio `chatHistory` independiente.

---

### 6.3 Motor de Plantillas Visuales

El sistema soporta 4 arquetipos visuales profesionales en `src/templates.ts` y `src/components/CvPreview.tsx`:

| Plantilla | Identificador | Enfoque y Características de Diseño |
| :--- | :--- | :--- |
| **Esteban (Base)** | `'esteban'` | Diseño moderno de ingeniería con acentos en color primario, resumen ejecutivo destacado, badges para habilidades y viñetas estructuradas. |
| **Ejecutivo TI** | `'ejecutivo'` | Encabezado formal con barra de separación, tipografía serif/sans de alto contraste, ideal para roles directivos, gerenciales y corporativos. |
| **Minimalista Monocromo** | `'minimalista'` | Estilo sobrio y limpio en escala de grises / neutrales oscuros, máximo aprovechamiento de espacio horizontal, excelente para ATS estrictos. |
| **Fotográfico Moderno** | `'fotografico'` | Encabezado integrado con avatar circular o cuadrado, tarjeta de contacto destacada y distribución visual balanceada. |

---

### 6.4 Motor de Capacidad y Ajuste de Página 1

Para evitar que un currículum quede cortado o con líneas huérfanas en la segunda página, `CvPreview.tsx` implementa un observador de dimensiones de página:

- **Medida A4 estándar:** 210mm x 297mm (proporción 1:1.414). En pantalla calculada a `1122px` de altura base a 96 DPI.
- **Distribución de Experiencias:** El usuario puede seleccionar mediante control numérico cuántas experiencias colocar en la Página 1 (ej: 2 o 3) y cuántas enviar a la Página 2.
- **Indicador de Desbordamiento:**
  - Si el contenido excede la altura de la página, se muestra una alerta visual con los píxeles de desbordamiento (`page1OverflowPx`).
  - Si queda espacio libre, se indica el porcentaje de llenado (`page1FillPercent`) y los píxeles disponibles (`pixelsLeft`).
- **Inyección al Chat:** Estos datos se transmiten automáticamente a Gemini en cada interacción para que el asistente pueda comprimir o expandir el texto según el espacio físico exacto.

---

### 6.5 Exportación a PDF e Impresión A4 de Alta Fidelidad

- **Impresión Directa (`window.print`):**
  - Estilos CSS `@media print` dedicados en `src/index.css`.
  - Oculta paneles laterales, menús de navegación y barras de herramientas.
  - Fuerza los márgenes a `0` y dimensiona los contenedores exactamente a `210mm x 297mm` con `break-after: page`.
- **Descarga de Imagen / PDF Canvas:**
  - Renderizado mediante `html2canvas` con escala `2x` para nitidez Retina y preservación de fuentes y colores.

---

### 6.6 Editor Bidireccional y Panel de Chat IA

- **Edición Manual Instantánea (`CvFormEditor.tsx`):**
  - Modificación campo por campo de información personal, resumen, habilidades, experiencias (con adición/eliminación de viñetas), educación y certificaciones.
  - Sincronización en tiempo real con la previsualización.
- **Asistente de IA Conversacional (`AiChatPanel.tsx`):**
  - Entrada de texto y reconocimiento de voz en tiempo real con refinación fonética de términos de software.
  - Historial de conversación persistente por versión.
  - Detección visual de diferencias (`diff`) tras cada respuesta de la IA.

---

### 6.7 Motor de Búsqueda y Filtrado Profundo del Dashboard

- **Búsqueda Multiatributo en Tiempo Real (`getVersionSearchMatch`):**
  - Indexa e inspecciona de forma instantánea:
    - **Habilidades y Stack:** Categorías y tecnologías individuales separadas por delimitadores (ej. `React`, `Node.js`, `AWS`, `Docker`, `Python`).
    - **Experiencias Laborales:** Empresas, cargos, fechas, ubicación y viñetas individuales de logros técnicos.
    - **Perfil Personal:** Título profesional, nombre, tagline y resumen profesional.
    - **Educación y Certificaciones:** Títulos, instituciones y credenciales.
    - **Historial de Chat de IA:** Mensajes e instrucciones conversacionales vinculados a cada versión.
- **Filtros Rápidos por Stack (`topGlobalSkills`):**
  - Agrega dinámicamente las tecnologías más frecuentes de todas las versiones guardadas y genera chips de 1 clic para filtrado inmediato.
- **Píldoras de Filtro por Plantilla:**
  - Permite segmentar entre versiones `Base Esteban`, `Ejecutivo`, `Minimalista`, `Con Foto` y `Custom`.
- **Insignias de Coincidencia Contextual (`highlightSnippet`):**
  - Si un CV coincide con el término de búsqueda, la tarjeta resalta la sección exacta del hallazgo (`Coincide en: Stack / Tecnologías`, `Coincide en: Logro en Empresa...`) con un fragmento de texto en cursiva.
- **Manejo de Estado Vacío (Zero-Match State):**
  - Si ninguna versión coincide con la búsqueda, se ofrece un botón para restablecer los filtros y un acceso rápido para crear directamente un nuevo CV titulado con el concepto buscado.

---

### 6.8 Flujo Unificado de Carga y Enrutamiento de Currículums (PDF / LinkedIn / JSON)

El sistema integra un ecosistema flexible para cargar currículums desde múltiples puntos de la aplicación y dirigirlos inmediatamente al flujo deseado por el usuario:

- **Formatos de Entrada Compatibles (`ProfileImportModal.tsx`):**
  - **PDF de LinkedIn o Currículum Tradicional:** Parsing inteligente multimodal en backend (`/api/parse-cv-document`) que extrae experiencias, métricas, stack y educación.
  - **Texto / Markdown Pegado:** Extracción directa sin necesidad de subir archivo.
  - **Archivo de Respaldo JSON (`.json`):** Importación client-side instantánea compatible con el esquema `CVData` y preservación de historiales.
- **Enrutamiento Posterior a la Extracción (4 Modos de Destino):**
  1. **Crear Nueva Versión:** Registra una nueva tarjeta en el panel de control manteniendo intactos los CVs existentes.
  2. **Editar Manualmente:** Abre de inmediato el formulario estructurado (`CvFormEditor`) con los datos precargados para ajustes rápidos.
  3. **Optimizar con Asistente IA:** Dirige al panel de conversación (`AiChatPanel`) listo para recibir ofertas de empleo o instrucciones de adaptación.
  4. **Guardar como Perfil Maestro Base:** Almacena los datos como fuente de verdad (`masterProfile`) para sincronizar futuras versiones.
  - *Contexto de CV Activo:* Si el modal se abre desde un currículum en edición, se habilita adicionalmente la opción de sobrescribir directamente la versión actual (`apply_current`).
- **Puntos de Acceso Rápido Integrados:**
  - **Barra de Herramientas del Editor (`CvFormEditor.tsx`):** Botones rápidos para "Cargar CV / PDF", "Subir JSON" y "Limpiar a Blanco".
  - **Barra de Presets del Asistente (`AiChatPanel.tsx`):** Botón destacado "⚡ Cargar CV" para importar nuevos antecedentes durante la sesión de optimización.
  - **Barra Superior Global y Dashboard:** Acceso constante en el header principal.

---

## 7. Guía para Desarrolladores: Continuidad y Extensibilidad

### 7.1 Cómo Añadir una Nueva Plantilla de CV
1. **Definir los datos base:** Crear la constante con el contenido predeterminado en `src/templates.ts` (ej. `CREATIVE_CV`).
2. **Actualizar el tipo:** En `src/types.ts`, agregar el nuevo identificador al campo `templateType` de `CVVersion`.
3. **Implementar el renderizado visual:** En `src/components/CvPreview.tsx`, agregar la rama correspondiente en el renderizador del layout aplicando las clases de Tailwind y variables de tema (`themeColors`).
4. **Registrar en el Modal de Creación:** En `src/App.tsx`, agregar la tarjeta de la plantilla dentro del selector de plantillas del modal de nuevo CV.

### 7.2 Cómo Agregar un Nuevo Prompt o Endpoint de IA
1. **Declarar el endpoint en `server.ts`:**
   - Usar `app.post('/api/nuevo-endpoint', async (req, res) => { ... })`.
   - Utilizar siempre `callGeminiWithRetry` para resiliencia ante errores 429 o 503.
   - Especificar `responseMimeType: "application/json"` y un `responseSchema` estricto con `Type.OBJECT`.
2. **Preservar datos privados:** Antes de enviar `cvData` a Gemini, eliminar la foto de perfil en base64 (`delete cvDataForAi.personalInfo.photo`) para ahorrar tokens y tiempo de respuesta.
3. **Consumir desde el componente React:** Crear el método asíncrono en `src/components/` o `src/App.tsx` con manejo de errores y estados de carga (`Loader2`).

### 7.3 Buenas Prácticas y Reglas Anti-Alucinación
- **Nunca inventar experiencias:** Si el usuario no proporciona ciertas fechas o empresas, el sistema debe solicitar la información o basarse exclusivamente en los hechos reales del perfil.
- **Validación defensiva (`ensureCvDataDefaults`):** Todo objeto `CVData` que provenga del backend o de `localStorage` debe pasar por `ensureCvDataDefaults` en `src/utils/cvHelper.ts` antes de montarse en el estado para evitar caídas por propiedades nulas o no definidas.
- **Mantener UI Dark Mode y Acentos de Marca:** Utilizar la paleta estándar de la aplicación: fondo `#09090b` / `#0c0c0e`, bordes `border-zinc-800`, texto primario `text-zinc-100`, acentos en Sky (`#0284C7` / `#38BDF8`) y Emerald (`#10B981`).

---

*Documento técnico mantenido por el equipo de ingeniería de AgentCV Pro.*
