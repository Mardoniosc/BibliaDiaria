import type { IconName } from '../shared/icons';

export interface NavItem {
  readonly label: string;
  readonly path: string;
  readonly icon: IconName;
  /** Correspondência exata da rota (apenas para "Início"). */
  readonly exact?: boolean;
}

/** Itens da navegação inferior (mobile) e primeiros itens da lateral (desktop). */
export const PRIMARY_NAV: readonly NavItem[] = [
  { label: 'Início', path: '/', icon: 'house', exact: true },
  { label: 'Bíblia', path: '/biblia', icon: 'book-open' },
  { label: 'Aleatório', path: '/aleatorio', icon: 'shuffle' },
  { label: 'Favoritos', path: '/favoritos', icon: 'heart' },
  { label: 'Ajustes', path: '/ajustes', icon: 'settings' },
];

/** Itens adicionais exibidos na navegação lateral (desktop). */
export const SECONDARY_NAV: readonly NavItem[] = [
  { label: 'Leitura do dia', path: '/diaria', icon: 'calendar-heart' },
  { label: 'Buscar', path: '/busca', icon: 'search' },
  { label: 'Histórico', path: '/historico', icon: 'clock-arrow-left' },
  { label: 'Anotações', path: '/anotacoes', icon: 'notebook-pen' },
];
