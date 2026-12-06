export interface Verantwoording {
  stof: string;
  huiswerk: string;
  absent: string;
  notitie: string;
  at: string;
}

export interface EigenLes {
  id: string;
  date: string;
  uur?: number;
  start: string;
  end: string;
  vak: string;
  groep: string;
  lokaal: string;
  serie?: string;
  verantwoord?: Verantwoording;
}

export interface Slot {
  nr: number;
  start: string;
  end: string;
}

export const DEFAULT_SLOTS: Slot[] = [
  { nr: 1, start: '08:30', end: '09:20' },
  { nr: 2, start: '09:20', end: '10:10' },
  { nr: 3, start: '10:30', end: '11:20' },
  { nr: 4, start: '11:20', end: '12:10' },
  { nr: 5, start: '12:40', end: '13:30' },
  { nr: 6, start: '13:30', end: '14:20' },
  { nr: 7, start: '14:20', end: '15:10' },
  { nr: 8, start: '15:10', end: '16:00' },
  { nr: 9, start: '16:00', end: '16:50' },
];

const KEY = 'eigenLesuren';
const SLOT_KEY = 'lestijden';

export async function loadLessen(): Promise<EigenLes[]> {
  const r = await chrome.storage.local.get(KEY);
  const v = r[KEY] as EigenLes[] | undefined;
  return Array.isArray(v) ? v : [];
}

export async function saveLessen(l: EigenLes[]): Promise<void> {
  await chrome.storage.local.set({ [KEY]: l });
}

export async function loadSlots(): Promise<Slot[]> {
  const r = await chrome.storage.local.get(SLOT_KEY);
  const v = r[SLOT_KEY] as Slot[] | undefined;
  return Array.isArray(v) && v.length ? v : DEFAULT_SLOTS;
}

export function onLessenChange(fn: () => void): void {
  chrome.storage.onChanged.addListener((changes, area) => {
    if (area === 'local' && (KEY in changes || SLOT_KEY in changes)) fn();
  });
}

const pad = (n: number) => String(n).padStart(2, '0');

export function iso(d: Date): string {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export function todayIso(): string {
  return iso(new Date());
}

export function addDays(s: string, n: number): string {
  const [y, m, d] = s.split('-').map(Number);
  return iso(new Date(y, m - 1, d + n));
}

export function nowHm(): string {
  const d = new Date();
  return `${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export function normTime(raw: string): string | null {
  const s = raw.trim().replace(/[.,h]/g, ':');
  const m = s.match(/^(\d{1,2})(?::?(\d{2}))?$/);
  if (!m) return null;
  const h = Number(m[1]);
  const min = Number(m[2] ?? 0);
  if (h > 23 || min > 59) return null;
  return `${pad(h)}:${pad(min)}`;
}

export function isOpen(l: EigenLes): boolean {
  if (l.verantwoord) return false;
  const t = todayIso();
  return l.date < t || (l.date === t && l.end <= nowHm());
}

export function startOfWeek(s: string): string {
  const [y, m, d] = s.split('-').map(Number);
  const day = (new Date(y, m - 1, d).getDay() + 6) % 7;
  return addDays(s, -day);
}

export function isoWeek(s: string): number {
  const [y, m, d] = s.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  const day = dt.getUTCDay() || 7;
  dt.setUTCDate(dt.getUTCDate() + 4 - day);
  const y0 = new Date(Date.UTC(dt.getUTCFullYear(), 0, 1));
  return Math.ceil(((dt.getTime() - y0.getTime()) / 86400000 + 1) / 7);
}

const DAYS = ['zondag', 'maandag', 'dinsdag', 'woensdag', 'donderdag', 'vrijdag', 'zaterdag'];
const MONTHS = ['januari', 'februari', 'maart', 'april', 'mei', 'juni', 'juli', 'augustus', 'september', 'oktober', 'november', 'december'];

export function fmtDate(s: string): string {
  const [y, m, d] = s.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  return `${DAYS[dt.getDay()]} ${d} ${MONTHS[m - 1]}`;
}

export function relDay(s: string): string {
  const t = todayIso();
  if (s === t) return 'vandaag';
  if (s === addDays(t, -1)) return 'gisteren';
  if (s === addDays(t, 1)) return 'morgen';
  const [y, m, d] = s.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  return `${DAYS[dt.getDay()].slice(0, 2)} ${d} ${MONTHS[m - 1].slice(0, 3)}`;
}

export function uid(): string {
  return Math.random().toString(36).slice(2, 10) + Date.now().toString(36);
}

export function sortLessen(l: EigenLes[]): EigenLes[] {
  return [...l].sort((a, b) => (a.date === b.date ? (a.start < b.start ? -1 : 1) : a.date < b.date ? -1 : 1));
}
