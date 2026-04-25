<script setup lang="ts">
import { computed, onMounted, ref, watch } from "vue";
import { useArticlesStore } from "@/stores/articles";
import type { Article } from "@/types";
import QuestionBlock from "@/components/QuestionBlock.vue";
import ArticleFigure from "@/components/ArticleFigure.vue";
import ImageModal from "@/components/ImageModal.vue";
import { useImageModal } from "@/composables/useImageModal";

const props = defineProps<{ id: string }>();
const store = useArticlesStore();
const article = ref<Article | null>(null);
const { current: modalImage, close: closeModal } = useImageModal();

async function load(id: string) {
  article.value = await store.loadArticle(id);
}

onMounted(() => load(props.id));
watch(
  () => props.id,
  (id) => load(id),
);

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
  window.print();
}
</script>

<template>
  <article v-if="article" class="mx-auto max-w-article px-4 py-8">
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

      <div class="mt-6 flex flex-wrap gap-2 no-print">
        <button type="button" class="btn-primary" @click="print">
          🖨️ Imprimir
        </button>
        <a
          :href="article.sourceUrl"
          target="_blank"
          rel="noopener noreferrer"
          class="btn-ghost"
        >
          Ver artículo original
        </a>
      </div>
    </header>

    <ArticleFigure v-for="img in headerImages" :key="img.src" :image="img" />

    <div class="space-y-10">
      <template v-for="block in article.blocks" :key="block.number">
        <QuestionBlock :block="block" />
        <ArticleFigure
          v-for="img in imagesByBlock.get(block.number) ?? []"
          :key="img.src"
          :image="img"
        />
      </template>
    </div>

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
