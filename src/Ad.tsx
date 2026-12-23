import * as Clipboard from 'expo-clipboard';
import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Image, Linking, Platform, ScrollView, View } from 'react-native';
import { listing, prices, textsOf, track, type Draft } from './api';
import { day, items, M, num, range, ownRange, quart, type Item } from './core';
import { T } from './i18n';
import { limited, say } from './errors';
import { Denied, pick, thumb, type Pic } from './files';
import { get, put, set, uid, type State } from './store';
import { Btn, C, Card, Field, H, Note, Rise, Row, Seg, Tx } from './ui';

export default function Ad({ st, pay }: { st: State; pay: (why: string) => void }) {
  const [pics, setPics] = useState<Pic[]>([]), [d, setD] = useState<Draft | null>(null), [busy, setBusy] = useState(false), [err, setErr] = useState<unknown>(null), [step, setStep] = useState(0);
  const [m, setM] = useState<'vinted' | 'second'>('vinted'), [brand, setBrand] = useState(''), [size, setSize] = useState(''), [edit, setEdit] = useState<Record<string, string>>({}), [copied, setCopied] = useState(''), [kept, setKept] = useState(false);
  const [shot, setShot] = useState<{ low: number; high: number; n: number } | null>(null), [note, setNote] = useState(''), [ask, setAsk] = useState<string | null>(null), [cost, setCost] = useState('');
  useEffect(() => { if (!busy) return; setStep(0); const i = setInterval(() => setStep((s) => Math.min(2, s + 1)), 1400); return () => clearInterval(i); }, [busy]);
  const reset = () => { setD(null); setPics([]); setErr(null); setBrand(''); setSize(''); setEdit({}); setKept(false); setShot(null); setNote(''); setAsk(null); setCost(''); };
  async function run(p: Pic[]) {
    setBusy(true); setErr(null);
    try { const r = await listing(p.map((x) => x.b64)); setD(r); setBrand(r.brand); setSize(r.size); } catch (e) { setErr(e); if (limited(e)) pay('listing'); } finally { setBusy(false); }
  }
  // The phone may need a while to hand over a photo (iCloud): show that, and let the person leave. A late answer of a cancelled turn is dropped.
  const turn = useRef(0), [wait, setWait] = useState(false);
  async function shoot(cam: boolean) {
    const n = ++turn.current; setWait(Platform.OS !== 'web'); setErr(null);
    try { const p = await pick(cam, cam ? 1 : 4); if (n !== turn.current) return; setWait(false); if (!p.length) return; reset(); setPics(p); await run(p); } catch (e) { if (n === turn.current) { setWait(false); setErr(e); } }
  }


  if (wait) return <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', gap: 20, padding: 24 }}><ActivityIndicator color={C.ink} /><Btn kind="text" label={T.cancel} onPress={() => { turn.current++; setWait(false); }} /></View>;
  if (busy) return <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', gap: 20, padding: 24 }}>{pics[0] && <Image source={{ uri: pics[0].uri }} style={{ width: 220, height: 220, borderRadius: 18 }} />}<ActivityIndicator color={C.ink} /><Tx b size={18}>{T.ad.reading[step]}</Tx></View>;
  if (d && d.blocked !== 'no') return <ScrollView contentContainerStyle={{ padding: 18, gap: 14 }}><Image source={{ uri: pics[0].uri }} style={{ width: '100%', height: 260, borderRadius: 16 }} /><Note bad>{T.ad.blocked[d.blocked] ?? T.err.other}</Note><Btn kind="tag" label={T.ad.again} onPress={reset} /></ScrollView>;
  if (d) {
    const v = { brand: brand.trim(), model: d.model, size: size.trim() }, tx = textsOf(d, v), title = edit[m + 't'] ?? tx[m].title, own1 = (b: string) => (st.phrase?.trim() ? b.replace(/(\n\n#|$)/, `\n\n${st.phrase.trim()}$1`) : b), body = edit[m + 'b'] ?? own1(tx[m].body);
    const own = ownRange(st.recs, d.category, v.brand), r = shot ?? own ?? { low: d.price_low, high: d.price_high, n: 0 }, askNow = ask ?? String(r.high);
    const copy = async (what: string, s: string) => { await Clipboard.setStringAsync(s); setCopied(what); setTimeout(() => setCopied(''), 1600); track('copied'); };
    const refine = async () => { setNote(''); try { const p = await pick(false, 1, true); if (!p.length) return; const x = await prices(p[0].b64); if (x.prices.length < 3) setNote(T.ad.noPrices); else setShot(quart(x.prices)); } catch (e) { if (limited(e)) pay('prices'); else setNote(say(e)); } };
    const keep = async () => {
      if (st.tier === 'free' && items(st.recs).filter((i) => !i.sale).length >= 20) return pay('stock');
      const t = (k: 'vinted' | 'second') => ({ title: edit[k + 't'] ?? tx[k].title, body: edit[k + 'b'] ?? own1(tx[k].body) });
      const it: Item = { k: 'item', id: uid(), u: 0, title: t(m).title, made: day(), listed: day(), brand: v.brand || undefined, size: v.size || undefined, category: d.category, ask: num(askNow), cost: num(cost), thumb: await thumb(pics[0]).catch(() => undefined), texts: { vinted: t('vinted'), second: t('second') } };
      put(it); setKept(true);
    };
    return <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ padding: 18, gap: 14, paddingBottom: 40 }}>
      <Row>{pics.map((p) => <Image key={p.uri} source={{ uri: p.uri }} style={{ width: 72, height: 72, borderRadius: 12 }} />)}</Row>
      {(!d.brand || (d.needs_size && !d.size)) && <Rise><Card s={{ backgroundColor: C.soft }}><Row s={{ alignItems: 'flex-start' }}>
        {!d.brand && <Field s={{ flex: 1 }} label={T.ad.noBrand} value={brand} on={setBrand} />}{d.needs_size && !d.size && <Field s={{ flex: 1 }} label={T.ad.noSize} value={size} on={setSize} />}</Row><Tx size={13} dim>{T.ad.skip}</Tx></Card></Rise>}
      <Rise delay={60}><Seg of={[['vinted', 'Vinted'], ['second', M.name]]} value={m} on={setM} /></Rise>
      <Rise delay={120}><Card>
        <Field label={T.ad.title} value={title} on={(s) => setEdit({ ...edit, [m + 't']: s })} /><Btn kind="ink" label={copied === 't' ? '✓ ' + T.ad.copied : T.ad.copyTitle} onPress={() => copy('t', title)} />
        <Field multi label={T.ad.body} value={body} on={(s) => setEdit({ ...edit, [m + 'b']: s })} /><Btn kind="ink" label={copied === 'b' ? '✓ ' + T.ad.copied : T.ad.copyBody} onPress={() => copy('b', body)} />
        <Tx size={14} dim>{T.ad.cond}: {T.ad.conds[d.condition] ?? d.condition}{d.flaws.length ? ` · ${T.ad.flaws}: ${d.flaws.join(', ')}` : ''}</Tx>{st.tier !== 'free' && <Field label={T.ad.mine} value={st.phrase ?? ''} on={(phrase) => set({ phrase })} hint={T.ad.mineHint} />}</Card></Rise>
      <Rise delay={180}><Card><Tx size={14} dim>{T.ad.price}</Tx><Tx b size={34}>{range(r.low, r.high)}</Tx>
        <Tx size={14} dim>{shot ? T.ad.shot(shot.n) : own ? T.ad.own(own.n) : T.ad.guess}</Tx><Btn label={T.ad.useShot} onPress={refine} />{!!note && <Note>{note}</Note>}</Card></Rise>
      <Rise delay={240}><Card>{kept ? <Note>✓ {T.ad.kept}</Note> : <><Row s={{ alignItems: 'flex-start' }}><Field num s={{ flex: 1 }} label={T.item.ask} value={askNow} on={setAsk} /><Field num s={{ flex: 1 }} label={`${T.item.cost} (${T.optional})`} value={cost} on={setCost} /></Row><Btn kind="tag" off={[askNow, cost].some((x) => !!x.trim() && num(x) === undefined)} label={T.ad.keep} onPress={keep} /></>}<Btn label={T.ad.again} onPress={reset} /></Card></Rise>
      <Btn kind="text" label={T.store.report} onPress={() => Linking.openURL(`mailto:hello@guidesdaily.com?subject=${encodeURIComponent('Report: ' + T.name)}&body=${encodeURIComponent(`${title}\n\n${body}\n\n`)}`)} />
    </ScrollView>;
  }
  return <ScrollView contentContainerStyle={{ padding: 18, gap: 16, paddingBottom: 40 }}>
    <View style={{ gap: 6 }}><H size={32}>{T.ad.h}</H><Tx size={17} dim>{T.ad.sub(M.name)}</Tx></View>
    <View style={{ gap: 10 }}><Btn big kind="tag" label={T.ad.shoot} onPress={() => shoot(true)} /><Btn label={T.ad.gallery} onPress={() => shoot(false)} /><Tx size={14} dim center>{T.ad.max}{st.tier === 'free' ? ' ' + T.ad.left(st.left) + '.' : ''}</Tx></View>
    {!!err && !limited(err) && <><Note bad>{say(err)}</Note>{err instanceof Denied && Platform.OS !== 'web' ? <Btn label={T.err.openSettings} onPress={() => Linking.openSettings()} /> : pics.length > 0 && <Btn label={T.retry} onPress={() => run(pics)} />}</>}
    <Rise><Card s={{ padding: 0, overflow: 'hidden', gap: 0 }}><Image source={require('../assets/example.jpg')} accessibilityLabel={T.ad.exAlt} style={{ width: '100%', height: 210 }} resizeMode="cover" />
      <View style={{ padding: 16, gap: 6 }}><Tx size={13} dim>{T.ad.example}</Tx><Tx b size={18}>{T.ad.exTitle}</Tx><Tx size={15}>{T.ad.exBody}</Tx><Tx b size={24}>{range(18, 28)}</Tx></View></Card></Rise>
  </ScrollView>;
}
