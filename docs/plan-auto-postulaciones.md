# CV Piloto Autopilot — Estudio de viabilidad y plan

**Pregunta:** ¿se puede construir un bot que cada día abra Laborum (y luego Computrabajo), busque ofertas compatibles con el perfil, pase cada una por CV Piloto, genere el CV adaptado, lo suba y postule solo?

**Fecha:** diciembre 2026 · **Estado:** estudio previo, sin código de producción.

---

## 0. Veredicto en una página

Sí es técnicamente posible, pero **la versión 100% autónoma y desatendida no es la que conviene construir primero** (ni como SaaS). Lo que sí es muy viable —y entrega casi todo el valor— es un **copiloto**: el bot descubre, puntúa y prepara todo; el envío final lo confirma el usuario (o se automatiza solo en un modo local, con cupo diario y pausa ante cualquier desafío de seguridad).

| Nivel | Qué hace | Viabilidad | Riesgo | Recomendación |
|---|---|---|---|---|
| **N0 — Descubrimiento + CV a medida** | Busca ofertas 1×/día, puntúa match, adapta CV con `/api/tailor-cv`, genera PDF y arma una bandeja "listas para postular" | ✅ Alta | Bajo (solo lectura) | **Hacer ya** |
| **N1 — Postulación asistida (extensión Chrome)** | En la oferta abierta en el navegador del usuario, un clic autollena el formulario (RUT, teléfono, renta, disponibilidad, carta) y adjunta el PDF; el usuario revisa y envía | ✅ Alta | Bajo-medio | **Hacer ya** (es lo que hace PostulaFácil.cl) |
| **N2 — Auto-envío guardado** | Playwright con Chrome real y perfil persistente en el PC del usuario, tope diario, solo ofertas de score alto, pausa ante CAPTCHA y notifica | ⚠️ Media | Medio (ToS) | **Opcional, después, solo uso personal** |
| **N3 — Bot 100% autónomo, nube, multi-usuario, "indetectable"** | Granjas de cuentas, proxies residenciales, resolver CAPTCHA, stealth | ❌ Baja | Alto (ToS + Ley 21.459 + ban + marca) | **No hacer** |

**Regla de diseño:** el bot nunca intenta "pasar piola" ante un mecanismo de seguridad. Si aparece un challenge, se detiene y avisa. La forma correcta de no ser detectado como bot es **usar el navegador real del usuario con su sesión real** (N1); ahí no hay nada que evadir.

---

## 1. Evidencia recogida (investigación, dic-2026)

### 1.1 Laborum (laborum.cl)

- **Infraestructura:** Cloudflare delante de todo (`server: cloudflare`, cookie `__cf_bm` de Bot Management en cada respuesta). Un scraper comercial de Apify que extrae ofertas indica que "Laborum rechaza tráfico de datacenter" y usa por defecto **proxy residencial chileno**. Es decir: desde un servidor en la nube las chances son malas; desde la IP residencial del usuario, es tráfico normal.
- **Descubrimiento de ofertas: resuelto.** El frontend consume APIs públicas de búsqueda y detalle; el actor de Apify las llama directo (secuencial, sin navegador) y funciona. También existe `/empleos-busqueda-<query>.html` y sitemaps (`sitemap_avisos_bum.xml`). Parsear ofertas es la parte fácil.
- **Login:** email/contraseña, Google o LinkedIn.
- **Postulación:** requiere cuenta; el formulario pide datos que no están en el CV (RUT, dirección/comuna, pretensión de renta, disponibilidad, carta) y adjuntar CV.
- **Competencia nativa — Jobi:** Laborum ya tiene un agente de IA que "autopostula a un máximo de 5 avisos por día que más se ajusten a tu perfil durante 15 días" y no repite ofertas. Es decir, el "volumen" no es el diferenciador; **el CV adaptado por oferta y el control sí**.
- **Términos y Condiciones (actualizados 14-09-2023):** prohíben "el uso o intento de uso de cualquier máquina, software, herramienta, agente u otro mecanismo para navegar o buscar en este Sitio Web que sean distintos a las herramientas de búsqueda provistas por LABORUM". Se reservan el derecho de suspender cuentas. → La automatización de navegación es **incumplimiento de contrato**, no un vacío legal.

