import { ref } from 'vue';

type FontSize = 'small' | 'normal' | 'large' | 'xlarge';

const STORAGE_KEY = 'wt-kids:font-size';
const SIZE_MAP: Record<FontSize, string> = {
  small: '0.9375rem',
  normal: '1.0625rem',
  large: '1.25rem',
  xlarge: '1.5rem',
};

const currentSize = ref<FontSize>('normal');

export function useFontSize() {
  function init() {
    const saved = localStorage.getItem(STORAGE_KEY) as FontSize | null;
    if (saved && saved in SIZE_MAP) {
      currentSize.value = saved;
    }
    apply();
  }

  function setSize(size: FontSize) {
    currentSize.value = size;
    localStorage.setItem(STORAGE_KEY, size);
    apply();
  }

  function cycle() {
    const sizes: FontSize[] = ['small', 'normal', 'large', 'xlarge'];
    const idx = sizes.indexOf(currentSize.value);
    setSize(sizes[(idx + 1) % sizes.length]);
  }

  function apply() {
    document.documentElement.style.setProperty(
      '--reading-font-size',
      SIZE_MAP[currentSize.value],
    );
  }

  return { currentSize, init, setSize, cycle, SIZE_MAP };
}
