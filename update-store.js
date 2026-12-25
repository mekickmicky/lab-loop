// เก็บสิทธิ์โฟลเดอร์ที่เลือกไว้ (เก็บใน IndexedDB เพราะเก็บ handle ของโฟลเดอร์ได้)
const open = () => new Promise((resolve, reject) => {
  const request = indexedDB.open('lab-loop-update', 1);
  request.onupgradeneeded = () => request.result.createObjectStore('kv');
  request.onsuccess = () => resolve(request.result);
  request.onerror = () => reject(request.error);
});
const run = async (mode, action) => {
  const db = await open();
  try {
    return await new Promise((resolve, reject) => {
      const tx = db.transaction('kv', mode);
      const request = action(tx.objectStore('kv'));
      tx.oncomplete = () => resolve(request.result);
      tx.onerror = tx.onabort = () => reject(tx.error);
    });
  } finally { db.close(); }
};
export const store = {
  get: (key) => run('readonly', (s) => s.get(key)),
  set: (key, value) => run('readwrite', (s) => s.put(value, key)),
  remove: (key) => run('readwrite', (s) => s.delete(key)),
};
