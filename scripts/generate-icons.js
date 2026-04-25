#!/usr/bin/env node
// @ts-check
/**
 * Genera los iconos PWA (192, 512 y 512-maskable) a partir de public/favicon.svg.
 *
 * Uso:
 *   pnpm icons
 *
 * Requiere `sharp` (ya está en devDependencies).
 */

import { readFile, writeFile, mkdir } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");
const SRC = path.join(ROOT, "public", "favicon.svg");
const OUT = path.join(ROOT, "public", "icons");
const BG = "#0b5ea8"; // mismo theme_color del manifest

async function main() {
  await mkdir(OUT, { recursive: true });
  const svg = await readFile(SRC);

  // 192×192 (any)
  await sharp(svg, { density: 512 })
    .resize(192, 192, {
      fit: "contain",
      background: { r: 0, g: 0, b: 0, alpha: 0 },
    })
    .png()
    .toFile(path.join(OUT, "icon-192.png"));

  // 512×512 (any)
  await sharp(svg, { density: 1024 })
    .resize(512, 512, {
      fit: "contain",
      background: { r: 0, g: 0, b: 0, alpha: 0 },
    })
    .png()
    .toFile(path.join(OUT, "icon-512.png"));

  // 512×512 maskable: el área segura es un círculo inscrito del 80%.
  // Renderizamos el SVG al 70% sobre fondo sólido para asegurar margen.
  const inner = 358; // ~70% de 512
  const rendered = await sharp(svg, { density: 1024 })
    .resize(inner, inner, {
      fit: "contain",
      background: { r: 0, g: 0, b: 0, alpha: 0 },
    })
    .png()
    .toBuffer();

  await sharp({
    create: {
      width: 512,
      height: 512,
      channels: 4,
      background: BG,
    },
  })
    .composite([{ input: rendered, gravity: "center" }])
    .png()
    .toFile(path.join(OUT, "icon-512-maskable.png"));

  // Apple touch icon (opcional pero útil).
  await sharp(svg, { density: 1024 })
    .resize(180, 180, { fit: "contain", background: BG })
    .png()
    .toFile(path.join(OUT, "apple-touch-icon.png"));

  // Listado para verificación.
  const out = [
    "icon-192.png",
    "icon-512.png",
    "icon-512-maskable.png",
    "apple-touch-icon.png",
  ];
  console.log("✓ Iconos generados:");
  for (const f of out) console.log("  public/icons/" + f);
}

main().catch((err) => {
  console.error("❌ Error generando iconos:", err);
  process.exit(1);
});
