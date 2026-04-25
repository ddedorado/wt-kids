import { defineStore } from 'pinia';
import type { Article, ArticleManifest, ArticleManifestEntry } from '@/types';

interface State {
  manifest: ArticleManifest | null;
  articles: Record<string, Article>;
  loading: boolean;
  error: string | null;
}

/**
 * Los artículos simplificados se cargan como JSON estáticos.
 * Se usan imports glob de Vite para que Vite los incluya en el bundle
 * y funcionen offline.
 */
const manifestLoader = () =>
  import('@/data/manifest.json').then((m) => m.default as ArticleManifest);

const articleLoaders = import.meta.glob<{ default: Article }>('@/data/articles/*.json');

export const useArticlesStore = defineStore('articles', {
  state: (): State => ({
    manifest: null,
    articles: {},
    loading: false,
    error: null,
  }),
  getters: {
    sortedArticles(state): ArticleManifestEntry[] {
      if (!state.manifest) return [];
      return [...state.manifest.articles].sort((a, b) => b.weekStart.localeCompare(a.weekStart));
    },
  },
  actions: {
    async loadManifest() {
      if (this.manifest) return;
      this.loading = true;
      this.error = null;
      try {
        this.manifest = await manifestLoader();
      } catch (err) {
        this.error = err instanceof Error ? err.message : 'Error cargando manifest';
      } finally {
        this.loading = false;
      }
    },
    async loadArticle(id: string): Promise<Article | null> {
      if (this.articles[id]) return this.articles[id];
      const key = Object.keys(articleLoaders).find((k) => k.endsWith(`/${id}.json`));
      if (!key) {
        this.error = `Artículo no encontrado: ${id}`;
        return null;
      }
      this.loading = true;
      try {
        const mod = await articleLoaders[key]();
        this.articles[id] = mod.default;
        return mod.default;
      } catch (err) {
        this.error = err instanceof Error ? err.message : 'Error cargando artículo';
        return null;
      } finally {
        this.loading = false;
      }
    },
  },
});
