import { useState } from 'react';
import { ScrollView, View } from 'react-native';
import { day, eur, lotCalc, lots, M, lotState, num, show, type Lot } from './core';
import { T } from './i18n';
import { drop, put, uid, type State } from './store';
import { ask, Btn, C, Card, Count, Field, H, Row, Sheet, Tx } from './ui';

export default function Lots({ st, pay }: { st: State; pay: (why: string) => void }) {
  const [ex, setEx] = useState(true), [f, setF] = useState({ cost: '200', ship: '0', count: '40', pct: '60', avg: '12', fees: `0${M.dec}5`, want: '60' }), [buy, setBuy] = useState<{ name: string; supplier: string } | null>(null);
  const on = (k: keyof typeof f) => (v: string) => { setF({ ...f, [k]: v }); setEx(false); }, v = (k: keyof typeof f) => num(f[k]) ?? 0;
  const i = { cost: v('cost'), ship: v('ship'), count: Math.floor(v('count')), pct: v('pct'), avg: v('avg'), fees: v('fees'), want: v('want') }, c = lotCalc(i), gap = c.max - i.cost, mine = lots(st.recs).sort((a, b) => b.date.localeCompare(a.date));
  const save = () => { put({ k: 'lot', id: uid(), u: 0, name: buy!.name.trim() || `${T.lots.def} ${mine.length + 1}`, supplier: buy!.supplier.trim() || undefined, date: day(), cost: i.cost, ship: i.ship, count: i.count, plan: { pct: i.pct, avg: i.avg, fees: i.fees } } as Lot); setBuy(null); };
  return <><ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ padding: 18, gap: 14, paddingBottom: 40 }}><View style={{ gap: 6 }}><H>{T.lots.h}</H><Tx dim>{T.lots.sub}</Tx></View>
    <Card s={{ alignItems: 'center', paddingVertical: 20, gap: 4 }}>{ex && <Tx size={14} dim center>{T.lots.ex}</Tx>}<Tx dim>{T.lots.max}</Tx><Count to={c.max} show={(n) => eur(n, false)} style={{ fontSize: 54, lineHeight: 62, fontWeight: '800', letterSpacing: -1.5, color: C.ink, fontVariant: ['tabular-nums'] }} /><Tx b s={{ color: gap < 0 ? C.lose : C.win }}>{gap < 0 ? T.lots.over(eur(-gap, false)) : T.lots.under(eur(gap, false))}</Tx></Card>
    <Card>{([['cost', 'want'], ['count', 'pct'], ['avg', 'fees']] as const).map((r) => <Row key={r[0]} s={{ alignItems: 'flex-end' }}>{r.map((k) => <Field key={k} num s={{ flex: 1 }} label={T.lots[k]} value={f[k]} on={on(k)} />)}</Row>)}<Field num label={T.lots.ship} value={f.ship} on={on('ship')} /></Card>
    <Row s={{ alignItems: 'stretch' }}>{c.scenes.map((s, k) => <Card key={k} s={{ flex: 1, padding: 12, gap: 2 }}><Tx size={13} dim>{T.lots.sc[k]}</Tx><Tx b size={19} s={{ color: s.profit < 0 ? C.lose : C.win }}>{eur(s.profit, false)}</Tx><Tx size={13} dim>{T.lots.sold(s.n)}</Tx></Card>)}</Row>
    <Tx dim center>{T.lots.each(eur(c.each))} · {Number.isFinite(c.even) && c.even <= i.count ? T.lots.even(c.even) : T.lots.never}</Tx>
    <Btn kind="tag" off={!i.count} label={st.tier === 'pro' ? T.lots.keepIt : T.lots.keepPro} onPress={() => (st.tier === 'pro' ? setBuy({ name: '', supplier: '' }) : pay('lot'))} />
    {mine.length > 0 && <><H size={22}>{T.lots.mine}</H>{mine.map((l) => { const s = lotState(l, st.recs); return <Card key={l.id}><Row s={{ justifyContent: 'space-between' }}><View style={{ flex: 1 }}><Tx b size={18}>{l.name}</Tx><Tx size={14} dim>{show(l.date)}{l.supplier ? ` · ${l.supplier}` : ''}</Tx></View><Tx b size={22} s={{ color: s.net < 0 ? C.lose : C.win }}>{eur(s.net, false)}</Tx></Row>
      <View style={{ height: 10, borderRadius: 5, backgroundColor: C.bg, overflow: 'hidden' }}><View style={{ height: 10, width: `${s.paid ? Math.min(100, Math.max(0, (s.back / s.paid) * 100)) : 100}%`, backgroundColor: s.net < 0 ? C.tag : C.win }} /></View><Tx size={14}>{T.lots.back(eur(s.back, false), eur(s.paid, false))}{s.planned !== undefined ? ` · ${T.lots.plan} ${eur(s.planned, false)}` : ''}</Tx>
      <Row s={{ justifyContent: 'space-between' }}><Tx size={14} dim s={{ flex: 1 }}>{T.lots.in(s.sold, s.added, l.count)}</Tx><Btn kind="text" label={T.del} onPress={() => ask(T.lots.delAsk, T.del, () => drop(l))} /></Row></Card>; })}</>}
  </ScrollView>{buy && <Sheet title={T.lots.keepIt} onClose={() => setBuy(null)} foot={<Btn kind="tag" label={T.save} onPress={save} />}><Card><Field label={T.lots.name} value={buy.name} on={(name) => setBuy({ ...buy, name })} ph={`${T.lots.def} ${mine.length + 1}`} /><Field label={`${T.lots.supplier} (${T.optional})`} value={buy.supplier} on={(supplier) => setBuy({ ...buy, supplier })} /><Tx dim>{T.lots.cost}: {eur(i.cost + i.ship)} · {T.stock.all(i.count)}</Tx></Card></Sheet>}</>;
}