### 1.2 Computrabajo (cl.computrabajo.com)

- **Tecnología:** HTML renderizado en servidor + jQuery (bundles `web8`, de `cp.ct-stc.com`). Mucho más simple de parsear que una SPA; el listado y el detalle traen toda la información en el HTML.
- **Flujo de postulación:** el botón "Postularme" apunta a `https://candidato.cl.computrabajo.com/match/?oi=<id>&p=57&idb=1`, un subdominio aparte de candidato. Ahí hay que estar logueado y postular con el CV del perfil (posibles preguntas de filtro). Muchas ofertas son de agencias (Adecco, Manpower…) y pueden terminar en un ATS externo.
- **robots.txt:** bloquea `/Ajax/*`, `/_services/*` y parámetros de filtro, pero permite indexar las fichas de oferta. (Sin user-agent de navegador responde 403.)
- **Aviso legal (DGNET Ltd.):** prohíbe expresamente el copiado "tipo Robot/Crawler", el "scrapping, recolección web o métodos de extracción de datos" y "eludir cualquier restricción" del sitio. Mismo marco que Laborum: se puede leer, pero automatizar la postulación es contra sus términos.

### 1.3 Marco legal chileno (no es asesoría legal; conviene revisarlo con abogado antes de comercializar)

- **Ley 21.459 (delitos informáticos), art. 1:** sanciona al que "sin autorización o excediendo la autorización que posea y **superando barreras técnicas o medidas tecnológicas de seguridad**, acceda a un sistema informático". Un uso personal, de bajo volumen, con la cuenta propia difícilmente termina en denuncia; **romper Cloudflare/Turnstile/CAPTCHA o usar servicios de resolución de CAPTCHA sí es exactamente "superar barreras"**, y como SaaS multi-usuario la exposición cambia de naturaleza.
- **Ley 21.719 (datos personales):** postergada por Ley 21.855 (nov-2026) al **15-oct-2027**. Si CV Piloto guarda CVs, RUT o credenciales de portales de terceros, pasa a ser responsable de esos datos (seguridad, consentimiento, brechas). Otra razón para no almacenar credenciales de Laborum/Computrabajo.

### 1.4 Mercado y experiencia internacional

- **PostulaFácil.cl** ya vende una extensión de Chrome que rellena los formularios de Laborum (y otros portales) con IA y deja **el envío en manos del usuario**. Es la validación comercial del modelo N1.
- **Auto-apply internacional** (LazyApply, JobCopilot, Simplify, LoopCV): existe y factura, pero con costo reputacional. En 2025-26 se reportan ~11.000 postulaciones/minuto en LinkedIn; las empresas responden con filtros automáticos: un bot que contesta mal una pregunta eliminatoria (renta, licencia, inglés, disponibilidad) **es rechazado antes de que alguien lea el CV**. Volumen sin precisión es daño, no ayuda.

---

## 2. "Que no detecte que es un bot": qué significa en la práctica

Capas de detección que tienen estos sitios (y por qué el enfoque importa):

| Capa | Qué mira | Consecuencia |
|---|---|---|
| Red / IP | Cloudflare Bot Management, reputación de datacenter, `__cf_bm` | Nube → bloqueo o challenge; IP residencial del usuario → normal |
| Cliente HTTP | TLS/JA3/JA4, HTTP/2, headers, cookies | `curl`/`requests` se distinguen solos; Playwright no siempre |
| Navegador | `navigator.webdriver`, artefactos CDP, UA headless, canvas/WebGL | Scripts stealth lo parchean… hasta el próximo parche |
| Comportamiento | mouse, teclado, tiempos, navegación | Un loop que postula cada 3 s es obvio; un humano no |
| Cuenta | velocidad, repetitividad, dispositivo nuevo, login desde IP rara | Suspensión de cuenta |
| Reclutador | CV idéntico en 100 postulaciones, respuestas incoherentes | Rechazo silencioso y fama de spam |

