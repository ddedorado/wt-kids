import { describe, it, expect, beforeEach } from 'vitest';
import { useTheme } from '@/composables/useTheme';

describe('useTheme', () => {
  beforeEach(() => {
    localStorage.clear();
    document.documentElement.classList.remove('dark');
  });

  it('defaults to system mode', () => {
    const { mode, initTheme } = useTheme();
    initTheme();
    expect(mode.value).toBe('system');
  });

  it('applies dark class when mode is dark', () => {
    const { setMode, initTheme } = useTheme();
    initTheme();
    setMode('dark');
    expect(document.documentElement.classList.contains('dark')).toBe(true);
  });

  it('removes dark class when mode is light', () => {
    const { setMode, initTheme } = useTheme();
    initTheme();
    setMode('dark');
    setMode('light');
    expect(document.documentElement.classList.contains('dark')).toBe(false);
  });

  it('persists mode to localStorage', () => {
    const { setMode, initTheme } = useTheme();
    initTheme();
    setMode('dark');
    expect(localStorage.getItem('wt-kids:theme')).toBe('dark');
  });
});
