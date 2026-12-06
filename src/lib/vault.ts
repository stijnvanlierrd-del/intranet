import { Bytes, b64, deriveKek, importVaultKey, passwordBits, random, seal, Sealed, unb64, unseal } from './crypto';
import { idb } from './idb';
import { EXT } from './mode';

export interface Header {
  v: 1;
  name: string;
  createdAt: string;
  salt: string;
  serverPart: string;
  stickId: string;
  stickLabel: string;
  wraps: {
    pwStick: Sealed;
    pwUser?: Sealed;
    passkeyStick?: Sealed;
    passkeyOnly?: Sealed;
  };
  passkey?: { credId: string; prfSalt: string; mode: 'prf' | 'device'; createdAt: string };
}

export interface StickKey {
  type: 'intranet-stick';
  stickId: string;
  secret: string;
  label: string;
}

export interface VaultFile {
  header: Header;
  payload: Sealed;
  updatedAt: string;
}

export interface Unlocked {
  key: CryptoKey;
  raw: Bytes;
}

interface PermissionHandle {
  queryPermission?: (o: { mode: 'readwrite' }) => Promise<PermissionState>;
  requestPermission?: (o: { mode: 'readwrite' }) => Promise<PermissionState>;
}

interface WritableFile {
  write: (data: string | ArrayBuffer | Bytes) => Promise<void>;
  close: () => Promise<void>;
}

interface FileHandleLike {
  getFile: () => Promise<File>;
  createWritable?: () => Promise<WritableFile>;
}

export interface DirHandle extends PermissionHandle {
  name: string;
  getFileHandle: (name: string, o?: { create?: boolean }) => Promise<FileHandleLike>;
  getDirectoryHandle: (name: string, o?: { create?: boolean }) => Promise<DirHandle>;
  removeEntry?: (name: string) => Promise<void>;
}

type DirPicker = (o?: { mode?: 'readwrite'; id?: string }) => Promise<DirHandle>;

const HEADER_KEY = 'intranet.header';
const VAULT_FILE = 'intranet-kluis.json';
const STICK_FILE = 'intranet.stick';

export function loadHeader(): Header | null {
  const s = localStorage.getItem(HEADER_KEY);
  if (!s) return null;
  try {
    return JSON.parse(s) as Header;
  } catch {
    return null;
  }
}

export function saveHeader(h: Header): void {
  localStorage.setItem(HEADER_KEY, JSON.stringify(h));
}

export function isLocalhost(): boolean {
  return ['localhost', '127.0.0.1', '[::1]'].includes(location.hostname) || location.hostname.endsWith('.localhost');
}

export function canPickFolders(): boolean {
  return typeof (window as unknown as { showDirectoryPicker?: DirPicker }).showDirectoryPicker === 'function';
}

export async function pickFolder(id: string): Promise<DirHandle> {
  const picker = (window as unknown as { showDirectoryPicker?: DirPicker }).showDirectoryPicker;
  if (!picker) throw new Error('Deze browser kan geen mappen kiezen. Gebruik Chrome, Edge of Arc voor de stick en iCloud Drive.');
  return picker({ mode: 'readwrite', id });
}

async function kekFor(parts: Bytes[], info: string): Promise<CryptoKey> {
  return deriveKek(parts, info);
}

function userId(name: string): Bytes {
  return new TextEncoder().encode(name.trim().toLowerCase());
}

async function userKek(name: string, pw: Bytes, serverPart: Bytes): Promise<CryptoKey> {
  return kekFor([pw, userId(name), serverPart], 'gebruiker+wachtwoord');
}

export function sameUser(header: Header, name: string): boolean {
  return header.name.trim().toLowerCase() === name.trim().toLowerCase();
}

export async function unlockWithUser(header: Header, name: string, password: string): Promise<Unlocked> {
  if (!sameUser(header, name)) throw new Error('Gebruikersnaam of wachtwoord klopt niet.');
  if (!header.wraps.pwUser) throw new Error('Log één keer in met je stick, dan kan het daarna met alleen je gebruikersnaam en wachtwoord.');
  const pw = await passwordBits(password, unb64(header.salt));
  try {
    const raw = await unseal(await userKek(header.name, pw, unb64(header.serverPart)), header.wraps.pwUser);
    return { raw, key: await importVaultKey(raw) };
  } catch {
    throw new Error('Gebruikersnaam of wachtwoord klopt niet.');
  }
}

