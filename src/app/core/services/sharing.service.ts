import { Service } from '@angular/core';

export type ShareOutcome = 'shared' | 'copied' | 'cancelled' | 'failed';

/**
 * Cópia e compartilhamento de texto (o compartilhamento de imagens chega no G6).
 */
@Service()
export class SharingService {
  async copyText(text: string): Promise<boolean> {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      // Fallback para contextos sem a Clipboard API.
      const area = document.createElement('textarea');
      area.value = text;
      area.setAttribute('readonly', '');
      area.style.position = 'fixed';
      area.style.opacity = '0';
      document.body.appendChild(area);
      area.select();
      const ok = document.execCommand?.('copy') ?? false;
      area.remove();
      return ok;
    }
  }

  /** Usa a Web Share API quando disponível; senão copia o texto. */
  async shareText(text: string, title = 'Bíblia Diária'): Promise<ShareOutcome> {
    if (typeof navigator.share === 'function') {
      try {
        await navigator.share({ title, text });
        return 'shared';
      } catch (error) {
        if ((error as DOMException).name === 'AbortError') return 'cancelled';
      }
    }
    return (await this.copyText(text)) ? 'copied' : 'failed';
  }
}
