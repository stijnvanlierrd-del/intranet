export type Bytes = Uint8Array<ArrayBuffer>;

export interface Sealed {
  iv: string;
  ct: string;
}

export function b64(buf: ArrayBuffer | Bytes): string {
  const bytes = buf instanceof Uint8Array ? buf : new Uint8Array(buf);
  let s = '';
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    s += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return btoa(s);
}

export function unb64(s: string): Bytes {
  const bin = atob(s);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

export function random(n: number): Bytes {
  const a = new Uint8Array(n);
  crypto.getRandomValues(a);
  return a;
}

function concat(parts: Bytes[]): Bytes {
  const len = parts.reduce((s, p) => s + p.length, 0);
  const out = new Uint8Array(len);
  let o = 0;
  for (const p of parts) {
    out.set(p, o);
    o += p.length;
  }
  return out;
}

export async function passwordBits(password: string, salt: Bytes): Promise<Bytes> {
  const base = await crypto.subtle.importKey('raw', new TextEncoder().encode(password), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', salt, iterations: 310000, hash: 'SHA-256' }, base, 256);
  return new Uint8Array(bits);
}

export async function deriveKek(parts: Bytes[], info: string): Promise<CryptoKey> {
  const ikm = await crypto.subtle.importKey('raw', concat(parts), 'HKDF', false, ['deriveKey']);
  return crypto.subtle.deriveKey(
    { name: 'HKDF', hash: 'SHA-256', salt: new TextEncoder().encode('intranet-kluis-v1'), info: new TextEncoder().encode(info) },
    ikm,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt'],
  );
}

export async function sealBytes(key: CryptoKey, data: Bytes | ArrayBuffer): Promise<{ iv: Bytes; ct: ArrayBuffer }> {
  const iv = random(12);
  const ct = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, data);
  return { iv, ct };
}

export async function openBytes(key: CryptoKey, iv: Bytes, ct: ArrayBuffer | Bytes): Promise<ArrayBuffer> {
  return crypto.subtle.decrypt({ name: 'AES-GCM', iv }, key, ct);
}

export async function seal(key: CryptoKey, data: Bytes): Promise<Sealed> {
  const { iv, ct } = await sealBytes(key, data);
  return { iv: b64(iv), ct: b64(ct) };
}

export async function unseal(key: CryptoKey, s: Sealed): Promise<Bytes> {
  return new Uint8Array(await openBytes(key, unb64(s.iv), unb64(s.ct)));
}

export async function sealJson(key: CryptoKey, value: unknown): Promise<Sealed> {
  return seal(key, new TextEncoder().encode(JSON.stringify(value)));
}

export async function unsealJson<T>(key: CryptoKey, s: Sealed): Promise<T> {
  const raw = await unseal(key, s);
  return JSON.parse(new TextDecoder().decode(raw)) as T;
}

export async function importVaultKey(raw: Bytes): Promise<CryptoKey> {
  return crypto.subtle.importKey('raw', raw, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
}
