<script setup lang="ts">
import { onMounted } from "vue";
import AppHeader from "@/components/AppHeader.vue";
import { useTheme } from "@/composables/useTheme";
import { useFontSize } from "@/composables/useFontSize";

const { initTheme } = useTheme();
const { init: initFontSize } = useFontSize();

onMounted(() => {
  initTheme();
  initFontSize();
});
</script>

<template>
  <div class="min-h-dvh flex flex-col">
    <AppHeader class="no-print" />
    <main class="flex-1">
      <RouterView />
    </main>
  </div>
</template>
