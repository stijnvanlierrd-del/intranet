import { occurrences } from './agenda';
import { addDays, fromMin, nowTime, schoolYearStart, toMin, today, uid, weekday } from './dates';
import { IK, leerlingen, tellingen } from './registraties';
import { lesBekend, meldingOp } from './verzuim';
import { Leerling, Maatregel, MxBerichtTekst, MxDef, MxStatus, VaultData } from './types';

export const MX_TYPES: [MxDef['registratie'], string][] = [['AB', 'Absent'], ['ZK', 'Ziek'], ['TL', 'Te laat'], ['UI', 'Uitgestuurd'], ['MK', 'Mobiel'], ['HV', 'Huiswerk vergeten'], ['MV', 'Materiaal vergeten']];
export const typeNaam = (c: string) => MX_TYPES.find(([k]) => k === c)?.[1] ?? c;

export const statusVan = (m: Maatregel): MxStatus => m.status ?? (m.gemeld === true ? 'gemeld' : m.date ? 'gepland' : 'ongepland');
export const isOpenMx = (m: Maatregel) => { const s = statusVan(m); return s === 'gepland' || s === 'ongepland'; };

export const BERICHT_SOORTEN = [
  ['gepland', 'Maatregel ingepland'],
  ['gewijzigd', 'Maatregel gewijzigd'],
  ['ingetrokken', 'Maatregel ingetrokken'],
] as const;
export type BerichtSoort = (typeof BERICHT_SOORTEN)[number][0];

const STANDAARD_TEKST: Record<BerichtSoort, string> = {
  gepland: 'Er is een maatregel ({maatregel}) voor {leerling} ingepland op {moment}. We verwachten {leerling} op dat moment.',
  gewijzigd: 'De maatregel ({maatregel}) voor {leerling} is verplaatst naar {moment}.',
  ingetrokken: 'De maatregel ({maatregel}) voor {leerling} op {moment} is ingetrokken en gaat niet door.',
};
export const standaardBericht = (): MxBerichtTekst => ({ aanhef: 'Beste', extra: '', afsluiting: 'Met vriendelijke groet,\nDe verzuimadministratie' });

export function berichtTekst(d: VaultData, soort: BerichtSoort, voor: 'leerling' | 'ouder', naam: string, vars: { maatregel: string; leerling: string; moment: string }): string {
  const b = d.mx.berichten[`${soort}-${voor}`] ?? standaardBericht();
  const kern = STANDAARD_TEKST[soort].replace(/\{(\w+)\}/g, (_, k: keyof typeof vars) => vars[k] ?? '');
  return [`${b.aanhef} ${naam},`, kern, b.extra.trim(), b.afsluiting.trim()].filter(Boolean).join('\n\n');
}

export const momentTekst = (m: Maatregel) => (m.date ? `${m.date.split('-').reverse().join('-')} van ${m.start} tot ${m.end}` : 'nog niet ingepland');

export function stuurBericht(d: VaultData, m: Maatregel, soort: BerichtSoort) {
  const def = d.mxDefs.find((x) => x.id === m.defId);
  if (!def) return;
  const l = leerlingen(d).find((x) => x.id === m.leerlingId);
  if (!l) return;
  const vars = { maatregel: def.titel, leerling: l.name.split(' ')[0], moment: momentTekst(m) };
  const onderwerp = BERICHT_SOORTEN.find(([k]) => k === soort)?.[1] ?? 'Maatregel';
  const zend = (aan: string, naam: string, voor: 'leerling' | 'ouder') => d.berichten.push({ id: uid(), map: aan === IK ? 'inbox' : 'verzonden', van: 'Intranet Verzuim', aan: [aan], cc: [], onderwerp, inhoud: berichtTekst(d, soort, voor, naam, vars), datum: new Date().toISOString(), gelezen: aan !== IK });
  if (def.berichtLeerling) zend(l.id, l.name.split(' ')[0], 'leerling');
  if (def.berichtOuder) for (const o of l.ouders ?? []) zend(`ouder:${o.id}`, o.name, 'ouder');
}

export function geschiedenis(m: Maatregel, reden: string) {
  m.historie = [...(m.historie ?? []), { op: new Date().toISOString(), date: m.date, start: m.start, end: m.end, reden }];
}

function uitgezonderd(d: VaultData, date: string) {
  return d.mx.uitzonderingen.some((u) => date >= u.van && date <= (u.tot || u.van));
}

/** Vrij voor de leerling: geen les van jezelf, geen andere maatregel en geen melding. */
export function vrij(d: VaultData, leerlingId: string, date: string, start: string, end: string, behalve?: string): boolean {
  if (leerlingId === IK && occurrences(d, date, date).some((o) => !o.cancelled && o.start < end && o.end > start)) return false;
  if (d.maatregelen.some((m) => m.id !== behalve && m.leerlingId === leerlingId && m.date === date && statusVan(m) === 'gepland' && m.start < end && m.end > start)) return false;
  return !meldingOp(d, leerlingId, date, start, end);
}

export function momentenOp(d: VaultData, date: string) {
  const wd = weekday(date);
  return d.mx.momenten.filter((m) => (d.mx.afwijkend ? m.dag === wd : m.dag === -1)).sort((a, b) => a.start.localeCompare(b.start));
}

/** Zoekt het eerstvolgende terugkommoment; nooit in het verleden. */
export function zoekMoment(d: VaultData, leerlingId: string, duur: number, behalve?: string): { date: string; start: string; end: string } | null {
  const t = today();
  const nu = nowTime();
  for (let i = d.mx.planOp === 'dag' ? 1 : 0; i < 90; i++) {
    const date = addDays(t, i);
    const wd = weekday(date);
    if (wd === 0 || wd === 6 || uitgezonderd(d, date)) continue;
    for (const mo of momentenOp(d, date)) {
      if (date === t && mo.start <= nu) continue;
      const end = fromMin(toMin(mo.start) + duur);
      if (vrij(d, leerlingId, date, mo.start, end, behalve)) return { date, start: mo.start, end };
    }
  }
  return null;
}

