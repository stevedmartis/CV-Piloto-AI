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

## Info ATS, “Antes/Después” real y paginado automático N páginas (revisión `cv-piloto-00007-hkn`)

- **Panel informativo de filtros ATS (`ProfileImportModal.tsx`):** icono `Info` en el encabezado de la vista de carga, enlace “¿Qué son los filtros ATS y cómo mejoramos tu CV?” bajo las pestañas de modo y botón `Info` en la tarjeta de progreso (junto al `%`, también durante el análisis). Abre un panel superpuesto con qué es un ATS, qué revisa y corrige la IA, cómo funciona el análisis paso a paso (incluidas las dos capas original/adaptado y la cascada de modelos) y privacidad de los datos. Accesible desde carga, análisis y modos de subida.
- **“Después (Adaptado)” habilitado por defecto y “Antes (Original)” fiel al documento subido:**
  - El parseo en `server.ts` devuelve ahora `cvData` (optimizado, con perfil de 3 párrafos y 3–5 viñetas) y además `originalData` (copia fiel del documento: viñetas originales sin reescribir ni expandir, `designTraits` originales), usando el mismo `cvDataSchema` para ambos y `maxOutputTokens: 12288`. En `ProfileImportModal` `originalData` viaja en el draft (`cv_pilot_draft_extracted`), en el parseo en segundo plano y en la rama `upload_and_transform` (incluido el botón “Aplicar Plantilla y Abrir Editor”). En `upload_as_is` no se envía `originalData` (el original es el propio dato importado).
  - Nueva marca `CVVersion.adaptedFromOriginal`. Al importar con adaptación, `previewMode` inicial es `'adapted'`, “Después (Adaptado)” y “Comparar” quedan habilitados y “Después” es la vista activa (`hasChanges` incluye la marca). “Antes (Original)” renderiza `originalData` (no el CV adaptado) con la plantilla `custom` y paleta derivada de `designTraits` originales; “Después” muestra el CV adaptado con la plantilla y paleta elegidas. “Restaurar la versión original” limpia `adaptedFromOriginal` y vuelve a `'original'`.
  - Verificado contra Gemini real en local (streaming NDJSON y JSON): devuelve `originalData` presente y distinta de `cvData`, con viñetas originales literales y fallback de modelos funcionando (cambio de `gemini-3.6-flash` a `gemini-3.1-flash-lite` en ~6,5 s totales cuando el primero falla).
