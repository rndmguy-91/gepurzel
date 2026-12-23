/**
 * Zufällige UUID (Version 4). `crypto.randomUUID` gibt es nur über HTTPS; im WLAN beim
 * Entwickeln (http://192.168…) fehlt es auf dem Handy, `getRandomValues` dagegen nicht.
 */
export function uuid(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  bytes[6] = (bytes[6]! & 0x0f) | 0x40;
  bytes[8] = (bytes[8]! & 0x3f) | 0x80;
  const hex = [...bytes].map((b) => b.toString(16).padStart(2, '0')).join('');
  return hex.replace(/^(.{8})(.{4})(.{4})(.{4})(.{12})$/, '$1-$2-$3-$4-$5');
}
