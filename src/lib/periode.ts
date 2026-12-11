import { addDays, fmtLong, iso, isoWeek, MONTHS, MONTHS_SHORT, parseIso, schoolYearStart, startOfWeek, today } from './dates';

export type Periode = 'dag' | 'week' | 'maand' | 'jaar';

const NU: Record<Periode, string> = { dag: 'Vandaag', week: 'Huidige week', maand: 'Huidige maand', jaar: 'huidig jaar' };

export function periode(soort: Periode, dag: string): { van: string; tot: string; label: string; nu: string } {
  const dt = parseIso(dag);
  const [y, m] = [dt.getFullYear(), dt.getMonth()];
  let van = dag;
  let tot = dag;
  let label = fmtLong(dag);
  if (soort === 'week') {
    van = startOfWeek(dag);
    tot = addDays(van, 6);
    const [a, b] = [parseIso(van), parseIso(tot)];
    label = `week ${isoWeek(van)}: ${a.getDate()} ${MONTHS_SHORT[a.getMonth()]} - ${b.getDate()} ${MONTHS_SHORT[b.getMonth()]}`;
  } else if (soort === 'maand') {
    van = iso(new Date(y, m, 1));
    tot = iso(new Date(y, m + 1, 0));
    label = `${MONTHS[m]} ${y}`;
  } else if (soort === 'jaar') {
    van = schoolYearStart(dag);
    const j = Number(van.slice(0, 4));
    tot = `${j + 1}-07-31`;
    label = `${j} - ${j + 1}`;
  }
  const t = today();
  return { van, tot, label, nu: t >= van && t <= tot ? NU[soort] : '' };
}

export function schuif(soort: Periode, dag: string, dir: number): string {
  if (soort === 'dag') return addDays(dag, dir);
  if (soort === 'week') return addDays(dag, 7 * dir);
  const dt = parseIso(periode(soort, dag).van);
  return iso(new Date(dt.getFullYear() + (soort === 'jaar' ? dir : 0), dt.getMonth() + (soort === 'maand' ? dir : 0), 1));
}