- **Paginado automático real sin títulos huérfanos ni duplicados (`CvPreview.tsx`):** antes las 5 plantillas repartían experiencias fijas entre 2 páginas (p. ej. `experiencesOnFirstPage` en P1 y el resto en P2) y el título de la siguiente experiencia quedaba solo al borde inferior de la P1 mientras sus viñetas seguían en P2 (además de recortarse en el PDF). Ahora cada página mide su altura real renderizada (`scrollHeight` frente a `clientHeight` y fondo de empleos respecto al límite útil) y reempaqueta empleos completos en tantas páginas de continuación como hagan falta: un empleo que no cabe se mueve entero a la siguiente página. Cada página lleva numeración real (`Página k de N` / `Pág. k/N`), los bloques de formación/certificaciones/firma se muestran en la última página (o en P1 cuando no hay continuación en `custom`) y la distribución es estable sin oscilar con el `autoDistribute` de App. `experiencesOnFirstPage` actúa como objetivo para la Página 1 con ajuste automático si no cabe (el panel Diseño informa el conteo real en Página 1).
- **Exportación y vista de impresión a N páginas y alto Letter lógico (210 × 279 mm):** el PDF que enviaba el usuario tenía 4 páginas físicas Letter generadas en iOS porque las 2 páginas lógicas A4 (297 mm) se partían al imprimir en Letter (279,4 mm). Ahora la página lógica mide `210 × 279 mm` (`794 × 1054 px`, cabe entera en A4 y en Letter), `@page` y `index.css` usan `210mm 279mm` y el PDF directo (`jsPDF` formato `[210, 279]`) captura **todas** las páginas `.cv-page-print` (antes solo `p1` y `p2`). `handleOpenInNewTab` y `handlePrint` ya clonaban todas las páginas; con el nuevo formato generan exactamente 1 hoja física por página lógica. En `PrintPreviewModal` se corrigió el filtro `Pág. 1` / `Pág. 2+` (ahora con CSS `display: none !important` porque el `display: flex` inline de `.scale-wrapper` ganaba al `hidden` de Tailwind).
- **Verificado en producción (28-dic-2026, revisión `cv-piloto-00007-hkn`):**
  - `GET /api/health` 200; revisión sirviendo 100 % del tráfico.
  - 5 plantillas (`ejecutivo`, `fotografico`, `minimalista`, `esteban`, `custom` en columna única y con sidebar) con 7 y 12 experiencias: empleos exactamente 0..N-1 en orden, sin duplicados ni pérdidas, `scrollHeight` dentro de la hoja, numeración de pie correcta y estado estable en el tiempo. También en modos `Smart/Auto`, manual 1–7, `large`/`relaxed` y viewport móvil 390×844 (`scrollWidth = 390`, 4 páginas sin overflow).
  - Descarga directa PDF con 12 empleos → **4 páginas de 210 × 279 mm** exactas (comprobado con `pypdf` y renderizado con PDFKit: sin cortes ni duplicados). Pestaña de impresión vectorial con 4 páginas → PDF de 4 hojas `210 × 279 mm`; filtro `Pág. 2+` oculta solo la página 1 en el modal.
  - Flujo subida → análisis → plantilla (`Ejecutivo Sidebar`): panel ATS visible en carga y durante el análisis; al abrir el editor “Después (Adaptado)” habilitado y activo mostrando el CV adaptado; “Antes (Original)” muestra título/rol originales y no contiene el texto adaptado; “Comparar” muestra cada versión en su columna. Móvil sin errores de página (`pageerror` vacío).

## UX móvil del editor: panel único, FABs circulares y vista previa a pantalla completa (revisión `cv-piloto-00008-wdh`)

