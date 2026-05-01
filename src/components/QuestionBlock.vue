<script setup lang="ts">
import { ref, onMounted, onUnmounted, nextTick, watch } from "vue";
import type { StudyBlock } from "@/types";
import { useArticleState } from "@/composables/useArticleState";

const props = defineProps<{ block: StudyBlock; articleId: string }>();
const { getBlock, setAnswer, setHighlightedHtml } = useArticleState();

// ── Bible tooltip (solo click, uno a la vez) ───────────────────────
const openTooltip = ref<HTMLElement | null>(null);

function toggleTooltip(event: Event) {
  const wrapper = event.currentTarget as HTMLElement;
  if (openTooltip.value === wrapper) {
    wrapper.classList.remove('is-open');
    openTooltip.value = null;
  } else {
    openTooltip.value?.classList.remove('is-open');
    wrapper.classList.add('is-open');
    openTooltip.value = wrapper;
  }
}

function closeTooltips() {
  openTooltip.value?.classList.remove('is-open');
  openTooltip.value = null;
}

// ── Highlight toolbar ──────────────────────────────────────────────
const paragraphRef = ref<HTMLElement | null>(null);
const answerRef = ref<HTMLElement | null>(null);
const showToolbar = ref(false);
const toolbarPos = ref({ x: 0, y: 0 });

function onTextSelect(event?: Event) {
  if (event?.type === 'touchend') {
    setTimeout(showToolbarForSelection, 80);
    return;
  }
  showToolbarForSelection();
}

function showToolbarForSelection() {
  const sel = window.getSelection();
  if (
    !sel ||
    sel.isCollapsed ||
    !paragraphRef.value?.contains(sel.anchorNode)
  ) {
    showToolbar.value = false;
    return;
  }
  const rect = sel.getRangeAt(0).getBoundingClientRect();
  toolbarPos.value = {
    x: rect.left + rect.width / 2,
    y: rect.top,
  };
  showToolbar.value = true;
}

function wrapSelection(el: HTMLElement) {
  const sel = window.getSelection();
  if (!sel || sel.isCollapsed) return;
  const range = sel.getRangeAt(0);
  try {
    range.surroundContents(el);
  } catch {
    const frag = range.extractContents();
    el.appendChild(frag);
    range.insertNode(el);
  }
  sel.removeAllRanges();
  showToolbar.value = false;
  persistHighlights();
}

function doHighlight() {
  const mark = document.createElement("mark");
  mark.className = "text-highlight";
  wrapSelection(mark);
}

function doUnderline() {
  const span = document.createElement("span");
  span.className = "text-underline";
  wrapSelection(span);
}

function doClear() {
  const sel = window.getSelection();
  if (!sel || sel.isCollapsed || !paragraphRef.value) return;

  const toUnwrap: HTMLElement[] = [];
  const walker = document.createTreeWalker(
    paragraphRef.value,
    NodeFilter.SHOW_ELEMENT,
    {
      acceptNode(node) {
        const el = node as HTMLElement;
        if (
          el.classList?.contains("text-highlight") ||
          el.classList?.contains("text-underline")
        )
          return NodeFilter.FILTER_ACCEPT;
        return NodeFilter.FILTER_SKIP;
      },
    },
  );
  let cur = walker.nextNode();
  while (cur) {
    if (sel.containsNode(cur, true)) toUnwrap.push(cur as HTMLElement);
    cur = walker.nextNode();
  }
  for (const el of toUnwrap) {
    const parent = el.parentNode;
    while (el.firstChild) parent?.insertBefore(el.firstChild, el);
    parent?.removeChild(el);
  }
  sel.removeAllRanges();
  showToolbar.value = false;
  persistHighlights();
}

function onSelectionChange() {
  const sel = window.getSelection();
  if (
    !sel ||
    sel.isCollapsed ||
    !paragraphRef.value?.contains(sel.anchorNode)
  ) {
    showToolbar.value = false;
  }
}

// ── Persistence ────────────────────────────────────────────────────
function persistHighlights() {
  if (paragraphRef.value) {
    setHighlightedHtml(props.block.number, paragraphRef.value.innerHTML);
  }
}

