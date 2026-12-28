# Despliegue de CV Piloto en Google Cloud Run (v0 — beta pública)

**Estado:** desplegado el 28-dic-2026.
**URL:** https://cv-piloto-635234966392.us-central1.run.app
**Proyecto GCP:** `gen-lang-client-0101784643` (CV-Piloto) · región `us-central1` · servicio `cv-piloto`.

## Qué se despliega

Un **solo contenedor** con front + back (mismo origen, sin CORS ni hosting aparte para la SPA):

- **Front:** `vite build` → `dist/index.html` + `dist/assets/*` (React 19 + Tailwind).
- **Back:** `esbuild server.ts` → `dist/server.cjs` (Express).
- En runtime (`NODE_ENV=production`) Express sirve `dist/` con `express.static` y hace fallback de rutas SPA a `index.html`; monta la API en `/api/*`.

## Archivos relevantes

| Archivo | Para qué |
|---|---|
| `Dockerfile` | Build multi-etapa: `node:22-slim` → `npm ci && npm run build` → runtime con `npm ci --omit=dev` + `dist/`. |
| `.dockerignore` / `.gcloudignore` | Excluyen `.env*`, `node_modules`, `dist`, `docs`, etc. del contexto de build (secretos nunca entran a la imagen). |
| `server.ts` | `PORT = process.env.PORT \|\| 3000`; `trust proxy`; `/api/health`; rate limit en memoria para `/api` no-GET (`AI_RATE_MAX`, por defecto 25 req / 15 min / IP). |

## Configuración en la nube

- **Secreto:** `GEMINI_API_KEY` en Secret Manager (versión 1), montado en el contenedor con `--set-secrets=GEMINI_API_KEY=GEMINI_API_KEY:latest`. Acceso dado a `635234966392-compute@developer.gserviceaccount.com` (`roles/secretmanager.secretAccessor`). La key **no** está en la imagen ni en el repo.
- **Flags del servicio:** `--allow-unauthenticated --min-instances 0 --max-instances 2 --memory 1Gi --cpu 1 --timeout 600` (600 s porque la cascada de Gemini puede superar los 300 s por defecto).
- **Presupuesto:** alerta de 10.000 CLP/mes (~US$10) solo para este proyecto, umbrales 50 % / 90 % / 100 % (`billingAccounts/013F90-BEA36F-6662BA/budgets/e23e5648-91e1-4f16-a016-efb0553befa2`). Es un aviso por email, no un corte; el tope real de gasto por ahora es `--max-instances 2`.
- **APIs habilitadas:** `run`, `cloudbuild`, `artifactregistry`, `secretmanager`, `billingbudgets`.

## Operación habitual

```bash
# Build local (opcional, para probar)
npm run build
NODE_ENV=production PORT=8085 node dist/server.cjs

# Redeploy tras cambios de código (reconstruye la imagen en Cloud Build, sin Docker local)
gcloud run deploy cv-piloto --source . \
  --project gen-lang-client-0101784643 --region us-central1 \
  --allow-unauthenticated --min-instances 0 --max-instances 2 \
  --memory 1Gi --cpu 1 --timeout 600 \
  --set-secrets GEMINI_API_KEY=GEMINI_API_KEY:latest

# Rotar la API key
printf '%s' "<nueva-key>" | gcloud secrets versions add GEMINI_API_KEY --project gen-lang-client-0101784643 --data-file=-
gcloud run services update cv-piloto --project gen-lang-client-0101784643 --region us-central1 \
  --set-secrets GEMINI_API_KEY=GEMINI_API_KEY:latest

# Logs
gcloud run services logs read cv-piloto --project gen-lang-client-0101784643 --region us-central1 --limit 50

# Verificación rápida
curl -s https://cv-piloto-635234966392.us-central1.run.app/api/health
```

## Verificación hecha tras el deploy (28-dic-2026)

