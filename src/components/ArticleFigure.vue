<script setup lang="ts">
import type { ArticleImage } from "@/types";
import { useImageModal } from "@/composables/useImageModal";

defineProps<{
  image: ArticleImage;
}>();

const { open } = useImageModal();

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
    <img
      :src="resolveSrc(image.src)"
      :alt="image.alt"
      :width="image.width"
      :height="image.height"
      loading="lazy"
      decoding="async"
      class="mx-auto rounded-md shadow-sm max-w-full h-auto cursor-zoom-in transition-transform hover:scale-[1.02]"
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
