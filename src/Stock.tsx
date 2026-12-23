import { useState } from 'react';
import { Image, Pressable, ScrollView, View } from 'react-native';
import { costOf, date, M, day, eur, items, lots, num, profit, r2, show, stale, type Item, type Platform } from './core';
import { track } from './api';
import { T } from './i18n';
import { drop, get, put, uid, type State } from './store';
import { ask, Btn, C, Card, Field, H, Note, Row, Seg, Sheet, Tx } from './ui';

const s = (n?: number) => (n === undefined ? '' : String(n).replace('.', M.dec));
export const blank = (): Item => ({ k: 'item', id: uid(), u: 0, title: '', made: day() });
/** One form for a new item, an edit and a sale. */
export function ItemSheet({ item, sell, onClose }: { item: Item; sell?: boolean; onClose: () => void }) {
  const ls = lots(get().recs), fresh = !get().recs.some((r) => r.id === item.id), sv = item.sale;
  const [f, setF] = useState({ title: item.title, cost: s(item.cost), ask: s(item.ask), listed: show(item.listed ?? (fresh && !sell ? day() : '')), price: s(sv?.price ?? (sell ? item.ask : undefined)), fees: s(sv?.fees ?? 0), ship: s(sv?.ship ?? 0), date: show(sv?.date ?? day()) });
  const [lot, setLot] = useState(item.lot ?? ''), [where, setWhere] = useState<Platform>(sv?.platform ?? 'vinted'), [err, setErr] = useState(''), [won, setWon] = useState<Item | null>(null);
  const on = (k: keyof typeof f) => (v: string) => setF({ ...f, [k]: v }), selling = !!sv || !!sell;
  function save() {
    const opt = (v: string) => (v.trim() ? num(v) : undefined), bad = (v: string) => !!v.trim() && num(v) === undefined;
    if (!f.title.trim()) return setErr(T.item.need);
    if ([f.cost, f.ask].some(bad) || (selling && ([f.fees, f.ship].some(bad) || num(f.price) === undefined))) return setErr(T.item.badNum);
    if ((f.listed && !date(f.listed)) || (selling && !date(f.date))) return setErr(T.item.badDate(show('2026-12-31')));
    const next: Item = { ...item, title: f.title.trim(), cost: opt(f.cost), ask: opt(f.ask), lot: lot || undefined, listed: date(f.listed), sale: selling ? { price: num(f.price)!, fees: opt(f.fees) ?? 0, ship: opt(f.ship) ?? 0, date: date(f.date)!, platform: where } : undefined };
    // Only what was changed here, on top of the newest copy: a sale from another device must not vanish.
    const now = (get().recs.find((r) => r.id === item.id) as Item | undefined) ?? item, diff = Object.fromEntries((['title', 'cost', 'ask', 'lot', 'listed', 'sale'] as const).filter((k) => JSON.stringify(next[k]) !== JSON.stringify(item[k])).map((k) => [k, next[k]]));
    if (next.sale && sv?.src) next.sale.src = sv.src;
    put({ ...now, ...diff }); if (selling && !sv) { track('sale_added'); setWon(next); } else onClose();
  }
  const known = won && costOf(won, ls) !== undefined, sum = won ? profit(won, ls) : 0;
  if (won) return <Sheet title={known ? T.item.won : T.item.got} onClose={onClose}><View style={{ alignItems: 'center', paddingVertical: 50, gap: 16 }}><Tx size={18}>{f.title}</Tx><Tx b size={60} s={{ color: !known ? C.ink : sum < 0 ? C.lose : C.win }}>{eur(sum)}</Tx></View>{!known && <Note>{T.item.noCost}</Note>}<Btn kind="tag" label={T.close} onPress={onClose} /></Sheet>;
  const share = !f.cost && lot ? costOf({ ...item, cost: undefined, lot }, ls) : undefined;
  return <Sheet title={fresh && !sell ? T.item.new : item.title || T.item.new} onClose={onClose} foot={<><Btn kind="tag" label={T.save} onPress={save} />{!!err && <Tx center role="alert" s={{ color: C.lose, marginTop: 8 }}>{err}</Tx>}</>}>
    {selling && <Card><Tx b>{T.item.saleH}</Tx><Row s={{ alignItems: 'flex-start' }}><Field num s={{ flex: 1 }} label={T.item.price} value={f.price} on={on('price')} /><Field num s={{ flex: 1 }} label={T.item.cost} value={f.cost} on={on('cost')} hint={share !== undefined ? T.item.fromLot(eur(share)) : undefined} /></Row><Field label={T.item.date} value={f.date} on={on('date')} />
      <Tx size={14} dim>{T.item.where}</Tx><Seg of={[['vinted', 'Vinted'], [M.second, M.name], ['otra', T.other]]} value={where} on={setWhere} />
      <Row s={{ alignItems: 'flex-end' }}><Field num s={{ flex: 1 }} label={T.item.fees} value={f.fees} on={on('fees')} /><Field num s={{ flex: 1 }} label={T.item.ship} value={f.ship} on={on('ship')} /></Row></Card>}
    <Card>{!!item.thumb && <Image source={{ uri: item.thumb }} style={{ width: 96, height: 96, borderRadius: 12 }} />}<Field label={T.item.name} value={f.title} on={on('title')} />
      {!selling && <Row s={{ alignItems: 'flex-start' }}><Field num s={{ flex: 1 }} label={T.item.cost} value={f.cost} on={on('cost')} hint={share !== undefined ? T.item.fromLot(eur(share)) : undefined} /><Field num s={{ flex: 1 }} label={T.item.ask} value={f.ask} on={on('ask')} /></Row>}
      {!selling && <Field label={T.item.listed} value={f.listed} on={on('listed')} />}
      {ls.length > 0 && <><Tx size={14} dim>{T.item.lot}</Tx><Row s={{ flexWrap: 'wrap' }}>{[{ id: '', name: T.item.none }, ...ls].map((l) => <Btn key={l.id} kind={lot === l.id ? 'ink' : 'line'} label={l.name} onPress={() => setLot(l.id)} />)}</Row></>}</Card>
    {item.texts && <Card><Tx b>{T.item.texts}</Tx><Tx size={15}>{item.texts.vinted.body}</Tx></Card>}
    {!fresh && <Row s={{ justifyContent: 'space-between' }}>{sv ? <Btn kind="text" label={T.item.undo} onPress={() => { put({ ...item, sale: undefined }); onClose(); }} /> : <View />}<Btn kind="text" label={T.del} onPress={() => ask(T.item.delAsk, T.del, () => { drop(item); onClose(); })} /></Row>}
  </Sheet>;
}

