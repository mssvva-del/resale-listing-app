import { useEffect, useState } from 'react';
import { Linking, Platform, Pressable, View } from 'react-native';
import { ApiError, checkout, deleteAccount, portal, sendCode, signIn, signOut, track } from './api';
import { M, money, price } from './core';
import { apply, COUNTRIES, L, LANGS, T } from './i18n';
import { say } from './errors';
import { buy, loadPrices, priceOf, restore } from './purchases';
import { get, set, wipe, type State } from './store';
import { ask, Btn, C, Card, Field, Note, Row, Seg, Sheet, Tx } from './ui';

const APP = Platform.OS !== 'web', SITE = (!APP && location.origin?.startsWith('http') ? location.origin : 'https://guidesdaily.com') + '/apps/resale-listing-generator', site = (p: string) => `${SITE}${L === 'en' ? '' : '/' + L}/${p}`;
// Approved by Sergey 22 Dec 2026. tools/dodo_setup.mjs creates the same prices.
export const PRICE = { seller_month: 5.99, seller_year: 39, pro_month: 19.99, pro_year: 149 };
export function SignIn({ done }: { done?: () => void }) {
  const [mail, setMail] = useState(''), [code, setCode] = useState(''), [sent, setSent] = useState(false), [busy, setBusy] = useState(false), [err, setErr] = useState('');
  const run = async (f: () => Promise<unknown>, on?: (e: unknown) => string) => { setBusy(true); setErr(''); try { await f(); return true; } catch (e) { setErr(on?.(e) ?? say(e)); return false; } finally { setBusy(false); } };
  return <Card>{!sent ? <><Field label={T.me.email} value={mail} on={setMail} auto="email" mode="email" /><Btn kind="ink" off={busy || !/^\S+@\S+\.\S{2,}$/.test(mail.trim())} label={T.me.send} onPress={async () => { if (await run(() => sendCode(mail.trim()), (e) => (e instanceof ApiError && e.code === 400 ? T.me.badMail : say(e)))) setSent(true); }} /></>
    : <><Tx dim>{T.me.sent(mail.trim())}</Tx><Field label={T.me.code} value={code} on={(v) => setCode(v.replace(/\D/g, '').slice(0, 6))} auto="one-time-code" mode="numeric" /><Btn kind="ink" off={busy || code.length !== 6} label={T.me.enter} onPress={async () => { if (await run(() => signIn(mail.trim(), code), (e) => (e instanceof ApiError && e.code === 401 ? T.me.bad : say(e)))) done?.(); }} /><Btn kind="text" label={T.back} onPress={() => { setSent(false); setCode(''); setErr(''); }} /></>}
    {!!err && <Note bad>{err}</Note>}</Card>;
}
export function Pay({ st, why, onClose }: { st: State; why: string; onClose: () => void }) {
  const [year, setYear] = useState<'y' | 'm'>('y'), [tier, setTier] = useState<'seller' | 'pro'>(['scan', 'lot', 'export'].includes(why) || st.tier === 'seller' ? 'pro' : 'seller'), [busy, setBusy] = useState(false), [err, setErr] = useState(''), [mail, setMail] = useState(false);
  useEffect(() => { track('saw_price'); loadPrices(); }, []);
  const plan = `${tier}_${year === 'y' ? 'year' : 'month'}` as keyof typeof PRICE;
  const elsewhere = st.tier !== 'free' && st.via !== (APP ? 'store' : 'web'), shop = priceOf(plan), trial = year === 'y' && st.tier === 'free' && (!APP || !!shop?.trial), cost = APP ? shop?.total ?? '' : price(PRICE[plan]);
  const inStore = async (f: () => Promise<unknown>) => { setBusy(true); setErr(''); try { await f(); if (get().tier !== st.tier) onClose(); } catch (e) { setErr(e instanceof ApiError ? say(e) : T.pay.off); } finally { setBusy(false); } };
  const go = async (sure = false) => { if (APP) return inStore(() => buy(plan)); setBusy(true); setErr(''); try { await checkout(plan, sure); if (st.tier !== 'free') onClose(); } catch (e) { if (e instanceof ApiError && e.data.cents !== undefined) ask(T.pay.change(`${money(e.data.cents! / 100, true, { ...M, sym: e.data.currency ?? 'EUR', before: false })}`), T.pay.changeYes, () => go(true)); else setErr(e instanceof ApiError && e.code === 503 ? T.pay.off : say(e)); setBusy(false); } };
  return <Sheet title={T.pay.h} onClose={onClose} foot={elsewhere ? undefined : st.session || APP ? <><Btn big kind="tag" off={busy || (APP && !shop)} label={st.tier !== 'free' ? T.pay.changeYes : trial ? T.pay.goTrial : T.pay.go} onPress={() => go()} /><Tx center size={14} s={{ marginTop: 8 }}>{trial ? `${T.pay.trial} ${cost} ${T.pay.per.y}. ` : ''}{T.pay.renew}</Tx></> : mail ? undefined : <Btn big kind="tag" label={T.pay.cont} onPress={() => setMail(true)} />}>
    {elsewhere ? <Tx size={17}>{T.store.elsewhere}</Tx> : mail && !st.session ? <><Tx size={17}>{T.pay.signFirst}</Tx><SignIn /></> : <>{!!T.pay.why[why] && <Tx size={17}>{T.pay.why[why]}</Tx>}{st.tier === 'free' && <Tx size={14} dim>{T.pay.freeL}</Tx>}<Seg of={[['y', T.pay.year], ['m', T.pay.month]]} value={year} on={setYear} />
    {(['seller', 'pro'] as const).filter((t) => t === 'pro' || st.tier !== 'seller').map((t) => { const k = `${t}_${year === 'y' ? 'year' : 'month'}` as const, p = PRICE[k], s = priceOf(k); return <Pressable key={t} role="radio" aria-checked={tier === t} onPress={() => setTier(t)}><Card s={{ borderWidth: 2.5, borderColor: tier === t ? C.ink : C.card, backgroundColor: tier === t ? C.soft : C.card }}>
      <Row s={{ justifyContent: 'space-between', alignItems: 'flex-end' }}><Tx b size={20}>{T.pay[t]}</Tx><View style={{ alignItems: 'flex-end', flexShrink: 1 }}><Tx b size={24}>{APP ? s?.total ?? '…' : price(p)}</Tx><Tx size={13} dim s={{ textAlign: 'right' }}>{year === 'y' ? `${T.pay.per.y} · ${APP ? s?.month ?? '…' : price(p / 12, true)} ${T.pay.per.m}` : T.pay.per.m}</Tx></View></Row>{T.pay[`${t}L`].map((l) => <Tx key={l}>✓ {l}</Tx>)}</Card></Pressable>; })}
    </>}{!!err && <Note bad>{err}</Note>}{APP && !elsewhere && !shop && !err && <Note>{T.pay.off}</Note>}
    {APP && !elsewhere && <Btn kind="text" off={busy} label={T.store.restore} onPress={() => inStore(restore)} />}
    <Row s={{ justifyContent: 'center' }}><Btn kind="text" label={T.me.terms} onPress={() => Linking.openURL(site('terms'))} /><Btn kind="text" label={T.me.privacy} onPress={() => Linking.openURL(site('privacy'))} /></Row></Sheet>;
}
export default function Me({ st, onClose, pay }: { st: State; onClose: () => void; pay: () => void }) {
  const [err, setErr] = useState(''), safe = (f: () => Promise<unknown>) => f().then(() => setErr(''), (e) => setErr(say(e)));
  const del = () => deleteAccount().catch((e) => { if (e instanceof ApiError && e.code === 409) ask(st.via === 'store' ? T.store.del : T.me.delPlan, T.del, () => safe(() => deleteAccount(true))); else setErr(say(e)); });
  return <Sheet title={T.me.h} onClose={onClose}>
    {st.session ? <Card><Tx b>{st.session.email}</Tx><Tx size={14} dim>{T.me.outWarn}</Tx><Btn label={T.me.out} onPress={() => safe(signOut)} /></Card> : <><Tx>{T.me.in}</Tx><SignIn /></>}
    <Card><Tx>{T.me.plan}: <Tx b>{st.tier === 'free' ? T.me.free : T.pay[st.tier]}</Tx>{st.until ? ' ' + T.me.until(new Date(st.until).toLocaleDateString(L)) : ''}</Tx>{st.tier !== 'pro' && <Btn kind="tag" label={T.me.up} onPress={pay} />}{st.tier !== 'free' && st.via === (APP ? 'store' : 'web') && <Btn label={T.me.manage} onPress={() => (APP ? Linking.openURL(Platform.OS === 'ios' ? 'https://apps.apple.com/account/subscriptions' : 'https://play.google.com/store/account/subscriptions') : safe(portal))} />}</Card>
    <Card><Tx b>{T.me.lang}</Tx><Row s={{ flexWrap: 'wrap' }}>{LANGS.map(([k, n]) => <Btn key={k} kind={L === k ? 'ink' : 'line'} label={n} onPress={() => { apply(k, M.id); set({ lang: k, market: M.id }); }} />)}</Row>
      <Tx b>{T.me.where}</Tx><Tx size={14} dim>{T.me.whereSub}</Tx><Row s={{ flexWrap: 'wrap' }}>{COUNTRIES.map(([k, n]) => <Btn key={k} kind={M.id === k ? 'ink' : 'line'} label={n} onPress={() => { apply(L, k); set({ lang: L, market: k }); }} />)}</Row></Card>
    {!!err && <Note bad>{err}</Note>}<Tx size={14} dim>{T.me.photos}</Tx>
    <Row s={{ flexWrap: 'wrap' }}><Btn kind="text" label={T.me.privacy} onPress={() => Linking.openURL(site('privacy'))} /><Btn kind="text" label={T.me.terms} onPress={() => Linking.openURL(site('terms'))} /><Btn kind="text" label={T.me.help} onPress={() => Linking.openURL(site('support'))} /></Row>
    <Btn kind="text" s={{ alignSelf: 'flex-start' }} label={st.session ? T.me.del : T.me.wipe} onPress={() => ask(T.me.delAsk, T.del, st.session ? del : wipe)} /><Tx size={13} dim>{T.me.indep(M.name)}</Tx></Sheet>;
}
