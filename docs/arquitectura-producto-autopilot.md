# CV Piloto + Autopilot — Arquitectura de producto y flujo

**Pregunta:** ¿cómo conectamos CV Piloto (adaptar CV + responder preguntas con IA) con el bot que busca y postula en Laborum/Computrabajo, de modo que sea una sola experiencia, publicable y que además use los datos del usuario (RUT, renta, ubicación, empresas, rol…) para autollenar los portales?

**Fecha:** diciembre 2026 · Complementa a `plan-auto-postulaciones.md` (viabilidad) y al spike `../cv-autopilot` (evidencia).

---

## 0. Resumen de la recomendación

> **El cerebro en la nube, las manos en el PC del usuario.**

1. **CV Piloto Web (hosteado, público):** cuentas, CV base, *Ficha de postulación*, adaptación de CV, respuestas con IA, PDF, tracker de postulaciones. Es el producto que se publica y al que se entra desde cualquier parte.
2. **CV Piloto Autopilot (app local, gratis de hostear):** el bot. Corre en el Mac/Windows del usuario con **su Chrome real y su sesión de Laborum/Computrabajo**; busca, abre la oferta, extrae el cuestionario, pide el "kit" a CV Piloto, rellena, y (con confirmación) envía. Nunca se sube a la nube ni guarda contraseñas de portales.
3. **Una sola cuenta, dos caras del mismo producto:** la web para editar, revisar y hacer seguimiento; la app de escritorio para automatizar. No conviene empaquetar CV Piloto dentro de la app de escritorio (se pierde el acceso desde cualquier dispositivo, se duplican secretos y despliegues).

**Onboarding:** el usuario sube su CV base a CV Piloto → se parsea (ya existe `/api/parse-cv-document`) → completa la **Ficha de postulación** (RUT, renta, disponibilidad, consentimientos… lo que el CV no trae) → desde ahí **todos** los portales se llenan con esos datos.

---

## 1. Por qué así (restricciones ya verificadas en el spike)

- Laborum está detrás de Cloudflare y rechaza tráfico de datacenter → el navegador debe correr en la IP residencial del usuario.
- Los Términos de Laborum/Computrabajo prohíben la navegación automatizada → **no** se guardan credenciales de portales en servidores de CV Piloto; la sesión queda en el perfil de Chrome local. El envío final es del usuario (N1) o un opt-in explícito con cupo (N2).
- La postulación de Laborum es un **modal con preguntas de tamizaje** (textareas + radios + sueldo bruto) y el CV se toma del **perfil** ("CV adjunto"), no de un upload por oferta.
- El PDF hoy se genera en el cliente (`html2canvas` + `jsPDF`, `App.tsx` L942-L1234) y el CV vive en `localStorage` → para el bot hace falta **persistencia server-side** y **PDF en servidor**.
- La `GEMINI_API_KEY` debe quedar en el servidor: la app local nunca habla con Gemini directo, siempre con la API de CV Piloto.

---

## 2. Las piezas

```
┌──────────────────────── CV PILOTO WEB (cloud) ─────────────────────────┐
│  Editor / Preview / Chat / Tracker        (React + Vite)                │
│  API Express: auth · CV · versiones · ficha · apply-kit · PDF · tracker │
│  Postgres + Storage (Supabase/Neon) · Gemini (server-side)              │
└───────────▲────────────────────────────────────────────▲────────────────┘
            │ HTTPS + token de usuario                    │ (mismo API)
┌───────────┴──────────────────┐            ┌────────────┴───────────────────┐
│ CV Piloto AUTOPILOT (local)  │            │ Extensión Chrome (opcional)    │
│ Chrome real + perfil propio  │            │ "Postular con CV Piloto"       │
│ login manual · cola · cupo   │            │ N1: rellena en la pestaña      │
│ nunca en la nube             │            │ abierta por el usuario         │
└───────────┬──────────────────┘            └────────────────────────────────┘
            │ adapters (DOM + APIs del portal)
      ┌─────┴──────────┐
      │ laborum ·      │
      │ computrabajo · │
      │ (getonbrd…)    │
      └────────────────┘
```

---

## 3. Flujo completo de una postulación

**Precondición:** usuario con cuenta en CV Piloto, CV base cargado, Ficha de postulación completa y sesión de Laborum iniciada en el perfil del Autopilot (una vez, a mano).

