import { useEffect, useRef, useState, type ReactNode } from 'react';
import {
  Animated, Pressable, ScrollView, StyleSheet, Text, TextInput, View,
  type StyleProp, type TextInputProps, type ViewStyle,
} from 'react-native';
import { play } from '../audio/sounds';
import { useScale } from '../store/settings';
import { SERIF, useTheme } from './theme';
import { setTyping } from './typing';

export function Screen({ children }: { children: ReactNode }) {
  const c = useTheme();
  return (
    <ScrollView style={{ backgroundColor: c.bg }} contentContainerStyle={styles.page} keyboardShouldPersistTaps="handled">
      {children}
    </ScrollView>
  );
}

/**
 * İçerik ekrana sığıyorsa hiç oynamaz. Biraz taşıyorsa her telefonda aynı görünsün diye
 * küçülüp sığdırılır; ancak çok uzunsa (rehber gibi) kaydırılır.
 */
const MIN_FIT = 0.72;
export function FitScroll({ children, contentStyle }: { children: ReactNode; contentStyle?: StyleProp<ViewStyle> }) {
  const [view, setView] = useState(0);
  const [content, setContent] = useState(0);
  const ratio = content > view + 1 && view > 0 ? view / content : 1;
  const shrink = ratio >= MIN_FIT && ratio < 1;
  return (
    <ScrollView style={styles.fill} contentContainerStyle={{ flexGrow: 1 }} keyboardShouldPersistTaps="handled"
      scrollEnabled={ratio < MIN_FIT} bounces={false} overScrollMode="never"
      onLayout={(e: { nativeEvent: { layout: { height: number } } }) => setView(e.nativeEvent.layout.height)}
      onContentSizeChange={(_: number, h: number) => setContent(h)}>
      <View style={[{ flexGrow: 1 }, contentStyle, shrink && { transform: [{ scale: ratio }], transformOrigin: 'top' }]}>{children}</View>
    </ScrollView>
  );
}

/** Dokunulan şey hafifçe küçülüp solar, bırakınca yaylanarak döner. */
export function Press({ children, onPress, disabled, style, outer, sound = 'tap', label }: {
  children: ReactNode;
  onPress: () => void;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
  /** Yerleşimle ilgili stil (flex, konum). */
  outer?: StyleProp<ViewStyle>;
  sound?: 'tap' | 'select' | null;
  label?: string;
}) {
  const pressed = useRef(new Animated.Value(0)).current;
  const to = (value: number) =>
    Animated.spring(pressed, { toValue: value, useNativeDriver: true, speed: 40, bounciness: value ? 0 : 12 }).start();
  const scale = pressed.interpolate({ inputRange: [0, 1], outputRange: [1, 0.91] });
  const opacity = pressed.interpolate({ inputRange: [0, 1], outputRange: [1, 0.65] });
  return (
    <Animated.View style={[outer, { opacity, transform: [{ scale }] }]}>
      <Pressable accessibilityRole="button" accessibilityLabel={label} disabled={disabled} style={style}
        onPressIn={() => to(1)} onPressOut={() => to(0)}
        onPress={() => { if (sound) play(sound); onPress(); }}>
        {children}
      </Pressable>
    </Animated.View>
  );
}

export function Title({ children, center }: { children: ReactNode; center?: boolean }) {
  const c = useTheme();
  const scale = useScale();
  return <Text style={[styles.title, { color: c.accent, fontSize: 30 * scale }, center && styles.center]}>{children}</Text>;
}

/** Başlıkların altındaki süslü çizgi. */
export function Divider() {
  const c = useTheme();
  return (
    <View style={styles.divider}>
      <View style={[styles.rule, { backgroundColor: c.gold }]} />
      <Text style={{ color: c.gold, fontSize: 11 }}>◆</Text>
      <View style={[styles.rule, { backgroundColor: c.gold }]} />
    </View>
  );
}

