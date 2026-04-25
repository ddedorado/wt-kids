<script setup lang="ts">
import { onMounted, computed } from "vue";
import { useArticlesStore } from "@/stores/articles";
import ArticleList from "@/components/ArticleList.vue";

const store = useArticlesStore();

onMounted(() => store.loadManifest());

const hasArticles = computed(() => store.sortedArticles.length > 0);
</script>

<template>
  <div class="mx-auto max-w-3xl px-4 py-8">
    <div class="mb-6">
      <h1 class="text-2xl font-semibold text-wol-blue dark:text-sky-300">
        Artículos de estudio
      </h1>
      <p class="mt-1 text-sm text-slate-600 dark:text-slate-400">
        Versión simplificada para niños. Uso personal.
      </p>
    </div>

    <div v-if="store.loading" class="text-slate-500">Cargando…</div>
    <div v-else-if="store.error" class="text-red-600">
      {{ store.error }}
    </div>
    <div
      v-else-if="!hasArticles"
      class="rounded-md border border-dashed border-slate-300 dark:border-slate-700 p-8 text-center"
    >
      <p class="text-slate-600 dark:text-slate-400">
        Aún no hay artículos. Ejecuta
        <code class="px-1 rounded bg-slate-100 dark:bg-slate-800"
          >pnpm scan</code
        >
        para generarlos.
      </p>
    </div>

    <div
      v-else
      class="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 overflow-hidden"
    >
      <ArticleList :articles="store.sortedArticles" />
    </div>
  </div>
</template>