export default function Stock({ st, pay, go }: { st: State; pay: (why: string) => void; go: (tab: 'ad') => void }) {
  const [tab, setTab] = useState<'for' | 'sold'>('for'), [open, setOpen] = useState<{ item: Item; sell?: boolean } | null>(null), [q, setQ] = useState(''), [note, setNote] = useState('');
  const ls = lots(st.recs), all = items(st.recs), live = all.filter((i) => !i.sale), old = st.tier === 'free' ? [] : stale(st.recs), oldOf = new Map(old.map((o) => [o.item.id, o]));
  const list = (tab === 'for' ? [...live].sort((a, b) => (oldOf.get(b.id)?.days ?? 0) - (oldOf.get(a.id)?.days ?? 0) || b.made.localeCompare(a.made)) : all.filter((i) => i.sale).sort((a, b) => b.sale!.date.localeCompare(a.sale!.date))).filter((i) => i.title.toLowerCase().includes(q.trim().toLowerCase()));
  const add = () => (st.tier === 'free' && live.length >= 20 ? pay('stock') : setOpen({ item: blank() }));
  return <><ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ padding: 18, gap: 14, paddingBottom: 40 }}>
    <Row s={{ justifyContent: 'space-between' }}><H>{T.stock.h}</H>{all.length > 0 && <Btn label={T.stock.add} onPress={add} />}</Row>
    {!all.length ? <Card><Tx size={17}>{T.stock.empty}</Tx><Btn kind="tag" label={T.stock.emptyAd} onPress={() => go('ad')} /><Btn label={T.stock.emptyBtn} onPress={add} /></Card> : <>
      <Tx dim>{T.stock.all(live.length)} · <Tx b>{eur(r2(live.reduce((a, i) => a + (costOf(i, ls) ?? 0), 0)))}</Tx> {T.stock.tied}</Tx>
      {old.length > 0 && tab === 'for' && <Note>{T.stock.stale(old.length)}</Note>}{!!note && <Note>✓ {note}</Note>}
      <Seg of={[['for', T.stock.for], ['sold', T.stock.sold]]} value={tab} on={setTab} />{all.length > 8 && <Field label={T.stock.search} value={q} on={setQ} />}
      {list.map((i) => { const o = oldOf.get(i.id); return <Card key={i.id} s={{ padding: 12 }}><Pressable accessibilityRole="button" onPress={() => setOpen({ item: i })}><Row>
        {i.thumb ? <Image source={{ uri: i.thumb }} style={{ width: 60, height: 60, borderRadius: 10 }} /> : <View style={{ width: 60, height: 60, borderRadius: 10, backgroundColor: C.bg }} />}
        <View style={{ flex: 1 }}><Tx b lines={2}>{i.title}</Tx><Tx size={14} dim>{costOf(i, ls) !== undefined ? `${T.item.cost} ${eur(costOf(i, ls)!)}` : ''}{o ? ` · ${T.stock.days(o.days)}` : ''}</Tx></View>
        {i.sale && costOf(i, ls) === undefined ? <Tx size={14} dim>{T.money.noCost1}</Tx> : i.sale ? <Tx b size={18} s={{ color: profit(i, ls) < 0 ? C.lose : C.win }}>{eur(profit(i, ls))}</Tx> : i.ask ? <Tx b size={18}>{eur(i.ask)}</Tx> : null}</Row></Pressable>
        {!i.sale && <Row>{o?.next && o.next < i.ask! && <Btn s={{ flex: 1 }} label={T.stock.lower(eur(o.next, false))} onPress={() => { put({ ...i, ask: o.next, listed: day() }); setNote(T.stock.lowered); }} />}<Btn s={{ flex: 1 }} kind="ink" label={T.stock.sell} onPress={() => setOpen({ item: i, sell: true })} /></Row>}</Card>; })}</>}
  </ScrollView>{open && <ItemSheet {...open} onClose={() => setOpen(null)} />}</>;
}
