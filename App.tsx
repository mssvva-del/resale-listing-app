import { StatusBar } from 'expo-status-bar';
import { useEffect, useMemo, useState, useSyncExternalStore } from 'react';
import { Pressable, Text, View } from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import Ad from './src/Ad';
import { start } from './src/api';
import { apply, T } from './src/i18n';
import Lots from './src/Lots';
import Me, { Pay } from './src/Me';
import Money from './src/Money';
import { initStore } from './src/purchases';
import Stock from './src/Stock';
import { get, load, set, subscribe } from './src/store';
import { Btn, C, Note, Row, useBack } from './src/ui';

type Tab = keyof typeof T.tabs;
export default function App() {
  const st = useSyncExternalStore(subscribe, get, get), [ok, setOk] = useState(false), [tab, setTab] = useState<Tab>('ad'), [why, setWhy] = useState<string | null>(null), [me, setMe] = useState(false);
  useEffect(() => { load().then(() => { apply(get().lang, get().market); set({}); setOk(true); return start(); }).then(initStore).catch(() => {}); }, []);
  useBack(useMemo(() => (tab === 'ad' ? null : () => setTab('ad')), [tab]));
  if (!st.ready || !ok) return <View style={{ flex: 1, backgroundColor: C.bg }} />;
  const P = { st, pay: setWhy, go: setTab };
  // Every tab stays mounted, so a listing in progress survives a look at the stock.
  return <SafeAreaProvider><StatusBar style="dark" /><SafeAreaView style={{ flex: 1, backgroundColor: C.bg }}><View style={{ flex: 1, width: '100%', maxWidth: 560, alignSelf: 'center' }}>
    <Row s={{ justifyContent: 'space-between', paddingHorizontal: 18, paddingTop: 6 }}><Text style={{ fontWeight: '800', fontSize: 16, color: C.ink, backgroundColor: C.tag, paddingHorizontal: 10, paddingVertical: 4, borderRadius: 7, overflow: 'hidden' }}>{T.short}</Text><Btn kind="text" label={T.me.h} onPress={() => setMe(true)} /></Row>
    {st.unread && <Note bad>{T.err.unread}</Note>}{st.syncFailed && <Note bad>{T.err.sync}</Note>}
    {st.saveFailed && <Note bad>{T.err.full}</Note>}
    {([['ad', Ad], ['stock', Stock], ['money', Money], ['lots', Lots]] as const).map(([k, S]) => <View key={k + (st.market ?? '')} style={{ flex: 1, display: tab === k ? 'flex' : 'none' }}><S {...P} /></View>)}
    <View role="tablist" style={{ flexDirection: 'row', borderTopWidth: 1, borderColor: C.line, backgroundColor: C.card }}>{(Object.keys(T.tabs) as Tab[]).map((k) => <Pressable key={k} role="tab" aria-selected={tab === k} onPress={() => setTab(k)} style={{ flex: 1, minHeight: 56, alignItems: 'center', justifyContent: 'center', gap: 5 }}><View style={{ width: 28, height: 4, borderRadius: 2, backgroundColor: tab === k ? C.tag : 'transparent' }} /><Text style={{ fontSize: 14, fontWeight: tab === k ? '800' : '500', color: tab === k ? C.ink : C.dim }}>{T.tabs[k]}</Text></Pressable>)}</View>
  </View></SafeAreaView>{me && <Me st={st} onClose={() => setMe(false)} pay={() => { setMe(false); setWhy(''); }} />}{why !== null && <Pay st={st} why={why} onClose={() => setWhy(null)} />}</SafeAreaProvider>;
}