- **Solo la primera card en móvil:** antes en `<lg` el editor apilaba bajo la tarjeta del asistente la tarjeta “Vista de Documento” y además `AiChatPanel` tenía la caja de chat `fixed bottom-0 left-0 right-0` con `z-40`, por lo que al bajar a la vista de documento quedaba tapada por la barra de chat. Ahora la columna de documento de escritorio es `hidden lg:flex` (solo se renderiza en pantalla a partir de `lg`) y la tarjeta izquierda ocupa en móvil `h-[calc(100dvh-92px)]` (`scrollHeight == innerHeight`, sin scroll de página): queda únicamente la primera card con los tabs **Asistente IA / Formulario / Diseño** y el **Consultor de Carreras IA**.
- **FAB circular de chat (icono único, clásico):** el composer ya no es fijo al viewport en móvil (`hidden lg:flex` para la caja de escritorio). En móvil un botón circular de 56×56 px fijo en `bottom-5 right-5` con icono `MessageCircle` (que cambia a `X` abierto) abre/cierra una hoja flotante justo encima (`bottom-[5.5rem]`, `z-[84]`) con los presets (`Cargar CV`, `Tech Lead`, etc.), el textarea para describir/pegar oferta, micrófono y enviar. Se cierra tocando fuera, con `X` o con `Escape`; al enviar se cierra sola para ver la conversación. Solo existe cuando está activa la pestaña **Asistente IA** (el wrapper `hidden` de Formulario/Diseño también oculta sus hijos `fixed`). “Editar / Reenviar” en un mensaje abre automáticamente esta hoja en móvil. Formulario y Diseño reciben `pb-28 lg:pb-8` para que el FAB no tape el último campo.
- **FAB circular de vista previa del documento:** botón circular de 56×56 px (`Eye`, solo icono) fijo en `bottom-[5.5rem] right-5`, justo encima del botón de chat. Abre un modal a pantalla completa (`#mobile-preview-modal`, `fixed inset-0 z-[110] lg:hidden`) con botón **Cerrar** (también `Escape` y cierre automático si se pasa a `lg`), tabs **Antes / Después / Comparar** (respetando `hasChanges` y `previewMode`) y barra inferior con **Imprimir / PDF** (abre `PrintPreviewModal`) y **PDF Vectorial / Descargar PDF** (`handleMainExportClick`).
- **Exportación desde la vista móvil:** los previews dentro del modal móvil usan `captureId` propios (`cv-capture-area-mobile`, `cv-capture-area-mobile-original`, `cv-capture-area-mobile-adapted`) y `getCaptureContainer()` prioriza esos ids cuando el modal está abierto y exige `el.getClientRects().length > 0` (contenedor visible) para nunca capturar la vista de escritorio oculta. En la pestaña Antes de móvil aparecen todos los empleos del original con su paginado automático.
- **Cabecera móvil compacta:** una sola fila (`flex items-center justify-between`): izquierda `Volver` solo icono (`w-9`) + icono CV + “CVpiloto” (chip de plantilla oculto bajo 380 px para no solapar en 320 px) y nombre truncado; derecha únicamente iconos (Restaurar, Imprimir/PDF y botón principal de exportación + chevron) sin etiquetas de texto en `< sm`. Escritorio mantiene etiquetas completas, columna de documento visible y caja de chat anclada en la base de la tarjeta.
- **Verificado en producción (28-dic-2026, `cv-piloto-00008-wdh`):**
  - 390×844: sin caja de chat fija visible al cargar, `inlineDocHidden=true`, FABs circulares 56×56 con chat a 20 px del borde inferior y preview encima, `scrollW=390` y `scrollHeight=innerHeight` (sin scroll de página).
  - Hoja de chat se abre con presets + textarea y cierra con el FAB (`X`); en Formulario/Diseño el FAB de chat no existe y el de preview sí.
  - Modal de preview cubre 100 % del viewport, muestra 4 páginas sin desborde, tabs Antes/Después/Comparar funcionan (Comparar renderiza original y adaptado por separado) y cierra con `Cerrar` y con `Escape`. La descarga directa desde el modal generó un PDF válido capturando el contenedor del modal.
  - 320×740: `scrollW=320` y sin solape entre bloque de marca y botones de acciones. Escritorio 1440×900 sin cambios (`inlineVisible=true`, sin FABs). `pageerrors` vacío.

## Exportación PDF vectorial en iOS Chrome (revisión `cv-piloto-00010-qfp`)

- **Síntoma (PDF adjuntos `CV Esteban 3.pdf` y `CV Esteban 4.pdf`):** en la app la vista previa mostraba 2 páginas bien, pero al exportar con “PDF Vectorial” / “Guardar como PDF” salían **4 hojas Letter (215.9 × 279.4 mm)** con el empleo de la Página 1 saltado a una hoja casi vacía, otra hoja completamente en blanco y el pie “Página 2 de 2” solo en otra hoja; en uno de ellos toda la hoja salía encogida (~41 %) y corrida hacia abajo.
- **Causa exacta (verificada en el PDF con `pypdf` y renderizando con PDFKit):** ambos PDF salieron por impresión del navegador en **Chrome iOS** (`Producer: iOS ... Quartz PDFContext`, `Creator: Chrome`, motor **WebKit**) en papel **Letter (`612 × 792 pt`)** con el área imprimible que impone iOS (`576 × 711.66 pt` = `203.2 × 251 mm`), porque iOS ignora `@page { size: 210mm 279mm; margin: 0 }`. WebKit escalaba la hoja de `279 mm` por ancho (`576/595.28 = 0.9676`) y quedaba en **`764.86 pt` de alto**, por encima de los `711.66 pt` imprimibles → **cada hoja lógica se partía en 2 físicas**. Además el script `fitPages()` del popup dejaba `transform: scale(0.41)` inline en `.cv-page-print` y confiaba en `beforeprint` (que iOS no ejecuta de forma fiable antes de capturar) para quitarlo.
- **Fix (`buildVectorPrintHtml` compartido por `handleOpenInNewTab` y `handlePrint`):**
  - Las páginas exportadas se clonan **sin ningún `transform` ni altura de pantalla inline** y **idénticas al DOM renderizado en vista previa** (mismos empleos por página y mismo pie `Página k de N`).
  - La hoja de impresión (`.cv-sheet`) mide **`202 × 250 mm`** y la página lógica (`794 × 1054 px`) se escala con **`zoom: 0.893` de CSS** (que reduce también la caja de layout, a diferencia de `transform: scale`). Como `202 × 250 mm` cabe completo dentro del área imprimible de iOS (`203.2 × 251 mm`), el motor de impresión **no necesita reescalar ni fragmentar**: **1 página lógica = 1 hoja física** en WebKit e iOS. En escritorio (`@page` respetado) la hoja PDF sale en `202 × 250 mm` llena de borde a borde del contenedor.
  - Cero mutaciones inline en elementos para la vista previa en pantalla del popup: solo se define `--screen-zoom` en `:root` y CSS decide `zoom` por `@media screen` / `@media print`. Sin `beforeprint`/`afterprint`.