1. **Cron / botón "Buscar y postular"** en la app local (1 pasada diaria en horario laboral, con jitter).
2. **Búsqueda:** el adapter de Laborum consulta las búsquedas guardadas (cargo, comuna, modalidad) y arma `Job[]` (portal, id externo, url, título, empresa, ubicación, resumen).
3. **Match:** `POST /api/autopilot/match` con los `Job[]` → CV Piloto puntúa contra el CV base (**determinista + LLM**) y devuelve `score`, razones y *knockouts* (ej. piden licencia A4, inglés C1, 5 años en Java). Se filtran y ordenan; tope diario configurable (ej. 5–10).
4. **Por cada oferta top:**
   1. La app local abre la oferta, extrae la descripción completa y pulsa "Postularme" para leer el cuestionario del modal (`preguntaId`, tipo, texto, opciones, obligatoria). **No envía.** (Para ofertas ya postuladas, Laborum marca "Postulado" y se salta.)
   2. `POST /api/autopilot/apply-kit` con `{ job: {descripción, preguntas…}, candidateId }`.
   3. CV Piloto (una sola llamada) devuelve:
      - `cvVersionId`, `pdfUrl` (CV adaptado a **esa** oferta, mismo motor `tailor-cv`),
      - `coverLetter` / `motivación`,
      - `answers: [{ preguntaId, answer, confidence, source: profile|cv|llm|user, needsReview }]`
      - `warnings[]` (knockouts, preguntas legales que faltan en la ficha).
   4. La app local descarga el PDF y lo sube a Laborum en **Mi CV → CV adjunto** (reemplaza el anterior), luego vuelve a la oferta.
      - ⚠️ Verificar con la primera postulación real si la empresa ve una *foto* del CV o el CV *vivo* del perfil; si es vivo, hay que limitar este paso a "un CV activo por sesión" (ver §10, pregunta abierta).
   5. La app local **rellena** el modal (RUT, renta, radios, textareas) con las `answers`.
      - `needsReview: true` → se resalta en amarillo y se espera al usuario (N1) o se pausa esa oferta (N2).
      - Todo lo demás se completa solo.
   6. **Envío:**
      - **N1 (por defecto):** el usuario ve en la app/browser el resumen (oferta, score, CV, respuestas) y pulsa *Enviar*. La app pulsa "Responder".
      - **N2 (opt-in, solo local):** si `score ≥ umbral`, todas las respuestas tienen `confidence ≥ umbral` y no hay preguntas nuevas → envía respetando cupo diario, pausa aleatoria y **deteniéndose ante cualquier challenge**.
   7. La app local captura la respuesta (`POST /api/candidates/aviso/<id>/postularV2`), la captura de pantalla y reporta `POST /api/autopilot/applications {status: submitted}`.
5. **Tracker** en la web: ofertas, CV usado, respuestas, estado, fecha y evidencia. Recordatorio de seguimiento a las 48 h.

**Modo web puro (sin app local):** el usuario pega la oferta en CV Piloto → obtiene el mismo `apply-kit` (CV + respuestas) en pantalla → descarga el CV y copia las respuestas. Es el flujo que ya usa hoy, pero ordenado y persistido.

---

## 4. La Ficha de postulación (datos del usuario)

Se guarda una vez por cuenta y se reutiliza en todos los portales. Origen de cada dato:

| Dato | Origen | Uso |
|---|---|---|
| Nombre, email, teléfono, ubicación, LinkedIn | CV parseado / perfil de Laborum | cabeceras, formularios web |
| RUT | **preguntar** (no suele estar en el CV) o leer del perfil de Laborum autenticado (`numeroDocumento`) | Laborum, Computrabajo, ATS |
| Fecha de nacimiento, nacionalidad, país de nacimiento | preguntar (o perfil Laborum) | preguntas de tamizaje |
| Empresas, cargos, fechas, título/carrera | CV parseado | **derivar** "¿has trabajado en X?" comparando con `experience[].company`; "carrera/título" |
| Renta líquida y bruta pretendida, moneda | preguntar | `salarioPretendido`, textareas de renta |
| Disponibilidad, modalidad, jornada | preguntar | filtros y formularios |
| Consentimiento de uso de datos personales | preguntar (legal, siempre explícito) | radios de consentimiento |
| Ajuste Ley 21.015 / discapacidad | preguntar (dato sensible, opcional) | radio específico |
| Licencia de conducir, movilidad propia | CV o preguntar | filtros knock-out |
| Respuestas legales por empresa (familiares en X) | **preguntar de nuevo** cada vez que aparece una empresa nueva; nunca inventar | radios |