export async function addUserWrap(header: Header, unlocked: Unlocked, password: string): Promise<Header> {
  const pw = await passwordBits(password, unb64(header.salt));
  return { ...header, wraps: { ...header.wraps, pwUser: await seal(await userKek(header.name, pw, unb64(header.serverPart)), unlocked.raw) } };
}

export async function createVault(name: string, password: string, stickLabel: string): Promise<{ header: Header; stick: StickKey; unlocked: Unlocked }> {
  const salt = random(16);
  const serverPart = random(32);
  const stickSecret = random(32);
  const stickId = `SN-${Array.from(random(4), (b) => b.toString(16).padStart(2, '0')).join('').toUpperCase()}`;
  const raw = random(32);
  const pw = await passwordBits(password, salt);
  const kek = await kekFor([pw, stickSecret, serverPart], 'wachtwoord+stick');
  const header: Header = {
    v: 1,
    name,
    createdAt: new Date().toISOString(),
    salt: b64(salt),
    serverPart: b64(serverPart),
    stickId,
    stickLabel,
    wraps: { pwStick: await seal(kek, raw), pwUser: await seal(await userKek(name, pw, serverPart), raw) },
  };
  const stick: StickKey = { type: 'intranet-stick', stickId, secret: b64(stickSecret), label: stickLabel };
  return { header, stick, unlocked: { raw, key: await importVaultKey(raw) } };
}

export async function unlockWithPassword(header: Header, password: string, stick: StickKey): Promise<Unlocked> {
  if (stick.stickId !== header.stickId) throw new Error('Deze stick hoort niet bij deze kluis (ander serienummer).');
  const pw = await passwordBits(password, unb64(header.salt));
  const kek = await kekFor([pw, unb64(stick.secret), unb64(header.serverPart)], 'wachtwoord+stick');
  try {
    const raw = await unseal(kek, header.wraps.pwStick);
    return { raw, key: await importVaultKey(raw) };
  } catch {
    throw new Error('Wachtwoord klopt niet.');
  }
}

export async function changePassword(header: Header, unlocked: Unlocked, stick: StickKey, password: string): Promise<Header> {
  const salt = random(16);
  const pw = await passwordBits(password, salt);
  const kek = await kekFor([pw, unb64(stick.secret), unb64(header.serverPart)], 'wachtwoord+stick');
  return {
    ...header,
    salt: b64(salt),
    wraps: { ...header.wraps, pwStick: await seal(kek, unlocked.raw), pwUser: await seal(await userKek(header.name, pw, unb64(header.serverPart)), unlocked.raw) },
  };
}

interface PrfResults {
  prf?: { enabled?: boolean; results?: { first?: ArrayBuffer } };
}

function passkeyAvailable(): boolean {
  return typeof window.PublicKeyCredential === 'function' && window.isSecureContext;
}

async function getPrf(credId: string, prfSalt: string): Promise<Bytes | null> {
  const ext: Record<string, unknown> = { prf: { eval: { first: unb64(prfSalt) } } };
  const cred = (await navigator.credentials.get({
    publicKey: {
      challenge: random(32),
      allowCredentials: [{ id: unb64(credId), type: 'public-key' }],
      userVerification: 'required',
      timeout: 60000,
      extensions: ext as AuthenticationExtensionsClientInputs,
    },
  })) as PublicKeyCredential | null;
  if (!cred) throw new Error('Passkey geannuleerd.');
  const res = cred.getClientExtensionResults() as PrfResults;
  const first = res.prf?.results?.first;
  return first ? new Uint8Array(first) : null;
}