- **Verificado en producción (`cv-piloto-00010-qfp`):** reproduciendo el CV de los adjuntos (plantilla `fotografico`, 4 empleos, 2 páginas en pantalla) y exportando con `preferCSSPageSize:false` + márgenes iOS simulados (`14.175 mm` vertical / `6.35 mm` lateral en Letter) salen **exactamente 2 páginas**: hoja 1 con Qintess y “Página 1 de 2”, hoja 2 con Indra/Kudaw/Hospital y “Página 2 de 2”. Batería de 7 casos (5 plantillas, 2–4 páginas lógicas, móvil/desktop) dio `páginas PDF == páginas DOM` en todos los modos.

## Navegación por tabs con `Documento` primero y Asistente IA flotante/dock (revisión `cv-piloto-00011-vd7`)

- **Cambio de arquitectura del workspace (`App.tsx`):** el tab `Asistente IA` desaparece de la barra de pestañas. Los tabs ahora son **`Documento | Formulario | Diseño`**, con **`document` como pestaña activa por defecto** al abrir una versión. En `Documento` se muestra toda la vista previa de la plantilla con los tabs **Antes (Original) / Después (Adaptado) / Comparar** (etiquetas cortas en móvil) y todas sus páginas con scroll interno. Se eliminó la columna lateral de documento separada en desktop y también el modal móvil `#mobile-preview-modal` y el FAB de ojo. Formulario y Diseño funcionan como antes (`max-w-4xl` centrado en escritorio).
- **Contenedor de altura definida:** la raíz del editor pasa de `min-h-screen` a **`h-[100dvh] overflow-hidden`** en todos los tamaños y `<main>` es `flex-1 min-h-0` (más `min-h-0` en los contenedores scrollables internos). Antes `flex: 1 1 0%` bajo un padre de altura indefinida hacía crecer la página entera (`scrollHeight` 1051 en 844); ahora `document.scrollHeight == innerHeight` y Documento, Formulario y Diseño scrollean cada uno dentro de su panel tanto en móvil como en escritorio.
- **Botón circular único del Asistente IA + panel cerrable:**
  - Cuando el chat está cerrado solo existe un FAB circular de 56×56 px con icono de chat fijo en **`bottom-5 right-5`** (20 px del borde inferior y derecho, `z-[80]`).
  - Al abrirlo (`isAssistantOpen`), en **móvil** (`<lg`) se muestra un panel inferior de **ancho completo** (`fixed inset-x-0 bottom-0`, alto `78dvh`, máx. `86dvh`, `z-[90]`) sobre un backdrop semitransparente (`z-[85]`) que cierra al tocar fuera. En **escritorio** (`lg+`) arranca abierto por defecto como panel lateral derecho dock (`fixed top-[86px] bottom-4 right-4 w-[400px]`, `z-[90]`), y `<main>` recibe `lg:pr-[428px]` mientras está abierto para que el documento se reubique y **nunca quede tapado**. Además hay un botón secundario “Asistente IA” en la barra de tabs en `md+`.
  - **Cierre:** botón `X` en el header del chat (`onClose` en `AiChatPanel`), tecla `Escape` (respetando modales superiores) o clic en el backdrop móvil; al cerrarlo desaparece el panel y vuelve a quedar solo el FAB. La caja de texto con presets/micrófono/enviar queda en flujo normal al fondo del panel (`shrink-0`, sin posiciones absolutas ni paddings compensatorios). En `index.html` se añadió `interactive-widget=resizes-content` al meta `viewport` para que el teclado en Android redimensione el viewport. La historia de chat y el borrador viven en el estado superior/localStorage y persisten al cerrar y reabrir.
  - Modos de importación con destino asistente (`open_assistant`) ahora abren el panel del Asistente IA sobre la pestaña Documento (`setActiveTab('document'); setIsAssistantOpen(true)`). La descarga directa (`html2canvas`) conmuta automáticamente a la pestaña Documento antes de capturar para asegurar que las páginas sean visibles; la exportación vectorial clona el DOM (funciona desde cualquier tab porque la pestaña Documento permanece montada).
