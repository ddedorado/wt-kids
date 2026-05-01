<script setup lang="ts">
import { RouterLink } from "vue-router";
import ThemeToggle from "@/components/ThemeToggle.vue";
import { useFontSize } from "@/composables/useFontSize";
import { useOfflineStatus } from "@/composables/useOfflineStatus";

const { currentSize, cycle } = useFontSize();
const { isOfflineReady } = useOfflineStatus();

const sizeLabel: Record<string, string> = {
  small: 'A⁻',
  normal: 'A',
  large: 'A⁺',
  xlarge: 'A⁺⁺',
};
</script>

<template>
  <header
    class="app-header sticky top-0 z-20 border-b border-slate-200 dark:border-slate-700 bg-white/90 dark:bg-slate-900/90 backdrop-blur"
  >
    <div class="mx-auto max-w-6xl px-4 h-14 flex items-center gap-4">
      <RouterLink
        to="/"
        class="flex items-center gap-2 font-semibold text-wol-blue dark:text-sky-300"
      >
        <span aria-hidden="true">📖</span>
        <span>WT Kids</span>
      </RouterLink>

      <!-- Offline badge -->
      <span
        v-if="isOfflineReady"
        class="hidden sm:inline-flex items-center gap-1 text-xs text-emerald-600 dark:text-emerald-400"
        title="Disponible sin conexión"
      >
        <span class="inline-block w-2 h-2 rounded-full bg-emerald-500" />
        Offline
      </span>

      <nav class="ml-auto flex items-center gap-2">
        <RouterLink
          to="/"
          class="btn-ghost"
          active-class="bg-wol-blue-light dark:bg-slate-800"
          exact-active-class="bg-wol-blue-light dark:bg-slate-800"
        >
          Artículos
        </RouterLink>
        <!-- Font size toggle -->
        <button
          type="button"
          class="btn-ghost font-mono text-sm"
          title="Cambiar tamaño de texto"
          @click="cycle"
        >
          {{ sizeLabel[currentSize] }}
        </button>
        <ThemeToggle />
      </nav>
    </div>
  </header>
</template>
