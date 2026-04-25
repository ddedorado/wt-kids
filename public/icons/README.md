# Iconos PWA

Se generan automáticamente desde `public/favicon.svg` con:

```bash
pnpm icons
```

Produce:

- `icon-192.png` (192×192, any)
- `icon-512.png` (512×512, any)
- `icon-512-maskable.png` (512×512, fondo sólido + área segura centrada)
- `apple-touch-icon.png` (180×180)

El script está en `scripts/generate-icons.js` y usa `sharp` (ya en
devDependencies). Reejecútalo cuando cambies `public/favicon.svg`.

Alternativa manual (ImageMagick):

```bash
convert -background none public/favicon.svg -resize 192x192 public/icons/icon-192.png
convert -background none public/favicon.svg -resize 512x512 public/icons/icon-512.png
```