- **Verificado en producción (28-dic-2026, `cv-piloto-00011-vd7`):**
  - Móvil 390×844: tab activo `Documento`, solo 3 tabs (`Documento`, `Formulario`, `Diseño`), `hasMobileModal = false`, único FAB presente a 20 px de abajo y derecha, sin caja de chat visible al cargar, `scrollHeight = innerHeight`. FAB abre panel full-width (`x=0`, `w=390`, `bottom=844`) con input y presets; cierra con `X`, `Escape` y backdrop y vuelve a quedar solo el FAB.
  - Escritorio 1440×900: chat abierto por defecto en panel derecho, documento visible sin solaparse (`pr.right <= drawer.left`); al cerrar queda el FAB y al reabrir vuelve el panel. Las 3 pestañas scrollean internamente en móvil y escritorio. `pageerrors` vacío.
  - Exportación vectorial desde la pestaña Documento en producción: 2 páginas lógicas → PDF de 2 páginas incluso con papel Letter y márgenes iOS.

## Descarga PDF directa en iOS/móvil y vectorial en escritorio (revisión `cv-piloto-00012-p9l`)

- **Problema en `cv-piloto-00011-vd7` (capturas `IMG_7555`/`IMG_7556`):** en iPhone el PDF vectorial seguía saliendo con **4 páginas físicas** donde la 1 y la 3 tenían toda la información (con sus pies) y la **2 y la 4 estaban 100 % en blanco** (medido píxel a píxel: 0 tinta fuera del badge del visor).
- **Causa:** Chrome en iOS usa **WebKit**, que en la fragmentación de impresión **no usa la altura reducida por `zoom`** (ni por `transform`) de la página hija en flujo para calcular los fragmentos de página. Aunque visualmente la página escalada cabía, WebKit calculaba `279 mm` dentro de un fragmento de ~`251 mm` y emitía un fragmento vacío adicional tras cada hoja. Se probó incluso envolviendo en `position: absolute` con `transform: scale`: en Blink de escritorio desaparecían pies de página 1 y 2.
- **Solución definitiva sin pasar por el paginador de WebKit en móvil:**
  - Helper `isMobilePdfDevice()` en `App.tsx` (`innerWidth < 1024` o UA `iPhone|iPad|iPod|Android` o iPad con UA de Mac y `maxTouchPoints > 1`): `handleOpenInNewTab` **delega a `handleDownloadPdf`** (`html2canvas` + `jsPDF`, formato `210 × 279 mm`, exactamente 1 imagen por página PDF). Cada hoja PDF se genera directamente: **imposible** que salgan hojas blancas intercaladas o recortes, y no abre popups ni diálogo de impresión.
  - `PrintPreviewModal` en móvil (`!isDesktopPreview`) muestra **un único botón principal “Descargar PDF”** (`onDownloadPdf`) y banner “Se descarga el PDF directo con el diseño exacto de la app: sin páginas blancas ni cortes”; el chip inferior pasa a “Diseño 1:1 con la app”. El toast de exportación se movió a `top-20 right-4` para no tapar al Asistente IA.
  - **Escritorio (`>=1024 px` no móvil)** conserva la vía vectorial con texto seleccionable ATS (`zoom` version conocida buena en Blink), que en local pasó todas las pruebas con todos los pies presentes.
