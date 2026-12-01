import { Routes } from '@angular/router';

import { MainLayout } from './layout/main-layout/main-layout';

/**
 * Todas as funcionalidades são carregadas sob demanda (lazy loading).
 * Os caminhos são em português, pois aparecem na barra de endereço.
 */
export const routes: Routes = [
  {
    path: '',
    component: MainLayout,
    children: [
      {
        path: '',
        title: 'Início',
        loadComponent: () => import('./features/dashboard/dashboard-page').then((m) => m.DashboardPage),
      },
      {
        path: 'diaria',
        title: 'Leitura do dia',
        loadComponent: () => import('./features/daily-reading/daily-reading-page').then((m) => m.DailyReadingPage),
      },
      {
        path: 'aleatorio',
        title: 'Passagem aleatória',
        loadComponent: () =>
          import('./features/random-reading/random-reading-page').then((m) => m.RandomReadingPage),
      },
      {
        path: 'biblia',
        title: 'Bíblia',
        loadComponent: () =>
          import('./features/bible-navigation/bible-navigation-page').then((m) => m.BibleNavigationPage),
      },
      {
        path: 'biblia/:bookId',
        title: 'Capítulos',
        loadComponent: () =>
          import('./features/bible-navigation/book-chapters-page').then((m) => m.BookChaptersPage),
      },
      {
        path: 'biblia/:bookId/:chapter',
        title: 'Leitura',
        loadComponent: () => import('./features/bible-reader/bible-reader-page').then((m) => m.BibleReaderPage),
      },
      {
        path: 'biblia/:bookId/:chapter/versiculos',
        title: 'Escolher versículos',
        loadComponent: () =>
          import('./features/bible-navigation/verse-picker-page').then((m) => m.VersePickerPage),
      },
      {
        path: 'imagem',
        title: 'Criar imagem',
        loadComponent: () =>
          import('./features/image-generator/image-generator-page').then((m) => m.ImageGeneratorPage),
      },
      {
        path: 'favoritos',
        title: 'Favoritos',
        loadComponent: () => import('./features/favorites/favorites-page').then((m) => m.FavoritesPage),
      },
      {
        path: 'historico',
        title: 'Histórico',
        loadComponent: () =>
          import('./features/reading-history/reading-history-page').then((m) => m.ReadingHistoryPage),
      },
      {
        path: 'anotacoes',
        title: 'Anotações',
        loadComponent: () => import('./features/annotations/annotations-page').then((m) => m.AnnotationsPage),
      },
      {
        path: 'busca',
        title: 'Buscar',
        loadComponent: () => import('./features/search/search-page').then((m) => m.SearchPage),
      },
      {
        path: 'ajustes',
        title: 'Ajustes',
        loadComponent: () => import('./features/settings/settings-page').then((m) => m.SettingsPage),
      },
      {
        path: 'offline',
        title: 'Uso offline',
        loadComponent: () => import('./features/offline-setup/offline-setup-page').then((m) => m.OfflineSetupPage),
      },
      {
        path: '**',
        title: 'Página não encontrada',
        loadComponent: () => import('./features/not-found/not-found-page').then((m) => m.NotFoundPage),
      },
    ],
  },
];
