#!/usr/bin/env node
// @ts-check
/**
 * scan-articles.js
 *
 * Menú interactivo para escanear artículos de estudio de La Atalaya.
 *
 * Modos:
 *   1. Desde hoy hacia adelante (próximos N artículos)
 *   2. Año completo
 *   3. Mes específico de un año
 *
 * En CI (sin TTY), usa variables de entorno: SCAN_MODE, SCAN_YEAR, SCAN_MONTH, SCAN_COUNT.
 *
 * Uso:
 *   pnpm scan              # menú interactivo
 *   SCAN_MODE=forward pnpm scan   # CI: próximos artículos
 *   SCAN_MODE=year SCAN_YEAR=2026 pnpm scan   # CI: año completo
 *   SCAN_MODE=month SCAN_YEAR=2026 SCAN_MONTH=febrero pnpm scan  # CI: mes
 */

import "dotenv/config";
import { createInterface } from "node:readline";
import { writeFile, readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

import {
  findStudyArticlesForward,
  findStudyArticlesByYear,
  discoverMonthsFromLibrary,
  extractArticlesFromMonthPage,
  MONTH_NAMES_ES,
  fetchArticle,
} from "./lib/wol-scraper.js";
import { simplifyArticle } from "./lib/simplify.js";
import { downloadAndOptimizeImages } from "./lib/images.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");
const ARTICLES_DIR = path.join(ROOT, "src", "data", "articles");
const ASSETS_DIR = path.join(ARTICLES_DIR, "assets");
const MANIFEST_PATH = path.join(ROOT, "src", "data", "manifest.json");

const LOCALE = /** @type {'es'} */ (process.env.WOL_LOCALE ?? "es");
const MODEL = process.env.GEMINI_MODEL ?? "gemini-2.0-flash";
const USER_AGENT =
  process.env.SCAN_USER_AGENT ?? "wt-kids-personal/0.1 (uso personal)";
const FETCH_BIBLE_VERBATIM = !/^(0|false|no)$/i.test(
  process.env.FETCH_BIBLE_VERBATIM ?? "1",
);

// ── Readline helpers ────────────────────────────────────────────────

/** @param {string} prompt @returns {Promise<string>} */
function ask(prompt) {
  const rl = createInterface({ input: process.stdin, output: process.stdout });
  return new Promise((resolve) => {
    rl.question(prompt, (answer) => {
      rl.close();
      resolve(answer.trim());
    });
  });
}

/**
 * Muestra un menú numerado y devuelve la opción elegida.
 * @param {string} title
 * @param {Array<{ label: string, value: string }>} options
 * @returns {Promise<string>}
 */
async function menu(title, options) {
  console.log(`\n${title}`);
  for (let i = 0; i < options.length; i++) {
    console.log(`  ${i + 1}) ${options[i].label}`);
  }
  while (true) {
    const raw = await ask(`\nElige (1-${options.length}): `);
    const idx = parseInt(raw, 10) - 1;
    if (idx >= 0 && idx < options.length) return options[idx].value;
    console.log("  ⚠ Opción no válida, intenta de nuevo.");
  }
}

// ── ISO week helper ─────────────────────────────────────────────────

function isoWeek(dateStr) {
  const d = new Date(dateStr + "T00:00:00Z");
  const day = d.getUTCDay() || 7;
  d.setUTCDate(d.getUTCDate() + 4 - day);
  const yearStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
  const weekNo = Math.ceil(
    ((d.getTime() - yearStart.getTime()) / 86400000 + 1) / 7,
  );
  return { year: d.getUTCFullYear(), week: weekNo };
}

// ── Interactive menu ────────────────────────────────────────────────

/**
 * Muestra el menú interactivo y devuelve los artículos candidatos.
 * @returns {Promise<Array<{ title: string, url: string, weekStart: string }>>}
 */
