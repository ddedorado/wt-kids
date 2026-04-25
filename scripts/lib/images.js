// @ts-check
/**
 * Descarga y optimiza imágenes del artículo a webp.
 */

import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";
import { fetchBinary } from "./wol-scraper.js";

/**
 * @param {object} params
 * @param {string} params.articleId  p.ej. "2026-17"
 * @param {string} params.outRoot    Carpeta raíz src/data/articles/assets
 * @param {Array<{ absoluteUrl: string, alt: string, caption?: string, afterParagraph?: number }>} params.images
 * @param {string} params.userAgent
 * @returns {Promise<Array<{ src: string, alt: string, caption?: string, width: number, height: number, afterBlock?: number }>>}
 */
export async function downloadAndOptimizeImages({
  articleId,
  outRoot,
  images,
  userAgent,
}) {
  const outDir = path.join(outRoot, articleId);
  await mkdir(outDir, { recursive: true });

  const result = [];
  let idx = 0;
  for (const img of images) {
    idx += 1;
    try {
      const buf = Buffer.from(
        await fetchBinary(img.absoluteUrl, { userAgent }),
      );
      const processed = sharp(buf).resize({
        width: 1200,
        height: 1200,
        fit: "inside",
        withoutEnlargement: true,
      });
      const webp = await processed.clone().webp({ quality: 82 }).toBuffer();
      const meta = await sharp(webp).metadata();
      const filename = `img-${idx}.webp`;
      await writeFile(path.join(outDir, filename), webp);
      result.push({
        src: `assets/${articleId}/${filename}`,
        alt: img.alt,
        caption: img.caption,
        width: meta.width ?? 0,
        height: meta.height ?? 0,
        afterBlock: img.afterParagraph,
      });
    } catch (err) {
      console.warn(
        `  ! No se pudo procesar imagen ${img.absoluteUrl}:`,
        err instanceof Error ? err.message : err,
      );
    }
  }
  return result;
}
