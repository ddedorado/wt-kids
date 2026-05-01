export async function shareArticle(title: string, url: string) {
  const shareData = {
    title,
    text: `${title} — WT Kids`,
    url,
  };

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
