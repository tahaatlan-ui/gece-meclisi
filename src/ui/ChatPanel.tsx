// Sağdan açılan sohbet; yalnızca konuşulabilen ya da konuşulmuş zamanlarda düğmesi görünür.
import { useRef, useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { play } from '../audio/sounds';
import { useI18n } from '../i18n';
import { CHAT_LIMIT } from '../game/engine';
import { Button, Field, Label, Row } from './components';
import { SERIF, useTheme } from './theme';

interface Props {
  width: number;
  title: string;
  messages: { id: number; name: string; text: string; mine: boolean }[];
  onSend?: (text: string) => void;
  onClose: () => void;
}

export function ChatPanel({ width, title, messages, onSend, onClose }: Props) {
  const { t } = useI18n();
  const c = useTheme();
  const [draft, setDraft] = useState('');
  const list = useRef<ScrollView>(null);
  const send = () => {
    if (!draft.trim()) return;
    onSend?.(draft);
    setDraft('');
  };
  return (
    <KeyboardAvoidingView style={styles.side} pointerEvents="box-none" behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
      <View style={[styles.panel, { width, backgroundColor: c.bg, borderColor: c.gold }]}>
        <View style={styles.head}>
          <Text style={[styles.title, { color: c.gold }]}>{title}</Text>
          <Pressable accessibilityRole="button" hitSlop={12} onPress={() => { play('tap'); onClose(); }}>
            <Text style={[styles.close, { color: c.text }]}>✕</Text>
          </Pressable>
        </View>
        <ScrollView ref={list} style={styles.fill} contentContainerStyle={styles.messages}
          onContentSizeChange={() => list.current?.scrollToEnd({ animated: false })}>
          {messages.map((m) => (
            <Label key={m.id}><Text style={{ fontWeight: '700', color: m.mine ? c.gold : c.accent }}>{m.name}: </Text>{m.text}</Label>
          ))}
        </ScrollView>
        {onSend && (
          <Row>
            <View style={styles.fill}>
              <Field value={draft} onChangeText={setDraft} placeholder={t.game.message} maxLength={CHAT_LIMIT}
                onSubmitEditing={send} submitBehavior="submit" />
            </View>
            <Button small label={t.game.send} onPress={send} />
          </Row>
        )}
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  side: { position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, flexDirection: 'row', justifyContent: 'flex-end' },
  panel: { borderLeftWidth: 2, borderTopLeftRadius: 22, borderBottomLeftRadius: 22, paddingLeft: 14, paddingRight: 30, paddingVertical: 10, gap: 6 },
  head: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  title: { fontSize: 18, fontWeight: '800', fontFamily: SERIF },
  close: { fontSize: 20, fontWeight: '700' },
  fill: { flex: 1 },
  messages: { gap: 4, paddingVertical: 4 },
});
