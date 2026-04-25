<script setup lang="ts">
import { onMounted, onUnmounted } from "vue";

defineProps<{ src: string; alt: string }>();
const emit = defineEmits<{ close: [] }>();

function onKey(e: KeyboardEvent) {
  if (e.key === "Escape") emit("close");
}

onMounted(() => {
  document.addEventListener("keydown", onKey);
  document.body.style.overflow = "hidden";
});

onUnmounted(() => {
  document.removeEventListener("keydown", onKey);
  document.body.style.overflow = "";
});
</script>

<template>
  <Teleport to="body">
    <div class="image-modal-overlay" @click.self="$emit('close')">
      <button
        class="image-modal-close"
        @click="$emit('close')"
        aria-label="Cerrar"
      >
        ✕
      </button>
      <img :src="src" :alt="alt" class="image-modal-img" />
    </div>
  </Teleport>
</template>