export function inplannen(d: VaultData, m: Maatregel, plek: { date: string; start: string; end: string } | null, reden: string, bericht = true) {
  const was = statusVan(m);
  if (m.date) geschiedenis(m, reden);
  if (plek) {
    Object.assign(m, plek, { status: 'gepland' as MxStatus, gemeld: undefined, verantwoord: undefined });
    if (bericht) stuurBericht(d, m, was === 'gepland' ? 'gewijzigd' : 'gepland');
  } else {
    Object.assign(m, { date: '', start: '', end: '', status: 'ongepland' as MxStatus, gemeld: undefined });
  }
}

export function intrekken(d: VaultData, m: Maatregel, reden = 'ingetrokken door een medewerker') {
  geschiedenis(m, reden);
  m.status = 'ingetrokken';
  stuurBericht(d, m, 'ingetrokken');
}

export function resetStart(d: VaultData): string {
  const t = today();
  return [schoolYearStart(t), ...d.mx.resets.filter((r) => r <= t)].sort().pop() ?? schoolYearStart(t);
}

export const studiesVan = (d: VaultData) => [...new Set(leerlingen(d).map((l) => l.studie).filter((s): s is string => !!s))].sort();
const valtOnder = (def: MxDef, l: Leerling) => def.studies.includes('alle') || (!!l.studie && def.studies.includes(l.studie));
export const defsVoor = (d: VaultData, l: Leerling) => d.mxDefs.filter((x) => x.type === 'terugkom' && valtOnder(x, l));

export function telling(d: VaultData, def: MxDef, leerlingId: string): number {
  const vanaf = [def.aangemaakt, resetStart(d)].sort().pop() ?? def.aangemaakt;
  return Object.values(d.verantwoordingen)
    .filter((v) => v.date >= vanaf && v.date <= today())
    .reduce((n, v) => n + tellingen(v, leerlingId).filter((x) => x.code === def.registratie).length, 0)
    + d.lesregistraties.filter((r) => r.leerlingId === leerlingId && r.telcode === def.registratie && r.date >= vanaf && r.date <= today() && !lesBekend(d, r)).length;
}

/** Maakt, plant en trekt maatregelen in op basis van tellingen. Geeft true als er iets veranderde. */
export function mxVerwerk(d: VaultData): boolean {
  let veranderd = false;
  const t = today();
  const start = resetStart(d);
  for (const def of d.mxDefs) {
    for (const l of leerlingen(d)) {
      if (!valtOnder(def, l)) continue;
      const n = telling(d, def, l.id);
      const keer = def.schoneLei ? Math.floor(n / def.drempel) : n >= def.drempel ? 1 : 0;
      const sleutel = `${def.id}:${l.id}:${start}`;
      if (def.type === 'logboek') {
        for (let k = 1; k <= keer; k++) {
          if (d.mxLog.includes(`${sleutel}#${k}`)) continue;
          d.mxLog.push(`${sleutel}#${k}`);
          d.logboek.push({ id: uid(), leerlingId: l.id, datum: new Date().toISOString(), categorie: 'Verzuimformulier', titel: def.titel, tekst: [def.omschrijving, `Bereikt: ${def.drempel}x ${typeNaam(def.registratie).toLowerCase()}.`, def.taak ? `Taak: ${def.taak}${def.toewijzen ? ` (toegewezen aan ${def.toewijzen})` : ''}` : ''].filter(Boolean).join('\n'), auteur: 'Intranet Verzuim', gelezen: false });
          veranderd = true;
        }
        continue;
      }
      for (let k = 1; k <= keer; k++) {
        const bron = `${sleutel}#${k}`;
        if (d.maatregelen.some((m) => m.bron === bron)) continue;
        for (let i = 0; i < def.aantal; i++) {
          const m: Maatregel = { id: uid(), leerlingId: l.id, soort: def.titel, date: '', start: '', end: '', omschrijving: def.omschrijving, defId: def.id, bron, status: 'ongepland', historie: [] };
          d.maatregelen.push(m);
          if (d.mx.auto) inplannen(d, m, zoekMoment(d, l.id, def.duur), 'automatisch ingepland');
        }
        veranderd = true;
      }
      for (const m of d.maatregelen) {
        if (!m.bron?.startsWith(`${sleutel}#`) || !isOpenMx(m)) continue;
        if (Number(m.bron.split('#').pop()) > keer) { intrekken(d, m, 'ingetrokken: registratie ingetrokken'); veranderd = true; }
      }
    }
  }
  for (const m of d.maatregelen) {
    if (statusVan(m) !== 'gepland' || !m.date || m.date < t) continue;
    const ml = meldingOp(d, m.leerlingId, m.date, m.start, m.end);
    if (!ml) continue;
    if (ml.soort === 'ziek' ? !d.mx.doorZiek : !d.mx.doorAfwezig) continue;
    inplannen(d, m, null, ml.soort === 'ziek' ? 'verplaatst na een ziekmelding' : 'verplaatst na een afwezigheidsmelding');
    veranderd = true;
  }
  return veranderd;
}

export function mxNodig(d: VaultData): boolean {
  if (!d.mxDefs.length && !d.maatregelen.some((m) => statusVan(m) === 'gepland' && m.defId)) return false;
  const kopie = { ...d, maatregelen: structuredClone(d.maatregelen), logboek: [...d.logboek], mxLog: [...d.mxLog], berichten: [...d.berichten] };
  return mxVerwerk(kopie);
}
