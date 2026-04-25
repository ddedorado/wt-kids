// @ts-check
/**
 * Simplificación del artículo con Google Gemini.
 *
 * Entrada: artículo crudo (título, párrafos, preguntas, referencias).
 * Salida: bloques simplificados { number, question, simplifiedParagraph, bibleRefs }.
 *
 * Estrategia para no alucinar textos bíblicos:
 *  - El LLM NO genera citas nuevas. Recibe las referencias (citation)
 *    presentes en el original y se le pide que las conserve exactamente.
 *  - Los textos verbatim de los versículos se rellenan fuera del LLM
 *    (aquí quedan vacíos; el consumidor puede enriquecerlos con otra fuente).
 */

import { GoogleGenerativeAI } from "@google/generative-ai";

const SYSTEM_PROMPT = `
Eres un ayudante que simplifica artículos de estudio de La Atalaya (wol.jw.org)
para un niño de 6 o 7 años que habla español de España.

Reglas OBLIGATORIAS:
1. Usa frases muy cortas (máximo 15 palabras) y palabras sencillas.
2. Mantén el mensaje principal, las ideas centrales y el tono respetuoso.
3. NO inventes citas bíblicas ni añadas versículos nuevos.
4. NO cambies el significado doctrinal del texto original.
5. Formula una pregunta clara y concreta por párrafo, adecuada para un niño.
6. Explica las palabras difíciles con una aposición breve entre comas.
7. Responde SIEMPRE en JSON válido con el esquema indicado.
`;

/**
 * @param {object} params
 * @param {string} params.apiKey
 * @param {string} params.model
 * @param {string} params.title
 * @param {Array<{ number: number, question?: string, text: string, refs: Array<{citation: string, verbatimText: string}> }>} params.paragraphs
 * @returns {Promise<{ mainIdea?: string, blocks: Array<{ number: number, question: string, simplifiedParagraph: string, bibleRefs: Array<{citation: string, verbatimText: string}> }> }>}
 */