**Enfoques y veredicto:**

1. **Extensión de Chrome con la sesión del usuario (N1):** el navegador es el real, la IP es la real, la sesión es la real. No hay detección posible porque *es* el usuario con un ayudante. ✅ Sostenible.
2. **Playwright con Chrome real + perfil persistente en el PC del usuario (N2):** pasa como usuario legítimo la mayor parte del tiempo. Se rompe con cambios de DOM (cada pocas semanas), con challenges de Cloudflare en login/postulación y con UN solo challenge inesperado. Requiere mantenimiento continuo y disciplina de volumen (similar a un humano: 5-15 postulaciones/día, con pausas). ⚠️ Sirve, pero es un pez que nada contra la corriente.
3. **Stealth (patchright, playwright-extra-stealth, Camoufox) + proxies residenciales + solver de CAPTCHA:** carrera armamentista, costo mensual, viola ToS de forma flagrante, zona de riesgo penal y **si se cae, se cae la propuesta de valor de CV Piloto**. ❌
4. **Nube / granja de cuentas:** además de todo lo anterior, el usuario tendría que entregar su contraseña de Laborum a CV Piloto. ❌

> **Conclusión de esta sección:** la "evasión" no es un feature, es deuda técnica y legal. El diseño correcto es (a) correr donde corre un humano (su navegador / su PC), (b) volumen bajo y con sentido, (c) parar en seco ante un desafío de seguridad y pedir intervención humana.

---

## 3. Punto de partida real de CV Piloto (lo que hay que cambiar)

Estado actual relevado del repo:

- **Frontend React 19 + Vite** (`src/App.tsx`) con **CV en `localStorage`** (`cv_expert_versions`, `cv_expert_master_profile`, etc.). No hay base de datos ni autenticación.
- **Backend Express** (`server.ts`): `POST /api/tailor-cv` (Gemini, recibe `cvData` + `userMessage`), `/api/parse-cv-document`, `/api/interview-assist`, `/api/refine-speech`.
- **PDF 100% cliente** (`src/App.tsx` ~L942-L1234): `html2canvas` + `jsPDF` sobre el DOM de `CvPreview`, más impresión con `window.print()`.

**Implicancias para el bot:**

1. Sin backend de datos, el bot no tiene de dónde leer el CV ni dónde registrar postulaciones → **hace falta persistencia server-side** (perfiles, versiones de CV, aplicaciones, PDFs).
2. Sin PDF server-side, la extensión/bot no tiene un archivo que subir → **endpoint de PDF en servidor** renderizando la misma plantilla imprimible con Playwright (`page.pdf`), lo que además da PDF vectorial (mejor para ATS que el rasterizado de `html2canvas`).
3. El bot debe llamar a la misma lógica de `tailor-cv` (extraerla a una función de servicio para no depender de HTTP interno).

---

## 4. Arquitectura propuesta

```
┌──────────────────────── CV Piloto (web) ────────────────────────┐
│  Editor / Preview (sin cambios)                                  │
│  POST /api/autopilot/apply-kit  → matchScore, cvVersionId,       │
│                                    pdfUrl, coverLetter, answers  │
│  GET  /api/autopilot/applications → bandeja y tracker            │
│  POST /api/autopilot/applications → estado (draft/filled/sent)   │
│  Motor CV: tailor-cv (Gemini) + render PDF (Playwright)         │
│  DB: profiles · cv_versions · jobs · applications · events       │
└───────────────▲──────────────────────────────▲──────────────────┘
                │ (N1)                          │ (N2)
┌───────────────┴──────────────┐   ┌────────────┴─────────────────┐
│ Extensión Chrome MV3         │   │ Autopilot local (Node)        │
│ content script por portal    │   │ Playwright + Chrome real      │
│ side panel "Postular con IA" │   │ perfil persistente del usuario│
│ autollena y adjunta PDF      │   │ scheduler 1×/día + cupo       │
│ el usuario revisa y envía    │   │ se detiene ante challenge     │
└──────────────────────────────┘   └───────────────────────────────┘
                        │
        ┌───────────────┴────────────────┐
        │ Adapters por portal (comunes)  │
        │ laborum.ts · computrabajo.ts   │
        │ search() · detail() · prepare()│
        └────────────────────────────────┘
```

