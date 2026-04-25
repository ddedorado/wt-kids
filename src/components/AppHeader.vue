<script setup lang="ts">
import { RouterLink } from "vue-router";
import ThemeToggle from "@/components/ThemeToggle.vue";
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
      <nav class="ml-auto flex items-center gap-2">
        <RouterLink
          to="/"
          class="btn-ghost"
          active-class="bg-wol-blue-light dark:bg-slate-800"
          exact-active-class="bg-wol-blue-light dark:bg-slate-800"
        >
          Artículos
        </RouterLink>
        <ThemeToggle />
      </nav>
    </div>
  </header>
</template>
