import {
  LucideBookOpen,
  LucideCalendarHeart,
  LucideHeart,
  LucideClockArrowLeft,
  LucideHouse,
  LucideNotebookPen,
  LucideSearch,
  LucideSettings,
  LucideShuffle,
  type LucideIcon,
} from '@lucide/angular';

export interface NavItem {
  readonly label: string;
  readonly path: string;
  readonly icon: LucideIcon;
  /** Correspondência exata da rota (apenas para "Início"). */
  readonly exact?: boolean;
}

/** Itens da navegação inferior (mobile) e primeiros itens da lateral (desktop). */
export const PRIMARY_NAV: readonly NavItem[] = [
  { label: 'Início', path: '/', icon: LucideHouse, exact: true },
  { label: 'Bíblia', path: '/biblia', icon: LucideBookOpen },
  { label: 'Aleatório', path: '/aleatorio', icon: LucideShuffle },
  { label: 'Favoritos', path: '/favoritos', icon: LucideHeart },
  { label: 'Ajustes', path: '/ajustes', icon: LucideSettings },
];

/** Itens adicionais exibidos na navegação lateral (desktop). */
export const SECONDARY_NAV: readonly NavItem[] = [
  { label: 'Leitura do dia', path: '/diaria', icon: LucideCalendarHeart },
  { label: 'Buscar', path: '/busca', icon: LucideSearch },
  { label: 'Histórico', path: '/historico', icon: LucideClockArrowLeft },
  { label: 'Anotações', path: '/anotacoes', icon: LucideNotebookPen },
];
