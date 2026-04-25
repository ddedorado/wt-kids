# WT Kids

PWA personal que simplifica los artículos de estudio semanales de La Atalaya
(publicados en [wol.jw.org](https://wol.jw.org)) para que un niño de 6-7 años
los entienda, los estudie y los pueda imprimir.

> **Uso estrictamente personal.** No redistribuye el contenido. Siempre enlaza
> al artículo original y mantiene la atribución a Watch Tower Bible and Tract
> Society.

## Arquitectura

- **Frontend:** Vue 3 + `<script setup>` + TypeScript + Vite + Tailwind.
- **PWA:** `vite-plugin-pwa` (instalable, offline).
- **Contenido:** JSON estáticos en `src/data/articles/` generados por un script mensual.
- **Scraping + simplificación:** `scripts/scan-articles.js` (Cheerio + Gemini 2.0 Flash).
- **CI:** GitHub Actions con `cron` mensual → commit automático → redeploy en Cloudflare Pages.
- **Sin backend, sin base de datos, sin login, sin costes.**

## Requisitos

- Node 20+
- pnpm 9+
- Una API key gratuita de Google Gemini: https://aistudio.google.com/apikey

## Puesta en marcha (local)

```bash
pnpm install
cp .env.example .env
# Edita .env y rellena GEMINI_API_KEY

# Generar los artículos simplificados (se ejecuta 1 vez al mes,
# pero puedes ejecutarlo a mano para probar):
pnpm scan

# Arrancar la app:
pnpm dev
```

## Flujo mensual automatizado

`.github/workflows/scan.yml` corre el día 1 de cada mes a las 06:00 UTC:

1. `pnpm install`
2. `pnpm scan` → descarga wol.jw.org, simplifica con Gemini, guarda JSON+imgs.
3. `git commit + push` si hay cambios.
4. Cloudflare Pages detecta el push y redeploya.

Configura en GitHub:

- **Settings → Secrets and variables → Actions → New secret** → `GEMINI_API_KEY`.
- (Opcional) **Variables → Actions** → `GEMINI_MODEL` si quieres otro modelo.

## Deploy en Cloudflare Pages (recomendado, gratis)

1. Sube el repo a GitHub.
2. Cloudflare Pages → _Connect to Git_ → selecciona el repo.
3. Framework preset: **Vite**. Build command: `pnpm build`. Output: `dist`.
4. Añade `NODE_VERSION=20` en las variables de entorno.
5. Deploy. Cada push redeploya.

## Estructura

```
scripts/
  scan-articles.js          # entrada del scan mensual
  lib/
    wol-scraper.js          # fetch + cheerio
    simplify.js             # prompt Gemini + validación de citas
    images.js               # sharp, descarga y optimiza a webp
src/
  components/               # UI
  views/                    # Home / Article / Print
  composables/useTheme.ts   # light/dark/system
  stores/articles.ts        # Pinia
  data/
    manifest.json           # índice
    articles/
      YYYY-WW.json
      assets/YYYY-WW/*.webp
  styles/
    main.css
    print.css               # @media print, siempre claro
```

## Formato de impresión

`/imprimir/:id` aplica `print.css`: fondo blanco forzado, tipografía Georgia,
cabecera con título + texto base + idea principal, y por cada bloque:

- **N. Pregunta simplificada**
- Líneas para escribir la respuesta a mano
- Párrafo simplificado
- Textos bíblicos citados en el párrafo

## Seguridad y respeto al servidor

- User-Agent identificable (`wt-kids-personal/...`) en cada request.
- Delay entre peticiones.
- Una sola pasada de scan al mes.
- Nada se publica ni redistribuye; la atribución al original es siempre visible.

## Notas sobre el texto bíblico

El script solo conserva **citations** (p.ej. "Mateo 5:3") que aparecían en el
artículo original. El LLM **nunca inventa** versículos. El texto literal
(`verbatimText`) se deja vacío por defecto. Si quieres mostrarlo, puedes
enriquecerlo en `scripts/lib/wol-scraper.js` leyendo los tooltips de cada
referencia o integrando otra fuente bíblica (fuera del alcance de esta v0).
