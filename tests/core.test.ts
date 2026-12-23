import test from 'node:test';
import assert from 'node:assert/strict';
import { csv, money, setMarket, MARKETS, date, eur, fill, limits, lotCalc, lotState, matchRows, merge, num, ownRange, profit, stale, totals, withMarks, type Item, type Lot, type Rec } from '../src/core.ts';
import { es } from '../src/lang/es.ts';
const lot: Lot = { k: 'lot', id: 'l1', u: 1, name: 'Saco', date: '2026-12-01', cost: 90, ship: 10, count: 20 };
const it = (id: string, o: Partial<Item> = {}): Item => ({ k: 'item', id, u: 1, title: 'Camisa', made: '2026-12-01', ...o });
const sale = (price: number, date = '2026-12-10', platform: 'vinted' | 'wallapop' = 'vinted') => ({ price, fees: 0, ship: 0, date, platform });
test('numbers', () => { assert.deepEqual(['12,50', '12.50', '1.250,00', '1.250', '€ 7', '-3', 'abc', ''].map(num), [12.5, 12.5, 1250, 1250, 7, undefined, undefined, undefined]); assert.equal(eur(1234.5).replace(/\u00a0/g, ' '), '1.234,50 €'); assert.equal(eur(-3).replace(/\u00a0/g, ' '), '−3,00 €'); assert.equal(eur(-0.001).replace(/\u00a0/g, ' '), '0,00 €'); });
test('dates', () => { assert.deepEqual(['3/12/26', '31/02/2026', '03-12-2026', '2026-12-03', ''].map(date), ['2026-12-03', undefined, '2026-12-03', undefined, undefined]); });
test('profit: own cost, lot share, unknown cost', () => {
  assert.equal(profit(it('a', { cost: 4, sale: { ...sale(20), fees: 1, ship: 0.5 } }), []), 14.5);
  assert.equal(profit(it('a', { lot: 'l1', sale: sale(12) }), [lot]), 7);
  const t = totals([it('a', { sale: sale(10) }), it('b', { cost: 2, sale: sale(5, '2026-11-30') }), it('c', { x: 1, sale: sale(99) })], '2026-12-01', '2026-12-31');
  assert.deepEqual([t.n, t.profit, t.noCost], [1, 10, 1]);
});
test('lot calculator', () => {
  const c = lotCalc({ cost: 100, ship: 0, count: 20, pct: 50, avg: 15, fees: 1, want: 30 });
  assert.deepEqual([c.profit, c.sold, c.each, c.max, c.even], [40, 10, 5, 110, 8]); assert.deepEqual(c.scenes.map((s) => s.profit), [-30, 40, 110]);
  assert.equal(lotCalc({ cost: 1, ship: 0, count: 5, pct: 50, avg: 1, fees: 2, want: 0 }).even, Infinity);
  assert.deepEqual([lotState(lot, [lot, it('a', { lot: 'l1', sale: sale(30) }), it('b', { lot: 'l1' })])].map((s) => [s.added, s.sold, s.net]), [[2, 1, -70]]);
});
test('reporting limit: 30 sales or more than 2,000 €, per platform', () => {
  const many = (n: number, p: number) => Array.from({ length: n }, (_, i) => it('i' + i, { sale: sale(p) }));
  assert.equal(limits(many(29, 1), 2026)[0].over, false); assert.equal(limits(many(30, 1), 2026)[0].over, true);
  assert.equal(limits(many(2, 1000), 2026)[0].over, false); assert.equal(limits(many(2, 1000.01), 2026)[0].over, true);
  assert.equal(limits(many(30, 1), 2025)[0].n, 0); assert.equal(limits(many(30, 1), 2026)[1].n, 0);
});
test('marks in the text', () => {
  const s = 'Chaqueta vaquera [MARCA] [MODELO] azul, talla [TALLA].';
  assert.equal(fill(s, { brand: "Levi's", model: '501', size: 'M' }), "Chaqueta vaquera Levi's 501 azul, talla M."); assert.equal(fill(s, {}), 'Chaqueta vaquera azul.');
  assert.equal(fill('Gorra de la marca [MARCA] en color granate.', {}), 'Gorra en color granate.'); assert.equal(fill('Zapatillas negras. Talla [TALLA].', {}), 'Zapatillas negras.');
  assert.equal(fill(withMarks('Chaqueta azul', true), { brand: 'Zara', size: 'M' }), 'Chaqueta azul Zara, talla M'); assert.equal(fill(withMarks('Chaqueta azul', true), {}), 'Chaqueta azul');
  assert.equal(fill('[MARCA] camisa', {}), 'Camisa');
});
test('scan rows: duplicate, match, new, cancelled', () => {
  const rs: Rec[] = [it('a', { title: 'Bolso', sale: sale(9) }), it('b', { title: 'Vaqueros Levi’s' })];
  const m = matchRows([{ title: 'bolso', amount: 9, date: '2026-12-10' }, { title: "Vaqueros Levi's", amount: 20, date: '2026-12-11' }, { title: 'X', amount: 1, date: '', status: 'cancelada' }], rs);
  assert.deepEqual(m.map((r) => [r.dup, r.item?.id, r.on]), [[true, undefined, false], [false, 'b', true], [false, undefined, false]]);
});
test('stale, own range, merge, csv', () => {
  assert.deepEqual(stale([it('a', { listed: '2026-11-20', ask: 20 }), it('b', { listed: '2026-12-20' })], '2026-12-22').map((s) => [s.days, s.next]), [[32, 18]]);
  assert.equal(ownRange([1, 2].map((n) => it('a' + n, { category: 'ropa', sale: sale(n) })), 'ropa'), undefined);
  assert.deepEqual(ownRange([10, 20, 30].map((n) => it('a' + n, { category: 'ropa', sale: sale(n) })), 'ropa'), { low: 20, high: 30, n: 3 });
  assert.equal((merge([it('a', { u: 5, title: 'new' })], [it('a', { u: 3, title: 'old' }), it('b')])[0] as Item).title, 'new');
  const c = csv([lot, it('a', { title: '=HYPERLINK("x");b', cost: 2, sale: sale(1234.5) })], '2026-12-01', '2026-12-31', es.csv);
  assert.ok(c.includes(`"'=HYPERLINK(""x"");b"`) && c.includes('1234,50') && c.includes('Saco'));
});

