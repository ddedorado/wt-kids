import { ref, onMounted, onUnmounted, type Ref } from 'vue';

interface UseSwipeOptions {
  onSwipeLeft?: () => void;
  onSwipeRight?: () => void;
  threshold?: number;
}

export function useSwipe(target: Ref<HTMLElement | null>, options: UseSwipeOptions) {
  const threshold = options.threshold ?? 80;
  let startX = 0;
  let startY = 0;
  let tracking = false;

  function onTouchStart(e: TouchEvent) {
    const touch = e.touches[0];
    startX = touch.clientX;
    startY = touch.clientY;
    tracking = true;
  }

  function onTouchEnd(e: TouchEvent) {
    if (!tracking) return;
    tracking = false;

    const touch = e.changedTouches[0];
    const dx = touch.clientX - startX;
    const dy = touch.clientY - startY;

    // Only trigger if horizontal swipe is dominant
    if (Math.abs(dx) < threshold || Math.abs(dy) > Math.abs(dx) * 0.6) return;

    if (dx < 0) {
      options.onSwipeLeft?.();
    } else {
      options.onSwipeRight?.();
    }
  }

  onMounted(() => {
    const el = target.value;
    if (!el) return;
    el.addEventListener('touchstart', onTouchStart, { passive: true });
    el.addEventListener('touchend', onTouchEnd, { passive: true });
  });

  onUnmounted(() => {
    const el = target.value;
    if (!el) return;
    el.removeEventListener('touchstart', onTouchStart);
    el.removeEventListener('touchend', onTouchEnd);
  });
}
