import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Alert, Animated, BackHandler, Easing, KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View, type TextStyle, type ViewStyle } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { T } from './i18n';
// A price tag: yellow label, ink text. Green and red are kept for money only.
export const C = { bg: '#F3F4F6', card: '#FFFFFF', ink: '#15171C', dim: '#5B6170', line: '#DADDE3', tag: '#FFD02F', win: '#0B7A43', lose: '#C22A21', soft: '#FFF6D6' };
const nd = Platform.OS !== 'web';
export const Tx = ({ children, s, b, dim, size = 16, center, lines, role }: { children: ReactNode; s?: TextStyle; b?: boolean; dim?: boolean; size?: number; center?: boolean; lines?: number; role?: 'heading' | 'alert' }) =>
  <Text role={role} numberOfLines={lines} style={[{ color: dim ? C.dim : C.ink, fontSize: size, lineHeight: Math.round(size * (size > 24 ? 1.12 : 1.4)), fontWeight: b ? '700' : '400', letterSpacing: size > 24 ? -0.6 : 0 }, center && { textAlign: 'center' }, s]}>{children}</Text>;
export const H = ({ children, size = 28 }: { children: ReactNode; size?: number }) => <Tx role="heading" b size={size} s={{ fontWeight: '800' }}>{children}</Tx>;
export const Row = ({ children, s }: { children: ReactNode; s?: ViewStyle }) => <View style={[{ flexDirection: 'row', alignItems: 'center', gap: 10 }, s]}>{children}</View>;
export const Card = ({ children, s }: { children: ReactNode; s?: ViewStyle }) => <View style={[{ backgroundColor: C.card, borderRadius: 16, padding: 16, gap: 10 }, s]}>{children}</View>;
export function Btn({ label, onPress, kind = 'line', off, big, s }: { label: string; onPress: () => void; kind?: 'tag' | 'ink' | 'line' | 'text'; off?: boolean; big?: boolean; s?: ViewStyle }) {
  return <Pressable accessibilityRole="button" aria-disabled={off} disabled={off} onPress={onPress} style={({ pressed }) => [{ minHeight: big ? 60 : 46, borderRadius: 14, paddingHorizontal: kind === 'text' ? 6 : 16, alignItems: 'center', justifyContent: 'center', opacity: off ? 0.45 : 1, transform: [{ scale: pressed ? 0.97 : 1 }],
    backgroundColor: kind === 'tag' ? C.tag : kind === 'ink' ? C.ink : kind === 'text' ? 'transparent' : C.card, borderWidth: kind === 'line' ? 1 : 0, borderColor: C.line }, s]}>
    <Text style={{ color: kind === 'ink' ? '#fff' : C.ink, fontSize: big ? 19 : 16, fontWeight: '700', textAlign: 'center', textDecorationLine: kind === 'text' ? 'underline' : 'none' }}>{label}</Text></Pressable>;
}
export function Field({ label, value, on, num, hint, multi, ph, s, auto, mode }: { label: string; value: string; on: (v: string) => void; num?: boolean; hint?: string; multi?: boolean; ph?: string; s?: ViewStyle; auto?: 'email' | 'one-time-code'; mode?: 'email' | 'numeric' }) {
  const [f, setF] = useState(false);
  return <View style={[{ gap: 5 }, s]}><Tx size={14} dim>{label}</Tx>
    <TextInput accessibilityLabel={label} value={value} onChangeText={on} onFocus={() => setF(true)} onBlur={() => setF(false)} multiline={multi} placeholder={ph} placeholderTextColor="#767C8A" inputMode={mode ?? (num ? 'decimal' : 'text')} autoComplete={auto} autoCapitalize={auto ? 'none' : 'sentences'}
      style={[{ minHeight: multi ? 130 : 48, borderWidth: 1.5, borderColor: f ? C.ink : C.line, borderRadius: 12, paddingHorizontal: 12, paddingVertical: 11, fontSize: 16, lineHeight: multi ? 23 : undefined, color: C.ink, backgroundColor: C.card, textAlignVertical: multi ? 'top' : 'center' }, nd ? null : ({ outlineStyle: 'none' } as object)]} />
    {!!hint && <Tx size={13} dim>{hint}</Tx>}</View>;
}
export function Seg<V extends string>({ of, value, on }: { of: [V, string][]; value: V; on: (v: V) => void }) {
  return <View role="radiogroup" style={{ flexDirection: 'row', backgroundColor: '#E5E7EC', borderRadius: 12, padding: 3 }}>{of.map(([v, l]) => <Pressable key={v} role="radio" aria-checked={v === value} onPress={() => on(v)} style={{ flex: 1, minHeight: 44, paddingHorizontal: 8, borderRadius: 10, alignItems: 'center', justifyContent: 'center', backgroundColor: v === value ? C.card : 'transparent' }}><Text style={{ fontWeight: v === value ? '700' : '500', color: C.ink, fontSize: 15 }}>{l}</Text></Pressable>)}</View>;
}
export const Note = ({ children, bad }: { children: ReactNode; bad?: boolean }) => <View style={{ backgroundColor: bad ? '#FCE9E7' : C.soft, borderRadius: 12, padding: 12 }}><Tx size={15} role={bad ? 'alert' : undefined}>{children}</Tx></View>;
/** Content rises into place: the photo "turns into" the listing. */
export function Rise({ children, delay = 0 }: { children: ReactNode; delay?: number }) {
  const v = useRef(new Animated.Value(0)).current;
  useEffect(() => { Animated.timing(v, { toValue: 1, duration: 320, delay, easing: Easing.out(Easing.cubic), useNativeDriver: nd }).start(); }, []);
  return <Animated.View style={{ opacity: v, transform: [{ translateY: v.interpolate({ inputRange: [0, 1], outputRange: [14, 0] }) }] }}>{children}</Animated.View>;
}
/** The number runs up to its value. */
export function Count({ to, show, style }: { to: number; show: (n: number) => string; style: TextStyle }) {
  const [n, setN] = useState(to), from = useRef(0);
  useEffect(() => { const a = from.current, t0 = Date.now(); let id = 0; const step = () => { const p = Math.min(1, (Date.now() - t0) / 600), e = 1 - (1 - p) ** 3; from.current = a + (to - a) * e; setN(p === 1 ? to : from.current); if (p < 1) id = requestAnimationFrame(step); }; step(); return () => cancelAnimationFrame(id); }, [to]);
  return <Text style={style} accessibilityLabel={show(to)}>{show(n)}</Text>;
}
/** The page column. Lifts its bottom buttons above the phone keyboard. */
export const Col = ({ children }: { children: ReactNode }) => <KeyboardAvoidingView behavior="padding" style={{ flex: 1, width: '100%', maxWidth: 560, alignSelf: 'center' }}>{children}</KeyboardAvoidingView>;
export function Sheet({ title, onClose, children, foot }: { title: string; onClose: () => void; children: ReactNode; foot?: ReactNode }) {
  return <Modal animationType="slide" onRequestClose={onClose} transparent={false}><SafeAreaView style={{ flex: 1, backgroundColor: C.bg }}><Col>
    <Row s={{ justifyContent: 'space-between', paddingHorizontal: 18, paddingVertical: 8 }}><View style={{ flex: 1 }}><H size={22}>{title}</H></View><Btn kind="text" label={T.close} onPress={onClose} /></Row>
    <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ padding: 18, paddingTop: 6, gap: 14, paddingBottom: 40 }}>{children}</ScrollView>
    {!!foot && <View style={{ padding: 14, borderTopWidth: StyleSheet.hairlineWidth, borderColor: C.line, backgroundColor: C.card }}>{foot}</View>}</Col></SafeAreaView></Modal>;
}
// The text goes in the message: Android cuts a title after two lines.
export function ask(msg: string, yes: string, fn: () => void) { if (Platform.OS === 'web') { if (window.confirm(msg)) fn(); } else Alert.alert('', msg, [{ text: T.cancel, style: 'cancel' }, { text: yes, style: 'destructive', onPress: fn }]); }
export function useBack(fn: (() => void) | null) { useEffect(() => { if (!fn || Platform.OS !== 'android') return; const h = BackHandler.addEventListener('hardwareBackPress', () => { fn(); return true; }); return () => h.remove(); }, [fn]); }
