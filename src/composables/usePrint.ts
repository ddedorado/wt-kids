import { Capacitor, registerPlugin } from '@capacitor/core';

interface NativePrintPlugin {
  print(options: { title: string; html: string }): Promise<{ success: boolean }>;
}

const NativePrint = registerPlugin<NativePrintPlugin>('NativePrint');

/**
 * Prints content. Uses native PrintManager on Android (Capacitor),
 * falls back to window.print() on web.
 */
export async function printArticle(title: string, getHtml: () => string): Promise<void> {
  if (Capacitor.isNativePlatform()) {
    const html = getHtml();
    await NativePrint.print({ title, html });
  } else {
    window.print();
  }
}

/**
 * Export to PDF. On native, uses the same PrintManager (user can choose "Save as PDF").
 * On web, opens a print-ready window that the user can save as PDF.
 */
export async function exportPdf(title: string, getHtml: () => string): Promise<void> {
  if (Capacitor.isNativePlatform()) {
    const html = getHtml();
    await NativePrint.print({ title, html });
  } else {
    const html = getHtml();
    const win = window.open('', '_blank');
    if (!win) return;
    win.document.write(html);
    win.document.close();
    win.addEventListener('afterprint', () => win.close());
    setTimeout(() => win.print(), 300);
  }
}
