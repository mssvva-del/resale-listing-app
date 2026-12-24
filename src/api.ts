import { AppState, Platform } from 'react-native';
import { day, fill, M, merge, withMarks, type Platform as Market, type Rec, type Row } from './core';
import { L } from './i18n';
import { get, set, switchOwner, whenChanged, wipe, type Tier } from './store';

const URL_ = process.env.EXPO_PUBLIC_API ?? '/apps/resale-listing-generator/api/rh';
export class ApiError extends Error { code: number; data: { cents?: number; currency?: string }; constructor(code: number, msg: string, data = {}) { super(msg); this.code = code; this.data = data; } }
async function call<T>(body: object): Promise<T> {
  const s = get(), stop = new AbortController(), t = setTimeout(() => stop.abort(), 60000); let r: Response, j;
  try { r = await fetch(URL_, { method: 'POST', headers: { 'content-type': 'application/json' }, signal: stop.signal, body: JSON.stringify({ lang: L, market: M.id, ...(s.session ? { token: s.session.token } : { device: s.device }), ...body }) }); j = await r.json().catch(() => ({})); } catch { throw new ApiError(0, 'offline'); } finally { clearTimeout(t); }
  if (r.status === 401 && j.error === 'token' && get().session?.token === s.session?.token) set({ session: undefined, tier: 'free', until: undefined });
  if (!r.ok) throw new ApiError(r.status, j.error || 'server', j);
  return j;
}
export interface Draft { blocked: string; what: string; category: string; color: string; brand: string; model: string; size: string; needs_size: boolean; condition: string; flaws: string[]; title_vinted: string; text_vinted: string; title_second: string; text_second: string; hashtags: string[]; price_low: number; price_high: number; left: number }
export const listing = async (images: string[]) => { track('photo'); const d = await call<Draft>({ op: 'listing', images }); set({ left: d.left, listings: get().listings + 1 }); track(get().listings === 1 ? 'first_listing' : 'second_listing'); return d; };
export const scan = (image: string) => call<{ kind: string; platform: Market; rows: Row[] }>({ op: 'scan', image, today: day() });
export const prices = (image: string) => call<{ prices: number[] }>({ op: 'prices', image });
export const textsOf = (d: Draft, v: { brand?: string; model?: string; size?: string }) => ({
  vinted: { title: fill(withMarks(d.title_vinted, d.needs_size), v), body: fill(d.text_vinted, v) + (d.hashtags.length ? '\n\n' + d.hashtags.map((h) => '#' + h).join(' ') : '') }, second: { title: fill(withMarks(d.title_second, d.needs_size), v), body: fill(d.text_second, v) } });

const from = () => { try { const h = new URL(document.referrer).hostname; return h === location.hostname ? '' : h; } catch { return ''; } };
const src = process.env.EXPO_PUBLIC_QA || (Platform.OS === 'web' && navigator.webdriver) ? 'test' : Platform.OS === 'web' ? new URLSearchParams(location.search).get('utm_source') || from() : 'app';
export function track(name: string, note = '') { call({ op: 'ev', name, src: src + note }).catch(() => {}); }
type Me = { tier: Tier; until?: string; via?: 'store' | 'web'; left: number; pay: boolean };
export async function refresh() { try { const m = await call<Me>({ op: 'me' }); set({ tier: m.tier, until: m.until, via: m.via, left: m.left, pay: m.pay }); } catch { /* offline: keep what we know */ } }
/** The store account of this person: the same id as on the server; undefined = not signed in. */
export const userId = (): string | undefined => { const t = get().session?.token; return t ? JSON.parse(atob(t.split('.')[0].replace(/-/g, '+').replace(/_/g, '/'))).user : undefined; };
let userChanged: (id?: string) => Promise<unknown> = async () => {}; export const onUser = (f: typeof userChanged) => { userChanged = f; };
export async function confirmStore(rc: string) { await call({ op: 'store', rc }); await refresh(); }
export const sendCode = (email: string) => call({ op: 'code', email, token: undefined });
export async function signIn(email: string, code: string) {
  const r = await call<{ email: string; token: string; tier: Tier; until?: string }>({ op: 'verify', email, code });
  await switchOwner(r.email);
  // Records made before signing in go to the account.
  set({ session: { email: r.email, token: r.token }, owner: r.email, tier: r.tier, until: r.until, since: 0, dirty: get().recs.map((x) => x.id) });
  await userChanged(userId()).catch(() => {}); await sync(); await refresh();
}
export async function signOut() { await sync(); if (get().dirty.length) throw new ApiError(get().syncFailed ? 500 : 0, 'unsent'); wipe(); await userChanged().catch(() => {}); await refresh(); }
export async function deleteAccount(sure = false) { await call({ op: 'delete', sure }); wipe(); await userChanged().catch(() => {}); await refresh(); }
/** New plan -> payment page. Already paying -> ApiError 409 with the price of the change; call again with sure. */
export async function checkout(plan: string, sure = false) { if (!sure) track('tap_pay'); const r = await call<{ url?: string }>({ op: 'checkout', plan, sure }); if (r.url) location.href = r.url; else await waitPlan((t) => t === (plan.startsWith('pro') ? 'pro' : 'seller')); }
export async function portal() { location.href = (await call<{ url: string }>({ op: 'portal' })).url; }
async function waitPlan(ok: (t: Tier) => boolean) { for (let i = 0; i < 8; i++) { await refresh(); if (ok(get().tier)) return; await new Promise((r) => setTimeout(r, 2500)); } }

let run: Promise<void> | undefined, again = false, timer: ReturnType<typeof setTimeout> | undefined;
export function sync(): Promise<void> {
  if (run) { again = true; return run; }
  return (run = loop().finally(() => { run = undefined; }));
}
async function loop() {
  const token = get().session?.token; if (!token) return;
  try {
    for (let more = true; more || again;) {
      again = false;
      const s = get(), ids = s.dirty.slice(0, 40), sent = s.recs.filter((r) => ids.includes(r.id));
      const r = await call<{ recs: Rec[]; since: number; more: boolean }>({ op: 'sync', since: s.since, recs: sent });
      const now = get(); if (now.session?.token !== token) return; // signed out meanwhile: this answer belongs to nobody here
      const same = new Set(sent.filter((x) => now.recs.find((y) => y.id === x.id)?.u === x.u).map((x) => x.id)); // edited meanwhile = still unsent
      const dirty = now.dirty.filter((d) => !same.has(d) && now.recs.some((x) => x.id === d)), theirs = new Set(r.recs.map((x) => x.id).filter((id) => !dirty.includes(id)));
      set({ recs: merge(now.recs.filter((x) => !theirs.has(x.id)), r.recs), since: r.since, dirty, syncFailed: false }); // nothing unsent here = the server's copy is right, whatever this clock says
      more = r.more || dirty.length > 0;
    }
  } catch (e) { if (e instanceof ApiError && e.code >= 400 && e.code !== 401) set({ syncFailed: true }); /* offline: stays in dirty, sent next time */ }
}
whenChanged(() => { clearTimeout(timer); timer = setTimeout(sync, 1500); });
export async function start() {
  AppState.addEventListener('change', (a) => { if (a === 'active') sync(); }); // sales from the other device before you edit here
  await refresh(); sync();
  if (Platform.OS !== 'web') return; // phones: initStore
  track('visit');
  if (new URLSearchParams(location.search).get('paid')) { await waitPlan((t) => t !== 'free'); history.replaceState(null, '', location.pathname); }
}
