import { diffDays, nowTime, today, weekday } from './dates';
import { IK, inAfspraak } from './registraties';
import { AbsReden, Concept, LesRegistratie, Verzuimmelding, VaultData } from './types';

export const ZIEK_KLEUR = '#2f7fe0';
export const ABSENT_KLEUR = '#e0a100';

export const redenVanCode = (d: VaultData, code: string): AbsReden | undefined => d.absredenen.find((r) => r.code === code);
export const redenNaam = (d: VaultData, m: Verzuimmelding) => redenVanCode(d, m.reden)?.omschrijving ?? (m.soort === 'ziek' ? 'Ziek' : 'Afwezig');

/** Tijdvakken (datum + tijden) waarop de melding op een dag geldt, of null. */
export function geldtOp(m: Verzuimmelding, date: string): { start: string; end: string } | null {
  if (date < m.van) return null;
  const beterDag = m.beter?.slice(0, 10);
  const beterTijd = m.beter?.slice(11, 16) ?? '00:00';
  if (m.herhaalTot) {
    if (date > m.herhaalTot || diffDays(m.van, date) % 7 !== 0) return null;
    if (beterDag && date > beterDag) return null;
    return { start: m.vanTijd, end: beterDag === date && beterTijd < (m.totTijd ?? '23:59') ? beterTijd : m.totTijd ?? '23:59' };
  }
  const einde = m.tot ?? beterDag;
  if (einde && date > einde) return null;
  if (beterDag && date > beterDag) return null;
  const start = date === m.van ? m.vanTijd : '00:00';
  let end = m.tot && date === m.tot ? m.totTijd ?? '23:59' : '23:59';
  if (beterDag === date && beterTijd < end) end = beterTijd;
  return end > start ? { start, end } : null;
}

export function actief(m: Verzuimmelding, date: string, start: string, end: string): boolean {
  const t = geldtOp(m, date);
  return !!t && start < t.end && end > t.start;
}

export const nuActief = (m: Verzuimmelding) => !!geldtOp(m, today());
export const isOpen = (m: Verzuimmelding) => !m.beter && (!m.tot || m.tot >= today()) && (!m.herhaalTot || m.herhaalTot >= today());

export function meldingOp(d: VaultData, leerlingId: string, date: string, start: string, end: string): Verzuimmelding | undefined {
  return d.meldingen.find((m) => m.leerlingId === leerlingId && actief(m, date, start, end));
}

function lesTijd(d: VaultData, key: string): { date: string; start: string; end: string } | null {
  const at = key.lastIndexOf('@');
  if (at < 0) return null;
  const a = d.appointments.find((x) => x.id === key.slice(0, at));
  return a ? { date: key.slice(at + 1), start: a.start, end: a.end } : null;
}

/** Zet meldingen om in registraties op een nog niet verantwoorde les. */
export function vulMeldingen(d: VaultData, key: string, c: Concept): Concept {
  const t = lesTijd(d, key);
  if (!t) return c;
  for (const m of d.meldingen) {
    if (!actief(m, t.date, t.start, t.end) || c.regs[m.leerlingId]?.length || !inAfspraak(d, key, m.leerlingId)) continue;
    const r = redenVanCode(d, m.reden);
    const reden = m.soort === 'ziek' ? 'Ziek' : r?.omschrijving ?? 'Afwezig';
    const ge = m.soort === 'ziek' || !!r?.geoorloofd;
    c.regs[m.leerlingId] = ['AB'];
    if (m.leerlingId === IK) { c.reden = reden; c.geoorloofd = ge; }
    else c.redenen = { ...(c.redenen ?? {}), [m.leerlingId]: { reden, geoorloofd: ge } };
  }
  return c;
}

/** Werkt al verantwoorde lessen bij die binnen een nieuwe of gewijzigde melding vallen. */
export function pasToe(d: VaultData, m: Verzuimmelding): number {
  let n = 0;
  const r = redenVanCode(d, m.reden);
  const reden = m.soort === 'ziek' ? 'Ziek' : r?.omschrijving ?? 'Afwezig';
  const ge = m.soort === 'ziek' || !!r?.geoorloofd;
  for (const v of Object.values(d.verantwoordingen)) {
    const t = lesTijd(d, v.key);
    if (!t || !actief(m, t.date, t.start, t.end) || !inAfspraak(d, v.key, m.leerlingId)) continue;
    v.regs = { ...(v.regs ?? {}), [m.leerlingId]: ['AB'] };
    if (m.leerlingId === IK) {
      v.status = 'absent';
      v.reden = reden;
      v.geoorloofd = ge;
      v.ziek = m.soort === 'ziek';
    } else v.redenen = { ...(v.redenen ?? {}), [m.leerlingId]: { reden, geoorloofd: ge } };
    n++;
  }
  return n;
}

export function beterMelden(m: Verzuimmelding, wanneer: 'vandaag' | 'nu') {
  m.beter = wanneer === 'vandaag' ? `${today()}T00:00` : `${today()}T${nowTime()}`;
}

/** Een geïmporteerde registratie die al als verantwoorde les in het intranet staat, telt niet dubbel. */
export function lesBekend(d: VaultData, r: LesRegistratie): boolean {
  return !!r.lesNr && Object.values(d.verantwoordingen).some((v) => v.date === r.date && v.lesNr === r.lesNr && !!v.regs?.[r.leerlingId]);
}

export const dagNaam = (date: string) => ['zo', 'ma', 'di', 'wo', 'do', 'vr', 'za'][weekday(date)];
