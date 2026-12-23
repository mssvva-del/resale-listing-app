// Money and stock logic. Pure functions, tested in tests/core.test.ts. Amounts are euros.
export type Platform = 'vinted' | 'wallapop' | 'ebay' | 'leboncoin' | 'subito' | 'kleinanzeigen' | 'olx' | 'marktplaats' | 'otra';
export interface Sale { price: number; fees: number; ship: number; date: string; platform: Platform; src?: string }
export interface Item { k: 'item'; id: string; u: number; x?: 1; title: string; made: string; brand?: string; size?: string; category?: string; cost?: number; ask?: number; lot?: string; listed?: string; thumb?: string; texts?: { vinted: Text; second: Text }; sale?: Sale }
export interface Lot { k: 'lot'; id: string; u: number; x?: 1; name: string; supplier?: string; date: string; cost: number; ship: number; count: number; plan?: { pct: number; avg: number; fees: number } }
export interface Text { title: string; body: string }
export type Rec = Item | Lot;

/** Where the person sells: second platform, money, and the yearly limit after which a platform reports the seller (sources in web/tools/facts.json). */
export interface Market { id: string; second: Platform; name: string; cur: string; sym: string; before?: boolean; dec: string; thou: string; sep: string; limit: number; limitCur?: string; limText?: string; incl?: boolean; sizeW: string; auth: string; url: string }
const E = { cur: 'EUR', sym: '€', dec: ',', thou: '.', sep: '/', limit: 2000 };
export const MARKETS: Record<string, Market> = {
  es: { ...E, id: 'es', second: 'wallapop', name: 'Wallapop', sizeW: 'talla', auth: 'Agencia Tributaria', url: 'https://sede.agenciatributaria.gob.es/Sede/todas-gestiones/impuestos-tasas/declaraciones-informativas/modelo-238-decl_____informacion-parte-operadores-plataformas/preguntas-frecuentes/dac-7-informacion-vendedores.html' },
  en: { ...E, id: 'en', second: 'ebay', name: 'eBay', cur: 'GBP', sym: '£', before: true, dec: '.', thou: ',', limit: 1700, limText: '€2,000 (≈ £1,700)', sizeW: 'size', auth: 'GOV.UK', url: 'https://www.gov.uk/guidance/selling-goods-or-services-on-a-digital-platform' },
  fr: { ...E, id: 'fr', second: 'leboncoin', name: 'Leboncoin', thou: '\u202f', sizeW: 'taille', auth: 'BOFiP', url: 'https://bofip.impots.gouv.fr/bofip/13765-PGP.html/identifiant=BOI-INT-AEA-30-40-20231213' },
  it: { ...E, id: 'it', second: 'subito', name: 'Subito', sizeW: 'taglia', auth: 'Agenzia delle Entrate', url: 'https://www.agenziaentrate.gov.it/portale/-/comunicato-stampa-del-21-novembre-2023' },
  de: { ...E, id: 'de', second: 'kleinanzeigen', name: 'Kleinanzeigen', incl: true, sep: '.', sizeW: 'Größe', auth: 'PStTG § 4', url: 'https://www.gesetze-im-internet.de/psttg/__4.html' },
  pt: { ...E, id: 'pt', second: 'olx', name: 'OLX', sizeW: 'tamanho', auth: 'Portal das Finanças', url: 'https://info.portaldasfinancas.gov.pt/pt/apoio_contribuinte/questoes_frequentes/pages/faqs-00213.aspx' },
  pl: { ...E, id: 'pl', second: 'olx', name: 'OLX', cur: 'PLN', sym: 'zł', thou: '\u00a0', sep: '.', limitCur: 'EUR', sizeW: 'rozmiar', auth: 'podatki.gov.pl', url: 'https://www.podatki.gov.pl/podatkowa-wspolpraca-miedzynarodowa/dpi-digital-platform-information' },
  nl: { ...E, id: 'nl', second: 'marktplaats', name: 'Marktplaats', before: true, sep: '-', sizeW: 'maat', auth: 'Belastingdienst', url: 'https://www.belastingdienst.nl/wps/wcm/connect/nl/ondernemers/content/wetsvoorstel-eu-richtlijn-gegevensuitwisseling-digitale-platformen-dac7' },
};
export let M: Market = MARKETS.es;
export const setMarket = (id: string) => { M = MARKETS[id] ?? MARKETS.es; };
export const PLATFORM: Record<string, string> = { vinted: 'Vinted', ...Object.fromEntries(Object.values(MARKETS).map((m) => [m.second, m.name])) };

