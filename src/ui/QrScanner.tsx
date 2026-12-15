import { useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { CameraView, useCameraPermissions } from 'expo-camera';
import { useI18n } from '../i18n';
import { parseRoomCode } from '../net/qr';
import { Button, Card, Label } from './components';

export function QrScanner({ onPick, onClose }: { onPick: (host: string, port: number) => void; onClose: () => void }) {
  const { t } = useI18n();
  const [permission, request] = useCameraPermissions();
  const [wrong, setWrong] = useState(false);
  const done = useRef(false);

  // Aynı kod saniyede birçok kez okunur; odaya yalnızca bir kez katıl.
  const read = ({ data }: { data: string }) => {
    if (done.current) return;
    const room = parseRoomCode(data);
    if (!room) return setWrong(true);
    done.current = true;
    onPick(room.host, room.port);
  };

  return (
    <Card>
      {permission?.granted ? (
        <View style={styles.frame}>
          <CameraView style={styles.camera} barcodeScannerSettings={{ barcodeTypes: ['qr'] }} onBarcodeScanned={read} />
        </View>
      ) : (
        <>
          <Label>{t.qr.need}</Label>
          <Button small label={t.qr.allow} onPress={() => request()} />
        </>
      )}
      {wrong && <Label bold>{t.qr.wrong}</Label>}
      <Button small label={t.qr.close} onPress={onClose} />
    </Card>
  );
}

const styles = StyleSheet.create({
  frame: { height: 220, borderRadius: 10, overflow: 'hidden' },
  camera: { flex: 1 },
});
