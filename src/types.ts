/**
 * Tipos del artículo simplificado.
 * La estructura refleja el formato oficial de La Atalaya de estudio:
 * título + texto base + idea principal + N bloques de pregunta/párrafo.
 */

export interface ArticleManifestEntry {
  /** Identificador único, p.ej. "2026-17" (año-semana ISO). */
  id: string;
  /** Año ISO. */
  year: number;
  /** Semana ISO (1-53). */
  week: number;
  /** Fecha de inicio de la semana de estudio (YYYY-MM-DD). */
  weekStart: string;
  /** Título del artículo. */
  title: string;
  /** Número de artículo en La Atalaya impresa, si lo hay. */
  studyNumber?: number;
  /** URL original en wol.jw.org. */
  sourceUrl: string;
  /** Timestamp ISO de cuándo se generó/simplificó. */
  generatedAt: string;
}

export interface ArticleManifest {
  generatedAt: string;
  locale: string;
  articles: ArticleManifestEntry[];
}

/** Referencia bíblica citada en el artículo, con texto literal del original. */
export interface BibleReference {
  /** Ej. "Mateo 5:3". */
  citation: string;
  /** Texto literal de la Biblia, tal como aparece en el original. Nunca reescrito por el LLM. */
  verbatimText: string;
}

/** Bloque de estudio: pregunta + párrafo simplificado + textos bíblicos. */
export interface StudyBlock {
  /** Número de párrafo/pregunta en el original (1..N). */
  number: number;
  /** Pregunta simplificada para un niño de 6-7 años. */
  question: string;
  /** Párrafo simplificado (frases cortas, vocabulario simple). */
  simplifiedParagraph: string;
  /** Textos bíblicos citados en este párrafo (literal). */
  bibleRefs: BibleReference[];
}

/** Imagen extraída del artículo, guardada localmente. */
export interface ArticleImage {
  /** Ruta relativa desde /src/data/articles/, p.ej. "assets/2026-17/img-1.webp". */
  src: string;
  alt: string;
  /** Pie de foto si existe en el original. */
  caption?: string;
  /** Ancho en píxeles de la imagen optimizada. */
  width: number;
  /** Alto en píxeles de la imagen optimizada. */
  height: number;
  /** Índice del bloque tras el cual aparece (si aplica). */
  afterBlock?: number;
}

/** Artículo simplificado completo. */
export interface Article {
  id: string;
  year: number;
  week: number;
  weekStart: string;
  title: string;
  studyNumber?: number;
  /** Texto bíblico base del artículo, literal. */
  baseScripture?: BibleReference;
  /** "Idea principal" o resumen del original, literal o ligeramente adaptado. */
  mainIdea?: string;
  /** Bloques de estudio (pregunta/respuesta). */
  blocks: StudyBlock[];
  /** Imágenes del artículo. */
  images: ArticleImage[];
  /** URL original. Se mantiene siempre visible como atribución. */
  sourceUrl: string;
  /** Timestamp ISO. */
  generatedAt: string;
  /** Modelo LLM que generó la simplificación. */
  generatedBy?: string;
}
