/*
 * Lembrete diário no Service Worker (Periodic Background Sync).
 *
 * O navegador decide quando acordar o Service Worker (no Chrome/Edge, só com
 * o app instalado e em geral no máximo algumas vezes por dia). Ao acordar,
 * o lembrete é exibido se: o lembrete está ativo, já passou do horário
 * escolhido, ainda não houve leitura hoje e o lembrete de hoje ainda não foi
 * mostrado. A mesma regra está em src/app/core/reminder/reminder-logic.ts.
 *
 * Lê diretamente o IndexedDB do app (banco "biblia-diaria", criado pelo Dexie)
 * sem alterar o esquema.
 */
(function () {
  var DB_NAME = 'biblia-diaria';
  var TAG = 'leitura-diaria';
  var TITLE = 'Bíblia Diária';
  var BODY = 'Está na hora da sua leitura diária! Reserve alguns minutos para alimentar sua fé.';

  function pad(n) {
    return String(n).padStart(2, '0');
  }

  function todayKey(d) {
    return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
  }

  function shouldRemind(settings, now, readToday, lastReminder) {
    if (!settings || settings.notificationEnabled !== true) return false;
    var m = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(settings.notificationTime || '');
    if (!m) return false;
    if (now.getHours() * 60 + now.getMinutes() < Number(m[1]) * 60 + Number(m[2])) return false;
    return !readToday && lastReminder !== todayKey(now);
  }

  function request(r) {
    return new Promise(function (resolve, reject) {
      r.onsuccess = function () {
        resolve(r.result);
      };
      r.onerror = function () {
        reject(r.error);
      };
    });
  }

  function openDb() {
    return new Promise(function (resolve, reject) {
      var r = indexedDB.open(DB_NAME);
      // O banco ainda não existe: não cria nada.
      r.onupgradeneeded = function () {
        r.transaction.abort();
      };
      r.onsuccess = function () {
        resolve(r.result);
      };
      r.onerror = function () {
        reject(r.error);
      };
    });
  }

  async function check(now) {
    now = now || new Date();
    var db;
    try {
      db = await openDb();
    } catch (e) {
      return 'no-db';
    }
    try {
      var stores = Array.prototype.slice.call(db.objectStoreNames);
      if (!['settings', 'meta', 'reading_history'].every(function (s) { return stores.indexOf(s) >= 0; })) return 'no-db';
      var tx = db.transaction(['settings', 'meta', 'reading_history'], 'readonly');
      var settings = await request(tx.objectStore('settings').get('user'));
      var last = await request(tx.objectStore('meta').get('lastReminder'));
      var today = todayKey(now);
      var readCount = await request(tx.objectStore('reading_history').index('date').count(today));
      if (!shouldRemind(settings, now, readCount > 0, last ? last.value : null)) return 'skip';
      if (self.Notification && self.Notification.permission !== 'granted') return 'no-permission';
      await self.registration.showNotification(TITLE, {
        body: BODY,
        icon: './icons/icon-192x192.png',
        badge: './icons/icon-96x96.png',
        tag: TAG,
        lang: 'pt-BR',
        data: { url: './diaria' },
      });
      var wtx = db.transaction('meta', 'readwrite');
      wtx.objectStore('meta').put({ key: 'lastReminder', value: today });
      await new Promise(function (resolve) {
        wtx.oncomplete = resolve;
        wtx.onerror = resolve;
      });
      return 'shown';
    } finally {
      db.close();
    }
  }

  self.BD_REMINDER = { check: check, shouldRemind: shouldRemind, todayKey: todayKey, TAG: TAG };

  self.addEventListener('periodicsync', function (event) {
    if (event.tag === TAG) event.waitUntil(check());
  });
})();
