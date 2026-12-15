import { useEffect, useRef, type ReactNode } from 'react';
import { Animated, KeyboardAvoidingView, Platform, StyleSheet, View } from 'react-native';
import { useTheme } from './theme';

/** Sağdan süzülerek gelen, altın çerçeveli panel (menü ve lobi). */
export function SidePanel({ width, page, children }: { width: number; page: string; children: ReactNode }) {
  const c = useTheme();
  const enter = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    enter.setValue(0);
    Animated.timing(enter, { toValue: 1, duration: 260, useNativeDriver: true }).start();
  }, [page]);
  const translateX = enter.interpolate({ inputRange: [0, 1], outputRange: [46, 0] });
  return (
    <KeyboardAvoidingView style={styles.side} pointerEvents="box-none" behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
      <View style={[styles.panel, { width, backgroundColor: c.bg, borderColor: c.gold }]}>
        <View style={[styles.inner, { borderColor: c.border }]}>
          <Animated.View style={[styles.fill, { opacity: enter, transform: [{ translateX }] }]}>
            {children}
          </Animated.View>
        </View>
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  side: { position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, flexDirection: 'row', justifyContent: 'flex-end' },
  panel: { borderLeftWidth: 2, borderTopLeftRadius: 26, borderBottomLeftRadius: 26, paddingLeft: 5, paddingVertical: 5 },
  // Sağdaki boşluk kamera çentiği ve yuvarlak köşeler için.
  inner: { flex: 1, borderWidth: 1, borderRightWidth: 0, borderTopLeftRadius: 22, borderBottomLeftRadius: 22, paddingRight: 26, overflow: 'hidden' },
  fill: { flex: 1 },
});
