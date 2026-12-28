import { ReactNode, useState } from 'react';
import { ActivityIndicator, Alert, FlatList, Modal, Platform, Pressable, RefreshControl, ScrollView, StyleSheet, Text, TextInput, TextInputProps, TextProps, useColorScheme, View, ViewProps } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useLeague } from './league';
import { say } from './supabase';

const light = { bg: '#ffffff', ink: '#10241b', mute: '#50645a', line: '#d5dfd9', board: '#0e4b34', tile: '#f1f5f2', go: '#0e4b34', goInk: '#ffffff', flag: '#ffd43b', red: '#c4122f', count: '#1c8a5c', drop: '#b5d6c5' };
const dark: typeof light = { bg: '#0b1f17', ink: '#eef5f0', mute: '#a5bbb0', line: '#28463a', board: '#07150f', tile: '#153328', go: '#ffd43b', goInk: '#10241b', flag: '#ffd43b', red: '#ff8593', count: '#1c8a5c', drop: '#3d6e59' };
export const useTheme = () => (useColorScheme() === 'dark' ? dark : light);
export const HEAD = 'BarlowCondensed_700Bold';

type TP = TextProps & { size?: number; bold?: boolean; mute?: boolean; red?: boolean; head?: boolean; color?: string };
export function T({ size = 16, bold, mute, red, head, color, style, ...p }: TP) {
  const c = useTheme();
  return <Text {...p} maxFontSizeMultiplier={1.6} style={[{ fontSize: size, color: color ?? (red ? c.red : mute ? c.mute : c.ink), fontWeight: bold && !head ? '600' : undefined, fontFamily: head ? HEAD : undefined, lineHeight: head ? size * 1.12 : size * 1.4 }, style]} />;
}
export const H = (p: TP) => <T head size={30} accessibilityRole="header" {...p} />;
export const H2 = (p: TP) => <T head size={23} accessibilityRole="header" {...p} />;
export const M = (p: TP) => <T mute size={14} {...p} />;
export const Row = ({ style, ...p }: ViewProps) => <View {...p} style={[{ flexDirection: 'row', alignItems: 'center', gap: 10 }, style]} />;
export const Line = ({ style, ...p }: ViewProps) => { const c = useTheme(); return <View {...p} style={[{ borderTopWidth: StyleSheet.hairlineWidth * 2, borderColor: c.line, paddingVertical: 12 }, style]} />; };
export const Col = ({ style, ...p }: ViewProps) => <View {...p} style={[{ gap: 12 }, style]} />;

