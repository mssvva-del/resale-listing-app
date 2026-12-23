// Phone: one file. AsyncStorage on Android cannot read back a row over ~2 MB (about 400 items with thumbnails).
import AsyncStorage from '@react-native-async-storage/async-storage';
import { File, Paths } from 'expo-file-system';

const at = (k: string) => new File(Paths.document, k + '.json'), fresh = (k: string) => new File(Paths.document, k + '.new.json');
let tail: Promise<unknown> = Promise.resolve();
const queue = <T>(f: () => Promise<T>) => { const p = tail.then(f, f); tail = p.catch(() => {}); return p; }; // saves never overlap
export default {
  getItem: async (k: string) => { if (at(k).exists) return at(k).text();
    if (fresh(k).exists) try { const v = await fresh(k).text(); JSON.parse(v); return v; } catch { /* the very first save was cut short: nothing to lose yet */ }
    return AsyncStorage.getItem(k); },
  /** Written beside, then swapped: a crash in the middle leaves the old file or the complete new one. */
  setItem: (k: string, v: string) => queue(async () => { const n = fresh(k); await n.write(v); const o = at(k); if (o.exists) await o.delete(); await n.move(at(k)); }),
  removeItem: (k: string) => queue(async () => { for (const f of [at(k), fresh(k)]) if (f.exists) await f.delete(); }),
};