export async function simplifyArticle({ apiKey, model, title, paragraphs }) {
  const genAI = new GoogleGenerativeAI(apiKey);
  const client = genAI.getGenerativeModel({
    model,
    systemInstruction: SYSTEM_PROMPT,
    generationConfig: {
      responseMimeType: "application/json",
      temperature: 0.4,
    },
  });

  const CHUNK_SIZE = Number(process.env.GEMINI_CHUNK_SIZE ?? 5);
  const DELAY_BETWEEN_CHUNKS_MS = Number(
    process.env.GEMINI_CHUNK_DELAY_MS ?? 4500,
  );

  /** @type {Array<{ number: number, question: string, simplifiedParagraph: string, bibleRefs: Array<{citation: string, verbatimText: string}> }>} */
  const allBlocks = [];
  /** @type {string | undefined} */
  let mainIdea;

  const chunks = chunkArray(paragraphs, CHUNK_SIZE);
  for (let i = 0; i < chunks.length; i++) {
    const isFirst = i === 0;
    const chunk = chunks[i];
    console.log(
      `     · chunk ${i + 1}/${chunks.length} (párrafos ${chunk[0].number}-${chunk[chunk.length - 1].number})`,
    );

    const userPayload = {
      title,
      // En el primer chunk pedimos también mainIdea; en los siguientes, no.
      wantMainIdea: isFirst,
      paragraphs: chunk.map((p) => ({
        number: p.number,
        originalQuestion: p.question ?? null,
        originalText: p.text,
        references: p.refs.map((r) => r.citation),
      })),
      outputSchema: {
        ...(isFirst
          ? { mainIdea: "string — resumen de 1 o 2 frases simples" }
          : {}),
        blocks: [
          {
            number: "integer — debe coincidir con el original",
            question: "string — pregunta simple para niño",
            simplifiedParagraph: "string — párrafo reescrito simple",
            bibleRefs: [
              {
                citation: "string — copiada tal cual del original",
                verbatimText: "",
              },
            ],
          },
        ],
      },
    };

    const res = await generateWithRetry(client, [
      {
        text: `Simplifica estos párrafos. Devuelve SOLO JSON.\n\n${JSON.stringify(userPayload)}`,
      },
    ]);
    const txt = res.response.text();
    /** @type {any} */
    let parsed;
    try {
      parsed = JSON.parse(txt);
    } catch (err) {
      throw new Error(
        `Respuesta del LLM no es JSON válido: ${err instanceof Error ? err.message : err}\n${txt.slice(0, 400)}`,
      );
    }

    if (isFirst && typeof parsed.mainIdea === "string") {
      mainIdea = parsed.mainIdea;
    }

    // Normaliza bibleRefs contra las del chunk (no del artículo entero).
    const originalRefsByBlock = new Map(chunk.map((p) => [p.number, p.refs]));
    const blocks = Array.isArray(parsed.blocks) ? parsed.blocks : [];
    for (const b of blocks) {
      const number = Number(b.number);
      const originals = originalRefsByBlock.get(number) ?? [];
      const allowed = new Set(originals.map((r) => r.citation));
      const refs = (Array.isArray(b.bibleRefs) ? b.bibleRefs : [])
        .filter((r) => allowed.has(r.citation))
        .map((r) => {
          const original = originals.find((o) => o.citation === r.citation);
          return {
            citation: r.citation,
            verbatimText: original?.verbatimText ?? "",
          };
        });
      allBlocks.push({
        number,
        question: String(b.question ?? "").trim(),
        simplifiedParagraph: String(b.simplifiedParagraph ?? "").trim(),
        bibleRefs: refs,
      });
    }

    // Pausa entre chunks para respetar RPM del free tier (15 rpm ≈ 4 s/req).
    if (i < chunks.length - 1 && DELAY_BETWEEN_CHUNKS_MS > 0) {
      await new Promise((r) => setTimeout(r, DELAY_BETWEEN_CHUNKS_MS));
    }
  }

  // Orden final y dedupe por número (por si el LLM repite alguno).
  const byNumber = new Map();
  for (const b of allBlocks) byNumber.set(b.number, b);
  const normalizedBlocks = [...byNumber.values()].sort(
    (a, b) => a.number - b.number,
  );

  return { mainIdea, blocks: normalizedBlocks };
}

/**
 * @template T
 * @param {T[]} arr
 * @param {number} size
 * @returns {T[][]}
 */
function chunkArray(arr, size) {
  const out = [];
  for (let i = 0; i < arr.length; i += size) out.push(arr.slice(i, i + size));
  return out;
}

/**
 * Llama a generateContent con reintentos cuando Gemini responde 429 o 5xx.
 * Respeta retryDelay de la API si lo proporciona.
 * @param {import('@google/generative-ai').GenerativeModel} client
 * @param {Array<{text: string}>} parts
 */
async function generateWithRetry(client, parts) {
  const maxAttempts = 5;
  let attempt = 0;
  let lastErr;
  while (attempt < maxAttempts) {
    attempt++;
    try {
      return await client.generateContent(parts);
    } catch (err) {
      lastErr = err;
      const status = err?.status ?? 0;
      if (status !== 429 && status < 500) throw err;
      // Extraer retryDelay si viene en la respuesta.
      const retryInfo = (err?.errorDetails ?? []).find((d) =>
        d?.["@type"]?.endsWith("RetryInfo"),
      );
      const retryDelay = parseRetryDelay(retryInfo?.retryDelay);
      const wait = retryDelay ?? Math.min(60_000, 2 ** attempt * 1000);
      console.warn(
        `     ↻ Gemini ${status}; reintento ${attempt}/${maxAttempts} en ${Math.round(
          wait / 1000,
        )}s…`,
      );
      await new Promise((r) => setTimeout(r, wait));
    }
  }
  throw lastErr;
}

/** "38s" → 38000. */
function parseRetryDelay(s) {
  if (!s || typeof s !== "string") return null;
  const m = s.match(/^(\d+(?:\.\d+)?)s$/);
  if (!m) return null;
  return Math.ceil(parseFloat(m[1]) * 1000) + 500;
}
