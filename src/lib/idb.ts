let dbPromise: Promise<IDBDatabase> | null = null;

function db(): Promise<IDBDatabase> {
  if (!dbPromise) {
    dbPromise = new Promise((resolve, reject) => {
      const req = indexedDB.open('intranet', 1);
      req.onupgradeneeded = () => {
        const d = req.result;
        if (!d.objectStoreNames.contains('kv')) d.createObjectStore('kv');
        if (!d.objectStoreNames.contains('files')) d.createObjectStore('files');
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
  }
  return dbPromise;
}

function run<T>(store: string, mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest): Promise<T> {
  return db().then(
    (d) =>
      new Promise<T>((resolve, reject) => {
        const tx = d.transaction(store, mode);
        const req = fn(tx.objectStore(store));
        req.onsuccess = () => resolve(req.result as T);
        req.onerror = () => reject(req.error);
      }),
  );
}

export const idb = {
  get<T>(store: 'kv' | 'files', key: string): Promise<T | undefined> {
    return run<T | undefined>(store, 'readonly', (s) => s.get(key));
  },
  set(store: 'kv' | 'files', key: string, value: unknown): Promise<unknown> {
    return run(store, 'readwrite', (s) => s.put(value, key));
  },
  del(store: 'kv' | 'files', key: string): Promise<unknown> {
    return run(store, 'readwrite', (s) => s.delete(key));
  },
  keys(store: 'kv' | 'files'): Promise<IDBValidKey[]> {
    return run<IDBValidKey[]>(store, 'readonly', (s) => s.getAllKeys());
  },
};