async function selectArticlesInteractive() {
  const currentYear = new Date().getUTCFullYear();

  const mode = await menu("📋 ¿Qué quieres escanear?", [
    { label: "Desde hoy hacia adelante (próximos artículos)", value: "forward" },
    { label: "Año completo", value: "year" },
    { label: "Un mes específico", value: "month" },
  ]);

  if (mode === "forward") {
    const countStr = await ask("¿Cuántos artículos? (por defecto 4): ");
    const count = parseInt(countStr, 10) || 4;
    console.log(`\n🔎 Buscando los próximos ${count} artículos desde hoy…`);
    return findStudyArticlesForward({ locale: LOCALE, count, userAgent: USER_AGENT });
  }

  // ── Elegir año ──────────────────────────────────────────────────
  const yearOptions = [];
  for (let y = currentYear + 1; y >= currentYear - 2; y--) {
    yearOptions.push({ label: `${y}`, value: `${y}` });
  }
  const yearStr = await menu("📅 Selecciona el año:", yearOptions);
  const year = parseInt(yearStr, 10);

  if (mode === "year") {
    console.log(`\n🔎 Buscando todos los artículos de ${year}…`);
    return findStudyArticlesByYear({ locale: LOCALE, year, userAgent: USER_AGENT });
  }

  // ── Elegir mes ──────────────────────────────────────────────────
  console.log(`\n   Descubriendo meses disponibles de ${year}…`);
  const availableMonths = await discoverMonthsFromLibrary(year);

  if (!availableMonths.length) {
    console.log("   ❌ No hay meses disponibles para este año.");
    return [];
  }

  const monthChoice = await menu(
    `📖 Meses disponibles de ${year}:`,
    availableMonths.map((m) => ({
      label: m.month.charAt(0).toUpperCase() + m.month.slice(1),
      value: m.month,
    })),
  );

  const chosen = availableMonths.find((m) => m.month === monthChoice);
  if (!chosen) return [];

  console.log(`\n🔎 Extrayendo artículos de ${chosen.month} ${year}…`);
  return extractArticlesFromMonthPage(chosen.url);
}

/**
 * Selección en modo CI (sin TTY), usando variables de entorno.
 * @returns {Promise<Array<{ title: string, url: string, weekStart: string }>>}
 */
async function selectArticlesCI() {
  const mode = process.env.SCAN_MODE ?? "forward";

  if (mode === "year") {
    const year = parseInt(process.env.SCAN_YEAR ?? `${new Date().getUTCFullYear()}`, 10);
    console.log(`🔎 [CI] Año completo ${year}…`);
    return findStudyArticlesByYear({ locale: LOCALE, year, userAgent: USER_AGENT });
  }

  if (mode === "month") {
    const year = parseInt(process.env.SCAN_YEAR ?? `${new Date().getUTCFullYear()}`, 10);
    const monthName = (process.env.SCAN_MONTH ?? "").toLowerCase();
    if (!monthName || !MONTH_NAMES_ES.includes(monthName)) {
      console.error(`❌ SCAN_MONTH no válido: "${monthName}". Usa: ${MONTH_NAMES_ES.join(", ")}`);
      process.exit(1);
    }
    console.log(`🔎 [CI] ${monthName} ${year}…`);
    const months = await discoverMonthsFromLibrary(year);
    const chosen = months.find((m) => m.month === monthName);
    if (!chosen) {
      console.error(`❌ Mes "${monthName}" no disponible para ${year}.`);
      process.exit(1);
    }
    return extractArticlesFromMonthPage(chosen.url);
  }

  // forward (default)
  const count = parseInt(process.env.SCAN_COUNT ?? "4", 10);
  console.log(`🔎 [CI] Próximos ${count} artículos desde hoy…`);
  return findStudyArticlesForward({ locale: LOCALE, count, userAgent: USER_AGENT });
}

// ── Main ────────────────────────────────────────────────────────────