function restoreState() {
  const blockState = getBlock(props.block.number);
  // Restore highlights
  if (blockState.highlightedHtml && paragraphRef.value) {
    paragraphRef.value.innerHTML = blockState.highlightedHtml;
  }
  // Restore answer
  if (blockState.answer && answerRef.value) {
    answerRef.value.textContent = blockState.answer;
  }
}

function onAnswerInput() {
  if (answerRef.value) {
    setAnswer(props.block.number, answerRef.value.textContent ?? '');
  }
}

onMounted(() => {
  document.addEventListener("selectionchange", onSelectionChange);
  document.addEventListener("click", closeTooltips);
  nextTick(() => restoreState());
});
onUnmounted(() => {
  document.removeEventListener("selectionchange", onSelectionChange);
  document.removeEventListener("click", closeTooltips);
});

// ── Answer box (paste plain-text only) ─────────────────────────────
function onAnswerPaste(e: ClipboardEvent) {
  e.preventDefault();
  const text = e.clipboardData?.getData("text/plain") ?? "";
  document.execCommand("insertText", false, text);
}

</script>

<template>
  <section :id="`p${block.number}`" class="scroll-mt-20">
    <header class="flex items-baseline gap-2">
      <span
        class="shrink-0 inline-flex h-7 w-7 items-center justify-center rounded-full bg-wol-blue text-white text-sm font-semibold"
        aria-hidden="true"
      >
        {{ block.number }}
      </span>
      <h3 class="text-lg font-semibold text-wol-blue dark:text-sky-300">
        {{ block.question }}
      </h3>
    </header>

    <!-- Caja para escribir la respuesta (contenteditable, solo local). -->
    <div
      ref="answerRef"
      class="answer-box"
      contenteditable="true"
      role="textbox"
      :aria-label="`Respuesta pregunta ${block.number}`"
      @paste="onAnswerPaste"
      @input="onAnswerInput"
    />

    <!-- Párrafo con soporte de subrayado / resaltado. -->
    <p
      ref="paragraphRef"
      class="reading mt-4 text-slate-800 dark:text-slate-200 whitespace-pre-line selectable-text"
      @mouseup="onTextSelect"
      @touchend="onTextSelect($event)"
    >
      {{ block.simplifiedParagraph }}
    </p>

    <!-- Floating highlight toolbar -->
    <Teleport to="body">
      <div
        v-if="showToolbar"
        class="highlight-toolbar no-print"
        :style="{ left: `${toolbarPos.x}px`, top: `${toolbarPos.y}px` }"
      >
        <button @mousedown.prevent="doHighlight" @touchstart.prevent="doHighlight" title="Resaltar">
          🖍️
        </button>
        <button
          @mousedown.prevent="doUnderline"
          @touchstart.prevent="doUnderline"
          title="Subrayar"
          class="toolbar-underline"
        >
          S
        </button>
        <button @mousedown.prevent="doClear" @touchstart.prevent="doClear" title="Borrar formato">✕</button>
      </div>
    </Teleport>

    <!-- Textos bíblicos con tooltip -->
    <ul
      v-if="block.bibleRefs.length"
      class="mt-3 space-y-2 border-l-2 border-wol-blue/40 pl-4"
    >
      <li
        v-for="(bref, i) in block.bibleRefs"
        :key="i"
        class="reading italic text-slate-700 dark:text-slate-300"
      >
        <span
          class="bible-tooltip-wrapper"
          @click.stop="toggleTooltip($event)"
          @touchend.stop.prevent="toggleTooltip($event)"
        >
          <span class="not-italic font-semibold text-wol-blue dark:text-sky-300 cursor-pointer">
            {{ bref.citation }}{{ bref.verbatimText ? ":" : "" }}
          </span>
          <span class="bible-tooltip">
            {{ bref.verbatimText || `Lee ${bref.citation} en tu Biblia` }}
          </span>
        </span>
        {{ bref.verbatimText }}
      </li>
    </ul>
  </section>
</template>
