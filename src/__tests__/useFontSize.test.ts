import { describe, it, expect, beforeEach } from 'vitest';
import { useFontSize } from '@/composables/useFontSize';

describe('useFontSize', () => {
  beforeEach(() => {
    localStorage.clear();
    document.documentElement.style.removeProperty('--reading-font-size');
  });

  it('defaults to normal size', () => {
    const { currentSize, init } = useFontSize();
    init();
    expect(currentSize.value).toBe('normal');
  });

  it('cycles through sizes', () => {
    const { currentSize, init, cycle } = useFontSize();
    init();
    expect(currentSize.value).toBe('normal');
    cycle();
    expect(currentSize.value).toBe('large');
    cycle();
    expect(currentSize.value).toBe('xlarge');
    cycle();
    expect(currentSize.value).toBe('small');
    cycle();
    expect(currentSize.value).toBe('normal');
  });

  it('persists to localStorage', () => {
    const { init, setSize } = useFontSize();
    init();
    setSize('large');
    expect(localStorage.getItem('wt-kids:font-size')).toBe('large');
  });

  it('sets CSS custom property', () => {
    const { init, setSize } = useFontSize();
    init();
    setSize('xlarge');
    expect(document.documentElement.style.getPropertyValue('--reading-font-size')).toBe('1.5rem');
  });
});
