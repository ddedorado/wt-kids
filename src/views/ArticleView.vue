<script setup lang="ts">
import { computed, onMounted, ref, watch } from "vue";
import { useRouter } from "vue-router";
import { useArticlesStore } from "@/stores/articles";
import type { Article } from "@/types";
import QuestionBlock from "@/components/QuestionBlock.vue";
import ArticleFigure from "@/components/ArticleFigure.vue";
import ImageModal from "@/components/ImageModal.vue";
import { useImageModal } from "@/composables/useImageModal";
import { printArticle, exportPdf } from "@/composables/usePrint";
import { useArticleState } from "@/composables/useArticleState";
import { shareArticle } from "@/composables/useShare";
import { useSwipe } from "@/composables/useSwipe";

const props = defineProps<{ id: string }>();
const store = useArticlesStore();
const router = useRouter();
const article = ref<Article | null>(null);
const articleEl = ref<HTMLElement | null>(null);
const { current: modalImage, close: closeModal } = useImageModal();
const { state: articleState, getBlock } = useArticleState();

async function load(id: string) {
  useArticleState(id); // init state for this article
  article.value = await store.loadArticle(id);
}

onMounted(() => {
  store.loadManifest();
  load(props.id);
});
watch(
  () => props.id,
  (id) => load(id),
);

// ── Navigation between articles ────────────────────────────────────
const adjacentArticles = computed(() => {
  const sorted = store.sortedArticles;
  const idx = sorted.findIndex((a) => a.id === props.id);
  return {
    prev: idx < sorted.length - 1 ? sorted[idx + 1] : null,
    next: idx > 0 ? sorted[idx - 1] : null,
  };
});

function goNext() {
  if (adjacentArticles.value.next) {
    router.push({ name: 'article', params: { id: adjacentArticles.value.next.id } });
  }
}

function goPrev() {
  if (adjacentArticles.value.prev) {
    router.push({ name: 'article', params: { id: adjacentArticles.value.prev.id } });
  }
}

// Swipe navigation
useSwipe(articleEl, {
  onSwipeLeft: goNext,
  onSwipeRight: goPrev,
});

// ── Progress ───────────────────────────────────────────────────────
const progress = computed(() => {
  if (!article.value) return { answered: 0, total: 0, percent: 0 };
  const total = article.value.blocks.length;
  const answered = Object.values(articleState.value.blocks)
    .filter((b) => b.answer.trim().length > 0).length;
  const percent = total > 0 ? Math.round((answered / total) * 100) : 0;
  return { answered, total, percent };
});

const imagesByBlock = computed(() => {
  const map = new Map<
    number,
    typeof article.value extends null ? never : Article["images"]
  >();
  if (!article.value) return map;
  for (const img of article.value.images) {
    if (img.afterBlock == null) continue;
    const list = map.get(img.afterBlock) ?? [];
    list.push(img);
    map.set(img.afterBlock, list);
  }
  return map;
});

const headerImages = computed(() =>
  article.value ? article.value.images.filter((i) => i.afterBlock == null) : [],
);

function print() {
  if (!article.value) return;
  const art = article.value;
  printArticle(art.title, () => buildPrintHtml(art));
}

function share() {
  if (!article.value) return;
  shareArticle(article.value.title, window.location.href);
}

function savePdf() {
  if (!article.value) return;
  const art = article.value;
  exportPdf(art.title, () => buildPrintHtml(art));
}

function buildPrintHtml(art: Article): string {
  const blocks = art.blocks
    .map(
      (b) => `
    <section style="break-inside:avoid;margin-bottom:6mm;">
      <h3 style="color:#0b5ea8;font-size:13pt;margin:0 0 2mm 0;">
        <span style="display:inline-flex;align-items:center;justify-content:center;width:7mm;height:7mm;border-radius:50%;background:#0b5ea8;color:#fff;font-size:10pt;margin-right:2mm;">${b.number}</span>
        ${b.question}
      </h3>
      <div style="min-height:22mm;border-bottom:1px solid #cbd5e1;margin:2mm 0 3mm;"></div>
      <p style="font-size:11pt;line-height:1.5;">${b.simplifiedParagraph}</p>
      ${b.bibleRefs.length ? `<ul style="margin-top:2mm;padding-left:4mm;border-left:2px solid rgba(11,94,168,0.4);font-style:italic;">${b.bibleRefs.map((r) => `<li><strong style="font-style:normal;color:#0b5ea8;">${r.citation}:</strong> ${r.verbatimText}</li>`).join('')}</ul>` : ''}
    </section>`,
    )
    .join('');

  return `<!DOCTYPE html><html><head><meta charset="UTF-8"/><style>
    @page{size:A4;margin:15mm 14mm;}
    body{font-family:Georgia,"Times New Roman",serif;font-size:11pt;line-height:1.5;color:#000;margin:0;padding:0;}
    h1{font-size:20pt;color:#0b5ea8;margin-bottom:3mm;}
    *{-webkit-print-color-adjust:exact!important;print-color-adjust:exact!important;}
  </style></head><body>
    <h1>${art.title}</h1>
    ${art.baseScripture ? `<p style="font-style:italic;"><strong>${art.baseScripture.citation}:</strong> ${art.baseScripture.verbatimText}</p>` : ''}
    ${art.mainIdea ? `<p style="border-left:3px solid #0b5ea8;padding-left:3mm;">${art.mainIdea}</p>` : ''}
    ${blocks}
    <p style="margin-top:8mm;font-size:9pt;color:#666;">Artículo original: ${art.sourceUrl} · Watch Tower Bible and Tract Society. Versión simplificada de uso personal.</p>
  </body></html>`;
}
</script>

