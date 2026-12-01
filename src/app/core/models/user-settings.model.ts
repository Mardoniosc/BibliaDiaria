import {
  IMAGE_BACKGROUNDS,
  IMAGE_FONTS,
  IMAGE_FORMATS,
  type ImageAlign,
  type ImageEmblem,
  type ImageFormatId,
  TEXT_COLORS,
  TEXT_SCALES,
  type TextScale,
} from '../image/image-templates';

export type AppTheme = 'light' | 'dark' | 'sepia';

export const APP_THEMES: readonly AppTheme[] = ['light', 'dark', 'sepia'];

/** Preferências do gerador de imagens (a última escolha é lembrada). */
export interface ImagePreferences {
  readonly format: ImageFormatId;
  readonly background: string;
  readonly font: string;
  readonly align: ImageAlign;
  /** Id de TEXT_COLORS ('auto' = cor do fundo). */
  readonly textColor: string;
  readonly textScale: TextScale;
  readonly emblem: ImageEmblem;
  readonly frame: boolean;
  readonly light: boolean;
  readonly texture: boolean;
  readonly divider: boolean;
  readonly showTranslation: boolean;
  readonly showAppName: boolean;
  readonly showDate: boolean;
  readonly signature: string;
}

/** Tamanho máximo da assinatura personalizada. */
export const SIGNATURE_MAX = 40;

/** Configurações do usuário (tabela `settings`, registro único `id = 'user'`). */
export interface UserSettings {
  readonly id: 'user';
  readonly theme: AppTheme;
  /** Tamanho da fonte de leitura em px. */
  readonly fontSize: number;
  /** Altura de linha da leitura (multiplicador). */
  readonly lineHeight: number;
  readonly notificationEnabled: boolean;
  /** Horário do lembrete no formato HH:mm. */
  readonly notificationTime: string;
  readonly imagePreferences: ImagePreferences;
}

export const FONT_SIZE_RANGE = { min: 14, max: 30, step: 1 } as const;
export const LINE_HEIGHT_RANGE = { min: 1.4, max: 2.2, step: 0.05 } as const;

export const DEFAULT_IMAGE_PREFERENCES: ImagePreferences = {
  format: 'story',
  background: 'gradient-blue',
  font: 'cormorant',
  align: 'center',
  textColor: 'auto',
  textScale: 'md',
  emblem: 'cross',
  frame: false,
  light: true,
  texture: true,
  divider: true,
  showTranslation: true,
  showAppName: true,
  showDate: false,
  signature: '',
};

export const DEFAULT_SETTINGS: UserSettings = {
  id: 'user',
  theme: 'light',
  fontSize: 19,
  lineHeight: 1.75,
  notificationEnabled: false,
  notificationTime: '07:00',
  imagePreferences: DEFAULT_IMAGE_PREFERENCES,
};

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function oneOf<T extends string>(value: unknown, allowed: readonly T[], fallback: T): T {
  return allowed.includes(value as T) ? (value as T) : fallback;
}

function sanitizeImagePreferences(input: unknown): ImagePreferences {
  const raw = isRecord(input) ? input : {};
  const d = DEFAULT_IMAGE_PREFERENCES;
  const bool = (key: keyof ImagePreferences) => (typeof raw[key] === 'boolean' ? (raw[key] as boolean) : (d[key] as boolean));
  const signature =
    typeof raw['signature'] === 'string' && raw['signature'].length <= SIGNATURE_MAX * 2
      ? raw['signature'].replace(/\s+/g, ' ').trim().slice(0, SIGNATURE_MAX)
      : d.signature;
  return {
    format: oneOf(raw['format'], IMAGE_FORMATS.map((f) => f.id), d.format),
    background: oneOf(raw['background'], IMAGE_BACKGROUNDS.map((b) => b.id), d.background),
    font: oneOf(raw['font'], IMAGE_FONTS.map((f) => f.id), d.font),
    align: oneOf<ImageAlign>(raw['align'], ['left', 'center', 'right'], d.align),
    textColor: oneOf(raw['textColor'], TEXT_COLORS.map((c) => c.id), d.textColor),
    textScale: oneOf(raw['textScale'], TEXT_SCALES.map((t) => t.id), d.textScale),
    emblem: oneOf<ImageEmblem>(raw['emblem'], ['none', 'cross', 'bible'], d.emblem),
    frame: bool('frame'),
    light: bool('light'),
    texture: bool('texture'),
    divider: bool('divider'),
    showTranslation: bool('showTranslation'),
    showAppName: bool('showAppName'),
    showDate: bool('showDate'),
    signature,
  };
}

/**
 * Normaliza configurações vindas do armazenamento ou de um backup,
 * descartando valores inválidos e aplicando os padrões.
 */
export function sanitizeSettings(input: unknown, fallbackTheme: AppTheme = DEFAULT_SETTINGS.theme): UserSettings {
  const raw = isRecord(input) ? input : {};
  const theme = APP_THEMES.includes(raw['theme'] as AppTheme) ? (raw['theme'] as AppTheme) : fallbackTheme;
  const fontSize =
    typeof raw['fontSize'] === 'number' && Number.isFinite(raw['fontSize'])
      ? clamp(Math.round(raw['fontSize']), FONT_SIZE_RANGE.min, FONT_SIZE_RANGE.max)
      : DEFAULT_SETTINGS.fontSize;
  const lineHeight =
    typeof raw['lineHeight'] === 'number' && Number.isFinite(raw['lineHeight'])
      ? clamp(raw['lineHeight'], LINE_HEIGHT_RANGE.min, LINE_HEIGHT_RANGE.max)
      : DEFAULT_SETTINGS.lineHeight;
  const notificationTime =
    typeof raw['notificationTime'] === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(raw['notificationTime'])
      ? raw['notificationTime']
      : DEFAULT_SETTINGS.notificationTime;
  return {
    id: 'user',
    theme,
    fontSize,
    lineHeight: Math.round(lineHeight * 100) / 100,
    notificationEnabled: raw['notificationEnabled'] === true,
    notificationTime,
    imagePreferences: sanitizeImagePreferences(raw['imagePreferences']),
  };
}
