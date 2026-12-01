/*
 * Service Worker da Bíblia Diária.
 *
 * Reaproveita integralmente o Service Worker do Angular (ngsw-worker.js), que
 * cuida do cache do app shell, dos assets e das atualizações de versão.
 * Este arquivo existe para acrescentar comportamentos que o ngsw não oferece
 * (lembretes diários via Periodic Background Sync e clique em notificações),
 * implementados no G7 (veja reminder-sw.js).
 */
importScripts('./ngsw-worker.js', './reminder-sw.js');

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const target = new URL((event.notification.data && event.notification.data.url) || './diaria', self.registration.scope).href;
  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clients) => {
      for (const client of clients) {
        if (client.url.startsWith(self.registration.scope) && 'focus' in client) {
          client.navigate(target).catch(() => undefined);
          return client.focus();
        }
      }
      return self.clients.openWindow(target);
    }),
  );
});
