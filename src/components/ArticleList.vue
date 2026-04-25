<script setup lang="ts">
import { RouterLink } from "vue-router";
import type { ArticleManifestEntry } from "@/types";

defineProps<{
  articles: ArticleManifestEntry[];
}>();

function formatWeek(entry: ArticleManifestEntry) {
  return `Semana del ${new Date(entry.weekStart).toLocaleDateString("es-ES", {
    day: "2-digit",
    month: "long",
    year: "numeric",
  })}`;
}
</script>

<template>
  <ul class="divide-y divide-slate-200 dark:divide-slate-700">
    <li v-for="a in articles" :key="a.id">
      <RouterLink
        :to="{ name: 'article', params: { id: a.id } }"
        class="block px-4 py-3 hover:bg-wol-blue-light dark:hover:bg-slate-800 transition-colors"
      >
        <p
          class="text-xs uppercase tracking-wide text-slate-500 dark:text-slate-400"
        >
          {{ formatWeek(a) }}
        </p>
        <p class="mt-1 font-medium text-wol-blue dark:text-sky-300">
          {{ a.title }}
        </p>
        <p
          v-if="a.studyNumber"
          class="text-xs text-slate-500 dark:text-slate-400 mt-0.5"
        >
          Artículo de estudio {{ a.studyNumber }}
        </p>
      </RouterLink>
    </li>
  </ul>
</template>