### 4.1 Interfaz de adapter (el contrato que hace escalable agregar portales)

```ts
interface PortalAdapter {
  id: 'laborum' | 'computrabajo' | 'getonbrd' | ...;
  search(query: SearchQuery): Promise<JobSummary[]>;   // solo lectura, 1 pasada/día, secuencial
  detail(url: string): Promise<JobDetail>;             // descripción completa, requisitos, preguntas
  // N1 lo implementa el content script; N2 lo implementa Playwright
  fill?(job: JobDetail, kit: ApplyKit): Promise<FillReport>; // qué campos llenó / faltan
  submit?(job: JobDetail, kit: ApplyKit): Promise<SubmitResult>;
}
```

`ApplyKit` es lo que devuelve CV Piloto: `{ cvVersionId, pdfUrl, coverLetter, answers: Record<fieldId, string>, knockoutWarnings: string[] }`.

### 4.2 Matching y selección (el corazón de "asertivo")

1. **Pre-filtro determinista:** palabras clave del cargo, seniority, ubicación/comuna, modalidad (remoto/híbrido/presencial), sueldo si aparece, exclusiones duras (ej. "licencia A4", "inglés C1", "disponibilidad inmediata").
2. **Score con LLM** (mismo Gemini, batch): 0-100 + razones + *knockouts* detectados ("la oferta exige X y tu perfil no lo tiene").
3. **Cupo diario:** p. ej. top 10-15 candidatas/día, ordenadas por score; nunca bajar de un umbral configurable.
4. **Dedupe:** por `portal + jobId` y por hash título+empresa; una oferta ya postulada no vuelve a aparecer; si la oferta se re-publica a los 90 días, se avisa.
5. **Feedback:** marcar "buena / mala recomendación" y "me respondieron / no" para calibrar.

### 4.3 Flujo diario (N0 → N1)

1. Cron diario en horario laboral chileno (con jitter; 1 sola pasada).
2. `search()` en Laborum (y Computrabajo) → normaliza → dedupe contra DB.
3. Score + filtro → top N.
4. Por cada una: `apply-kit` (tailor-cv + carta + respuestas sugeridas + PDF server-side). Se guarda como `draft` con su `cvVersion`.
5. Bandeja en CV Piloto: "10 ofertas listas para postular". Cada tarjeta: score, por qué, CV adjunto, carta, link a la oferta.
6. Con la extensión (N1): al abrir la oferta, "Postular con CV Piloto" autollena todo y adjunta el PDF (via `DataTransfer` al `<input type=file>`); resalta en amarillo lo que requiere respuesta humana (preguntas knockout); el usuario revisa y pulsa Enviar. Se registra `submitted` con timestamp y captura.
7. Recordatorio 48 h después para hacer seguimiento si no hubo respuesta.

### 4.4 Reglas de seguridad y convivencia (N2)

- Corre **solo en el PC del usuario** (sesión ya logueada, perfil de Chrome persistente, IP residencial). Cero credenciales en servidores de CV Piloto.
- Solo ofertas con **score ≥ umbral**, formulario **estándar** y sin preguntas abiertas nuevas; si aparece una pregunta no mapeada → se pausa la postulación y se notifica.
- **Tope diario duro** (configurable; sugerido 10-15) y ventana horaria; pausas aleatorias de 2-8 min; nunca reintentar tras un challenge.
- **Screenshot de cada envío** y registro de auditoría; modo `dry-run` obligatorio antes de activar.
- **Kill switch** y revocación de la sesión del bot desde CV Piloto.
- Nunca en servidores/CI/VPS ni con proxies. Nada de solvers.

---

## 4-bis. Resultados del spike (28-12-2026) — proyecto `cv-autopilot`

Se creó el proyecto aparte `../cv-autopilot` (Playwright + Chrome real con perfil persistente, sin stealth ni proxies). Primer probe público de Laborum:

