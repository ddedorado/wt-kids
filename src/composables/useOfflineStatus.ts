import { ref, onMounted } from 'vue';

const isOfflineReady = ref(false);
const needsUpdate = ref(false);

export function useOfflineStatus() {
  onMounted(() => {
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.ready.then(() => {
        isOfflineReady.value = true;
      });

      navigator.serviceWorker.addEventListener('controllerchange', () => {
        needsUpdate.value = true;
      });
    }
  });

  return { isOfflineReady, needsUpdate };
}
