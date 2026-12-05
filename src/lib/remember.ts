import { idb } from './idb';

interface Remembered {
  name: string;
  iv?: Uint8Array<ArrayBuffer>;
  ct?: ArrayBuffer;
}

const enc = new TextEncoder();
const dec = new TextDecoder();

async function deviceKey(): Promise<CryptoKey> {
  const have = await idb.get<CryptoKey>('kv', 'rememberKey');
  if (have) return have;
  const key = await crypto.subtle.generateKey({ name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
  await idb.set('kv', 'rememberKey', key);
  return key;
}

export async function loadRemembered(): Promise<{ name: string; password: string } | null> {
  try {
    const r = await idb.get<Remembered>('kv', 'remember');
    if (!r?.name) return null;
    if (!r.iv || !r.ct) return { name: r.name, password: '' };
    const key = await deviceKey();
    const pt = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: r.iv }, key, r.ct);
    return { name: r.name, password: dec.decode(pt) };
  } catch {
    return null;
  }
}

export async function saveRemembered(name: string, password: string | null): Promise<void> {
  const r: Remembered = { name };
  if (password) {
    const key = await deviceKey();
    const iv = crypto.getRandomValues(new Uint8Array(12));
    r.iv = iv;
    r.ct = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, enc.encode(password));
  }
  await idb.set('kv', 'remember', r);
}

export async function forgetRemembered(): Promise<void> {
  await idb.del('kv', 'remember');
}

export function rememberPreference(): boolean {
  return localStorage.getItem('intranet.remember') !== 'nee';
}

export function setRememberPreference(on: boolean): void {
  localStorage.setItem('intranet.remember', on ? 'ja' : 'nee');
}
