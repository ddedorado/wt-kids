import { ref, watch } from 'vue';

export interface BlockState {
  answer: string;
  /** Serialized innerHTML of the paragraph with highlights */
  highlightedHtml: string;
}

export interface ArticleState {
  blocks: Record<number, BlockState>;
}

const STORAGE_PREFIX = 'wt-kids:article-state:';

function loadState(articleId: string): ArticleState {
  try {
    const raw = localStorage.getItem(STORAGE_PREFIX + articleId);
    if (raw) return JSON.parse(raw);
  } catch { /* ignore corrupt data */ }
  return { blocks: {} };
}

function saveState(articleId: string, state: ArticleState) {
  localStorage.setItem(STORAGE_PREFIX + articleId, JSON.stringify(state));
}

const currentId = ref('');
const state = ref<ArticleState>({ blocks: {} });

export function useArticleState(articleId?: string) {
  if (articleId && articleId !== currentId.value) {
    currentId.value = articleId;
    state.value = loadState(articleId);
  }

  function getBlock(blockNumber: number): BlockState {
    if (!state.value.blocks[blockNumber]) {
      state.value.blocks[blockNumber] = { answer: '', highlightedHtml: '' };
    }
    return state.value.blocks[blockNumber];
  }

  function setAnswer(blockNumber: number, answer: string) {
    getBlock(blockNumber).answer = answer;
    persist();
  }

  function setHighlightedHtml(blockNumber: number, html: string) {
    getBlock(blockNumber).highlightedHtml = html;
    persist();
  }

  function persist() {
    if (currentId.value) {
      saveState(currentId.value, state.value);
    }
  }

  function getProgress(): { answered: number; total: number } {
    const blocks = state.value.blocks;
    const answered = Object.values(blocks).filter((b) => b.answer.trim().length > 0).length;
    return { answered, total: 0 }; // total will be set by consumer
  }

  return { state, getBlock, setAnswer, setHighlightedHtml, persist, getProgress };
}