export const r2 = (n: number) => Math.round((n + Number.EPSILON) * 100) / 100;
export const day = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
/** Spanish date on screen, ISO inside. "3/12/26" -> 2026-12-03; not a real day -> undefined. */
export const show = (iso = '') => iso.split('-').reverse().join(M.sep);
export function date(s: string) {
  const m = s.trim().match(/^(\d{1,2})[/.\- ](\d{1,2})[/.\- ](\d{2}|\d{4})$/); if (!m) return undefined;
  const v = `${m[3].length === 2 ? '20' + m[3] : m[3]}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}`, d = new Date(v + 'T00:00:00Z');
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === v ? v : undefined;
}
export const items = (rs: Rec[]) => rs.filter((r): r is Item => r.k === 'item' && !r.x);
export const lots = (rs: Rec[]) => rs.filter((r): r is Lot => r.k === 'lot' && !r.x);
/** "12,50", "12.50", "1.250,00", "1,250.00", "1 250,5 zł" -> number; anything else (or negative) -> undefined. */
export function num(s: string): number | undefined {
  let v = s.replace(/[€£\s\u00a0\u202f]|zł/g, ''); const at = Math.max(v.lastIndexOf(','), v.lastIndexOf('.'));
  // The last separator is the decimal one, unless it is the only kind and cuts groups of three: 1.250 and 1,250 are 1250.
  if (/^\d{1,3}([.,])\d{3}(\1\d{3})*$/.test(v)) v = v.replace(/[.,]/g, ''); else if (at >= 0) v = v.slice(0, at).replace(/[.,]/g, '') + '.' + v.slice(at + 1);
  return /^\d+(\.\d+)?$|^\.\d+$/.test(v) && Number(v) < 1e6 ? Number(v) : undefined;
}
/** Money the way it is written in the market. */
export function money(n: number, cents = true, m: Pick<Market, 'sym' | 'before' | 'dec' | 'thou'> = M) {
  const [a, b] = Math.abs(n).toFixed(cents ? 2 : 0).split('.'), v = a.replace(/\B(?=(\d{3})+$)/g, m.thou) + (b ? m.dec + b : '');
  return (n < 0 && Number(Math.abs(n).toFixed(cents ? 2 : 0)) ? '−' : '') + (m.before ? m.sym + (m.dec === ',' ? '\u00a0' : '') + v : `${v}\u00a0${m.sym}`);
}
export const eur = money;
/** Our own plans are priced in euros everywhere. */
export const price = (n: number, cents = n % 1 !== 0) => money(n, cents, { ...M, sym: '€', before: M.before });
export const limText = () => M.limText ?? (M.limitCur ? price(M.limit) : money(M.limit, false));
export const range = (lo: number, hi: number) => (lo === hi ? money(lo, false) : M.before ? `${money(lo, false)}–${hi}` : `${lo}–${money(hi, false)}`);