export function Label({ children, muted, bold, center }: { children: ReactNode; muted?: boolean; bold?: boolean; center?: boolean }) {
  const c = useTheme();
  const scale = useScale();
  return <Text style={[{ color: muted ? c.muted : c.text, fontSize: (bold ? 16 : 14) * scale }, bold && styles.bold, center && styles.center]}>{children}</Text>;
}

export function Card({ children }: { children: ReactNode }) {
  const c = useTheme();
  return <View style={[styles.card, { backgroundColor: c.card, borderColor: c.border }]}>{children}</View>;
}

interface ButtonProps {
  label: string;
  onPress: () => void;
  disabled?: boolean;
  selected?: boolean;
  small?: boolean;
  /** Satırdaki boşluğu eşit paylaşır. */
  grow?: boolean;
  /** Ana eylem: dolu kırmızı, altın çerçeve. */
  primary?: boolean;
}

export function Button({ label, onPress, disabled, selected, small, grow, primary }: ButtonProps) {
  const c = useTheme();
  const scale = useScale();
  return (
    <Press onPress={onPress} disabled={disabled} outer={grow && styles.fill}
      style={[
        small ? styles.small : styles.button,
        grow && styles.grow,
        {
          backgroundColor: primary ? c.primary : c.card,
          borderColor: primary || selected ? c.gold : c.border,
          opacity: disabled ? 0.4 : 1,
        },
        selected && !primary && { backgroundColor: c.border },
      ]}>
      <Text style={[styles.center, { color: primary ? c.onPrimary : c.text, fontSize: (small ? 14 : 17) * scale }, !small && styles.strong]}>{label}</Text>
    </Press>
  );
}

export function Field(props: TextInputProps) {
  const c = useTheme();
  const [focus, setFocus] = useState(false);
  // Metin yerelde tutulur: yavaş telefonda üst bileşen geç güncellense de tuşlar kaybolmaz.
  const [text, setText] = useState(props.value ?? '');
  useEffect(() => { if (!focus && props.value !== undefined && props.value !== text) setText(props.value); }, [props.value, focus]);
  useEffect(() => () => setTyping(false), []);
  return (
    <TextInput
      placeholderTextColor={c.muted}
      autoCorrect={false}
      autoComplete="off"
      importantForAutofill="no"
      // Yatayda Android klavyesi ekranı tamamen kaplamasın.
      disableFullscreenUI
      {...props}
      value={text}
      onChangeText={(v: string) => { setText(v); props.onChangeText?.(v); }}
      onFocus={(e: any) => { setFocus(true); setTyping(true); props.onFocus?.(e); }}
      onBlur={(e: any) => { setFocus(false); setTyping(false); props.onBlur?.(e); }}
      style={[styles.field, { color: c.text, borderColor: focus ? c.gold : c.border, backgroundColor: c.card }]}
    />
  );
}

export function Row({ children }: { children: ReactNode }) {
  return <View style={styles.row}>{children}</View>;
}

const styles = StyleSheet.create({
  page: { width: '100%', maxWidth: 600, alignSelf: 'center', padding: 20, paddingTop: 24, paddingBottom: 48, gap: 12 },
  title: { fontSize: 30, fontWeight: '800', fontFamily: SERIF },
  center: { textAlign: 'center' },
  divider: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 24 },
  rule: { flex: 1, height: 1, opacity: 0.7 },
  bold: { fontWeight: '700', fontSize: 16 },
  strong: { fontWeight: '700', fontSize: 17, fontFamily: SERIF, letterSpacing: 0.4 },
  card: { borderWidth: 1, borderRadius: 14, padding: 12, gap: 8 },
  button: { borderWidth: 2, borderRadius: 14, padding: 14, alignItems: 'center' },
  small: { borderWidth: 1.5, borderRadius: 9, paddingHorizontal: 12, paddingVertical: 7, alignItems: 'center' },
  grow: { paddingHorizontal: 8, paddingVertical: 12, justifyContent: 'center' },
  fill: { flex: 1 },
  field: { borderWidth: 1.5, borderRadius: 11, paddingHorizontal: 12, paddingVertical: 10, fontSize: 16, minWidth: 160, flexGrow: 0 },
  row: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8 },
});
