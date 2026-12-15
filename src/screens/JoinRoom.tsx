import { useEffect, useState } from 'react';
import { useI18n } from '../i18n';
import { scanRooms, type FoundRoom } from '../net/discovery';
import { PORT } from '../net/protocol';
import { Button, Card, Field, Label, Title } from '../ui/components';
import { QrScanner } from '../ui/QrScanner';

interface Props {
  onPick: (host: string, port: number) => void;
  onBack: () => void;
}

export function JoinRoom({ onPick, onBack }: Props) {
  const { t } = useI18n();
  const [rooms, setRooms] = useState<FoundRoom[]>([]);
  const [address, setAddress] = useState('');
  const [round, setRound] = useState(0);
  const [scanning, setScanning] = useState(false);

  useEffect(() => {
    setRooms([]);
    return scanRooms(setRooms);
  }, [round]);

  return (
    <>
      <Title>{t.menu.join}</Title>
      {scanning
        ? <QrScanner onPick={onPick} onClose={() => setScanning(false)} />
        : <Button label={`📷 ${t.qr.scan}`} onPress={() => setScanning(true)} />}
      {rooms.length === 0 && <Label muted>{t.ui.searching}</Label>}
      {rooms.map((r) => (
        <Button key={r.id} label={r.title} onPress={() => onPick(r.host, r.port)} />
      ))}
      <Button small label={t.ui.refresh} onPress={() => setRound(round + 1)} />
      <Card>
        <Label muted>{t.ui.manual}</Label>
        <Field value={address} onChangeText={setAddress} placeholder="192.168.1.20" keyboardType="numbers-and-punctuation" />
        <Button small label={t.ui.connect} disabled={!address.trim()} onPress={() => onPick(address.trim(), PORT)} />
      </Card>
      <Button small label={t.ui.back} onPress={onBack} />
    </>
  );
}