async function deviceKey(create: boolean): Promise<CryptoKey | undefined> {
  const existing = await idb.get<CryptoKey>('kv', 'deviceKey');
  if (existing || !create) return existing;
  const k = await crypto.subtle.generateKey({ name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
  await idb.set('kv', 'deviceKey', k);
  return k;
}

async function passkeySecret(header: Header, create: boolean): Promise<Bytes> {
  const pk = header.passkey;
  if (!pk) throw new Error('Er is nog geen passkey ingesteld.');
  const prf = await getPrf(pk.credId, pk.prfSalt);
  if (pk.mode === 'prf') {
    if (!prf) throw new Error('Deze passkey gaf geen sleutel terug.');
    return prf;
  }
  const dk = await deviceKey(create);
  if (!dk) throw new Error('De passkey-sleutel staat niet op dit apparaat.');
  const tag = await crypto.subtle.encrypt({ name: 'AES-GCM', iv: new Uint8Array(12) }, dk, unb64(pk.credId));
  return new Uint8Array(tag).slice(0, 32);
}

export async function registerPasskey(header: Header, unlocked: Unlocked, stick: StickKey | null): Promise<Header> {
  if (!passkeyAvailable()) throw new Error('Passkeys werken alleen via https of localhost.');
  const prfSalt = random(32);
  const ext: Record<string, unknown> = { prf: { eval: { first: prfSalt } } };
  const cred = (await navigator.credentials.create({
    publicKey: {
      rp: { name: 'Intranet', id: location.hostname },
      user: { id: random(16), name: header.name || 'intranet', displayName: header.name || 'Intranet' },
      challenge: random(32),
      pubKeyCredParams: [
        { type: 'public-key', alg: -7 },
        { type: 'public-key', alg: -257 },
      ],
      authenticatorSelection: { residentKey: 'preferred', userVerification: 'required', authenticatorAttachment: 'platform' },
      timeout: 60000,
      extensions: ext as AuthenticationExtensionsClientInputs,
    },
  })) as PublicKeyCredential | null;
  if (!cred) throw new Error('Passkey geannuleerd.');
  const res = cred.getClientExtensionResults() as PrfResults;
  const mode: 'prf' | 'device' = res.prf?.enabled ? 'prf' : 'device';
  const next: Header = {
    ...header,
    passkey: { credId: b64(cred.rawId), prfSalt: b64(prfSalt), mode, createdAt: new Date().toISOString() },
  };
  if (mode === 'device') await deviceKey(true);
  const secret = await passkeySecret(next, true);
  const server = unb64(header.serverPart);
  const wraps = { ...next.wraps };
  if (stick) wraps.passkeyStick = await seal(await kekFor([secret, unb64(stick.secret), server], 'passkey+stick'), unlocked.raw);
  if (isLocalhost()) wraps.passkeyOnly = await seal(await kekFor([secret, server], 'passkey'), unlocked.raw);
  return { ...next, wraps };
}

export async function unlockWithPasskey(header: Header, stick: StickKey | null): Promise<Unlocked> {
  const secret = await passkeySecret(header, false);
  const server = unb64(header.serverPart);
  let sealed: Sealed | undefined;
  let kek: CryptoKey | undefined;
  if (stick && header.wraps.passkeyStick) {
    if (stick.stickId !== header.stickId) throw new Error('Deze stick hoort niet bij deze kluis.');
    sealed = header.wraps.passkeyStick;
    kek = await kekFor([secret, unb64(stick.secret), server], 'passkey+stick');
  } else if (isLocalhost() && header.wraps.passkeyOnly) {
    sealed = header.wraps.passkeyOnly;
    kek = await kekFor([secret, server], 'passkey');
  }
  if (!sealed || !kek) {
    throw new Error(isLocalhost() ? 'Steek je stick in om met je passkey te ontgrendelen.' : 'Buiten localhost heb je je stick nodig naast je passkey.');
  }
  const raw = await unseal(kek, sealed);
  return { raw, key: await importVaultKey(raw) };
}

export function stickKeyFile(stick: StickKey): Blob {
  return new Blob([JSON.stringify(stick, null, 2)], { type: 'application/json' });
}

export function parseStick(text: string): StickKey {
  const v = JSON.parse(text) as Partial<StickKey>;
  if (v.type !== 'intranet-stick' || !v.stickId || !v.secret) throw new Error('Dit is geen stick-sleutel.');
  return { type: 'intranet-stick', stickId: v.stickId, secret: v.secret, label: v.label || 'Stick' };
}

export async function getDir(name: 'stickDir' | 'icloudDir'): Promise<DirHandle | undefined> {
  return idb.get<DirHandle>('kv', name);
}

export async function setDir(name: 'stickDir' | 'icloudDir', h: DirHandle | null): Promise<void> {
  if (h) await idb.set('kv', name, h);
  else await idb.del('kv', name);
}

export async function dirReady(h: DirHandle, ask: boolean): Promise<boolean> {
  try {
    const q = h.queryPermission ? await h.queryPermission({ mode: 'readwrite' }) : 'granted';
    if (q === 'granted') return true;
    if (ask && h.requestPermission) return (await h.requestPermission({ mode: 'readwrite' })) === 'granted';
  } catch {
    return false;
  }
  return false;
}

async function writeText(dir: DirHandle, name: string, data: string | ArrayBuffer | Bytes): Promise<void> {
  const fh = await dir.getFileHandle(name, { create: true });
  if (!fh.createWritable) throw new Error('Schrijven wordt niet ondersteund.');
  const w = await fh.createWritable();
  await w.write(data);
  await w.close();
}

async function readText(dir: DirHandle, name: string): Promise<string | null> {
  try {
    const fh = await dir.getFileHandle(name);
    return await (await fh.getFile()).text();
  } catch {
    return null;
  }
}

export async function readStickFromDir(dir: DirHandle): Promise<StickKey | null> {
  const t = await readText(dir, STICK_FILE);
  if (!t) return null;
  try {
    return parseStick(t);
  } catch {
    return null;
  }
}

export async function writeStickToDir(dir: DirHandle, stick: StickKey): Promise<void> {
  await writeText(dir, STICK_FILE, JSON.stringify(stick, null, 2));
}

export async function saveVaultFile(target: 'local' | 'stickDir' | 'icloudDir', file: VaultFile): Promise<boolean> {
  if (target === 'local') {
    await idb.set('kv', 'vault', file);
    return true;
  }
  const dir = await getDir(target);
  if (!dir || !(await dirReady(dir, false))) return false;
  try {
    await writeText(dir, VAULT_FILE, JSON.stringify(file));
    return true;
  } catch {
    return false;
  }
}

export async function removeVaultFromDir(target: 'stickDir' | 'icloudDir'): Promise<void> {
  const dir = await getDir(target);
  if (!dir || !(await dirReady(dir, false))) return;
  try {
    if (dir.removeEntry) await dir.removeEntry(VAULT_FILE);
  } catch {
    return;
  }
}

export async function readVaultFile(target: 'local' | 'stickDir' | 'icloudDir'): Promise<VaultFile | null> {
  if (target === 'local') return (await idb.get<VaultFile>('kv', 'vault')) ?? null;
  const dir = await getDir(target);
  if (!dir || !(await dirReady(dir, false))) return null;
  const t = await readText(dir, VAULT_FILE);
  if (!t) return null;
  try {
    return JSON.parse(t) as VaultFile;
  } catch {
    return null;
  }
}

export async function newestCopy(): Promise<{ file: VaultFile | null; source: string; all: { source: string; updatedAt: string }[] }> {
  const sources: ['local' | 'stickDir' | 'icloudDir', string][] = EXT
    ? [['stickDir', 'USB-stick']]
    : [
        ['local', 'deze browser'],
        ['icloudDir', 'iCloud Drive'],
        ['stickDir', 'stick (oude kopie)'],
      ];
  let best: VaultFile | null = null;
  let bestSource = '';
  const all: { source: string; updatedAt: string }[] = [];
  for (const [t, label] of sources) {
    const f = await readVaultFile(t);
    if (!f) continue;
    all.push({ source: label, updatedAt: f.updatedAt });
    if (!best || f.updatedAt > best.updatedAt) {
      best = f;
      bestSource = label;
    }
  }
  return { file: best, source: bestSource, all };
}

export async function writeBlobToDir(target: 'stickDir' | 'icloudDir', name: string, data: ArrayBuffer): Promise<boolean> {
  const dir = await getDir(target);
  if (!dir || !(await dirReady(dir, false))) return false;
  try {
    const sub = await dir.getDirectoryHandle('bestanden', { create: true });
    await writeText(sub, name, data);
    return true;
  } catch {
    return false;
  }
}

export async function readBlobFromDir(target: 'stickDir' | 'icloudDir', name: string): Promise<ArrayBuffer | null> {
  const dir = await getDir(target);
  if (!dir || !(await dirReady(dir, true))) return null;
  try {
    const sub = await dir.getDirectoryHandle('bestanden');
    const fh = await sub.getFileHandle(name);
    return await (await fh.getFile()).arrayBuffer();
  } catch {
    return null;
  }
}

export async function removeBlobFromDir(target: 'stickDir' | 'icloudDir', name: string): Promise<void> {
  const dir = await getDir(target);
  if (!dir || !(await dirReady(dir, false))) return;
  try {
    const sub = await dir.getDirectoryHandle('bestanden');
    if (sub.removeEntry) await sub.removeEntry(name);
  } catch {
    return;
  }
}
