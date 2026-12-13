import { nowTime, toMin, today } from './dates';
import { CalendarDef, Maatregel, VaultData } from './types';
import { lesEnd, lesLabel, lesNr, type Occ } from './agenda';

export const TK_KAL: CalendarDef = { id: 'terugkomers', name: 'Terugkomers', color: '#784f8f', visible: true, kind: 'eigen' };
const PREFIX = 'tk:';

export const momentSleutel = (m: Pick<Maatregel, 'date' | 'start' | 'end' | 'soort'>) => `${m.date}@${m.start}-${m.end}@${m.soort}`;
export const isMoment = (key: string) => key.startsWith(PREFIX);
export const momentPad = (key: string) => `agenda/terugkomers/${encodeURIComponent(key.startsWith(PREFIX) ? key.slice(PREFIX.length) : key)}`;

export function maatregelenVan(d: VaultData, sleutel: string): Maatregel[] {
  return d.maatregelen.filter((m) => m.date && m.status !== 'ingetrokken' && m.status !== 'ongepland' && momentSleutel(m) === sleutel);
}

export function momentNaam(ms: Maatregel[]): string {
  const extra = [...new Set(ms.map((m) => m.omschrijving.trim()).filter(Boolean))].join(', ');
  return extra ? `${ms[0].soort} ${extra}` : ms[0].soort;
}

export const momentKlaar = (ms: Maatregel[]) => ms.length > 0 && ms.every((m) => m.verantwoord);

/** Eén agendablok per tijdstip en soort maatregel, opgemaakt als gewoon lesuur. */
export function momenten(d: VaultData, from: string, to: string): Occ[] {
  const groepen = new Map<string, Maatregel[]>();
  for (const m of d.maatregelen) {
    if (!m.date || m.status === 'ingetrokken' || m.status === 'ongepland' || m.date < from || m.date > to) continue;
    const k = momentSleutel(m);
    groepen.set(k, [...(groepen.get(k) ?? []), m]);
  }
  return [...groepen].map(([k, ms]) => {
    const m = ms[0];
    return {
      key: PREFIX + k,
      appt: { id: PREFIX + k, calendarId: TK_KAL.id, title: momentNaam(ms), subject: m.soort, location: `${ms.length} ${ms.length === 1 ? 'leerling' : 'leerlingen'}`, isLesson: true, date: m.date, start: m.start, end: m.end, repeat: 'none', cancelledDates: [], personIds: [], note: 'terugkommaatregel' },
      date: m.date,
      start: m.start,
      end: m.end,
      cancelled: false,
      lesNr: lesNr(d.settings, m.start),
      lesEnd: lesEnd(d.settings, m.start, m.end),
      lesLabel: lesLabel(d.settings, m.start, m.end),
      cal: TK_KAL,
    };
  });
}

export function openMomenten(d: VaultData): string[] {
  const t = today();
  const nu = toMin(nowTime());
  const open = new Set<string>();
  for (const m of d.maatregelen) {
    if (!m.date || m.status === 'ingetrokken' || m.status === 'ongepland') continue;
    if (!m.verantwoord && (m.date < t || (m.date === t && toMin(m.end) <= nu))) open.add(momentSleutel(m));
  }
  return [...open].sort();
}
