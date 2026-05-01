import { describe, it, expect, beforeEach, vi } from 'vitest';
import { setActivePinia, createPinia } from 'pinia';
import { useArticlesStore } from '@/stores/articles';

describe('useArticlesStore', () => {
  beforeEach(() => {
    setActivePinia(createPinia());
  });

  it('starts with empty state', () => {
    const store = useArticlesStore();
    expect(store.manifest).toBeNull();
    expect(store.sortedArticles).toEqual([]);
    expect(store.loading).toBe(false);
    expect(store.error).toBeNull();
  });

  it('sortedArticles returns articles sorted by weekStart descending', () => {
    const store = useArticlesStore();
    store.manifest = {
      generatedAt: '2026-01-01',
      locale: 'es',
      articles: [
        { id: '2026-15', year: 2026, week: 15, weekStart: '2026-04-06', title: 'A', sourceUrl: '', generatedAt: '' },
        { id: '2026-17', year: 2026, week: 17, weekStart: '2026-04-20', title: 'C', sourceUrl: '', generatedAt: '' },
        { id: '2026-16', year: 2026, week: 16, weekStart: '2026-04-13', title: 'B', sourceUrl: '', generatedAt: '' },
      ],
    };
    const sorted = store.sortedArticles;
    expect(sorted[0].id).toBe('2026-17');
    expect(sorted[1].id).toBe('2026-16');
    expect(sorted[2].id).toBe('2026-15');
  });

  it('loadArticle returns null for unknown id', async () => {
    const store = useArticlesStore();
    const result = await store.loadArticle('nonexistent');
    expect(result).toBeNull();
    expect(store.error).toContain('no encontrado');
  });
});
