import { ref, watchEffect } from 'vue';

type ThemeMode = 'light' | 'dark' | 'system';

const STORAGE_KEY = 'wt-kids:theme';
const mode = ref<ThemeMode>('system');

function applyMode(next: ThemeMode) {
  const prefersDark =
    next === 'dark' ||
    (next === 'system' &&
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-color-scheme: dark)').matches);
  document.documentElement.classList.toggle('dark', prefersDark);
}

export function useTheme() {
  function initTheme() {
    const saved = localStorage.getItem(STORAGE_KEY) as ThemeMode | null;
    mode.value = saved ?? 'system';
    applyMode(mode.value);

    // Reaccionar a cambios del sistema cuando el modo es "system".
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    mq.addEventListener('change', () => {
      if (mode.value === 'system') applyMode('system');
    });
  }

  function setMode(next: ThemeMode) {
    mode.value = next;
    localStorage.setItem(STORAGE_KEY, next);
  }

  watchEffect(() => applyMode(mode.value));

  return { mode, setMode, initTheme };
}
