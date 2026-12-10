import { useSyncExternalStore } from 'react';
import { neon, NeonUser } from './neon';
import { normalize } from './seed';
import { fullSubject } from './vakken';
import { VaultData } from './types';

export interface SyncState {
  saving: boolean;
  savedAt?: string;
  error?: string;
}

let data: VaultData | null = null;
let user: NeonUser | null = null;
let sync: SyncState = { saving: false };
const listeners = new Set<() => void>();
let timer: number | undefined;
let dirty = false;

function emit() {
  listeners.forEach((l) => l());
}

function subscribe(l: () => void) {
  listeners.add(l);
  return () => listeners.delete(l);
}

export function useData(): VaultData {
  const d = useSyncExternalStore(subscribe, () => data);
  if (!d) throw new Error('Agenda is nog niet geladen');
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

export function getUser(): NeonUser | null {
  return user;
}

function fullSubjects(d: VaultData): VaultData {
  let changed = false;
  const appointments = d.appointments.map((a) => {
    if (a.calendarId !== 'rooster') return a;
    const subject = fullSubject(a.subject ?? a.title);
    if (subject === a.title && subject === a.subject && a.isLesson) return a;
    changed = true;
    const extra = a.title !== subject && !(a.note ?? '').includes(a.title) ? a.title : '';
    return { ...a, isLesson: true, subject, title: subject, note: [extra, a.note].filter(Boolean).join('\n') || undefined };
  });
  const verantwoordingen = Object.fromEntries(
    Object.entries(d.verantwoordingen ?? {}).map(([k, v]) => {
      if (!k.startsWith('rooster-')) return [k, v];
      const subject = fullSubject(v.subject);
      if (subject !== v.subject) changed = true;
      return [k, { ...v, subject }];
    }),
  );
  return changed ? { ...d, appointments, verantwoordingen } : d;
}

export async function loadFromNeon(u: NeonUser): Promise<void> {
  user = u;
  const { data: rows, error } = await neon.from('agenda').select('data').eq('user_id', u.id).limit(1);
  if (error) throw new Error('De agenda kon niet worden geladen uit Neon.');
  // Tijdens het laden gewijzigd: niet overschrijven, de opslag loopt nog.
  if (data && dirty) return;
  const row = (rows as { data: VaultData }[] | null)?.[0];
  const fresh = !row;
  data = fullSubjects(normalize(row?.data, u.name));
  sync = { saving: false, savedAt: fresh ? undefined : data.updatedAt };
  emit();
  if (fresh) await persistNow();
}

export function setTestData(d: VaultData) {
  user = { id: 'test', name: 'Test', email: '' };
  data = d;
  emit();
}

export function update(fn: (d: VaultData) => void) {
  if (!data) return;
  const next = structuredClone(data);
  fn(next);
  next.updatedAt = new Date().toISOString();
  data = next;
  dirty = true;
  emit();
  scheduleSave(700);
}

export function scheduleSave(ms: number) {
  if (timer) window.clearTimeout(timer);
  timer = window.setTimeout(() => void persistNow(), ms);
}

export async function persistNow(): Promise<void> {
  const u = user;
  const d = data;
  if (!u || !d || u.id === 'test') return;
  dirty = false;
  sync = { ...sync, saving: true };
  emit();
  const { error } = await neon.from('agenda').upsert({ user_id: u.id, data: d, updated_at: new Date().toISOString() }, { onConflict: 'user_id' });
  if (error) {
    dirty = true;
    sync = { saving: false, savedAt: sync.savedAt, error: 'Opslaan in Neon mislukt. Ik probeer het zo opnieuw.' };
    emit();
    scheduleSave(5000);
    return;
  }
  sync = { saving: false, savedAt: new Date().toISOString() };
  emit();
}

export function hasUnsaved(): boolean {
  return dirty || sync.saving;
}

export interface Toast {
  id: number;
  text: string;
  kind: 'info' | 'ok' | 'fout';
}

interface UiState {
  toasts: Toast[];
}

let ui: UiState = { toasts: [] };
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
