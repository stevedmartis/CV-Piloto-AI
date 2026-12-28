# syntax=docker/dockerfile:1
# CV Piloto — imagen para Cloud Run (SPA + API en un solo contenedor)

# --- build: compila la SPA (Vite) y empaqueta el servidor (esbuild -> dist/server.cjs)
FROM node:22-slim AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
RUN npm run build

# --- runtime: solo dependencias de producción + dist/
FROM node:22-slim AS runtime
WORKDIR /app
ENV NODE_ENV=production
COPY package.json package-lock.json ./
# vite sigue siendo dependencia de runtime porque server.ts lo importa a nivel de módulo
# (createViteServer); se puede adelgazar moviéndolo a devDependencies + import dinámico.
RUN npm ci --omit=dev && npm cache clean --force
COPY --from=build /app/dist ./dist
EXPOSE 8080
CMD ["node", "dist/server.cjs"]
