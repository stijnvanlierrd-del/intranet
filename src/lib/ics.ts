import { iso } from './dates';
import { Appointment, Repeat } from './types';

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

export function parseIcs(text: string, calendarId: string): Appointment[] {
  const out: Appointment[] = [];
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
        out.push({
          id: `${calendarId}-${(cur.UID?.v ?? String(out.length)).replace(/[^\w-]/g, '').slice(0, 40)}-${out.length}`,
          calendarId,
          title: unescape(cur.SUMMARY?.v ?? 'Afspraak'),
          location: cur.LOCATION ? unescape(cur.LOCATION.v) : undefined,
          note: cur.DESCRIPTION ? unescape(cur.DESCRIPTION.v).slice(0, 2000) : undefined,
          date: s.date,
          start: s.time ?? '00:00',
          end: e?.time ?? (s.time ? s.time : '23:59'),
          repeat,
          repeatUntil: until ? `${until[1].slice(0, 4)}-${until[1].slice(4, 6)}-${until[1].slice(6, 8)}` : undefined,
          cancelledDates: [],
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

export async function fetchIcs(url: string): Promise<string> {
  const u = url.replace(/^webcal:\/\//i, 'https://');
  const res = await fetch(u);
  if (!res.ok) throw new Error(`De agenda gaf foutcode ${res.status}.`);
  const text = await res.text();
  if (!text.includes('BEGIN:VCALENDAR')) throw new Error('Dit is geen agenda-link (geen iCal).');
  return text;
}