**Reglas de oro del motor de respuestas:**
- Las preguntas **legales o sensibles** (consentimiento, discapacidad, nacionalidad, familiares en la empresa) **nunca** las inventa el LLM: salen de la ficha; si falta el dato → `needsReview` y se pregunta al usuario una vez (se guarda en la ficha).
- "¿Has trabajado en <empresa>?" **se deriva** del historial del CV (si la empresa no está → "No").
- Las preguntas abiertas (motivación, expectativas, fortalezas) las redacta el LLM **con la descripción de la oferta + el CV**; se guardan en un **banco de respuestas** reutilizable.
- Cada respuesta viaja con `confidence` y `source`, para que la UI sepa qué resaltar.

---

## 5. Onboarding (primer uso, ~3 minutos)

1. Crear cuenta (email o Google) → CV Piloto Web.
2. Subir CV base (PDF/DOCX) → `parse-cv-document` → queda el CV editable (como hoy).
3. Wizard **"Ficha de postulación"**: formulario corto prellenado con lo que se pudo extraer; el usuario completa RUT, renta, disponibilidad, consentimientos. Checkbox de términos de uso del Autopilot (aviso de riesgo y uso responsable).
4. Descargar **Autopilot** (dmg/exe) → pegar código de vinculación de la cuenta (o login en el navegador que abre la app).
5. En la app: "Conectar Laborum" → se abre Chrome con su perfil → el usuario inicia sesión a mano (una vez) → listo.
6. Elegir preferencias de búsqueda (cargo, comuna, modalidad) y cupo diario → "Buscar ahora".

---

## 6. API propuesta en CV Piloto (`server.ts`)

| Endpoint | Uso |
|---|---|
| `POST /api/autopilot/match` | `{ jobs: JobResumen[] }` → `[{ externalId, score, reasons[], knockouts[] }]` |
| `POST /api/autopilot/apply-kit` | `{ job: { portal, externalId, url, title, company, description, questions[] } }` → `{ applicationId, cvVersionId, pdfUrl, applyPdfUrl?, coverLetter, answers[], warnings[] }` |
| `POST /api/autopilot/applications` | Reportar `filled` / `submitted` / `failed` + evidencia |
| `GET /api/autopilot/applications` | Tracker |
| `GET/PUT /api/profile` | Ficha de postulación |
| `GET/POST /api/cv` (versiones) | Reemplaza el `localStorage` actual |
| *(existentes)* `/api/tailor-cv`, `/api/parse-cv-document` | Se reutilizan como funciones de servicio |

**Cambios internos necesarios:**
- Extraer la lógica de `tailor-cv` a una función de servicio (hoy está embebida en el handler).
- Render de PDF en servidor: ruta imprimible del `CvPreview` + Playwright `page.pdf` (reemplaza/duplica el `html2canvas`+`jsPDF` actual). Mismo HTML, PDF vectorial.
- Persistencia: `users`, `profiles`, `application_profile`, `cv_versions`, `jobs`, `applications`, `answers_bank`, `events`.
- Auth (Supabase Auth o JWT propio) y autorización por usuario.

---

## 7. Dónde vive cada cosa (hosting recomendado)

| Pieza | Dónde | Opción recomendada (gratis para empezar) |
|---|---|---|
| CV Piloto Web (SPA) + API | Cloud | **Cloud Run** (ya están en AI Studio) sirviendo `dist/` + `server.cjs`; alternativa: **Cloudflare Pages / Vercel** (SPA) + **Render/Fly** (API) |
| DB + archivos (SQLite→Postgres, PDFs) | Cloud | **Supabase** (Postgres + Storage + Auth) o **Neon** |
| Gemini | Cloud | API key solo en el servidor |
| Autopilot (bot) | **PC del usuario** | Tauri (dmg/exe) o CLI `npx` al inicio; releases por GitHub Releases |
| Extensión Chrome (opcional, N1) | Navegador del usuario | Chrome Web Store (US$5 único) |
| Dominio | — | opcional, ~US$10–15/año |

**Respuesta directa a "¿es necesario hostear CV Piloto?":** sí, para que sea público y accesible desde cualquier dispositivo, y para que la app local tenga a qué API llamar sin llevar la `GEMINI_API_KEY`. Pero **el bot no se hostea**: sin la IP y la sesión del usuario no funciona (y no debe).

**Costos:** US$0/mes en planes gratuitos para MVP; Cloud Run cobra por uso (con free tier alcanza de sobra al inicio); Supabase free (500 MB DB, 1 GB storage) alcanza para bastantes usuarios; ojo con cold starts de Render free (~30-50 s) que en la experiencia de la app local se notan.