| Prueba | Resultado |
|---|---|
| Home / búsqueda "desarrollador" / detalle | HTTP 200, **sin challenge**, con `navigator.webdriver = true` y desde IP residencial |
| Listado | 20 ofertas renderizadas en ~3.6 s; el `a[href*="/empleos/"]` funciona como selector |
| Detalle | "Software Engineer III" (Ripley), 16.7k chars de texto, botón `Postularme` visible |
| APIs del frontend observadas | `POST /api/avisos/searchV2?pageSize=20&page=0&sort=RELEVANTES` (200), `/api/avisos/total`, `/api/avisos/facetsV2`, `/api/candidates/fichaAvisoNormalizada/<id>` (200) |
| Endpoints de postulación (en el bundle JS, aún no invocados) | `POST /api/candidates/aviso/<id>/postularV2` (y `postular`), `/api/autopostulacion/autopostulador` (Jobi) |
| Check de sesión | `GET /api/candidates/datosPostulante` → 403 sin login; sirve como detector de sesión |

**Segunda ronda del spike (misma fecha, con sesión real vía LinkedIn):**

- Login con LinkedIn: **sin challenge**; sesión verificada con `GET /api/candidates/datosPostulante -> 200`.
- Clic en `Postularme` **no envía nada**: abre un modal "Responde las preguntas" con las preguntas de tamizaje de la empresa:
  - `salarioPretendido` (sueldo bruto, required) + checkbox "Actualizar sueldo en Mi CV".
  - 3 `textarea` required: RUT, expectativa de renta líquida, comentario de renta.
  - 6 preguntas de alternativas (radios): consentimiento de datos, país de nacimiento, ¿extranjero?, familiares en la empresa, experiencia previa ahí, ajuste Ley 21.015.
  - Botón final `Responder` (submit) → dispara `POST /api/candidates/aviso/<id>/postularV2` con `{salarioPretendido, actualizarSalario, preguntasObligatorias, respuestas:[{preguntaId, respuesta}], ...}` (payload confirmado en el bundle).
- **No hay subida de archivo en la postulación**: se postula con el CV del perfil ("CV adjunto"). En `/postulantes/curriculum` sí hay 2 `input[type=file]` ("Súbelo en pdf..."). Para mandar un CV distinto por oferta habría que reemplazar el CV adjunto antes de postular → **pregunta abierta:** ¿la empresa recibe una foto del CV al postular o ve el CV vivo del perfil?
- Implicancia de diseño: el `ApplyKit` de CV Piloto debe incluir respuestas sugeridas para textareas/radios (renta, RUT desde el perfil, consentimientos legales) + PDF; y las preguntas no reconocidas deben ir a revisión humana. Esto refuerza N1 (asistido) sobre N2 (auto-envío).

Conclusión: **la capa de descubrimiento (N0) es completamente viable**; el flujo de postulación es un modal con preguntas de tamizaje y CV del perfil (sin upload por oferta). Falta la prueba de una postulación real completa (con consentimiento del usuario) y el mapeo de Computrabajo.

## 5. Roadmap por fases

| Fase | Duración | Entregable | Criterio de salida |
|---|---|---|---|
| **0. Spike de viabilidad** | 1-2 semanas | Playwright con Chrome real + perfil persistente en el Mac; login manual una vez; 5 postulaciones reales en Laborum y 5 en Computrabajo, hechas a mano con registro de selectores, campos, tiempos y challenges. Informe go/no-go para N2. | Sabemos exactamente cuántos challenges aparecen y cuántos campos son automatizables (>70% sería bueno) |
| **1. N0 — Descubrimiento + CV a medida** | 3-4 semanas | Persistencia server-side (profiles, versions, jobs, applications); endpoint de PDF server-side; `apply-kit`; adapter Laborum + Computrabajo para búsqueda/detalle; bandeja diaria en la UI. | 10 ofertas puntuadas/día; 0 intervención manual salvo revisar; precisión de match ≥ 70% según feedback |
| **2. N1 — Extensión "Postulación asistida"** | 4-6 semanas | Extensión Chrome MV3 + side panel; content scripts Laborum y Computrabajo; autollenado de campos + adjuntar PDF + resaltar knockouts; tracker de estado. | Tiempo por postulación de ~15 min a < 2 min; ≥ 80% de campos autollenados; 0 challenges (es navegador real) |
| **3. N2 — Auto-envío guardado (opt-in)** | 3-4 semanas + mantenimiento | Runner local con Playwright, cupo, ventana horaria, pausa y notificación, dry-run, auditoría con screenshots. Solo ofertas de score alto y formulario estándar. | 2 semanas piloto: 0 suspensiones, ≥ 1 challenge/semana no tolerado (si pasa, se vuelve a N1), tasa de respuesta igual o mejor que manual |
| **4. Más portales** | 2-4 semanas por portal | getonbrd, chiletrabajos, Trabajando.cl, ATS directos (Greenhouse/Lever/Ashby tienen APIs públicas de listado). Evitar LinkedIn/Indeed para automatizar. | Cada adapter nuevo no toca el núcleo |