<template>
  <article v-if="article" ref="articleEl" class="mx-auto max-w-article px-4 py-8">
    <header class="mb-6">
      <p
        class="text-xs uppercase tracking-wide text-slate-500 dark:text-slate-400"
      >
        {{
          new Date(article.weekStart).toLocaleDateString("es-ES", {
            dateStyle: "long",
          })
        }}
      </p>
      <h1 class="mt-2 text-3xl font-semibold text-wol-blue dark:text-sky-300">
        {{ article.title }}
      </h1>
      <p
        v-if="article.baseScripture"
        class="mt-3 reading italic text-slate-700 dark:text-slate-300"
      >
        <span class="not-italic font-semibold"
          >{{ article.baseScripture.citation }}:</span
        >
        {{ article.baseScripture.verbatimText }}
      </p>
      <p
        v-if="article.mainIdea"
        class="mt-4 reading border-l-4 border-wol-blue pl-4 text-slate-800 dark:text-slate-200"
      >
        {{ article.mainIdea }}
      </p>

      <!-- Progress bar -->
      <div v-if="progress.total > 0" class="mt-4 no-print">
        <div class="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400 mb-1">
          <span>Progreso: {{ progress.answered }}/{{ progress.total }} respondidas</span>
          <span>{{ progress.percent }}%</span>
        </div>
        <div class="h-2 rounded-full bg-slate-200 dark:bg-slate-700 overflow-hidden">
          <div
            class="h-full rounded-full bg-wol-blue transition-all duration-300"
            :style="{ width: `${progress.percent}%` }"
          />
        </div>
      </div>

      <div class="mt-6 flex flex-wrap gap-2 no-print">
        <button type="button" class="btn-primary" @click="print">
          🖨️ Imprimir
        </button>
        <button type="button" class="btn-ghost" @click="savePdf">
          📄 PDF
        </button>
        <button type="button" class="btn-ghost" @click="share">
          📤 Compartir
        </button>
        <a
          :href="article.sourceUrl"
          target="_blank"
          rel="noopener noreferrer"
          class="btn-ghost"
        >
          Ver original
        </a>
      </div>
    </header>

    <ArticleFigure v-for="img in headerImages" :key="img.src" :image="img" />

    <div class="space-y-10">
      <template v-for="block in article.blocks" :key="block.number">
        <QuestionBlock :block="block" :article-id="id" />
        <ArticleFigure
          v-for="img in imagesByBlock.get(block.number) ?? []"
          :key="img.src"
          :image="img"
        />
      </template>
    </div>

    <!-- Navigation between articles -->
    <nav class="mt-12 flex items-center justify-between gap-4 no-print">
      <button
        v-if="adjacentArticles.prev"
        type="button"
        class="btn-ghost text-sm"
        @click="goPrev"
      >
        ← Anterior
      </button>
      <span v-else />
      <button
        v-if="adjacentArticles.next"
        type="button"
        class="btn-ghost text-sm"
        @click="goNext"
      >
        Siguiente →
      </button>
    </nav>

    <footer
      class="mt-12 pt-6 border-t border-slate-200 dark:border-slate-700 text-sm text-slate-500 no-print"
    >
      <p>
        Versión simplificada para niños. Artículo original publicado por Watch
        Tower Bible and Tract Society en
        <a
          :href="article.sourceUrl"
          class="underline"
          target="_blank"
          rel="noopener noreferrer"
        >
          wol.jw.org </a
        >. Uso estrictamente personal.
      </p>
    </footer>
    <p class="print-only attribution">
      Artículo original: {{ article.sourceUrl }} · Watch Tower Bible and Tract
      Society. Versión simplificada de uso personal.
    </p>
  </article>

  <div v-else-if="store.loading" class="p-8 text-slate-500">Cargando…</div>
  <div v-else-if="store.error" class="p-8 text-red-600">{{ store.error }}</div>

  <Transition name="fade">
    <ImageModal
      v-if="modalImage"
      :src="modalImage.src"
      :alt="modalImage.alt"
      @close="closeModal"
    />
  </Transition>
</template>
