export type AppTheme = 'light' | 'dark' | 'sepia';

export const APP_THEMES: readonly AppTheme[] = ['light', 'dark', 'sepia'];

/** Preferências do gerador de imagens (detalhadas no G5). */
export interface ImagePreferences {
  readonly format: 'story' | 'feed' | 'status' | 'landscape';
  readonly background: string;
  readonly font: string;
  readonly align: 'left' | 'center' | 'right';
  readonly showAppName: boolean;
  readonly showDate: boolean;
  readonly signature: string;
}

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

function sanitizeImagePreferences(input: unknown): ImagePreferences {
  const raw = isRecord(input) ? input : {};
  const d = DEFAULT_IMAGE_PREFERENCES;
  const formats: ImagePreferences['format'][] = ['story', 'feed', 'status', 'landscape'];
  const aligns: ImagePreferences['align'][] = ['left', 'center', 'right'];
  const str = (v: unknown, fallback: string, max = 60) =>
    typeof v === 'string' && v.length <= max ? v : fallback;
  return {
    format: formats.includes(raw['format'] as ImagePreferences['format'])
      ? (raw['format'] as ImagePreferences['format'])
      : d.format,
    background: str(raw['background'], d.background),
    font: str(raw['font'], d.font),
    align: aligns.includes(raw['align'] as ImagePreferences['align'])
      ? (raw['align'] as ImagePreferences['align'])
      : d.align,
    showAppName: typeof raw['showAppName'] === 'boolean' ? raw['showAppName'] : d.showAppName,
    showDate: typeof raw['showDate'] === 'boolean' ? raw['showDate'] : d.showDate,
    signature: str(raw['signature'], d.signature, 80),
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