**Esfuerzo total realista hasta N2:** ~3 meses de una persona. **Mantenimiento:** 2-4 h/semana por portal (selectores, cambios de flujo, challenges). Esto último casi nunca se presupuesta y es lo que mata estos bots a los 6 meses.

---

## 6. Riesgos y mitigaciones

| Riesgo | Probabilidad | Impacto | Mitigación |
|---|---|---|---|
| Suspensión de la cuenta Laborum/Computrabajo del usuario | Media en N2; baja en N1 | Alto (es su cuenta e historial) | N1 con envío humano; en N2 cupo bajo, sin challenges, dry-run; aviso explícito de riesgo en la activación |
| Rechazo automático por pregunta knockout mal respondida | Alta sin control | Medio | Preguntas no mapeadas = pausa; nunca inventar respuestas (renta, licencias, inglés) |
| Daño reputacional a CV Piloto si se vende como "bypass" | Media | Alto | Posicionar como copiloto; prohibido en ToS del producto; no almacenar credenciales de portales |
| Cambios de DOM / anti-bot cada pocas semanas | Alta | Medio | Adapters aislados + tests de humo diarios que detectan si el adapter deja de funcionar y avisan |
| Legal (Ley 21.459 / ToS) si se comercializa como SaaS | Baja en uso personal; alta como producto | Alto | Sin evasión de medidas de seguridad; N1/N2 solo en el equipo del usuario; revisión legal antes de vender |
| Datos personales (Ley 21.719, desde 15-oct-2027) | Media si hay multiusuario | Medio | Minimizar datos, cifrar CV, no guardar credenciales, política de retención |

---

## 7. Alternativas/complementos de bajo riesgo (no todo es scraping)

- **Alertas de email de Laborum y Computrabajo → parser de correo** como canal de descubrimiento: cero scraping, cero ToS, y trae justo las ofertas nuevas. Es la fuente de descubrimiento más limpia.
- **Jobi (Laborum):** ya autopostula 5/día; CV Piloto puede convivir con eso (preparar el CV del perfil) en vez de competir en volumen.
- **ATS directos (Greenhouse, Lever, Ashby, Workday):** sus listados son públicos por API; postular ahí no involucra los ToS de Laborum. Mejor relación riesgo/beneficio para N2.
- **Aplicar a menos, mejor:** un cupo de 5-10 postulaciones/día muy bien adaptadas rinde más que 50 genéricas, y es lo único defendible a largo plazo.

---

## 8. Próximos pasos concretos (las 2 primeras semanas)

1. **Decidir alcance:** ¿arrancamos con N0+N1 (recomendado) y dejamos N2 como opt-in experimental? ¿N0 solo con Laborum y luego Computrabajo?
2. **Spike (checklist):**
   - [ ] Correr Playwright con `channel: 'chrome'` y `userDataDir` persistente en este Mac; login manual a Laborum y Computrabajo una vez.
   - [ ] Medir: ¿aparece Turnstile/challenge en login? ¿en la postulación? ¿cuántas veces en 10 intentos?
   - [ ] Mapear el formulario de postulación de Laborum (campos, obligatorios, si adjunta CV del perfil o pide archivo) y el de `candidato.cl.computrabajo.com/match`.
   - [ ] Hacer 5+5 postulaciones reales y cronometrar el reparto de tiempo: qué es autollenable y qué no.
   - [ ] Probar si las búsquedas por HTTP (sin navegador) desde esta IP residencial responden limpio y si conviene API JSON o HTML.
