import { Service } from '@angular/core';

import { type Ctx2D, type ImageContent, type ImageLayout, renderImage } from '../image/image-renderer';
import { fontString, getFont, type ImageFormat, UI_FONT_FAMILY } from '../image/image-templates';
import type { BibleVerseRecord } from '../models/bible-verse.model';
import type { PassageRef } from '../models/passage-ref.model';
import type { ImagePreferences } from '../models/user-settings.model';
import { normalizeForMatch } from '../data/book-catalog';
import { formatRef } from '../utils/passage-format';

export const IMAGE_TRANSLATION_LABEL = 'Bíblia Católica · trad. Pe. Matos Soares';
export const IMAGE_APP_NAME = 'Bíblia Diária';

export type ImageShareOutcome = 'shared' | 'downloaded' | 'cancelled' | 'failed';

export interface GeneratedImage {
  readonly blob: Blob;
  readonly layout: ImageLayout;
  readonly fileName: string;
}

/** Conteúdo da imagem a partir de uma passagem (texto exatamente como na tradução). */
export function imageContentFor(ref: PassageRef, verses: readonly BibleVerseRecord[], date: string): ImageContent {
  return {
    text: verses.map((v) => v.text.trim()).join(' '),
    reference: formatRef(ref),
    translation: IMAGE_TRANSLATION_LABEL,
    appName: IMAGE_APP_NAME,
    date,
  };
}

/** Nome do arquivo: "biblia-diaria-joao-3-16-18.png". */
export function imageFileName(ref: PassageRef): string {
  return `biblia-diaria-${normalizeForMatch(formatRef(ref)).replace(/\s+/g, '-')}.png`;
}

/**
 * Gera imagens com versículos no próprio navegador (Canvas 2D), sem serviços
 * externos: funciona offline. Exporta PNG, baixa e compartilha.
 */
@Service()
export class ImageGeneratorService {
  /** Garante que as fontes da imagem estejam carregadas antes de desenhar no canvas. */
  async ensureFonts(prefs: ImagePreferences): Promise<void> {
    const fonts = typeof document !== 'undefined' ? document.fonts : undefined;
    if (!fonts?.load) return;
    const sample = 'Áá Çç Õõ “”';
    await Promise.all([
      fonts.load(fontString(getFont(prefs.font), 40), sample),
      fonts.load(fontString({ family: UI_FONT_FAMILY, weight: 600, style: 'normal' }, 40), sample),
      fonts.load(fontString({ family: UI_FONT_FAMILY, weight: 400, style: 'normal' }, 40), sample),
    ]).catch(() => undefined);
  }

  /** Desenha num canvas existente (prévia). `scale` reduz a resolução sem mudar o layout. */
  renderTo(
    canvas: HTMLCanvasElement,
    format: ImageFormat,
    prefs: ImagePreferences,
    content: ImageContent,
    scale: number,
  ): ImageLayout | null {
    const width = Math.round(format.width * scale);
    const height = Math.round(format.height * scale);
    if (canvas.width !== width) canvas.width = width;
    if (canvas.height !== height) canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;
    ctx.clearRect(0, 0, width, height);
    return renderImage(ctx as unknown as Ctx2D, format, prefs, content, scale);
  }

  /** Gera o PNG em resolução final (ex.: 1080 × 1920). */
  async generate(
    format: ImageFormat,
    prefs: ImagePreferences,
    content: ImageContent,
    ref: PassageRef,
  ): Promise<GeneratedImage> {
    await this.ensureFonts(prefs);
    const canvas = document.createElement('canvas');
    const layout = this.renderTo(canvas, format, prefs, content, 1);
    if (!layout) throw new Error('Este navegador não permite gerar imagens (Canvas indisponível).');
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/png'));
    if (!blob) throw new Error('Não foi possível gerar a imagem.');
    return { blob, layout, fileName: imageFileName(ref) };
  }

  download(image: GeneratedImage): void {
    const url = URL.createObjectURL(image.blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = image.fileName;
    a.rel = 'noopener';
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 30_000);
  }

  /**
   * Compartilha o arquivo pela Web Share API (Android, iOS, Edge/Chrome no
   * desktop). Sem suporte a arquivos, baixa a imagem.
   */
  async share(image: GeneratedImage, text: string): Promise<ImageShareOutcome> {
    const file = new File([image.blob], image.fileName, { type: 'image/png' });
    const nav = navigator as Navigator & { canShare?: (data: ShareData) => boolean };
    if (typeof nav.share === 'function' && nav.canShare?.({ files: [file] })) {
      try {
        await nav.share({ files: [file], title: IMAGE_APP_NAME, text });
        return 'shared';
      } catch (error) {
        if ((error as DOMException).name === 'AbortError') return 'cancelled';
        // Outros erros (ex.: permissão negada): cai para o download.
      }
    }
    try {
      this.download(image);
      return 'downloaded';
    } catch {
      return 'failed';
    }
  }
}
