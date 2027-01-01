import type { CareerInfo, CareerShelf } from './careers';

const open = () => new Promise<IDBDatabase>((resolve, reject) => {
  const request = indexedDB.open('grand-prix-dynasty', 1);
  // The cards are apart from the saves, so showing them does not read every career.
  request.onupgradeneeded = () => { request.result.createObjectStore('cards', { keyPath: 'id' }); request.result.createObjectStore('saves'); };
  request.onsuccess = () => resolve(request.result);
  request.onerror = () => reject(request.error);
});

/** One transaction: all of it happens, or nothing. */
async function run<T>(mode: IDBTransactionMode, work: (cards: IDBObjectStore, saves: IDBObjectStore) => IDBRequest<T> | void): Promise<T> {
  const db = await open();
  try {
    return await new Promise<T>((resolve, reject) => {
      const transaction = db.transaction(['cards', 'saves'], mode, { durability: 'strict' });
      const request = work(transaction.objectStore('cards'), transaction.objectStore('saves'));
      transaction.oncomplete = () => resolve(request?.result as T);
      transaction.onabort = () => reject(transaction.error);
    });
  } finally { db.close(); }
}

/** The career shelf in IndexedDB, which has far more room than `localStorage`. Every call fails when the browser blocks it. */
export const browserShelf: CareerShelf = {
  list: () => run<CareerInfo[]>('readonly', cards => cards.getAll()),
  read: async id => await run<string | undefined>('readonly', (_, saves) => saves.get(id)) ?? null,
  put: (info, save) => run<void>('readwrite', (cards, saves) => { cards.put(info); saves.put(save, info.id); }),
  note: (id, changes) => run<void>('readwrite', cards => { const card = cards.get(id); card.onsuccess = () => { if (card.result) cards.put({ ...card.result, ...changes }); }; }),
  remove: id => run<void>('readwrite', (cards, saves) => { cards.delete(id); saves.delete(id); }),
};
