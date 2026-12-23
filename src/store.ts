// Everything the user has, on the device; signed in = the same records on every device (server keeps the newest edit).
import AsyncStorage from './disk';
import { merge, type Rec } from './core';

export type Tier = 'free' | 'seller' | 'pro';
export interface State { ready: boolean; recs: Rec[]; device: string; session?: { email: string; token: string }; owner?: string; gen?: number; unread?: boolean; syncFailed?: boolean; tier: Tier; until?: string; via?: 'store' | 'web'; consent?: boolean; left: number; pay: boolean; listings: number; phrase?: string; lang?: string; market?: string; since: number; dirty: string[]; saveFailed?: boolean }
let st: State = { ready: false, recs: [], device: '', tier: 'free', left: 3, pay: false, listings: 0, since: 0, dirty: [] };
const subs = new Set<() => void>(), KEY = 'rh1';
export const get = () => st;
export const subscribe = (f: () => void) => { subs.add(f); return () => { subs.delete(f); }; };
export const uid = () => Date.now().toString(36) + '-' + Array.from({ length: 12 }, () => Math.floor(Math.random() * 36).toString(36)).join('');
export function set(p: Partial<State>) {
  st = { ...st, ...p }; subs.forEach((f) => f());
  const { ready, saveFailed, unread, syncFailed, ...keep } = st;
  // ponytail: one JSON value; the browser allows ~5 MB, about 1,000 items with thumbnails (the phone writes a file, see disk.ts). IndexedDB/SQLite when someone gets there.
  if (ready && !unread) AsyncStorage.setItem(KEY, JSON.stringify(keep)).then(() => { if (st.saveFailed) { st = { ...st, saveFailed: false }; subs.forEach((f) => f()); } }, () => { if (!st.saveFailed) { st = { ...st, saveFailed: true }; subs.forEach((f) => f()); } });
}
export async function load() {
  let raw: string | null = null, s: Partial<State> = {}, unread = false;
  // Not readable is not the same as empty: keep what is on the disk and write nothing over it.
  try { raw = await AsyncStorage.getItem(KEY); s = JSON.parse(raw || '{}'); } catch { unread = true; }
  st = { ...st, ...s, unread, ready: true }; set({ device: st.device || uid() });
  if (typeof window !== 'undefined' && window.addEventListener && typeof localStorage !== 'undefined') window.addEventListener('storage', (e) => { if (e.key === KEY && e.newValue) fromTab(JSON.parse(e.newValue)); });
}
/** Another tab saved: take its records too, or the next save here would erase them. A sign-in, sign-out or wipe there counts here as it is. */
export function fromTab(d: State) {
  const whole = d.gen !== st.gen || d.session?.token !== st.session?.token, at = new Map(d.recs.map((r) => [r.id, r.u]));
  st = { ...st, ...d, ...(whole ? {} : { recs: merge(d.recs, st.recs), dirty: [...new Set([...d.dirty, ...st.dirty.filter((id) => (st.recs.find((r) => r.id === id)?.u ?? 0) > (at.get(id) ?? -1))])] }) };
  subs.forEach((f) => f());
}
let onChange = () => {}; export const whenChanged = (f: () => void) => { onChange = f; };
/** Save records (new or edited); each gets a fresh edit time, so the newest edit wins on other devices. */
export function put(...rs: Rec[]) { const u = Date.now(), v = rs.map((r) => ({ ...r, u: Math.max(u, r.u + 1) })); set({ recs: merge(st.recs, v), dirty: [...new Set([...st.dirty, ...v.map((r) => r.id)])] }); onChange(); }
export const drop = (r: Rec) => put({ ...r, x: 1, ...(r.k === 'item' ? { thumb: undefined, texts: undefined } : {}) });
export const wipe = () => set({ recs: [], dirty: [], since: 0, session: undefined, owner: undefined, phrase: undefined, tier: 'free', until: undefined, via: undefined, gen: (st.gen ?? 0) + 1 });
/** Somebody else signs in here: the previous account's unsent records wait for their owner and never reach the new one. */
export async function switchOwner(email: string) {
  const left = 'rh_left_';
  if (st.owner && st.owner !== email) { const mine = st.recs.filter((r) => st.dirty.includes(r.id)); if (mine.length) await AsyncStorage.setItem(left + st.owner, JSON.stringify(mine)); wipe(); }
  const back = JSON.parse((await AsyncStorage.getItem(left + email)) || '[]') as Rec[];
  if (back.length) { set({ recs: merge(st.recs, back) }); await AsyncStorage.removeItem(left + email); }
}