- `GET /api/health` → `{"ok":true,"service":"cv-piloto",...}` (HTTP 200).
- `GET /` → 200 `text/html` sirviendo la SPA.
- `POST /api/tailor-cv` con CV mínimo → Gemini respondió 200 usando `gemini-3.6-flash` y el secreto montado.
  - 1.ª llamada en Cloud Run: ~5,5 min (el intento 1 agotó el deadline de 180 s; el reintento respondió a los ~154 s).
  - 2.ª llamada en Cloud Run: **HTTP 200 en 22,2 s** (misma instancia/caliente). La misma llamada en local: ~31 s.
  - Conclusión: la lentitud de la primera fue transitoria; el `--timeout 600` + reintentos cubre el caso lento. Si vuelve a repetirse, bajar el thinking del modelo o reordenar la cascada.

## Progreso del parseo de CV (revisiones 00003 → 00005)

- `POST /api/parse-cv-document` acepta `stream: true` y responde **NDJSON** con eventos reales: `stage:received`, `stage:preparing_prompt`, `model_attempt`, `model_failed` (reason `timeout`/`unavailable`/`quota`/…), `model_success`, `stage:postprocess`, `result` / `error`. Sin `stream:true` responde el JSON de siempre.
- **Causa de los "reintentos" (revisión 00005):** el parseo hacía hasta 2 intentos por modelo con timeout de 90 s. `gemini-3.6-flash` estaba devolviendo `504 DEADLINE_EXCEEDED` de forma intermitente; el servidor esperaba 90 s, reintentaba el mismo modelo otros 90 s y recién ahí probaba el respaldo → más de 2–3 min de espera y el front mostraba "Reintentando… intento 2" y subía a 98–99 % antes de terminar.
- **Fix backend:** timeout por intento de **45 s** (`GEMINI_PARSE_TIMEOUT_MS`), **1 intento por modelo** y salto directo al siguiente modelo de la cascada; cuota diaria agotada corta el modelo sin reintentar. Medición real en producción (28-dic-2026): `gemini-3.6-flash` cortó a los 45,03 s y `gemini-3.1-flash-lite` respondió en 3,69 s → **48,7 s totales** y resultado correcto, sin reintentos del mismo modelo.
- **Fix UI (`ProfileImportModal.tsx`):** tarjeta de estado con altura fija (90 px en móvil, sin saltos): fila 1 = spinner + etapa + `%`; barra; fila 2 = pista en una línea con `truncate` + segundos transcurridos. Sin textos de "intento N" ni nombres de modelos; si hay fallback muestra "Ajustando el análisis para mayor precisión…" y la barra no se reinicia. La curva temporal (mediana real en `localStorage`, por defecto 30 s) llega a ~85 % en el tiempo esperado y avanza lento hasta **96 % como máximo** mientras se espera; `model_success`/post-proceso fijan 95 % y el **100 % solo aparece cuando llega el resultado**.

## Exportación PDF / móvil (revisión posterior a 00003)

- **Causa del PDF vectorial roto en producción:** `handleOpenInNewTab` y `handlePrint` copiaban al HTML exportado el `<link rel="stylesheet" href="/assets/index-*.css">` tal cual. Dentro de un popup `blob:` (o iframe `about:blank`) esa URL relativa no resuelve, así que el popup se quedaba sin Tailwind y el CV salía desmaquetado (en dev funcionaba porque Vite inyecta `<style>` inline).
- **Fix:** `buildInlinedHeadContent()` descarga las hojas de estilo del mismo origen y las incrusta como `<style>` en el HTML exportado; el popup se abre síncrono en el gesto del usuario y luego navega al `blob:`; el `transform-origin` del clon queda en `top center` y el popup escala la página A4 para caber en el ancho del móvil solo en pantalla (`@media print` mantiene 210×297 mm exactos, `transform: none`, banner oculto). Espera a `document.fonts.ready` antes de `window.print()`.
- **UX móvil:** header del editor con acciones en una sola fila (320–390 px), modal de vista previa con cabecera en dos filas (título + acciones), botones `Descargar PDF` / `Guardar como PDF` sin cortes, preview dentro del modal centrada y ajustada al ancho (sin scroll horizontal), y barra del popup apilada con botón a ancho completo.
- Verificado con Playwright a 390 px (y header a 320/360/375): popup con CSS incrustado (reglas > 50), páginas 374×529 en pantalla, 794×1123 en `media=print`, sin overflow horizontal; descarga directa (`html2canvas`+`jsPDF`) sigue saliendo bien.

