import { Capacitor } from '@capacitor/core';

export async function shareArticle(title: string, url: string) {
  const shareData = {
    title,
    text: `${title} — WT Kids`,
    url,
  };

  if (Capacitor.isNativePlatform()) {
    // Use Capacitor Share plugin if available, fallback to Web Share
    try {
      const { Share } = await import('@capacitor/share' as string);
      await Share.share(shareData);
      return;
    } catch {
      // fallback to navigator.share
    }
  }

  if (navigator.share) {
    try {
      await navigator.share(shareData);
    } catch {
      // User cancelled or not supported — silent
    }
  } else {
    // Fallback: copy URL to clipboard
    await navigator.clipboard.writeText(url);
  }
}
