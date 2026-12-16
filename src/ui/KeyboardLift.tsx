// Klavye açılınca içeriği yukarı iter. Android'de KeyboardAvoidingView('height') bazı telefonlarda
// (sistem pencereyi zaten küçültüyorsa) ikinci kez küçültüp paneli ezer; burada yalnızca gerçekten
// klavyenin altında kalan miktar kadar boşluk bırakılır, sistem küçültmüşse hiçbir şey yapılmaz.
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Keyboard, KeyboardAvoidingView, Platform, View, type StyleProp, type ViewStyle } from 'react-native';

export function KeyboardLift({ style, children, pointerEvents }: {
  style?: StyleProp<ViewStyle>; children: ReactNode; pointerEvents?: 'box-none' | 'auto';
}) {
  const box = useRef<any>(null);
  const [lift, setLift] = useState(0);
  useEffect(() => {
    if (Platform.OS === 'ios') return undefined;
    const show = Keyboard.addListener('keyboardDidShow', (e: { endCoordinates: { screenY: number } }) => {
      box.current?.measureInWindow((_x: number, y: number, _w: number, h: number) => {
        // Kutunun alt kenarı klavyenin üst kenarından aşağıdaysa o kadar yukarı çıkarılır; en çok yarısı kadar.
        const over = y + h - e.endCoordinates.screenY;
        setLift(over > 2 ? Math.min(over, h * 0.5) : 0);
      });
    });
    const hide = Keyboard.addListener('keyboardDidHide', () => setLift(0));
    return () => { show.remove(); hide.remove(); };
  }, []);
  if (Platform.OS === 'ios') {
    return <KeyboardAvoidingView style={style} pointerEvents={pointerEvents} behavior="padding">{children}</KeyboardAvoidingView>;
  }
  return <View ref={box} collapsable={false} style={[style, lift > 0 && { paddingBottom: lift }]} pointerEvents={pointerEvents}>{children}</View>;
}