## Plantilla, “Antes/Comparar” y móvil (revisión `cv-piloto-00006-nzp`)

- **Color de plantilla:** antes `themeColors` solo se leía de `localStorage`/`DEFAULT_THEME_COLORS`, así que al elegir “Ejecutivo Sidebar” se renderizaba el layout ejecutivo pero con la paleta azul de la primera plantilla. Ahora `src/utils/themePresets.ts` define `TEMPLATE_DEFAULT_THEMES` (la paleta nativa de cada plantilla: `ejecutivo` → verde/teal `#0F1E2C / #0D9488 / #2DD4BF`), se aplica y persiste al elegir plantilla en el paso 2 del modal, al crear/importar una versión y al cambiarla en la pestaña Diseño; la paleta propia de cada versión se guarda en `CVVersion.themeColors`.
- **“Antes (Original)” y “Comparar” con el CV cargado:** antes se comparaba contra los datos de ejemplo “Alex Morales” de `src/templates.ts`, por eso “Antes” mostraba a Alex y “Después” aparecía siempre como modificado. Ahora cada versión guarda `originalData` (snapshot del CV importado/creado), “Antes” y la columna izquierda de “Comparar” usan ese snapshot, “Después” y la columna derecha usan el CV actual adaptado, y `hasChanges` compara contra el original real. Para versiones antiguas sin snapshot se usa `masterProfile` (si coincide el nombre) y solo como último recurso la plantilla de ejemplo. Se actualizó también “Restaurar original” y la duplicación de versiones.
- **Móvil:** se oculta solo en móvil la card grande “Crear Nueva Versión” del grid (`hidden md:flex`), ya que el header mantiene “Nuevo Currículum”; la card “Perfil Base Activo” se rehízo con nombre en su propia línea, chip de experiencias con wrap y acciones a ancho completo; el header del editor deja “Volver” como botón de icono en móvil para liberar espacio y evita desbordes; el paso de selección de plantilla quedó más compacto (cabecera “Paso 2 de 2”, banner y métricas reducidas) para que las miniaturas se vean mejor en 390 px.
- **Verificado en producción (28-dic-2026, 390×844):** preview de “Ejecutivo” con fondos `rgb(15,30,44)` / `rgb(13,148,136)`; “Antes” conserva el título original y “Después/Comparar” muestran la edición; card “Crear Nueva Versión” con 0×0 px en móvil; sin scroll horizontal (`scrollWidth = 390`).

## Limitaciones conocidas de esta v0 (a resolver en F1)

- **Sin login**: es una beta pública. Cualquiera con la URL puede usar la app; el rate limit es por IP, en memoria y por instancia (con `max-instances 2` es aproximado) — sirve para proteger la cuota de Gemini, no como control de acceso.
- **CV en `localStorage`**: cada navegador/dispositivo tiene sus propios datos; no hay cuentas, ni sincronización, ni tracker.
- **PDF en cliente** (`html2canvas` + `jsPDF`): para `apply-kit`/Autopilot hará falta PDF en servidor y persistencia (F1/E1).
- **Cold start** de ~1–2 s con `min-instances 0` (irrelevante frente a los segundos de Gemini).
- **Egress:** el contenedor llama a Gemini por salida a internet estándar de Cloud Run (no requiere VPC connector).
