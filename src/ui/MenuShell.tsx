// Ana menünün yerleşimi: köyün sağ tarafı kutu olmadan, yumuşak bir geçişle kararır.
import { useEffect, useRef, type ReactNode } from 'react';
import { Animated, KeyboardAvoidingView, Platform, StyleSheet, View } from 'react-native';
import { useTheme } from './theme';

const FADE = 110;
const STEPS = 22;
const SOLID = 0.93;

export function MenuShell({ width, page, children }: { width: number; page: string; children: ReactNode }) {
  const c = useTheme();
  const enter = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    enter.setValue(0);
    Animated.timing(enter, { toValue: 1, duration: 320, useNativeDriver: true }).start();
  }, [page]);
  const translateY = enter.interpolate({ inputRange: [0, 1], outputRange: [14, 0] });
  return (
    <KeyboardAvoidingView style={styles.side} pointerEvents="box-none" behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
      <View style={styles.fade} pointerEvents="none">
        {Array.from({ length: STEPS }, (_, i) => {
          const k = (i + 1) / STEPS;
          return <View key={i} style={{ flex: 1, backgroundColor: c.bg, opacity: SOLID * k * k * (3 - 2 * k) }} />;
        })}
      </View>
      <View style={{ width }}>
        <View style={[StyleSheet.absoluteFill, { backgroundColor: c.bg, opacity: SOLID }]} />
        <Animated.View style={[styles.fill, { opacity: enter, transform: [{ translateY }] }]}>{children}</Animated.View>
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  side: { position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, flexDirection: 'row', justifyContent: 'flex-end' },
  fade: { width: FADE, flexDirection: 'row' },
  // Sağdaki boşluk kamera çentiği ve yuvarlak köşeler için.
  fill: { flex: 1, paddingRight: 30 },
});
