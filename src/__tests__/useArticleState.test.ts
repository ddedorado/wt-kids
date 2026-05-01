import { describe, it, expect, beforeEach, vi } from 'vitest';
import { useArticleState } from '@/composables/useArticleState';

describe('useArticleState', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('initializes with empty blocks', () => {
    const { state } = useArticleState('test-article');
    expect(state.value.blocks).toEqual({});
  });

  it('persists answer to localStorage', () => {
    const { setAnswer } = useArticleState('test-article');
    setAnswer(1, 'Mi respuesta');

    const raw = localStorage.getItem('wt-kids:article-state:test-article');
    expect(raw).not.toBeNull();
    const parsed = JSON.parse(raw!);
    expect(parsed.blocks[1].answer).toBe('Mi respuesta');
  });

  it('persists highlighted HTML', () => {
    const { setHighlightedHtml } = useArticleState('test-article');
    setHighlightedHtml(2, '<mark class="text-highlight">hola</mark> mundo');

    const raw = localStorage.getItem('wt-kids:article-state:test-article');
    const parsed = JSON.parse(raw!);
    expect(parsed.blocks[2].highlightedHtml).toContain('text-highlight');
  });

  it('restores state from localStorage', () => {
    localStorage.setItem(
      'wt-kids:article-state:restore-test',
      JSON.stringify({ blocks: { 3: { answer: 'Guardado', highlightedHtml: '' } } }),
    );
    const { getBlock } = useArticleState('restore-test');
    expect(getBlock(3).answer).toBe('Guardado');
  });
});