/** What the item cost: its own price, else its share of the lot, else unknown. */
export function costOf(i: Item, ls: Lot[]): number | undefined {
  if (i.cost !== undefined) return i.cost;
  const l = i.lot ? ls.find((x) => x.id === i.lot) : undefined;
  return l && l.count > 0 ? (l.cost + l.ship) / l.count : undefined;
}
export const profit = (i: Item, ls: Lot[]) => (i.sale ? r2(i.sale.price - i.sale.fees - i.sale.ship - (costOf(i, ls) ?? 0)) : 0);
/** Totals for sales dated from..to (inclusive). noCost = sales whose cost is unknown, so the profit is too high. */
export function totals(rs: Rec[], from: string, to: string) {
  const ls = lots(rs), sold = items(rs).filter((i) => i.sale && i.sale.date >= from && i.sale.date <= to);
  return { n: sold.length, income: r2(sold.reduce((a, i) => a + i.sale!.price, 0)), costs: r2(sold.reduce((a, i) => a + i.sale!.fees + i.sale!.ship + (costOf(i, ls) ?? 0), 0)),
    profit: r2(sold.reduce((a, i) => a + i.sale!.price - i.sale!.fees - i.sale!.ship - (costOf(i, ls) ?? 0), 0)), noCost: sold.filter((i) => costOf(i, ls) === undefined).length, sold: sold.sort((a, b) => b.sale!.date.localeCompare(a.sale!.date)) };
}
/** Money really back from a lot: what its items brought minus the whole lot price. */
export function lotState(l: Lot, rs: Rec[]) {
  const its = items(rs).filter((i) => i.lot === l.id), sold = its.filter((i) => i.sale), back = r2(sold.reduce((a, i) => a + i.sale!.price - i.sale!.fees - i.sale!.ship, 0)), paid = r2(l.cost + l.ship);
  return { added: its.length, sold: sold.length, back, paid, net: r2(back - paid), planned: l.plan ? lotCalc({ cost: l.cost, ship: l.ship, count: l.count, ...l.plan, want: 0 }).profit : undefined };
}
export interface LotIn { cost: number; ship: number; count: number; pct: number; avg: number; fees: number; want: number }
export function lotCalc(i: LotIn) {
  const net = i.avg - i.fees, at = (pct: number) => { const n = Math.floor((i.count * Math.min(100, Math.max(0, pct))) / 100 + 1e-9); return { pct: Math.min(100, Math.max(0, pct)), n, profit: r2(n * net - i.cost - i.ship) }; };
  const base = at(i.pct);
  return { profit: base.profit, sold: base.n, each: i.count > 0 ? r2((i.cost + i.ship) / i.count) : 0, max: Math.max(0, r2(base.n * net - i.ship - i.want)),
    even: net > 0 ? Math.ceil((i.cost + i.ship) / net - 1e-9) : Infinity, scenes: [at(i.pct - 25), base, at(i.pct + 25)] };
}
/** Sales per platform in a year against the reporting limit: a seller is left out below 30 sales AND up to 2,000 € (DAC7; UK: 1,700 £). */
export function limits(rs: Rec[], year: number) {
  const seen = items(rs).filter((i) => i.sale).map((i) => i.sale!.platform);
  return [...new Set<Platform>(['vinted', M.second, ...seen])].map((platform) => {
    const s = items(rs).filter((i) => i.sale?.platform === platform && i.sale.date.startsWith(String(year))), sum = r2(s.reduce((a, i) => a + i.sale!.price, 0));
    return { platform, n: s.length, sum, over: s.length >= 30 || (!M.limitCur && (M.incl ? sum >= M.limit : sum > M.limit)), leftN: Math.max(0, 30 - s.length), leftSum: Math.max(0, r2(M.limit - sum)) };
  });
}
const days = (a: string, b: string) => Math.round((Date.parse(b) - Date.parse(a)) / 864e5);
export const stale = (rs: Rec[], today = day(), after = 30) => items(rs).filter((i) => !i.sale && i.listed && days(i.listed, today) >= after).map((i) => ({ item: i, days: days(i.listed!, today), next: i.ask ? Math.max(1, Math.round(i.ask * 0.9)) : undefined }));

