import { ref } from 'vue';

const current = ref<{ src: string; alt: string } | null>(null);

export function useImageModal() {
  function open(src: string, alt: string) {
    current.value = { src, alt };
  }

  function close() {
    current.value = null;
  }

  return { current, open, close };
}
