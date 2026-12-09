/*
 * Хранилище видеофайлов в браузере (IndexedDB).
 * localStorage слишком мал для видео, поэтому файлы лежат здесь, а в данных — только ключ.
 * Если IndexedDB недоступен (приватный режим, песочница), файлы живут в памяти до перезагрузки.
 *
 * Для настоящего бэкенда замените put/get/remove на загрузку в облачное хранилище
 * (например, Supabase Storage или S3) — интерфейс остаётся тем же.
 */
window.FC = window.FC || {};

FC.media = (function () {
  const DB_NAME = 'forma-media';
  const STORE = 'videos';
  const memory = new Map();
  const urls = new Map();
  let dbPromise = null;

  function open() {
    if (dbPromise) return dbPromise;
    dbPromise = new Promise((resolve) => {
      try {
        const req = indexedDB.open(DB_NAME, 1);
        req.onupgradeneeded = () => req.result.createObjectStore(STORE);
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => resolve(null);
        req.onblocked = () => resolve(null);
      } catch (e) {
        resolve(null);
      }
    });
    return dbPromise;
  }

  function tx(db, mode, fn) {
    return new Promise((resolve) => {
      try {
        const t = db.transaction(STORE, mode);
        const store = t.objectStore(STORE);
        const req = fn(store);
        t.oncomplete = () => resolve(req ? req.result : true);
        t.onerror = () => resolve(null);
        t.onabort = () => resolve(null);
      } catch (e) {
        resolve(null);
      }
    });
  }

  async function put(blob) {
    const key = 'v-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 8);
    memory.set(key, blob);
    const db = await open();
    if (db) await tx(db, 'readwrite', (s) => s.put(blob, key));
    return key;
  }

  async function get(key) {
    if (memory.has(key)) return memory.get(key);
    const db = await open();
    if (!db) return null;
    const blob = await tx(db, 'readonly', (s) => s.get(key));
    if (blob) memory.set(key, blob);
    return blob || null;
  }

  async function url(key) {
    if (urls.has(key)) return urls.get(key);
    const blob = await get(key);
    if (!blob) return null;
    const u = URL.createObjectURL(blob);
    urls.set(key, u);
    return u;
  }

  async function remove(key) {
    memory.delete(key);
    if (urls.has(key)) { URL.revokeObjectURL(urls.get(key)); urls.delete(key); }
    const db = await open();
    if (db) await tx(db, 'readwrite', (s) => s.delete(key));
  }

  async function clear() {
    memory.clear();
    urls.forEach((u) => URL.revokeObjectURL(u));
    urls.clear();
    const db = await open();
    if (db) await tx(db, 'readwrite', (s) => s.clear());
  }

  return { put, get, url, remove, clear };
})();
