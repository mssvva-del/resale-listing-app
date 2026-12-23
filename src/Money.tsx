import { useState } from 'react';
import { ActivityIndicator, Linking, Pressable, ScrollView, View } from 'react-native';
import { scan, track } from './api';
import { M, PLATFORM, costOf, csv, date, day, eur, items, limits, lots, matchRows, limText, num, profit, show, totals, type Item, type Platform } from './core';
import { L, T } from './i18n';
import { limited, say } from './errors';
import { pick, savePdf, saveText } from './files';
import { blank, ItemSheet } from './Stock';
import { get, put, uid, type State } from './store';
import { Btn, C, Card, Count, Field, H, Note, Row, Seg, Sheet, Tx } from './ui';

const plat = (p: Platform) => PLATFORM[p] ?? T.other;
type Line = ReturnType<typeof matchRows>[number] & { cost: string; date: string };
function ScanSheet({ first, from, onClose }: { first: Line[]; from: Platform | ''; onClose: (n: number) => void }) {
  const [ls, setLs] = useState(first), [where, setWhere] = useState<Platform | ''>(from), n = ls.filter((l) => l.on).length;
  const upd = (i: number, p: Partial<Line>) => setLs(ls.map((l, k) => (k === i ? { ...l, ...p } : l)));
  const bad = ls.some((l) => l.on && (!date(l.date) || (!!l.cost && num(l.cost) === undefined)));
  const save = () => { if (!where) return; put(...ls.filter((l) => l.on).map((l): Item => ({ ...(l.item ?? { ...blank(), id: uid(), title: l.row.title }), ...(l.cost ? { cost: num(l.cost) } : {}), sale: { price: l.row.amount, fees: 0, ship: 0, date: date(l.date)!, platform: where, src: l.row.title } }))); track('sale_added'); onClose(n); };
  return <Sheet title={T.scan.h} onClose={() => onClose(0)} foot={<><Btn kind="tag" off={!n || bad || !where} label={T.scan.ok(n)} onPress={save} />{bad && <Tx center size={14} s={{ marginTop: 6 }}>{T.item.badDate(show('2026-12-31'))}</Tx>}</>}>
    <Tx dim>{T.scan.sub(ls.length)}</Tx>{!where && <Note>{T.scan.where}</Note>}<Seg of={[['vinted', 'Vinted'], [M.second, M.name], ['otra', T.other]]} value={where} on={setWhere} />
    {ls.map((l, i) => <Card key={i} s={{ opacity: l.on ? 1 : 0.6 }}><Pressable role="checkbox" aria-checked={l.on} onPress={() => upd(i, { on: !l.on })} style={{ minHeight: 44, justifyContent: 'center' }}><Row><View style={{ width: 26, height: 26, borderRadius: 7, borderWidth: 2, borderColor: C.ink, backgroundColor: l.on ? C.ink : C.card, alignItems: 'center', justifyContent: 'center' }}><Tx b size={15} s={{ color: '#fff' }}>{l.on ? '✓' : ''}</Tx></View>
      <View style={{ flex: 1 }}><Tx b>{l.row.title}</Tx>{(l.dup || l.item || l.row.status === 'cancelada') && <Tx size={14} dim>{l.dup ? T.scan.dup : l.item ? T.scan.match : T.scan.cancelled}</Tx>}</View><Tx b size={18}>{eur(l.row.amount)}</Tx></Row></Pressable>
      {l.on && <Row s={{ alignItems: 'flex-start' }}><Field s={{ flex: 1 }} label={T.item.date} value={l.date} on={(v) => upd(i, { date: v })} hint={l.date ? undefined : T.scan.nodate} />{(!l.item || l.item.cost === undefined) && <Field num s={{ flex: 1 }} label={`${T.scan.cost} (${T.optional})`} value={l.cost} on={(v) => upd(i, { cost: v })} />}</Row>}</Card>)}
  </Sheet>;
}
const esc = (x: string) => x.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);
export default function Money({ st, pay }: { st: State; pay: (why: string) => void }) {
  const now = new Date(), [per, setPer] = useState<'month' | 'year'>('month'), [off, setOff] = useState(0), [busy, setBusy] = useState(false), [note, setNote] = useState<{ t: string; bad?: boolean } | null>(null), [lines, setLines] = useState<{ l: Line[]; p: Platform | '' } | null>(null), [open, setOpen] = useState<{ item: Item; sell?: boolean } | null>(null);
  const d = per === 'month' ? new Date(now.getFullYear(), now.getMonth() + off, 1) : new Date(now.getFullYear() + off, 0, 1), from = day(d), to = day(per === 'month' ? new Date(d.getFullYear(), d.getMonth() + 1, 0) : new Date(d.getFullYear(), 11, 31)), name = per === 'month' ? d.toLocaleDateString(L, { month: 'long', year: 'numeric' }) : String(d.getFullYear());
  const t = totals(st.recs, from, to), ls = lots(st.recs), any = items(st.recs).some((i) => i.sale), lim = limits(st.recs, d.getFullYear());
  async function shot() {
    setNote(null); track('scan_try');
    try {
      const p = await pick(false, 1, true); if (!p.length) return; setBusy(true);
      const r = await scan(p[0].b64);
      if (r.kind === 'compras') return setNote({ t: T.scan.buys, bad: true }); if (r.kind === 'otro' || !r.rows.length) return setNote({ t: T.scan.none, bad: true });
      setLines({ p: r.platform === 'otra' ? '' : r.platform, l: matchRows(r.rows, get().recs).map((l) => ({ ...l, cost: '', date: show(l.row.date) })) });
    } catch (e) { if (limited(e)) pay('scan'); else setNote({ t: say(e), bad: true }); } finally { setBusy(false); }
  }
  function exp(pdf: boolean) {
    if (st.tier !== 'pro') return pay('export');
    track('export'); if (!pdf) return void saveText(`${T.pdf.file}-${from}-${to}.csv`, csv(st.recs, from, to, T.csv));
    const c = (v?: number) => `<td style="text-align:right">${v === undefined ? '—' : eur(v)}</td>`;
    savePdf(`<html lang="${L}"><meta charset="utf-8"><title>${T.pdf.h} ${esc(name)}</title><style>body{font:12px Helvetica,Arial;margin:28px}table{width:100%;border-collapse:collapse;margin:14px 0}td,th{padding:6px;border-bottom:1px solid #ddd;text-align:left}</style><h1>${T.pdf.h}, ${esc(name)}</h1><p>${T.money.income}: ${eur(t.income)} · ${T.money.costs}: ${eur(t.costs)} · ${T.csv.head[7]}: <b>${eur(t.profit)}</b> · ${T.money.n(t.n)}${t.noCost ? ` · ${T.csv.note(t.noCost)}` : ''}</p><table><tr>${T.csv.head.slice(0, 8).map((h) => `<th>${h}</th>`).join('')}</tr>${[...t.sold].reverse().map((i) => `<tr><td>${show(i.sale!.date)}</td><td>${esc(i.title)}</td><td>${plat(i.sale!.platform)}</td>${c(i.sale!.price)}${c(i.sale!.fees)}${c(i.sale!.ship)}${c(costOf(i, ls))}${c(costOf(i, ls) === undefined ? undefined : profit(i, ls))}</tr>`).join('')}</table><p>${T.name}. ${T.pdf.foot}</p></html>`);
  }
  const miss = t.sold.find((i) => costOf(i, ls) === undefined);
  return <><ScrollView contentContainerStyle={{ padding: 18, gap: 14, paddingBottom: 40 }}><H>{T.money.h}</H>
    <Card s={{ alignItems: 'stretch', paddingVertical: 20 }}><Seg of={[['month', T.money.month], ['year', T.money.year]]} value={per} on={(v) => { setPer(v); setOff(0); }} />
      <Row s={{ justifyContent: 'space-between' }}><Btn kind="text" label="←" onPress={() => setOff(off - 1)} s={{ minWidth: 46 }} /><Tx b>{name}</Tx><Btn kind="text" off={off >= 0} label="→" onPress={() => setOff(off + 1)} s={{ minWidth: 46 }} /></Row>
      {t.noCost > 0 && <Tx center dim>{t.noCost === t.n ? T.money.gross : T.money.atMost}</Tx>}
      <Count to={t.profit} show={eur} style={{ fontSize: 54, lineHeight: 62, fontWeight: '800', textAlign: 'center', letterSpacing: -1.5, color: !t.n ? C.dim : t.noCost ? C.ink : t.profit < 0 ? C.lose : C.win, fontVariant: ['tabular-nums'] }} />
      <Tx center dim>{t.n ? `${T.money.n(t.n)} · ${T.money.income} ${eur(t.income)} · ${T.money.costs} ${eur(t.costs)}` : any ? T.money.noneYet : T.money.empty}</Tx></Card>
    {miss && <Pressable accessibilityRole="button" onPress={() => setOpen({ item: miss })}><Note>{T.money.noCost(t.noCost)}</Note></Pressable>}
    {busy ? <Card><ActivityIndicator color={C.ink} /><Tx center>{T.scan.reading}</Tx></Card> : <><Btn big kind="tag" label={T.money.scan} onPress={shot} /><Btn label={T.money.manual} onPress={() => setOpen({ item: blank(), sell: true })} /></>}
    {note && <Note bad={note.bad}>{note.t}</Note>}
    {t.sold.length > 0 && <Card>{t.sold.slice(0, 50).map((i) => <Pressable key={i.id} accessibilityRole="button" onPress={() => setOpen({ item: i })} style={{ minHeight: 44, justifyContent: 'center' }}><Row><View style={{ flex: 1 }}><Tx lines={1}>{i.title}</Tx><Tx size={13} dim>{show(i.sale!.date)} · {plat(i.sale!.platform)}</Tx></View>{costOf(i, ls) === undefined ? <Tx size={14} dim>{T.money.noCost1}</Tx> : <Tx b s={{ color: profit(i, ls) < 0 ? C.lose : C.win }}>{eur(profit(i, ls))}</Tx>}</Row></Pressable>)}</Card>}
    {t.n > 0 && <Card><Tx b>{T.money.export}</Tx><Row><Btn s={{ flex: 1 }} label={T.money.csv} onPress={() => exp(false)} /><Btn s={{ flex: 1 }} label={T.money.pdf} onPress={() => exp(true)} /></Row></Card>}
    <Card><Tx b size={18}>{T.money.limH(d.getFullYear())}</Tx><Tx size={15} dim>{T.money.limSub(limText())}</Tx>{lim.map((p) => <View key={p.platform} style={{ gap: 6, marginTop: 6 }}><Row s={{ justifyContent: 'space-between' }}><Tx b>{plat(p.platform)}</Tx><Tx size={15}>{p.n} / 30 · {eur(p.sum, false)} / {M.limitCur ? limText() : eur(M.limit, false)}</Tx></Row>
      <View style={{ height: 10, borderRadius: 5, backgroundColor: C.bg, overflow: 'hidden' }}><View style={{ height: 10, borderRadius: 5, width: `${Math.min(100, Math.max(p.n / 30, M.limitCur ? 0 : p.sum / M.limit) * 100)}%`, backgroundColor: p.over ? C.ink : C.tag }} /></View><Tx size={14} b={p.over}>{p.over ? T.money.limOver : T.money.limLeft(p.leftN, M.limitCur ? limText() : eur(p.leftSum, false))}</Tx></View>)}
      <Tx size={13} dim>{T.money.limOnly} {T.money.limLegal}</Tx>{!!M.url && <Btn kind="text" s={{ alignSelf: 'flex-start' }} label={T.money.limLink(M.auth)} onPress={() => Linking.openURL(M.url)} />}</Card>
  </ScrollView>{open && <ItemSheet {...open} onClose={() => setOpen(null)} />}{lines && <ScanSheet first={lines.l} from={lines.p} onClose={(n) => { setLines(null); if (n) setNote({ t: '✓ ' + T.scan.saved(n) }); }} />}</>;
}