- **Verificado en producción (`cv-piloto-00012-p9l`):** con User-Agent real de Chrome iOS (`CriOS`) y preferencia de exportación `vector_tab`, hacer clic en el botón azul del header descargó `CV Prod iOS.pdf` directamente, con **0 popups** y **2 páginas exactas** (igual que las 2 páginas lógicas del DOM). Commit `370d073`.

## Flujo “Crear nueva versión” directo con Asistente IA y CV base protegido (revisión `cv-piloto-00013-pdc`)

- **Dashboard orientado a la tarea principal (adaptar a una oferta con IA), no al modal largo de plantillas:**
  - Nueva **tarjeta hero “Crear nueva versión” como primera card bajo el header** (`#create-version-hero-card`, visible en móvil y escritorio, sobre el banner “Perfil Base Activo” y los filtros). Texto: partir del CV base mejorado y pegar la oferta; botón principal “Abrir chat con mi CV base” y enlace secundario “Desde plantilla o en blanco”.
  - Header del dashboard: botón azul principal pasa de “Nuevo Currículum” a **“Crear nueva versión”** (`handleStartNewVersionWithAi`); se conserva **“Desde plantilla”** como botón secundario que sí abre el modal largo `isCreateModalOpen` para empezar de cero o cambiar diseño. Fila de botones compacta en móvil (`flex-nowrap`) para caber en una línea. Se quitó la card auxiliar de creación del grid (la cuadrícula muestra solo versiones guardadas) y el banner genérico se reemplazó por una barra compacta de conteos.
- **Qué es la versión base (`CVVersion.isBase`):**
  - Al subir el primer CV optimizado (`save_master`), si aún no hay versión base se marca automáticamente `isBase: true`. `getPreferredBaseVersion` usa la marcada `isBase`; si el usuario legacy no tiene flag, la primera versión generada tras subir CV (si existe `masterProfile`); y como último recurso la más reciente.
  - En las cards del panel aparece la etiqueta **`CV Base`** y un botón de medalla (`Award`) para marcar cualquier versión como nueva base (`handleSetBaseVersion`). Duplicar una card crea la copia con `isBase: false`.
- **Flujo “Crear nueva versión” (`handleStartNewVersionWithAi`):**
  - Carga los datos de la versión base (con su `templateType` y `themeColors`) en un **borrador de sesión independiente** (`isDraft: true`, `originalData` del original/base, `chatHistory: []`), selecciona pestaña `Documento`, abre el **Asistente IA automáticamente** (`isAssistantOpen = true`) y **enfoca la caja de texto** tras 260 ms (`autoFocusInput` en `AiChatPanel`).
  - La base no se toca. Si el usuario **vuelve al panel sin usar el borrador**, `handleGoToDashboard` lo elimina (si tiene cambios manuales o chat lo conserva como versión normal para no perder trabajo). También se limpian borradores antiguos al cargar desde `localStorage` o al abrir otro flujo nuevo.
- **Creación/registro de la nueva versión cuando edita la IA (`onBeforeApplyAiCv` en `AiChatPanel`):**
  - `AiChatPanel` llama `onBeforeApplyAiCv(sanitizedResultCv, textToSend)` justo antes de `setCvData`. En `App.handleBeforeApplyAiCv`:
    - Si la versión activa es `isDraft`: la convierte en versión real (`isDraft: false`) en el mismo id, con nombre `CV <Nombre> · <título adaptado por IA>` (truncado y con sufijo horario si ya existe), guarda `data`, chat y fecha (`lastModified`), muestra banner verde en el chat y toast “Nueva versión creada y registrada en tu panel de versiones.”. **Las instrucciones siguientes del mismo chat iteran sobre esa misma versión** (no crea una por cada mensaje).
    - Si el usuario abrió directamente la **versión base (`isBase`)** y la IA adapta algo: **ramifica automáticamente a una nueva versión** (`cv-<timestamp>`), conservando `originalData` = base previa y `chatHistory`, protegiendo la base con `skipLoadForVersionIdRef` para que el efecto de carga de versión no pise `cvData`/`chatHistory` en el mismo batch.
    - Si abre una versión existente no-base desde el panel: itera sobre esa versión como antes (para pulir una postulación concreta).
