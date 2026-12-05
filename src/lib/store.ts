import { useSyncExternalStore } from 'react';
import { sealJson } from './crypto';
import { Header, removeVaultFromDir, saveHeader, saveVaultFile, StickKey, Unlocked, VaultFile } from './vault';
import { VaultData } from './types';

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

export function openSession(s: Session, d: VaultData, openedFrom: string) {
  session = s;
  data = d;
  sync = { saving: false, openedFrom };
  emit();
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