export function Screen({ children, top, tab }: { children: ReactNode; top?: ReactNode; tab?: boolean }) {
  const c = useTheme(), { refresh, stale } = useLeague(), [busy, setBusy] = useState(false);
  return (
    <SafeAreaView edges={tab ? ['top'] : ['bottom']} style={{ flex: 1, backgroundColor: tab ? c.board : c.bg }}>
      <ScrollView style={{ backgroundColor: c.bg }} keyboardShouldPersistTaps="handled" automaticallyAdjustKeyboardInsets contentContainerStyle={{ paddingBottom: 48 }}
        refreshControl={<RefreshControl refreshing={busy} tintColor={c.mute} onRefresh={async () => { setBusy(true); await refresh(); setBusy(false); }} />}>
        {top}
        <View style={{ padding: 16, gap: 22, maxWidth: 760, width: '100%', alignSelf: 'center' }}>
          {stale && <M>No connection. Showing what was last saved on this phone.</M>}
          {children}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}
type BP = { title: string; onPress: () => unknown; go?: boolean; disabled?: boolean; grow?: boolean; label?: string };
/** Shows a spinner while its action runs, so a double tap can't send twice. */
export function Btn({ title, onPress, go, disabled, grow, label }: BP) {
  const c = useTheme(), [busy, setBusy] = useState(false), off = disabled || busy;
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label ?? title} accessibilityState={{ disabled: !!off, busy }} disabled={off}
      onPress={async () => { const r = onPress(); if (r instanceof Promise) { setBusy(true); try { await r; } finally { setBusy(false); } } }}
      style={({ pressed }) => ({ minHeight: 48, borderRadius: 8, borderWidth: 1, borderColor: go ? c.go : c.line, backgroundColor: go ? c.go : c.bg, paddingHorizontal: 16, paddingVertical: 8, alignItems: 'center', justifyContent: 'center', opacity: disabled ? 0.4 : pressed ? 0.7 : 1, flexGrow: grow ? 1 : 0, flexShrink: 1 })}>
      {busy ? <ActivityIndicator color={go ? c.goInk : c.ink} /> : <T bold color={go ? c.goInk : c.ink} style={{ textAlign: 'center' }}>{title}</T>}
    </Pressable>
  );
}
export function Chips<V extends string>({ items, value, onChange }: { items: [V, string][]; value: V; onChange: (v: V) => void }) {
  const c = useTheme();
  return <Row style={{ flexWrap: 'wrap', gap: 8 }}>{items.map(([v, t]) => (
    <Pressable key={v} accessibilityRole="button" accessibilityState={{ selected: v === value }} onPress={() => onChange(v)} style={{ minHeight: 44, borderRadius: 8, borderWidth: 1, borderColor: v === value ? c.go : c.line, backgroundColor: v === value ? c.go : c.bg, paddingHorizontal: 14, justifyContent: 'center' }}>
      <T bold color={v === value ? c.goInk : c.ink}>{t}</T>
    </Pressable>))}</Row>;
}
export function Field({ label, hint, ...p }: TextInputProps & { label: string; hint?: string }) {
  const c = useTheme();
  return <View style={{ gap: 5, flexShrink: 1, flexGrow: 1 }}><T bold>{label}</T><TextInput accessibilityLabel={label} placeholderTextColor={c.mute} {...p} style={{ minHeight: 48, borderWidth: 1, borderColor: c.line, borderRadius: 8, paddingHorizontal: 14, paddingVertical: 10, fontSize: 16, color: c.ink, backgroundColor: c.bg }} />{hint ? <M>{hint}</M> : null}</View>;
}
export function Select({ label, value, options, onChange, empty = 'Choose' }: { label: string; value: string | null; options: [string, string][]; onChange: (v: string) => void; empty?: string }) {
  const c = useTheme(), [open, setOpen] = useState(false), cur = options.find(([v]) => v === value);
  return (
    <View style={{ gap: 5 }}>
      <T bold>{label}</T>
      <Pressable accessibilityRole="button" accessibilityLabel={`${label}: ${cur?.[1] ?? empty}`} onPress={() => setOpen(true)} style={{ minHeight: 48, borderWidth: 1, borderColor: c.line, borderRadius: 8, paddingHorizontal: 14, paddingVertical: 10, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
        <T mute={!cur} style={{ flexShrink: 1 }}>{cur?.[1] ?? empty}</T><T mute>▾</T>
      </Pressable>
      <Modal visible={open} animationType="slide" onRequestClose={() => setOpen(false)}>
        <SafeAreaView style={{ flex: 1, backgroundColor: c.bg }}>
          <Row style={{ justifyContent: 'space-between', padding: 16 }}><H2 style={{ flexShrink: 1 }}>{label}</H2><Btn title="Close" onPress={() => setOpen(false)} /></Row>
          <FlatList data={options} keyExtractor={([v]) => v} ListEmptyComponent={<T mute style={{ padding: 16 }}>Nothing to choose yet.</T>} renderItem={({ item: [v, t] }) => (
            <Pressable accessibilityRole="button" accessibilityState={{ selected: v === value }} onPress={() => { onChange(v); setOpen(false); }} style={{ padding: 16, minHeight: 52, borderTopWidth: 1, borderColor: c.line, backgroundColor: v === value ? c.tile : c.bg }}><T bold={v === value}>{t}</T></Pressable>)} />
        </SafeAreaView>
      </Modal>
    </View>
  );
}
export function Stepper({ value, start, min, max, label, onChange }: { value: number | null; start: number; min: number; max: number; label: string; onChange: (n: number) => void }) {
  const c = useTheme();
  const B = ({ d }: { d: -1 | 1 }) => { const off = value !== null && (d < 0 ? value <= min : value >= max); return (
    <Pressable accessibilityRole="button" accessibilityLabel={`${d < 0 ? 'Lower' : 'Raise'} ${label}`} disabled={off} onPress={() => onChange(value === null ? start : value + d)} style={({ pressed }) => ({ width: 44, height: 44, borderRadius: 8, borderWidth: 1, borderColor: c.line, alignItems: 'center', justifyContent: 'center', opacity: off ? 0.35 : 1, backgroundColor: pressed ? c.tile : c.bg })}><T size={22} bold maxFontSizeMultiplier={1}>{d < 0 ? '−' : '+'}</T></Pressable>); };
  return <Row style={{ gap: 0 }}><B d={-1} /><T head size={27} maxFontSizeMultiplier={1.1} accessibilityLabel={`${label}: ${value ?? 'not entered'}`} style={{ width: 42, textAlign: 'center' }}>{value ?? '·'}</T><B d={1} /></Row>;
}
export function Totals({ items }: { items: [string, string | number][] }) {
  const c = useTheme();
  return <View style={{ flexDirection: 'row', backgroundColor: c.tile, borderRadius: 8, paddingVertical: 12 }}>{items.map(([t, v]) => <View key={t} style={{ flex: 1, alignItems: 'center' }}><T head size={34}>{v}</T><T size={15}>{t}</T></View>)}</View>;
}
/** Runs an action, then shows either its error or its success message. */
export function useAction() {
  const [msg, setMsg] = useState<{ t: string; bad?: boolean } | null>(null);
  const act = async (f: () => Promise<unknown>, done = '') => { setMsg(null); try { await f(); if (done) setMsg({ t: done }); return true; } catch (e) { setMsg({ t: say(e), bad: true }); return false; } };
  return { act, setMsg, note: msg ? <T red={msg.bad} bold accessibilityLiveRegion="polite">{msg.t}</T> : null };
}
export const confirm = (title: string, body: string, yes: string) => new Promise<boolean>((res) => {
  if (Platform.OS === 'web') return res(window.confirm(`${title}\n${body}`));
  Alert.alert(title, body, [{ text: 'Cancel', style: 'cancel', onPress: () => res(false) }, { text: yes, style: 'destructive', onPress: () => res(true) }], { cancelable: true, onDismiss: () => res(false) });
});