- **Verificado E2E en producción (`cv-piloto-00013-pdc`, escritorio 1440×900 y móvil 390×844 con UA `CriOS` de iPhone, interceptando `/api/tailor-cv`):**
  - Hero card es la primera card bajo `<main>`; clic entra al editor con `Documento` visible, Asistente abierto y textarea enfocada (`document.activeElement` = textarea).
  - 1.ª instrucción de IA: crea 1 nueva versión registrada (`nonDraft` 1→2, `drafts` 0), nombre con título adaptado, chat de 2 mensajes, **base sin modificar** (`SENIOR FULL STACK BASE`), documento actualizado en vista previa y banner de confirmación.
  - 2.ª instrucción: mantiene el mismo número de versiones (refina la nueva). Al volver al panel aparece la card nueva y **al tocarla se abre con el título y cambios adaptados**.
  - En local también se verificó: descarte de borrador abandonado sin cambios, y protección de la versión base abierta directamente (crea versión derivada y deja `isBase` intacta). `pageerrors` vacío.

## Pestaña Documento por defecto, orden Documento | Diseño | Formulario (revisión `cv-piloto-00014-rkh`)

- Orden de tabs del editor: **`Documento | Diseño | Formulario`** (antes `Documento | Formulario | Diseño`).
- Todas las entradas automáticas al editor (`handleProfileImported` en `save_master`/`edit_manual`/`apply_current`/`open_assistant`, creación de versiones en blanco/importadas, clic en card de versión del dashboard y `handleStartNewVersionWithAi`) abren en **`document`** (`Documento`) en lugar de `'editor'`. Solo el `onClick` propio del botón Formulario mantiene `setActiveTab('editor')`. Al tocar Formulario o Diseño manualmente cambian con normalidad.
- Commit `79fde75`.

## Paginado reactivo sin cortes ni pérdida de pie y eliminación de barra en email/teléfono (revisión `cv-piloto-00015-xxt`)

- **Bug reproducido en vivo (causa del último empleo cortado y pie fuera en web y PDF):** la pestaña Documento permanece montada oculta (`display: none`) cuando estás en Formulario/Diseño. Si mientras está oculta cambia `paginationKey` (plantilla, densidad, fuente, `experiencesOnFirstPage`), `pageChunks` se reinicia a los empleos iniciales y la medición a los 140 ms se salta (`firstRect.width <= 0`), sin re-dispararse al volver a Documento porque ninguna dependencia del efecto cambiaba. Reproducción exacta: página 1 con `scrollHeight - clientHeight = 83` y último empleo saliendo 87 px (pie fuera de la hoja); la descarga PDF copiaba ese mismo DOM.
  - Agravante adicional: solo se medía una vez a los 140 ms; si las fuentes web terminaban de cargar después, el texto cambiaba de altura y ya no se re-medía. Y el cálculo de overflow comparaba contra `innerBottom` sin reservar el espacio del pie.
