import { Platform } from 'react-native';

// app.json içindeki NSBonjourServices ile aynı olmalı: _gecemeclisi._tcp
const TYPE = 'gecemeclisi';
// Android'de sistemin NSD servisi yerine kütüphanenin gömülü DNSSD'si kullanılır.
const IMPL = Platform.OS === 'android' ? 'DNSSD' : undefined;

interface Service {
  name: string;
  host: string;
  port: number;
  addresses?: string[];
}

interface Zeroconf {
  scan(type: string, protocol: string, domain: string, impl?: string): void;
  stop(impl?: string): void;
  publishService(type: string, protocol: string, domain: string, name: string, port: number, txt: object, impl?: string): void;
  unpublishService(name: string, impl?: string): void;
  removeDeviceListeners(): void;
  on(event: 'resolved', listener: (service: Service) => void): void;
  on(event: 'remove', listener: (name: string) => void): void;
  on(event: 'error', listener: (error: unknown) => void): void;
}

const ZeroconfClass = require('react-native-zeroconf').default as new () => Zeroconf;

export interface FoundRoom {
  id: string;
  title: string;
  host: string;
  port: number;
}

export function publishRoom(hostName: string, port: number): () => void {
  const zeroconf = new ZeroconfClass();
  const name = `${hostName} #${Math.floor(1000 + Math.random() * 9000)}`;
  zeroconf.on('error', (e) => console.warn('zeroconf', e));
  zeroconf.publishService(TYPE, 'tcp', 'local.', name, port, {}, IMPL);
  return () => {
    zeroconf.unpublishService(name, IMPL);
    zeroconf.removeDeviceListeners();
  };
}

export function scanRooms(onChange: (rooms: FoundRoom[]) => void): () => void {
  const zeroconf = new ZeroconfClass();
  const rooms = new Map<string, FoundRoom>();
  const emit = () => onChange([...rooms.values()]);

  zeroconf.on('resolved', (service) => {
    const ipv4 = service.addresses?.find((a) => /^\d+\.\d+\.\d+\.\d+$/.test(a));
    rooms.set(service.name, {
      id: service.name,
      title: service.name.replace(/ #\d{4}$/, ''),
      host: ipv4 ?? service.host,
      port: service.port,
    });
    emit();
  });
  zeroconf.on('remove', (name) => {
    rooms.delete(name);
    emit();
  });
  zeroconf.on('error', (e) => console.warn('zeroconf', e));
  zeroconf.scan(TYPE, 'tcp', 'local.', IMPL);

  return () => {
    zeroconf.stop(IMPL);
    zeroconf.removeDeviceListeners();
  };
}
