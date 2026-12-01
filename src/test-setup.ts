// IndexedDB em memória para os testes (Node/jsdom não possuem IndexedDB nativo).
import 'fake-indexeddb/auto';

// jsdom não implementa matchMedia; alguns componentes podem consultá-lo.
if (typeof window !== 'undefined' && !window.matchMedia) {
  Object.defineProperty(window, 'matchMedia', {
    writable: true,
    value: (query: string) => ({
      matches: false,
      media: query,
      onchange: null,
      addListener: () => undefined,
      removeListener: () => undefined,
      addEventListener: () => undefined,
      removeEventListener: () => undefined,
      dispatchEvent: () => false,
    }),
  });
}