- **Fix en `CvPreview.tsx` (motor de paginado):**
  - **`ResizeObserver` reactivo** sobre `localRef.current` y todos los `[data-cv-job]`, `[data-cv-list]` y `[data-cv-footer]`: re-programa `runMeasure` (debounce ~90 ms) cuando el contenedor vuelve a ser visible o cambia la altura del contenido. Además se escucha `document.fonts.ready` y evento `loadingdone` para re-medir al terminar de cargar fuentes, y un intervalo de salvaguarda (cada 1,5 s, tope 40 movimientos por `paginationKey` vía `movesCountRef`) que reintenta medir si alguna página visible presenta overflow persistente.
  - **Overflow calculado contra el pie y borde interior real:** `innerBottom = borderTop + clientHeight - paddingBottom`. Si el footer comparte columna horizontal con la lista (`overlapW >= 40%` del ancho menor), la lista/empleos no pueden acercarse a menos de 4 px del borde superior del pie (`overlapListFooter`); además se comprueba `footerBottomOverflow` (pie empujado más allá de `innerBottom`) y `overflowScroll`. Umbral de desborde `> 2 px` para tolerar redondeos de 1–2 px sin falsos movimientos. Resultado: si la última experiencia no cabe completa con su pie, pasa entera a la siguiente página y la página 1 termina siempre con `Página 1 de N` dentro de la hoja.
  - Se añadió `data-cv-footer` al pie de la barra lateral en páginas de continuación de `custom` (antes faltaba ese atributo en ese contenedor y la medición no veía ese pie).
- **Descarga PDF directa (`App.tsx` `handleDownloadPdf`):** si está en otra pestaña conmuta a `Documento` y espera **1,4 s** a que el `ResizeObserver` termine de reempaquetar antes de `html2canvas` (si ya está en Documento espera 300 ms + 500 ms previos). PDF resultante idéntico a la vista web ya estabilizada.
- **Barra sobre email y teléfono (auto-enlaces/subrayado del navegador que `html2canvas` dibuja a mitad del texto):**
  - En `index.css`, fuera de `@media print` para que valga en pantalla y en `safeCss` exportado: `.cv-page-print`, `span`, `p`, `div`, `a` con `text-decoration: none !important; text-decoration-line: none !important;` y `.cv-page-print span, .cv-page-print a { border-bottom: none !important; }` (ningún `span` del CV usa `border-b` legítimamente), más `.cv-page-print a[x-apple-data-detectors] { color: inherit !important; text-decoration: none !important; }`.
  - En `onclone` de `html2canvas` (`handleDownloadPdf`) se limpia en todos los elementos `style.textDecoration` y `textDecorationLine` y `borderBottom` inline en `A`, `SPAN` y `P` (no toca separadores de sección en `h2`/`h3`/`div`).
- **Verificado en producción (`cv-piloto-00015-xxt`):**
  - Tras provocar exactamente el cambio de diseño con Documento oculto en escritorio 1440 px y móvil 390 px (UA iPhone `CriOS`), exportando PDF **sin volver manualmente a Documento** (directo desde Formulario): la app conmuta a `Documento` y estabiliza con `jobs=[0..6]` en orden, `fits=true` y pie dentro de la hoja. Los PDF descargados salen con **2 páginas exactas de 210 × 279 mm** (mismas 2 páginas lógicas del DOM) y con la tinta del pie de página 1 en el 10 % inferior de la hoja (verificado renderizando con PDFKit).
  - Inyectando en vivo `style.textDecoration='underline'` y `border-bottom: 2px solid #ff0000` en email/teléfono: `getComputedStyle` reporta `text-decoration-line: none` en web y en los PDF descargados (escritorio y móvil) hay **0 píxeles rojos** de subrayado/borde.
  - Batería local previa: 5 plantillas × 7 y 12 experiencias con `uniqueOrdered=true` y `fit=true` en todas.

## Limitaciones conocidas de esta v0 (a resolver en F1)

- **Sin login**: es una beta pública. Cualquiera con la URL puede usar la app; el rate limit es por IP, en memoria y por instancia (con `max-instances 2` es aproximado) — sirve para proteger la cuota de Gemini, no como control de acceso.
- **CV en `localStorage`**: cada navegador/dispositivo tiene sus propios datos; no hay cuentas, ni sincronización, ni tracker.
- **PDF en cliente** (`html2canvas` + `jsPDF`): para `apply-kit`/Autopilot hará falta PDF en servidor y persistencia (F1/E1).
- **Cold start** de ~1–2 s con `min-instances 0` (irrelevante frente a los segundos de Gemini).
- **Egress:** el contenedor llama a Gemini por salida a internet estándar de Cloud Run (no requiere VPC connector).