async function main() {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    console.error(
      "❌ Falta GEMINI_API_KEY en .env (https://aistudio.google.com/apikey)",
    );
    process.exit(1);
  }

  // TTY → menú interactivo. CI → variables de entorno.
  const isInteractive = process.stdin.isTTY && !process.env.SCAN_MODE;
  const candidates = isInteractive
    ? await selectArticlesInteractive()
    : await selectArticlesCI();

  console.log(`\n   Encontrados ${candidates.length} artículos.`);
  if (!candidates.length) {
    console.log("   Nada que procesar.");
    return;
  }

  // Mostrar resumen y confirmar
  console.log("\n📋 Artículos a procesar:");
  for (const c of candidates) {
    console.log(`   · ${c.weekStart} — ${c.title}`);
  }

  if (isInteractive) {
    const confirm = await ask("\n¿Continuar con la simplificación? (S/n): ");
    if (confirm.toLowerCase() === "n") {
      console.log("   Cancelado.");
      return;
    }
  }

  /** @type {import('../src/types').ArticleManifestEntry[]} */
  const manifestEntries = [];

  for (const c of candidates) {
    const { year, week } = isoWeek(c.weekStart);
    const id = `${year}-${String(week).padStart(2, "0")}`;
    console.log(`\n📄 ${id} · ${c.title}`);

    const raw = await fetchArticle(c.url, {
      userAgent: USER_AGENT,
      fetchBibleVerbatim: FETCH_BIBLE_VERBATIM,
      locale: LOCALE,
    });
    console.log(
      `   · ${raw.paragraphs.length} párrafos · ${raw.images.length} imágenes${
        FETCH_BIBLE_VERBATIM ? " · citas bíblicas resueltas" : ""
      }`,
    );

    console.log("   · Simplificando con Gemini…");
    const simplified = await simplifyArticle({
      apiKey,
      model: MODEL,
      title: raw.title,
      paragraphs: raw.paragraphs,
    });

    console.log("   · Descargando imágenes…");
    const images = await downloadAndOptimizeImages({
      articleId: id,
      outRoot: ASSETS_DIR,
      images: raw.images,
      userAgent: USER_AGENT,
    });

    /** @type {import('../src/types').Article} */
    const article = {
      id,
      year,
      week,
      weekStart: c.weekStart,
      title: raw.title,
      studyNumber: raw.studyNumber,
      baseScripture: raw.baseScripture,
      mainIdea: simplified.mainIdea ?? raw.mainIdea,
      blocks: simplified.blocks,
      images,
      sourceUrl: c.url,
      generatedAt: new Date().toISOString(),
      generatedBy: MODEL,
    };

    const outPath = path.join(ARTICLES_DIR, `${id}.json`);
    await writeFile(outPath, JSON.stringify(article, null, 2), "utf8");
    console.log(`   ✓ ${path.relative(ROOT, outPath)}`);

    manifestEntries.push({
      id,
      year,
      week,
      weekStart: c.weekStart,
      title: raw.title,
      studyNumber: raw.studyNumber,
      sourceUrl: c.url,
      generatedAt: article.generatedAt,
    });
  }

  // Fusiona con el manifest existente (conservar artículos viejos si el scan
  // trae menos de los que había).
  /** @type {import('../src/types').ArticleManifest} */
  let existing = {
    generatedAt: new Date(0).toISOString(),
    locale: LOCALE,
    articles: [],
  };
  try {
    existing = JSON.parse(await readFile(MANIFEST_PATH, "utf8"));
  } catch {
    /* no existía */
  }

  const byId = new Map(existing.articles.map((a) => [a.id, a]));
  for (const e of manifestEntries) byId.set(e.id, e);

  /** @type {import('../src/types').ArticleManifest} */
  const manifest = {
    generatedAt: new Date().toISOString(),
    locale: LOCALE,
    articles: [...byId.values()].sort((a, b) =>
      b.weekStart.localeCompare(a.weekStart),
    ),
  };
  await writeFile(MANIFEST_PATH, JSON.stringify(manifest, null, 2), "utf8");
  console.log(
    `\n📚 Manifest actualizado: ${manifest.articles.length} artículos.`,
  );
}

main().catch((err) => {
  console.error("❌ Error:", err);
  process.exit(1);
});
