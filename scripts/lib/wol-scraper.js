// @ts-check
/**
 * Cliente mínimo para wol.jw.org.
 *
 * Estrategia:
 *  - La URL "semana actual" redirige según fecha:
 *    https://wol.jw.org/{locale}/wol/meetings/r4/lp-s (r4 = español)
 *    (se sigue la redirección para conocer la semana real).
 *  - La página de reunión contiene enlaces al artículo de estudio de La Atalaya
 *    bajo el "Programa de la reunión de fin de semana".
 *
 * Respeto al servidor:
 *  - User-Agent identificable.
 *  - Entre peticiones, un pequeño delay.
 *  - Cachea en disco para no repetir requests en la misma ejecución.
 */

import * as cheerio from "cheerio";
import { setTimeout as sleep } from "node:timers/promises";

const BASE = "https://wol.jw.org";
const LOCALE_MAP = { es: { path: "es", rsconf: "r4", lib: "lp-s" } };

/**
 * @param {string} url
 * @param {{ userAgent: string }} opts
 * @returns {Promise<{ html: string, finalUrl: string }>}
 */
async function fetchHtml(url, opts) {
  const res = await fetch(url, {
    headers: {
      "User-Agent": opts.userAgent,
      "Accept-Language": "es-ES,es;q=0.9",
      Accept: "text/html,application/xhtml+xml",
    },
    redirect: "follow",
  });
  if (!res.ok) throw new Error(`HTTP ${res.status} al pedir ${url}`);
  return { html: await res.text(), finalUrl: res.url };
}

/**
 * @param {string} url
 * @param {{ userAgent: string }} opts
 * @returns {Promise<ArrayBuffer>}
 */
export async function fetchBinary(url, opts) {
  const res = await fetch(url, {
    headers: { "User-Agent": opts.userAgent },
    redirect: "follow",
  });
  if (!res.ok) throw new Error(`HTTP ${res.status} al pedir ${url}`);
  return await res.arrayBuffer();
}

/**
 * Encuentra artículos de estudio disponibles desde la fecha actual hacia
 * adelante, usando la biblioteca de La Atalaya (edición de estudio).
 *
 * Estrategia:
 *  1. Obtiene la lista de meses disponibles del año indicado (y el siguiente).
 *  2. Para cada mes, extrae los artículos de estudio con sus fechas.
 *  3. Filtra: solo artículos cuya semana de estudio >= semana actual.
 *  4. Limita a `count` resultados.
 *
 * URL base:
 *   https://wol.jw.org/es/wol/library/r4/lp-s/biblioteca/la-atalaya/la-atalaya-{year}/edición-de-estudio/{mes}
 *
 * @param {object} opts
 * @param {'es'} opts.locale
 * @param {number} opts.count  Máximo de artículos a devolver.
 * @param {string} opts.userAgent
 * @returns {Promise<Array<{ title: string, url: string, weekStart: string }>>}
 */
export async function findStudyArticlesForward({ locale, count, userAgent }) {
  const lang = LOCALE_MAP[locale];
  if (!lang) throw new Error(`Locale no soportado: ${locale}`);

  const today = new Date();
  const todayStr = `${today.getUTCFullYear()}-${String(today.getUTCMonth() + 1).padStart(2, "0")}-${String(today.getUTCDate()).padStart(2, "0")}`;
  const currentYear = today.getUTCFullYear();

  /** @type {Array<{ title: string, url: string, weekStart: string }>} */
  const found = [];

  // Escanear año actual y siguiente (las revistas se publican con anticipación)
  for (const year of [currentYear, currentYear + 1]) {
    if (found.length >= count) break;

    console.log(`   📅 Año ${year}: descubriendo meses disponibles…`);
    const monthUrls = await discoverMonthsFromLibrary(year, lang, userAgent);

    if (!monthUrls.length) {
      console.log(`      Sin meses disponibles para ${year}.`);
      continue;
    }
    console.log(`      ${monthUrls.length} meses: ${monthUrls.map((m) => m.month).join(", ")}`);

    for (const { month, url: monthUrl } of monthUrls) {
      if (found.length >= count) break;

      console.log(`   📖 ${month}…`);
      const articles = await extractArticlesFromMonthPage(monthUrl, lang, userAgent);

      for (const art of articles) {
        if (found.length >= count) break;
        // Solo artículos cuya semana de estudio es >= hoy
        if (art.weekStart >= todayStr) {
          found.push(art);
          console.log(`      ✓ ${art.weekStart} · ${art.title}`);
        }
      }

      await sleep(400);
    }
  }

  return found;
}