3. **Definir contrato de `apply-kit`** y el esquema de DB (`jobs`, `applications`, `cv_versions`, `events`).
4. **Prototipo de extensión** que llame a `apply-kit` y autollene una oferta de Laborum de punta a punta (aunque los datos se peguen a mano en una primera versión).
5. **Poner por escrito** el posicionamiento ("copiloto de postulaciones", no "bot indetectable") y el aviso de riesgo para el usuario.

---

## 9. Dónde corre cada pieza (hosting)

| Pieza | Dónde corre | Opciones gratis / baratas | Notas |
|---|---|---|---|
| Editor web de CV Piloto (Vite estático) | CDN / hosting estático | Cloudflare Pages, GitHub Pages, Vercel/Netlify free; o el Cloud Run de AI Studio | El build es 100% estático. Ojo: hoy el CV vive en `localStorage`, así que sin backend cada dispositivo ve solo lo suyo. |
| API de CV Piloto (`server.ts` + Gemini) | Servidor (la `GEMINI_API_KEY` nunca puede ir al frontend) | Cloud Run (free tier, si ya está en AI Studio), Render free (cold starts), Fly.io, Vercel Functions (adaptando Express) | Conviene sumar DB gestionada gratis: Supabase o Neon (Postgres) para perfiles, versiones de CV, postulaciones. |
| Extensión Chrome (N1) | Navegador del usuario | Para probar: "Cargar descomprimida". Para publicar: Chrome Web Store (pago único US$5) o Edge Add-ons (gratis) | La extensión llama a la API de CV Piloto para `apply-kit`; no guarda contraseñas. |
| Autopilot N2 (Playwright) | **PC del usuario** (Mac/Windows), nunca en la nube | Ninguno necesario | Depende de la IP residencial y de la sesión real; por eso no se hostea. Empaquetable luego como app de escritorio (Tauri) o CLI con `npm run autopilot`. |
| Bot de descubrimiento N0 (solo lectura) | Puede correr local o en la nube con las APIs públicas | Cualquiera | Si se hace en la nube, respetar límites (1 pasada/día, secuencial) y aceptar que Cloudflare puede bloquear datacenter. |

**Respuesta corta a "¿lo subimos a la web?":** el editor web y la API sí (Cloudflare Pages + Cloud Run/Render + Supabase, todo en planes gratis). El bot que **postula** no se sube: corre local y solo habla con la API de CV Piloto para pedir el CV/PDF. La extensión es lo que se publica para los usuarios.

---

### Fuentes consultadas

- Laborum — Términos y Condiciones (laborum.cl/terminos-y-condiciones) y Preguntas frecuentes para postulantes (Jobi) (laborum.cl/postulantes/preguntas-frecuentes).
- Evidencia técnica propia: headers HTTP de laborum.cl y cl.computrabajo.com (Cloudflare `__cf_bm`; HTML server-rendered; botón "Postularme" → `candidato.cl.computrabajo.com/match/?oi=…`), robots.txt de ambos.
- Apify — *Laborum Jobs Search Scraper* (describe APIs públicas de búsqueda/detalle y el uso de proxy residencial chileno por el bloqueo a datacenter).
- Computrabajo — Aviso legal (DGNET Ltd.) y robots.txt de cl.computrabajo.com.
- PostulaFácil.cl — *Automatizar postulaciones en Laborum* (modelo de extensión que rellena y deja el envío al usuario).
- BCN — Ley 21.459 sobre delitos informáticos, art. 1.
- Ley 21.719 / Ley 21.855 (postergación de vigencia al 15-oct-2027), reportes de prensa legal dic-2026.
- Reportes de industria 2025-26 sobre auto-apply (volumen de postulaciones, filtros knockout, políticas de LinkedIn/Indeed).