test('money in every market, read back the same', () => {
  const want = { es: '1.234,50\u00a0€', en: '£1,234.50', fr: '1\u202f234,50\u00a0€', de: '1.234,50\u00a0€', pl: '1\u00a0234,50\u00a0zł', nl: '€\u00a01.234,50' };
  for (const id of Object.keys(MARKETS)) { setMarket(id); if (id in want) assert.equal(money(1234.5), want[id as keyof typeof want]); assert.equal(num(money(1234.5)), 1234.5, id); assert.equal(num(money(1234, false)), 1234, id); assert.equal(num(money(12.5)), 12.5, id); }
  setMarket('en'); assert.ok(csv([it('a', { title: 'Coat, blue', cost: 2, sale: sale(1234.5) })], '2026-12-01', '2026-12-31', es.csv).includes('"Coat, blue",Vinted,1234.50,')); assert.equal(withMarks('Blue coat', true), 'Blue coat [MARCA], size [TALLA]'); setMarket('es');
});
test('a missing size or brand leaves clean text in every language', () => {
  for (const [s, w] of [['Denim jacket [MARCA] blue, size [TALLA]', 'Denim jacket blue'], ['Veste [MARCA] bleue, taille [TALLA]', 'Veste bleue'], ['Giacca [MARCA] blu, taglia [TALLA].', 'Giacca blu.'], ['Jacke [MARCA] blau, Größe [TALLA]', 'Jacke blau'], ['Casaco [MARCA] azul, tamanho [TALLA]', 'Casaco azul'], ['Kurtka [MARCA] niebieska, rozmiar [TALLA]', 'Kurtka niebieska'], ['Jas [MARCA] blauw, maat [TALLA]', 'Jas blauw'], ['Jeansjacke in Größe [TALLA].', 'Jeansjacke.']]) assert.equal(fill(s, {}), w);
});