/** Put brand, model and size where the model left marks; with nothing known, drop the mark and the words that led to it. */
export function fill(s: string, v: { brand?: string; model?: string; size?: string }) {
  return s.replace(/\[MARCA\]/g, v.brand || '\u0000').replace(/\[MODELO\]/g, v.model || '\u0000').replace(/\[TALLA\]/g, v.size || '\u0001')
    .replace(/[,.]?\s*(?:de la |en |in |es (?:de )?(?:la |una )?|w |de |di |da )?(?:talla|número|nº|size|taille|pointure|taglia|numero|größe|gr\.|tamanho|número|rozmiar|maat|schoenmaat)\s*:?\s*(?:es (?:la )?)?\u0001/giu, '').replace(/\u0001/g, '')
    .replace(/\s*,?\s*(?:de la marca|de la marque|della marca|da marca|van het merk|von der marke|marca|marque|marke|marki|merk|brand|modelo|modello|modell|modèle|model|by|from|von|van|di|da|de|od)\s*:?\s*\u0000/giu, '').replace(/\u0000/g, '')
    .replace(/\s+([.,;])/g, '$1').replace(/([.,;])\1+/g, '$1').replace(/,\./g, '.').replace(/(^|\n)\s*[.,;]\s*/g, '$1').replace(/ {2,}/g, ' ').trim().replace(/^\p{Ll}/u, (c) => c.toUpperCase());
}
/** The model may forget a mark when it saw no brand or size. What the seller types must still reach the title. */
export const withMarks = (title: string, needsSize: boolean) => title.replace(/[.\s]+$/, '') + (title.includes('[MARCA]') ? '' : ' [MARCA]') + (needsSize && !title.includes('[TALLA]') ? `, ${M.sizeW} [TALLA]` : '');
const norm = (s = '') => s.toLowerCase().normalize('NFD').replace(/[^a-z0-9]+/g, ' ').trim();
/** Range from the seller's own sales (3 or more of the same category, and brand when known). */
export function ownRange(rs: Rec[], category?: string, brand?: string) {
  const p = items(rs).filter((i) => i.sale && i.category === category && (!brand || norm(i.brand) === norm(brand))).map((i) => i.sale!.price);
  return p.length >= 3 ? quart(p) : undefined;
}
export function quart(p: number[]) { const a = [...p].sort((x, y) => x - y), at = (q: number) => a[Math.round((a.length - 1) * q)]; return { low: Math.round(at(0.25)), high: Math.round(at(0.75)), n: a.length }; }

export interface Row { title: string; amount: number; date: string; status?: string }
/** Scanned rows -> what to do with each: already recorded, matches an item in stock, or new. */
export function matchRows(rows: Row[], rs: Rec[]) {
  const all = items(rs), taken = new Set<string>();
  return rows.map((row) => {
    const t = norm(row.title), dup = all.find((i) => i.sale && !taken.has(i.id) && [i.title, i.sale.src, i.texts?.vinted.title, i.texts?.second.title].some((x) => x && norm(x) === t) && i.sale.price === row.amount && (!row.date || i.sale.date === row.date));
    const hit = dup ?? all.find((i) => !i.sale && !taken.has(i.id) && [i.title, i.texts?.vinted.title, i.texts?.second.title].some((x) => x && norm(x) === t));
    if (hit) taken.add(hit.id);
    return { row, dup: !!dup, item: dup ? undefined : hit, on: !dup && row.status !== 'cancelada' };
  });
}
export function merge(a: Rec[], b: Rec[]) { const m = new Map(a.map((r) => [r.id, r])); for (const r of b) { const o = m.get(r.id); if (!o || o.u < r.u) m.set(r.id, r); } return [...m.values()]; }

export interface CsvWords { head: string[]; total: string; missing: string; note: (n: number) => string; lots: string; lotHead: string[]; other: string }
/** For the accountant: opens in the local Excel (semicolon and decimal comma; in the UK comma and point; BOM). */
export function csv(rs: Rec[], from: string, to: string, w: CsvWords) {
  const sep = M.dec === ',' ? ';' : ',', cell = (v: string | number | undefined) => { let s = v === undefined ? '' : typeof v === 'number' ? v.toFixed(2).replace('.', M.dec) : v; if (typeof v === 'string' && /^[=+\-@\t\r]/.test(s)) s = "'" + s; return /[;,"\n\r]/.test(s) && (s.includes(sep) || /["\n\r]/.test(s)) ? `"${s.replace(/"/g, '""')}"` : s; };
  const ls = lots(rs), t = totals(rs, from, to), L = (...c: (string | number | undefined)[]) => c.map(cell).join(sep);
  return '\uFEFF' + [L(...w.head),
    ...[...t.sold].reverse().map((i) => L(i.sale!.date, i.title, PLATFORM[i.sale!.platform] ?? w.other, i.sale!.price, i.sale!.fees, i.sale!.ship, costOf(i, ls), costOf(i, ls) === undefined ? w.missing : profit(i, ls), ls.find((l) => l.id === i.lot)?.name)),
    L(w.total, '', '', t.income, '', '', '', t.profit), ...(t.noCost ? [L(w.note(t.noCost))] : []), '', L(w.lots), L(...w.lotHead),
    ...ls.filter((l) => l.date >= from && l.date <= to).map((l) => L(l.date, l.name, l.supplier, String(l.count), l.cost, l.ship))].join('\r\n');
}
