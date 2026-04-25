<script setup lang="ts">
import { useTheme } from "@/composables/useTheme";

const { mode, setMode } = useTheme();

function cycle() {
  const next =
    mode.value === "light"
      ? "dark"
      : mode.value === "dark"
        ? "system"
        : "light";
  setMode(next);
}

const label = () =>
  ({ light: "Claro", dark: "Oscuro", system: "Sistema" })[mode.value];
</script>

<template>
  <button
    type="button"
    class="btn-ghost"
    :title="`Tema: ${label()}`"
    :aria-label="`Cambiar tema (actual: ${label()})`"
    @click="cycle"
  >
    <span aria-hidden="true">
      {{ mode === "light" ? "☀️" : mode === "dark" ? "🌙" : "🖥️" }}
    </span>
    <span class="hidden sm:inline">{{ label() }}</span>
  </button>
</template>