**Estado (28-dic-2026):** v0 ya desplegada en **Cloud Run** (`cv-piloto`, proyecto `gen-lang-client-0101784643`, us-central1): https://cv-piloto-635234966392.us-central1.run.app — un solo contenedor sirve front (`dist/`) + API, `GEMINI_API_KEY` en Secret Manager, budget de 10.000 CLP con alertas, rate limit básico por IP. Detalles en `deploy-cloud-run.md`. Sigue siendo beta pública sin login ni persistencia (F1).

---

## 8. Evolución del repo `cv-autopilot`

Hoy: scripts de Fase 0 (`login`, `probe:*`, `map:laborum`, `apply:laborum`). Después:

```
cv-autopilot/
  src/
    client.ts            cliente de la API de CV Piloto (baseUrl + token)
    runner.ts            orquestador: buscar → match → apply-kit → llenar → revisar → enviar
    adapters/laborum.ts  searchJobs, getJobAndQuestions, replaceProfileCv, fillModal, submit
    adapters/computrabajo.ts
    store.ts             cola local, caché, estado de sesión
  app/                   (Tauri) shell de escritorio + UI de revisión
```

La app local no guarda el CV ni las respuestas: pide todo al API de CV Piloto en el momento (o cachea sólo la sesión local del portal).

---

## 9. Seguridad, legal y confianza

- **Sin credenciales de portales en la nube.** El login de Laborum/Computrabajo ocurre en la ventana de Chrome del usuario; CV Piloto solo ve el token de su propia cuenta.
- **Consentimiento explícito** al activar el Autopilot: aviso de que automatizar puede contravenir los ToS del portal y exponer la cuenta; el usuario decide el modo (N1/N2) y el cupo.
- **Nunca evadir challenges**: si aparece Cloudflare/Turnstile/CAPTCHA, la app se detiene y pide intervención.
- **Preguntas legales/sensibles** siempre desde la ficha, nunca inventadas por el LLM.
- **Privacidad (Ley 21.719, vigente 15-oct-2027):** RUT, renta, discapacidad son datos personales; cifrado en reposo, retención definida, borrado de cuenta, política de privacidad, minimización.
- **Posicionamiento:** "copiloto de postulaciones", no "bot indetectable".

---

## 10. Decisiones abiertas / a validar

1. **¿La empresa ve el CV del perfil como foto o en vivo?** Se resuelve con la primera postulación real: si es vivo, reemplazar el CV adjunto antes de cada postulación haría que todas las empresas vean el último CV → en ese caso: (a) mantener un CV "maestro" en Laborum, o (b) limitar el autoservicio a "una postulación por CV por sesión". (Esto es lo primero que probaremos con el `apply` real.)
2. ¿El autopostulador nativo de Laborum (**Jobi**) se puede desactivar/convive? Conviene apagarlo si el usuario usa Autopilot, para no gastar las 5/día que Laborum ya envía con el CV del perfil.
3. ¿Landing pública + planes o primero beta cerrada con 10–20 usuarios? (Recomendado: beta cerrada hasta validar N1 con usuarios reales.)

---

## 11. Roadmap

| Etapa | Qué | Tiempo |
|---|---|---|
| **E1 — ApplyKit v0** | En `cv-piloto`: Ficha de postulación + `POST /api/autopilot/apply-kit` + PDF en servidor. En `cv-autopilot`: `apply:laborum` trayendo respuestas y PDF reales desde CV Piloto, postulación real de prueba. | 1–2 semanas |
| **E2 — CV Piloto en la nube** | Postgres/Supabase, auth, sacar CV de `localStorage`, deploy Cloud Run (+ dominio). | 2–3 semanas |
| **E3 — Autopilot como app** | Runner completo (match → kit → relleno → revisión → envío) + UI de escritorio (Tauri) + tracker. | 3 semanas |
| **E4 — Escala** | Adapter Computrabajo, N2 guardado, perfil de Laborum autollenado desde la ficha, más portales. | 2–3 semanas + mantenimiento |

**Primer paso concreto sugerido:** E1 sobre una sola oferta (la que ya estamos probando) — que `apply:laborum` llame a CV Piloto y reciba `{ pdfUrl, answers }` generados desde la Ficha + descripción + preguntas, en vez de usar la plantilla manual actual.

---

### Referencias

- `plan-auto-postulaciones.md` (viabilidad, evidencias, hosting).
- `../cv-autopilot/README.md` (spike Fase 0: login, probe, map, apply, perfil).
- `server.ts` (endpoints actuales), `src/App.tsx` (estado en `localStorage`, generación de PDF).
