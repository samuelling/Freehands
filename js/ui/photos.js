// Photos of the subject, kept in IndexedDB rather than in the progress state, because
// localStorage is small and shared by every page on the same domain. The state only
// holds a photo's id. Each photo is a downscaled JPEG data URL.

const DB = 'freehands-photos', STORE = 'photos';
let dbp = null;
function db() {
  if (!dbp) dbp = new Promise((res, rej) => {
    const r = indexedDB.open(DB, 1);
    r.onupgradeneeded = () => r.result.createObjectStore(STORE);
    r.onsuccess = () => res(r.result);
    r.onerror = () => rej(r.error);
  });
  return dbp;
}
const tx = async (mode, fn) => { const d = await db(); return new Promise((res, rej) => {
  const t = d.transaction(STORE, mode), req = fn(t.objectStore(STORE));
  t.oncomplete = () => res(req?.result); t.onerror = () => rej(t.error);
}); };

export const putPhoto = (id, dataUrl) => tx('readwrite', s => s.put(dataUrl, id));
export const getPhoto = id => id ? tx('readonly', s => s.get(id)).catch(() => null) : Promise.resolve(null);
export const photoIds = () => tx('readonly', s => s.getAllKeys()).catch(() => []);

// Downscale a picked image file to a JPEG data URL, long edge at most `max` pixels.
export async function shrink(file, max = 1024, quality = 0.82) {
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = () => rej(new Error('That file could not be read as a picture.')); i.src = url; });
    const k = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight));
    const c = document.createElement('canvas');
    c.width = Math.round(img.naturalWidth * k); c.height = Math.round(img.naturalHeight * k);
    c.getContext('2d').drawImage(img, 0, 0, c.width, c.height); // browsers apply the photo's EXIF orientation
    return c.toDataURL('image/jpeg', quality);
  } finally { URL.revokeObjectURL(url); }
}

export function dataUrlToBlob(d) {
  const bin = atob(d.slice(d.indexOf(',') + 1)), a = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) a[i] = bin.charCodeAt(i);
  return new Blob([a], { type: d.slice(5, d.indexOf(';')) });
}
