import { useSyncExternalStore } from 'react';
import { Bytes, importVaultKey, random, sealJson, unsealJson } from './crypto';
import { idb } from './idb';
import { SEED_IDS, seedVault } from './seed';
import { fullSubject } from './vakken';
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

function dropSeedData(d: VaultData): VaultData {
  if (d.version >= 3) return d;
  const out = <T extends { id: string }>(xs: T[] | undefined, ids: string[]) => (xs ?? []).filter((x) => !ids.includes(x.id));
  const S = SEED_IDS;
  const grades = out(d.grades, S.grades);
  const used = new Set(grades.map((g) => `${g.subject}|${g.column}`));
  const seedCols = new Set(d.grades.filter((g) => S.grades.includes(g.id)).map((g) => `${g.subject}|${g.column}`));
  const gradeColumns: Record<string, string[]> = {};
  for (const [subject, cols] of Object.entries(d.gradeColumns ?? {})) {
    const keep = cols.filter((c) => used.has(`${subject}|${c}`) || !seedCols.has(`${subject}|${c}`));
    if (keep.length) gradeColumns[subject] = keep;
  }
  const persons = out(d.persons, S.persons);
  const strip = (ids: string[]) => ids.filter((id) => !S.persons.includes(id));
  const removedPlanner = new Set(S.planner);
  return {
    ...d,
    version: 3,
    appointments: out(d.appointments, S.appointments).map((a) => ({ ...a, personIds: strip(a.personIds) })),
    persons,
    tasks: out(d.tasks, S.tasks),
    school: out(d.school, S.school),
    grades,
    gradeColumns,
    absences: out(d.absences, S.absences),
    transactions: out(d.transactions, S.transactions),
    projects: out(d.projects, S.projects),
    notes: out(d.notes, S.notes),
    planner: d.planner.filter((p) => !removedPlanner.has(p.id)),
    folders: (d.folders ?? []).filter((f) => !['fd1', 'fd2', 'fd3'].includes(f.id) || (d.files ?? []).some((x) => x.folderId === f.id)),
    verantwoordingen: Object.fromEntries(
      Object.entries(d.verantwoordingen ?? {})
        .filter(([k]) => !/^(les-\d+|planner-pl1|a-sport|a-klant)@/.test(k))
        .map(([k, v]) => [k, { ...v, personIds: strip(v.personIds) }]),
    ),
    magisterImportedAt: undefined,
  };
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

export function openSession(s: Session, d: VaultData, openedFrom: string) {
  session = s;
  const before = d.version;
  const cleaned = dropSeedData(dropSeedRooster(calmColors(d)));
  data = fullSubjects(cleaned);
  if (data !== cleaned) scheduleSave(500);
  sync = { saving: false, openedFrom };
  emit();
  if (before < 3) scheduleSave(500);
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
