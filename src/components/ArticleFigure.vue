<script setup lang="ts">
import { ref } from "vue";
import type { ArticleImage } from "@/types";
import { useImageModal } from "@/composables/useImageModal";

defineProps<{
  image: ArticleImage;
}>();

const { open } = useImageModal();
const loaded = ref(false);

/**
 * Resuelve la ruta de la imagen dentro de /src/data/articles/.
 * Usamos new URL(...) para que Vite procese el asset en build.
 */
function resolveSrc(src: string): string {
  return new URL(`../data/articles/${src}`, import.meta.url).href;
}
</script>

<template>
  <figure class="my-6">
    <!-- Skeleton placeholder -->
    <div
      v-if="!loaded"
      class="mx-auto rounded-md bg-slate-200 dark:bg-slate-700 animate-pulse"
      :style="{ width: '100%', maxWidth: `${image.width}px`, aspectRatio: `${image.width}/${image.height}` }"
    />
    <img
      :src="resolveSrc(image.src)"
      :alt="image.alt"
      :width="image.width"
      :height="image.height"
      loading="lazy"
      decoding="async"
      :class="['mx-auto rounded-md shadow-sm max-w-full h-auto cursor-zoom-in transition-transform hover:scale-[1.02]', { 'opacity-0 absolute': !loaded }]"
      @load="loaded = true"
      @click="open(resolveSrc(image.src), image.alt)"
    />
    <figcaption
      v-if="image.caption"
      class="mt-2 text-center text-sm text-slate-500 dark:text-slate-400"
    >
      {{ image.caption }}
    </figcaption>
  </figure>
</template>
