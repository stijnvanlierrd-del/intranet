import { iso } from './dates';
import { Appointment, Repeat } from './types';
import { fullSubject } from './vakken';

function unfold(text: string): string[] {
  return text.replace(/\r\n[ \t]/g, '').replace(/\n[ \t]/g, '').split(/\r?\n/);
}

function parseDt(value: string, params: string): { date: string; time?: string } {
  const m = value.match(/^(\d{4})(\d{2})(\d{2})(?:T(\d{2})(\d{2})(\d{2})?(Z)?)?$/);
  if (!m) return { date: iso(new Date()) };
  if (!m[4] || /VALUE=DATE(?!-)/.test(params)) return { date: `${m[1]}-${m[2]}-${m[3]}` };
  if (m[7]) {
    const d = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3], +m[4], +m[5]));
    return { date: iso(d), time: `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}` };
  }
  return { date: `${m[1]}-${m[2]}-${m[3]}`, time: `${m[4]}:${m[5]}` };
}

function unescape(s: string): string {
  return s.replace(/\\n/gi, '\n').replace(/\\,/g, ',').replace(/\\;/g, ';').replace(/\\\\/g, '\\');
}

function hash(s: string): string {
  let h = 5381;
  for (let i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) | 0;
  return (h >>> 0).toString(36);
}

export function parseIcs(text: string, calendarId: string): Appointment[] {
  const out: Appointment[] = [];
  const seen = new Set<string>();
  let cur: Record<string, { v: string; p: string }> | null = null;
  for (const line of unfold(text)) {
    if (line === 'BEGIN:VEVENT') cur = {};
    else if (line === 'END:VEVENT' && cur) {
      const s = cur.DTSTART ? parseDt(cur.DTSTART.v, cur.DTSTART.p) : null;
      if (s) {
        const e = cur.DTEND ? parseDt(cur.DTEND.v, cur.DTEND.p) : null;
        const rrule = cur.RRULE?.v ?? '';
        let repeat: Repeat = 'none';
        if (/FREQ=DAILY/.test(rrule)) repeat = 'daily';
        if (/FREQ=WEEKLY/.test(rrule)) repeat = /INTERVAL=2/.test(rrule) ? 'biweekly' : /BYDAY=MO,TU,WE,TH,FR/.test(rrule) ? 'workdays' : 'weekly';
        const until = rrule.match(/UNTIL=(\d{8})/);
        let id = `${calendarId}-${hash(`${cur.UID?.v ?? ''}|${cur.DTSTART?.v ?? ''}|${cur['RECURRENCE-ID']?.v ?? ''}|${cur.SUMMARY?.v ?? ''}`)}`;
        while (seen.has(id)) id += 'x';
        seen.add(id);
        const cancelled = /CANCELLED/i.test(cur.STATUS?.v ?? '') || /^(vervallen|vervalt|uitval)\b/i.test(cur.SUMMARY?.v ?? '');
        out.push({
          id,
          calendarId,
          title: unescape(cur.SUMMARY?.v ?? 'Afspraak'),
          location: cur.LOCATION ? unescape(cur.LOCATION.v) : undefined,
          note: cur.DESCRIPTION ? unescape(cur.DESCRIPTION.v).slice(0, 2000) : undefined,
          date: s.date,
          start: s.time ?? '00:00',
          end: e?.time ?? (s.time ? s.time : '23:59'),
          repeat,
          repeatUntil: until ? `${until[1].slice(0, 4)}-${until[1].slice(4, 6)}-${until[1].slice(6, 8)}` : undefined,
          cancelledDates: cancelled ? [s.date] : [],
          personIds: [],
        });
      }
      cur = null;
    } else if (cur) {
      const idx = line.indexOf(':');
      if (idx < 0) continue;
      const head = line.slice(0, idx);
      const [name, ...params] = head.split(';');
      cur[name.toUpperCase()] = { v: line.slice(idx + 1), p: params.join(';') };
    }
  }
  return out;
}

function check(text: string): string {
  if (!text.includes('BEGIN:VCALENDAR')) throw new Error('Dit is geen agenda-link (geen iCal).');
  return text;
}

export async function fetchIcs(url: string): Promise<string> {
  const u = url.trim().replace(/^webcal:\/\//i, 'https://');
  if (!/^https?:\/\//i.test(u)) throw new Error('Plak een link die begint met https:// of webcal://.');
  try {
    const res = await fetch(u);
    if (res.ok) return check(await res.text());
  } catch {
    /* geblokkeerd door de agenda (CORS): via de eigen server proberen */
  }
  let res: Response;
  try {
    res = await fetch(`/api/ics?url=${encodeURIComponent(u)}`);
  } catch {
    throw new Error('De agenda kon niet worden opgehaald. Controleer je internetverbinding.');
  }
  if (!res.ok) throw new Error(res.status === 400 ? 'Deze link wordt niet geaccepteerd.' : `De agenda gaf foutcode ${res.status}.`);
  return check(await res.text());
}

function subjectOf(title: string): string {
  const t = title.replace(/^\s*\d+e?\s*(uur|u)\s*[-:·]?\s*/i, '');
  const full = fullSubject(t);
  if (full !== t.trim()) return full;
  return (t.split(/\s+[-–|]\s+|\s*\(/)[0] ?? t).trim() || title;
}

export function roosterFromIcs(text: string): Appointment[] {
  return parseIcs(text, 'rooster')
    .filter((a) => a.start !== '00:00' || a.end !== '23:59')
    .map((a) => {
      const subject = subjectOf(a.title);
      const extra = a.title !== subject ? a.title : '';
      return { ...a, isLesson: true, subject, title: subject, note: [extra, a.note].filter(Boolean).join('\n') || undefined };
    });
}

export function mergeRooster(old: Appointment[], fresh: Appointment[], keep: (a: Appointment) => boolean = () => false): Appointment[] {
  const prev = new Map(old.filter((a) => a.calendarId === 'rooster').map((a) => [a.id, a]));
  const freshIds = new Set(fresh.map((a) => a.id));
  const merged = fresh.map((a) => {
    const o = prev.get(a.id);
    if (!o) return a;
    return { ...a, cancelledDates: [...new Set([...a.cancelledDates, ...o.cancelledDates])], personIds: o.personIds, klassen: o.klassen, note: o.note ?? a.note };
  });
  const kept = [...prev.values()].filter((a) => !freshIds.has(a.id) && (a.cancelledDates.length > 0 || keep(a)));
  return [...kept, ...merged];
}
