import { addDays, diffDays, fromMin, nowTime, toMin, today, weekday } from './dates';
import { Appointment, CalendarDef, PlannerSession, Repeat, Settings, VaultData } from './types';

export interface Occ {
  key: string;
  appt: Appointment;
  date: string;
  start: string;
  end: string;
  cancelled: boolean;
  lesNr?: number;
  lesEnd?: number;
  lesLabel?: string;
  cal?: CalendarDef;
}

export function repeatsOn(start: string, repeat: Repeat, date: string, until?: string): boolean {
  if (date < start) return false;
  if (until && date > until) return false;
  const n = diffDays(start, date);
  switch (repeat) {
    case 'none':
      return n === 0;
    case 'daily':
      return true;
    case 'workdays': {
      const wd = weekday(date);
      return wd >= 1 && wd <= 5;
    }
    case 'weekly':
      return n % 7 === 0;
    case 'biweekly':
      return n % 14 === 0;
  }
}

export function lesNr(settings: Settings, start: string): number | undefined {
  const t = toMin(start);
  const lessons = [...settings.lessons].sort((a, b) => toMin(a.start) - toMin(b.start));
  if (!lessons.length) return undefined;
  for (const l of lessons) {
    if (t >= toMin(l.start) && t < toMin(l.end)) return l.nr;
  }
  const last = lessons[lessons.length - 1];
  const lastEnd = toMin(last.end);
  if (t >= lastEnd) {
    const len = Math.max(10, toMin(last.end) - toMin(last.start));
    return last.nr + Math.floor((t - lastEnd) / len) + 1;
  }
  return undefined;
}

export function lesEnd(settings: Settings, start: string, end: string): number | undefined {
  const first = lesNr(settings, start);
  if (first === undefined) return undefined;
  const last = lesNr(settings, fromMin(Math.max(toMin(start), toMin(end) - 1)));
  return last !== undefined && last > first ? last : first;
}

export function lesLabel(settings: Settings, start: string, end: string): string | undefined {
  const first = lesNr(settings, start);
  if (first === undefined) return undefined;
  const last = lesEnd(settings, start, end) ?? first;
  return last > first ? `${first}-${last}` : String(first);
}

export function plannerAppointment(p: PlannerSession): Appointment {
  return {
    id: `planner-${p.id}`,
    calendarId: 'planner',
    title: `${p.subject}: ${p.what}`,
    subject: p.subject,
    date: p.date,
    start: p.start,
    end: p.end,
    repeat: p.repeat,
    cancelledDates: [],
    personIds: [],
    plannerSessionId: p.id,
  };
}

export function allAppointments(d: VaultData): Appointment[] {
  return [...d.appointments, ...d.planner.map(plannerAppointment)];
}

export function occurrences(d: VaultData, from: string, to: string, visibleOnly = true): Occ[] {
  const cals = new Map(d.calendars.map((c) => [c.id, c]));
  const out: Occ[] = [];
  const appts = allAppointments(d);
  for (let day = from; day <= to; day = addDays(day, 1)) {
    for (const a of appts) {
      const cal = cals.get(a.calendarId);
      if (visibleOnly && cal && !cal.visible) continue;
      if (!repeatsOn(a.date, a.repeat, day, a.repeatUntil)) continue;
      out.push({
        key: `${a.id}@${day}`,
        appt: a,
        date: day,
        start: a.start,
        end: a.end,
        cancelled: a.cancelledDates.includes(day),
        lesNr: lesNr(d.settings, a.start),
        lesEnd: lesEnd(d.settings, a.start, a.end),
        lesLabel: lesLabel(d.settings, a.start, a.end),
        cal,
      });
    }
  }
  return out.sort((a, b) => (a.date === b.date ? toMin(a.start) - toMin(b.start) : a.date < b.date ? -1 : 1));
}

export function rosterStart(d: VaultData): string {
  const lessons = d.appointments.filter((a) => a.isLesson);
  if (!lessons.length) return today();
  return lessons.reduce((m, a) => (a.date < m ? a.date : m), lessons[0].date);
}

export function setCancelled(d: VaultData, apptId: string, date: string, on: boolean): void {
  const a = d.appointments.find((x) => x.id === apptId);
  if (!a) return;
  const has = a.cancelledDates.includes(date);
  if (on && !has) a.cancelledDates.push(date);
  if (!on && has) a.cancelledDates = a.cancelledDates.filter((c) => c !== date);
}

export function cancelRange(d: VaultData, from: string, to: string, on: boolean, lessonsOnly = true): number {
  let n = 0;
  for (const o of occurrences(d, from, to, false)) {
    if (o.appt.plannerSessionId || (lessonsOnly && !o.appt.isLesson)) continue;
    if (o.cancelled === on) continue;
    setCancelled(d, o.appt.id, o.date, on);
    n++;
  }
  return n;
}

export function openVerantwoordingen(d: VaultData): Occ[] {
  const t = today();
  const now = toMin(nowTime());
  const from = rosterStart(d);
  return occurrences(d, from, t, false).filter(
    (o) =>
      o.appt.isLesson &&
      !o.cancelled &&
      !d.verantwoordingen[o.key] &&
      (o.date < t || toMin(o.end) <= now),
  );
}

export interface Deadline {
  id: string;
  date: string;
  label: string;
  kind: 'huiswerk' | 'toets' | 'taak' | 'project';
  done: boolean;
}

export function deadlinesOn(d: VaultData, date: string): Deadline[] {
  const out: Deadline[] = [];
  for (const s of d.school) if (s.date === date) out.push({ id: s.id, date, label: `${s.subject}: ${s.title}`, kind: s.kind, done: s.done });
  for (const t of d.tasks) if (t.deadline === date) out.push({ id: t.id, date, label: t.title, kind: 'taak', done: t.done });
  for (const p of d.projects) if (p.deadline === date) out.push({ id: p.id, date, label: `${p.client}: ${p.name}`, kind: 'project', done: p.status === 'opgeleverd' || p.status === 'betaald' });
  return out;
}

export function nextSchoolDay(d: VaultData, from: string): string {
  for (let i = 0; i < 14; i++) {
    const day = addDays(from, i);
    if (occurrences(d, day, day).some((o) => o.appt.isLesson)) return day;
  }
  return from;
}