/**
 * Encuentra TODOS los artículos de estudio para un año dado, usando la
 * biblioteca de La Atalaya.
 *
 * @param {object} opts
 * @param {'es'} opts.locale
 * @param {number} opts.year
 * @param {string} opts.userAgent
 * @returns {Promise<Array<{ title: string, url: string, weekStart: string }>>}
 */
export async function findStudyArticlesByYear({ locale, year, userAgent }) {
  const lang = LOCALE_MAP[locale];
  if (!lang) throw new Error(`Locale no soportado: ${locale}`);

  /** @type {Array<{ title: string, url: string, weekStart: string }>} */
  const found = [];

  console.log(`   📅 Año ${year}: descubriendo meses disponibles…`);
  const monthUrls = await discoverMonthsFromLibrary(year, lang, userAgent);

  if (!monthUrls.length) {
    console.log(`      Sin meses disponibles para ${year}.`);
    return found;
  }
  console.log(`      ${monthUrls.length} meses: ${monthUrls.map((m) => m.month).join(", ")}`);

  for (const { month, url: monthUrl } of monthUrls) {
    console.log(`   📖 ${month}…`);
    const articles = await extractArticlesFromMonthPage(monthUrl, lang, userAgent);

    for (const art of articles) {
      found.push(art);
      console.log(`      ✓ ${art.weekStart} · ${art.title}`);
    }

    await sleep(400);
  }

  return found;
}

// ── Library helpers ─────────────────────────────────────────────────

const MONTH_NAMES_ES = [
  "enero", "febrero", "marzo", "abril", "mayo", "junio",
  "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre",
];

export { MONTH_NAMES_ES };

/**
 * Descubre los meses disponibles de la edición de estudio para un año.
 * @param {number} year
 * @param {{ path: string, rsconf: string, lib: string }} [lang]
 * @param {string} [userAgent]
 * @returns {Promise<Array<{ month: string, url: string }>>}
 */
export async function discoverMonthsFromLibrary(year, lang, userAgent) {
  if (!lang) lang = LOCALE_MAP["es"];
  if (!userAgent) userAgent = "wt-kids-personal/0.1 (uso personal)";
  const indexUrl = `${BASE}/${lang.path}/wol/library/${lang.rsconf}/${lang.lib}/biblioteca/la-atalaya/la-atalaya-${year}/edici%C3%B3n-de-estudio`;

  try {
    const { html } = await fetchHtml(indexUrl, { userAgent });
    const $ = cheerio.load(html);

    /** @type {Array<{ month: string, url: string }>} */
    const months = [];

    $('a[href*="edici"]').each((_i, el) => {
      const href = $(el).attr("href") ?? "";
      const text = $(el).text().toLowerCase().trim();

      // Solo enlaces que terminan en un nombre de mes
      const monthMatch = MONTH_NAMES_ES.find(
        (m) => text.startsWith(m) || href.endsWith(`/${encodeURIComponent(m)}`) || href.endsWith(`/${m}`),
      );
      if (monthMatch && href) {
        const fullUrl = new URL(href, BASE).toString();
        if (!months.some((x) => x.month === monthMatch)) {
          months.push({ month: monthMatch, url: fullUrl });
        }
      }
    });

    // Ordenar por índice de mes
    months.sort(
      (a, b) => MONTH_NAMES_ES.indexOf(a.month) - MONTH_NAMES_ES.indexOf(b.month),
    );

    return months;
  } catch (err) {
    console.warn(`      ⚠ No se pudo obtener índice de ${year}: ${err instanceof Error ? err.message : err}`);
    return [];
  }
}

