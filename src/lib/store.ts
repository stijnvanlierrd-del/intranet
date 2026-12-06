import { useSyncExternalStore } from 'react';
import { Bytes, importVaultKey, random, sealJson, unsealJson } from './crypto';
import { idb } from './idb';
import { seedVault } from './seed';
import { Header, readVaultFile, removeVaultFromDir, saveHeader, saveVaultFile, StickKey, Unlocked, VaultFile } from './vault';
import { VaultData } from './types';
import { EXT } from './mode';

export interface SyncState {
  local?: string;
  stick?: string | false;
  icloud?: string | false;
  saving: boolean;
  openedFrom?: string;
}

interface Session {
  header: Header;
  unlocked: Unlocked;
  stick: StickKey | null;
}

let data: VaultData | null = null;
let session: Session | null = null;
let sync: SyncState = { saving: false };
const listeners = new Set<() => void>();
let timer: number | undefined;

function emit() {
  listeners.forEach((l) => l());
}

function subscribe(l: () => void) {
  listeners.add(l);
  return () => listeners.delete(l);
}

export function useData(): VaultData {
  const d = useSyncExternalStore(subscribe, () => data);
  if (!d) throw new Error('Kluis is vergrendeld');
  return d;
}

export function useMaybeData(): VaultData | null {
  return useSyncExternalStore(subscribe, () => data);
}

export function useSync(): SyncState {
  return useSyncExternalStore(subscribe, () => sync);
}

export function getData(): VaultData | null {
  return data;
}

export function getSession(): Session | null {
  return session;
}

const OLD_ACCENTS: Record<string, string> = {
  '#1f97f9': '#3a86ee',
  '#f5821f': '#2a63b8',
  '#2ea043': '#5ea6f6',
  '#7c5cff': '#1d4f9a',
  '#e0569b': '#7fb4f5',
  '#13a3b8': '#3a86ee',
};

function calmColors(d: VaultData): VaultData {
  const fix = <T extends { color: string }>(xs: T[]) => xs.map((x) => (OLD_ACCENTS[x.color.toLowerCase()] ? { ...x, color: OLD_ACCENTS[x.color.toLowerCase()] } : x));
  return { ...d, calendars: fix(d.calendars ?? []), taskLists: fix(d.taskLists ?? []) };
}

function dropSeedRooster(d: VaultData): VaultData {
  if (d.version >= 2) return d;
  const rooster = d.calendars.find((c) => c.id === 'rooster');
  const linked = !!rooster?.url;
  return {
    ...d,
    version: 2,
    appointments: linked ? d.appointments : d.appointments.filter((a) => !(a.calendarId === 'rooster' && /^les-\d+$/.test(a.id))),
    calendars: rooster ? d.calendars : [{ id: 'rooster', name: 'Rooster', color: '#3a86ee', visible: true, kind: 'rooster' }, ...d.calendars],
  };
}

export function openSession(s: Session, d: VaultData, openedFrom: string) {
  session = s;
  data = dropSeedRooster(calmColors(d));
  sync = { saving: false, openedFrom };
  emit();
}

export async function openLocal(): Promise<void> {
  let raw = await idb.get<Bytes>('kv', 'localKey');
  if (!raw) {
    raw = random(32);
    await idb.set('kv', 'localKey', raw);
  }
  const key = await importVaultKey(raw);
  const header: Header = {
    v: 1, name: 'Docent', createdAt: new Date().toISOString(), salt: '', serverPart: '', stickId: '', stickLabel: '',
    wraps: { pwStick: { iv: '', ct: '' } },
  };
  const file = await readVaultFile('local');
  let d: VaultData;
  try {
    d = file ? await unsealJson<VaultData>(key, file.payload) : seedVault(header.name);
  } catch {
    d = seedVault(header.name);
  }
  openSession({ header: { ...header, name: d.settings.name || header.name }, unlocked: { key, raw }, stick: null }, d, 'Chrome');
  if (!file) scheduleSave(100);
}

export function setSessionHeader(h: Header) {
  if (!session) return;
  session = { ...session, header: h };
  saveHeader(h);
  scheduleSave(0);
}

export function setSessionStick(stick: StickKey | null) {
  if (!session) return;
  session = { ...session, stick };
  emit();
}

export function lock() {
  if (timer) window.clearTimeout(timer);
  if (session && data) void persistNow();
  data = null;
  session = null;
  sync = { saving: false };
  emit();
}

export function update(fn: (d: VaultData) => void) {
  if (!data) return;
  const next = structuredClone(data);
  fn(next);
  next.updatedAt = new Date().toISOString();
  data = next;
  emit();
  scheduleSave(700);
}

export function scheduleSave(ms: number) {
  if (timer) window.clearTimeout(timer);
  timer = window.setTimeout(() => void persistNow(), ms);
}

export async function persistNow(): Promise<void> {
  const s = session;
  const d = data;
  if (!s || !d) return;
  sync = { ...sync, saving: true };
  emit();
  const payload = await sealJson(s.unlocked.key, d);
  const file: VaultFile = { header: s.header, payload, updatedAt: d.updatedAt };
  const now = new Date().toISOString();
  if (EXT) {
    await saveVaultFile('local', file);
    sync = { ...sync, saving: false, local: now, stick: false, icloud: false };
    emit();
    return;
  }
  await saveVaultFile('local', file);
  const icloud = await saveVaultFile('icloudDir', file);
  if (icloud) await removeVaultFromDir('stickDir');
  sync = { ...sync, saving: false, local: now, stick: s.stick ? 'sleutel' : false, icloud: icloud ? now : false };
  emit();
}

export interface Toast {
  id: number;
  text: string;
  kind: 'info' | 'ok' | 'fout';
}

interface UiState {
  quickAdd: boolean;
  search: boolean;
  searchQuery: string;
  toasts: Toast[];
}

let ui: UiState = { quickAdd: false, search: false, searchQuery: '', toasts: [] };
const uiListeners = new Set<() => void>();

export function useUi(): UiState {
  return useSyncExternalStore(
    (l) => {
      uiListeners.add(l);
      return () => uiListeners.delete(l);
    },
    () => ui,
  );
}

export function setUi(patch: Partial<UiState>) {
  ui = { ...ui, ...patch };
  uiListeners.forEach((l) => l());
}

let toastId = 0;
export function toast(text: string, kind: Toast['kind'] = 'ok') {
  const id = ++toastId;
  setUi({ toasts: [...ui.toasts, { id, text, kind }] });
  window.setTimeout(() => setUi({ toasts: ui.toasts.filter((t) => t.id !== id) }), 3800);
}
