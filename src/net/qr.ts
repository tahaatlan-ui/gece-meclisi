/** Kurucunun ekranındaki QR kodun içeriği: oda adresi. */
export const roomCode = (host: string, port: number) => `GM1|${host}|${port}`;

export function parseRoomCode(data: string): { host: string; port: number } | null {
  const [tag, host, port, ...rest] = data.split('|');
  const n = Number(port);
  if (tag !== 'GM1' || rest.length || !/^\d{1,3}(\.\d{1,3}){3}$/.test(host ?? '') || !(n > 0 && n < 65536)) return null;
  return { host, port: n };
}