/**
 * Extrae artículos de estudio de una página mensual de la biblioteca.
 * Los artículos de estudio tienen un patrón de fecha al inicio del enlace:
 *   "6-12 DE ABRIL DE 2026 Título del artículo"
 *   "27 DE ABRIL-3 DE MAYO DE 2026 Título"
 *
 * @param {string} monthUrl
 * @param {{ path: string, rsconf: string, lib: string }} lang
 * @param {string} userAgent
 * @returns {Promise<Array<{ title: string, url: string, weekStart: string }>>}
 */
export async function extractArticlesFromMonthPage(monthUrl, lang, userAgent) {
  if (!lang) lang = LOCALE_MAP["es"];
  if (!userAgent) userAgent = "wt-kids-personal/0.1 (uso personal)";
  const { html } = await fetchHtml(monthUrl, { userAgent });
  const $ = cheerio.load(html);

  /** @type {Array<{ title: string, url: string, weekStart: string }>} */
  const articles = [];

  // Patrón: "DD[-DD] DE MES [DE YYYY] [Título]" o "DD DE MES-DD DE MES DE YYYY [Título]"
  const datePattern = /^(\d{1,2})(?:\s*[-–]\s*\d{1,2})?\s+DE\s+([A-ZÁÉÍÓÚÑ]+)(?:\s*[-–]\s*\d{1,2}\s+DE\s+[A-ZÁÉÍÓÚÑ]+)?\s+DE\s+(\d{4})\s+(.+)$/i;

  $('a[href*="/wol/d/"]').each((_i, el) => {
    const $a = $(el);
    const href = $a.attr("href") ?? "";
    const text = $a.text().replace(/\s+/g, " ").trim();

    const m = text.match(datePattern);
    if (!m) return; // No es un artículo de estudio (Índice, Personaje bíblico, etc.)

    const day = parseInt(m[1], 10);
    const monthName = m[2].toLowerCase();
    const year = parseInt(m[3], 10);
    const title = m[4].trim();

    const monthIdx = MONTH_NAMES_ES.indexOf(monthName);
    if (monthIdx === -1) return;

    const weekStart = `${year}-${String(monthIdx + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
    const url = new URL(href, BASE).toString();

    articles.push({ title, url, weekStart });
  });

  // Ordenar por fecha de estudio
  articles.sort((a, b) => a.weekStart.localeCompare(b.weekStart));

  return articles;
}

/**
 * Extrae "13-19 de abril de 2026" → "2026-04-13" (aprox, primer día).
 * Si no se puede parsear, devuelve null.
 * @param {string} label
 * @returns {string | null}
 */
function parseWeekStart(label) {
  const months = {
    enero: 1,
    febrero: 2,
    marzo: 3,
    abril: 4,
    mayo: 5,
    junio: 6,
    julio: 7,
    agosto: 8,
    septiembre: 9,
    octubre: 10,
    noviembre: 11,
    diciembre: 12,
  };
  const m = label
    .toLowerCase()
    .match(/(\d{1,2})\D+(?:\d{1,2}\D+)?(?:de\s+)?([a-záéíóú]+)\D+(\d{4})/i);
  if (!m) return null;
  const day = parseInt(m[1], 10);
  const month = months[m[2]];
  const year = parseInt(m[3], 10);
  if (!month) return null;
  return `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

/**
 * Descarga y parsea un artículo concreto de wol.jw.org.
 *
 * Selectores (verificados contra varios artículos de La Atalaya de estudio):
 *  - Título: h1#p1 o primer h1 con class 'title'.
 *  - Número de artículo: texto "ARTÍCULO N" o elemento con class 'contextTtl'.
 *  - Texto base (themeScrp): <p class="themeScrp"> bajo el encabezado.
 *  - Idea principal: <p class="mainIdea"> (no siempre presente).
 *  - Preguntas: <p class="qu"> o <p class="su">  (questions / subheadings).
 *  - Párrafos numerados: <p data-pid="N"> (preferido) o <p id="pN">.
 *  - Citas bíblicas: <a class="b"> (clase 'b' = bible). 'xref' apunta a otras
 *    publicaciones, no a la Biblia, así que se excluye aquí.
 *  - Imágenes: <figure> con <img> y <figcaption>. data-img-size-lg si existe
 *    apunta a una versión mayor.
 *
 * @param {string} url
 * @param {{ userAgent: string, fetchBibleVerbatim?: boolean, locale?: 'es' }} opts
 * @returns {Promise<{
 *   title: string,
 *   studyNumber?: number,
 *   baseScripture?: { citation: string, verbatimText: string },
 *   mainIdea?: string,
 *   paragraphs: Array<{ number: number, question?: string, text: string, refs: Array<{citation: string, verbatimText: string}> }>,
 *   images: Array<{ absoluteUrl: string, alt: string, caption?: string, afterParagraph?: number }>,
 *   sourceUrl: string,
 * }>}
 */
export async function fetchArticle(url, opts) {
  const { html } = await fetchHtml(url, opts);
  const $ = cheerio.load(html);

  // --- Título --------------------------------------------------------------
  const title =
    $("h1.title, h1#p1, #article h1, header h1").first().text().trim() ||
    $("h1").first().text().trim();

  // --- Número de artículo ---------------------------------------------------
  const contextText = $(".contextTtl, .groupTOC, header").first().text();
  const studyNumberMatch = (contextText || $("body").text()).match(
    /ART[IÍ]CULO\s+(\d+)/i,
  );
  const studyNumber = studyNumberMatch
    ? parseInt(studyNumberMatch[1], 10)
    : undefined;

  // --- Texto base ----------------------------------------------------------
  /** @type {{citation: string, verbatimText: string} | undefined} */
  let baseScripture;
  const base = $("p.themeScrp, .themeScrp p, .themeScrp").first();
  if (base.length) {
    const anchor = base.find("a.b").first();
    const citation = anchor.text().trim() || null;
    const verbatimText = base
      .text()
      .replace(citation ?? "", "")
      .replace(/\(\s*[;,.\s]*\)/g, "") // paréntesis vacíos que quedan al quitar la cita
      .replace(/\s+/g, " ")
      .trim()
      .replace(/^[:\-—\s]+/, "")
      .replace(/\s+([.,;:])/g, "$1")
      .trim();
    if (citation) baseScripture = { citation, verbatimText };
  }

  // --- Idea principal ------------------------------------------------------
  const mainIdeaText = $("p.mainIdea, .mainIdea").first().text().trim();
  const mainIdea = mainIdeaText || undefined;

  // --- Preguntas y párrafos ------------------------------------------------
  // Estructura real observada:
  //   <p class="qu"        data-pid="36">1. a) ¿...? b) ¿...?</p>
  //   <p                   data-pid="7">¿HA DADO usted...</p>        ← párrafo 1
  //   <p class="qu"        data-pid="38">2. ¿...?</p>
  //   <p                   data-pid="9">2 Hay quienes...</p>          ← párrafo 2
  // El número del párrafo NO coincide con data-pid; viene al inicio del texto
  // ("2 ", "3 ", …). El primer párrafo a veces no lleva número al inicio.
  // Las preguntas empiezan por "N." o "N, M." (cuando una pregunta cubre varios
  // párrafos). Emparejamos cada pregunta con el siguiente <p> sin clase.

  /** @type {Array<{ number: number, question?: string, text: string, refs: Array<{citation: string, verbatimText: string}> }>} */
  const paragraphs = [];
  /** @type {string | undefined} */
  let pendingQuestion;

  const IGNORED_CLASSES = new Set([
    "contextTtl",
    "pubRefs",
    "themeScrp",
    "mainIdea",
    "su",
    "qu",
  ]);
  /** @param {cheerio.Cheerio<any>} $p */
  function isStructuralP($p) {
    const cls = ($p.attr("class") ?? "").split(/\s+/);
    return cls.some((c) => IGNORED_CLASSES.has(c));
  }

  $("p[data-pid]").each((_i, el) => {
    const $p = $(el);
    if ($p.hasClass("qu") || $p.hasClass("su")) {
      pendingQuestion = $p.text().replace(/\s+/g, " ").trim();
      return;
    }
    if (isStructuralP($p)) return; // contextTtl, pubRefs, themeScrp, mainIdea
    const text = $p.text().replace(/\s+/g, " ").trim();
    if (!text) return;

    // Número del párrafo: prefijo "N " al inicio del texto. El párrafo 1
    // no siempre lo lleva (aparece antes del primer h2). Un <p> sin prefijo
    // después del primer párrafo numerado es un pie de foto / recuadro →
    // lo anexamos al último párrafo real como material de apoyo.
    const mNum = text.match(/^(\d+)\s+(.*)$/s);
    if (mNum) {
      const number = parseInt(mNum[1], 10);
      const clean = mNum[2];
      /** @type {Array<{citation: string, verbatimText: string}>} */
      const refs = [];
      $p.find("a.b").each((_j, a) => {
        const citation = $(a).text().replace(/\s+/g, " ").trim();
        if (!citation) return;
        if (refs.some((r) => r.citation === citation)) return;
        refs.push({ citation, verbatimText: "" });
      });
      paragraphs.push({
        number,
        question: pendingQuestion,
        text: clean,
        refs,
      });
      pendingQuestion = undefined;
    } else if (paragraphs.length === 0) {
      // Primer párrafo del artículo, sin número prefijado.
      /** @type {Array<{citation: string, verbatimText: string}>} */
      const refs = [];
      $p.find("a.b").each((_j, a) => {
        const citation = $(a).text().replace(/\s+/g, " ").trim();
        if (!citation) return;
        if (refs.some((r) => r.citation === citation)) return;
        refs.push({ citation, verbatimText: "" });
      });
      paragraphs.push({
        number: 1,
        question: pendingQuestion,
        text,
        refs,
      });
      pendingQuestion = undefined;
    } else {
      // Pie de foto / recuadro: no es un párrafo numerado. Lo guardamos como
      // "extra" en el último párrafo real para que el LLM tenga contexto.
      const last = paragraphs[paragraphs.length - 1];
      last.text = `${last.text} [Recuadro: ${text}]`;
      $p.find("a.b").each((_j, a) => {
        const citation = $(a).text().replace(/\s+/g, " ").trim();
        if (!citation) return;
        if (last.refs.some((r) => r.citation === citation)) return;
        last.refs.push({ citation, verbatimText: "" });
      });
    }
  });

  // --- Imágenes ------------------------------------------------------------
  /** @type {Array<{ absoluteUrl: string, alt: string, caption?: string, afterParagraph?: number }>} */
  const images = [];
  $("figure, .fig, .article-figure").each((_i, el) => {
    const $fig = $(el);
    const img = $fig.find("img").first();
    const src =
      img.attr("data-img-size-lg") ||
      img.attr("src") ||
      img.attr("data-src") ||
      "";
    if (!src) return;
    const alt = (img.attr("alt") ?? "").trim();
    const caption = $fig.find("figcaption").text().trim() || undefined;
    // Intenta adivinar el párrafo al que sigue: id del <p> previo con data-pid.
    const prevP = $fig.prevAll("p[data-pid]").first();
    const pid = prevP.attr("data-pid") ?? "";
    const afterParagraph = parseInt(pid.replace(/[^\d]/g, ""), 10) || undefined;
    images.push({
      absoluteUrl: new URL(src, url).toString(),
      alt,
      caption,
      afterParagraph,
    });
  });

  // --- Enriquecimiento opcional de texto bíblico verbatim ------------------
  if (opts.fetchBibleVerbatim) {
    const locale = opts.locale ?? "es";
    /** @type {Map<string, string>} */
    const cache = new Map();
    async function resolve(citation) {
      if (cache.has(citation)) return cache.get(citation) ?? "";
      try {
        const text = await fetchBibleVerbatim(citation, {
          locale,
          userAgent: opts.userAgent,
        });
        cache.set(citation, text);
        await sleep(300);
        return text;
      } catch (err) {
        console.warn(
          `  ! No se pudo resolver cita "${citation}":`,
          err instanceof Error ? err.message : err,
        );
        cache.set(citation, "");
        return "";
      }
    }
    if (baseScripture && !baseScripture.verbatimText) {
      baseScripture.verbatimText = await resolve(baseScripture.citation);
    }
    for (const p of paragraphs) {
      for (const r of p.refs) {
        if (!r.verbatimText) r.verbatimText = await resolve(r.citation);
      }
    }
  }

  return {
    title,
    studyNumber,
    baseScripture,
    mainIdea,
    paragraphs,
    images,
    sourceUrl: url,
  };
}

/**
 * Resuelve el texto literal de una cita bíblica usando el endpoint de
 * "tooltip" de WOL:
 *   GET https://wol.jw.org/wol/l/{rsconf}/{lib}?q=<cita>
 * devuelve un JSON con `items[].content` (HTML). Extraemos el texto plano.
 *
 * @param {string} citation  Ej. "Mateo 5:3" o "Sal. 83:18"
 * @param {{ locale: 'es', userAgent: string }} opts
 * @returns {Promise<string>}
 */
export async function fetchBibleVerbatim(citation, opts) {
  const lang = LOCALE_MAP[opts.locale];
  if (!lang) throw new Error(`Locale no soportado: ${opts.locale}`);
  const q = encodeURIComponent(citation);
  const url = `${BASE}/wol/l/${lang.rsconf}/${lang.lib}?q=${q}`;
  const res = await fetch(url, {
    headers: {
      "User-Agent": opts.userAgent,
      Accept: "application/json, text/plain, */*",
      "Accept-Language": "es-ES,es;q=0.9",
      "X-Requested-With": "XMLHttpRequest",
    },
  });
  if (!res.ok) throw new Error(`HTTP ${res.status} al pedir ${url}`);
  const ct = res.headers.get("content-type") ?? "";
  /** @type {any} */
  let data;
  if (ct.includes("application/json")) {
    data = await res.json();
  } else {
    // Algunos entornos devuelven text/html; intentamos parsear como JSON igualmente.
    const txt = await res.text();
    try {
      data = JSON.parse(txt);
    } catch {
      return stripHtml(txt);
    }
  }
  const items = Array.isArray(data?.items) ? data.items : [];
  // La respuesta tiene estructura: items[].results[][].content
  const content = items
    .flatMap((it) => {
      if (Array.isArray(it?.results)) {
        return it.results.flat().map((r) => r?.content ?? "");
      }
      // Fallback: estructura plana items[].content
      return [it?.content ?? ""];
    })
    .join(" ");
  return stripHtml(content);
}

/**
 * Extrae texto limpio de un fragmento HTML (sin etiquetas, sin sigla de versículo
 * volada, espacios colapsados).
 * @param {string} html
 * @returns {string}
 */
function stripHtml(html) {
  const $$ = cheerio.load(`<div id="__w">${html}</div>`);
  // Elimina números de versículo volados si aparecen como <sup> o class='vl'.
  $$("sup, .vl, .vn").remove();
  return $$("#__w").text().replace(/\s+/g, " ").trim();
}
