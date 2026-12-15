import { vulMeldingen } from './verzuim';
import { Occ } from './agenda';
import { Appointment, Code, Concept, Leerling, PresenceStatus, Reden, VaultData, Verantwoording } from './types';

export const IK = 'ik';

export const CODES: { code: Code; kort: string; lang: string }[] = [
  { code: 'OL', kort: 'OL', lang: 'Volgt de les online' },
  { code: 'P', kort: '✓', lang: 'Present' },
  { code: 'AB', kort: 'AB', lang: 'Absent' },
  { code: 'VR', kort: 'VR', lang: 'Vrijstelling' },
  { code: 'TL', kort: 'TL', lang: 'Te laat' },
  { code: 'UI', kort: 'UI', lang: 'Uitgestuurd' },
  { code: 'HV', kort: 'HV', lang: 'Huiswerk vergeten' },
  { code: 'MV', kort: 'MV', lang: 'Materiaal vergeten' },
  { code: 'MK', kort: 'MK', lang: 'Mobiel in de klas' },
];

const AANWEZIGHEID: Code[] = ['P', 'AB', 'VR', 'TL', 'UI'];
const VAN_STATUS: Record<PresenceStatus, Code> = { aanwezig: 'P', absent: 'AB', 'te laat': 'TL', uitgestuurd: 'UI' };

export const heeftAanwezigheid = (codes: Code[] = []) => codes.some((c) => AANWEZIGHEID.includes(c));

export function zetCode(codes: Code[] = [], code: Code, aan: boolean): Code[] {
  const rest = codes.filter((c) => c !== code && !(aan && AANWEZIGHEID.includes(code) && AANWEZIGHEID.includes(c)));
  return aan ? [...rest, code] : rest;
}

export function leerlingen(d: VaultData): Leerling[] {
  const s = d.settings;
  return [
    { ...s.profiel, id: IK, name: s.name || 'Ik', photo: s.photo, group: s.klas, birthday: s.geboren, kenmerk: s.kenmerk },
    ...d.persons.filter((p) => p.role === 'klasgenoot'),
  ];
}

export const alleKlassen = (d: VaultData) => [...new Set(leerlingen(d).map((l) => l.group).filter((g): g is string => !!g))].sort((a, b) => a.localeCompare(b, 'nl', { numeric: true }));

/** De leerlingen uit de gekoppelde klassen; zonder koppeling iedereen. */
export const leerlingenVan = (d: VaultData, klassen?: string[]) => leerlingen(d).filter((l) => !klassen?.length || (!!l.group && klassen.includes(l.group)));

export function inAfspraak(d: VaultData, key: string, leerlingId: string): boolean {
  const a = d.appointments.find((x) => x.id === key.slice(0, key.lastIndexOf('@')));
  return !a?.klassen?.length || leerlingenVan(d, a.klassen).some((l) => l.id === leerlingId);
}

/** Latere losse afspraken met dezelfde naam. */
export const volgende = (d: VaultData, o: Occ): Appointment[] => d.appointments.filter((a) => a.id !== o.appt.id && a.title === o.appt.title && a.date >= o.date);

export function koppelVolgende(d: VaultData, o: Occ, klassen: string[]): void {
  for (const a of volgende(d, o)) a.klassen = klassen.length ? [...klassen] : undefined;
}

export function splitNaam(name: string): [string, string] {
  const [first = '', ...rest] = name.trim().split(/\s+/);
  return [first, rest.join(' ')];
}

/** Sorteert zoals op school: "Jeroen de Korte" staat bij de K. */
export function sorteer(xs: Leerling[], op: 'achternaam' | 'voornaam'): Leerling[] {
  const key = (x: Leerling) => {
    const [first, last] = splitNaam(x.name);
    if (op === 'voornaam') return `${first} ${last}`;
    return `${last.replace(/^((van|von|de|der|den|het|ten|ter|te|la|le|el|'t|’t)\s+)+/i, '') || first} ${first}`;
  };
  return [...xs].sort((a, b) => key(a).localeCompare(key(b), 'nl'));
}

export function wijzigLeerling(d: VaultData, id: string, patch: Partial<Omit<Leerling, 'id'>>): void {
  if (id !== IK) {
    const p = d.persons.find((x) => x.id === id);
    if (p) Object.assign(p, patch);
    return;
  }
  const s = d.settings;
  if ('name' in patch) s.name = patch.name ?? '';
  if ('photo' in patch) s.photo = patch.photo;
  if ('group' in patch) s.klas = patch.group;
  if ('birthday' in patch) s.geboren = patch.birthday;
  if ('kenmerk' in patch) s.kenmerk = patch.kenmerk;
  const { name: _n, photo: _p, group: _g, birthday: _b, kenmerk: _k, ...rest } = patch;
  s.profiel = { ...s.profiel, ...rest };
}

export function verwijderLeerling(d: VaultData, id: string): void {
  d.persons = d.persons.filter((p) => p.id !== id);
  d.maatregelen = d.maatregelen.filter((m) => m.leerlingId !== id);
  for (const o of d.opdrachten) delete o.per[id];
}

export const REDENEN = ['Ziek', 'Dokter of tandarts', 'Familie', 'Te laat opgestaan', 'Vervoer', 'Overig'];
const GEOORLOOFD = ['Ziek', 'Dokter of tandarts', 'Familie'];

export function redenVan(c: Concept, id: string): Reden {
  return id === IK ? { reden: c.reden, geoorloofd: c.geoorloofd } : c.redenen?.[id] ?? { reden: '', geoorloofd: false };
}

export function zetReden(c: Concept, id: string, reden: string, geoorloofd = GEOORLOOFD.includes(reden)): void {
  if (id === IK) Object.assign(c, { reden, geoorloofd });
  else c.redenen = { ...c.redenen, [id]: { reden, geoorloofd } };
}

export type Telcode = 'AB' | 'UI' | 'TL' | 'ZK' | 'VR' | 'HV' | 'MV' | 'MK';

/** Wat er in een les voor één leerling telt, en of het geoorloofd was. */
export function tellingen(v: Verantwoording, id: string): { code: Telcode; ge: boolean }[] {
  const c = vanVerantwoording(v);
  const { reden, geoorloofd } = redenVan(c, id);
  return (c.regs[id] ?? []).flatMap((code): { code: Telcode; ge: boolean }[] => {
    if (code === 'P' || code === 'OL') return [];
    if (code === 'AB' && reden === 'Ziek') return [{ code: 'ZK', ge: true }];
    if (code === 'VR') return [{ code, ge: true }];
    return [{ code, ge: (code === 'AB' || code === 'TL' || code === 'UI') && geoorloofd }];
  });
}

export function vanVerantwoording(v: Verantwoording): Concept {
  const ik: Code[] = [v.vrijstelling ? 'VR' : VAN_STATUS[v.status]];
  if (v.huiswerkVergeten) ik.push('HV');
  if (v.materiaalVergeten) ik.push('MV');
  if (v.mobiel) ik.push('MK');
  const leden = Object.fromEntries(Object.entries(v.leden ?? {}).map(([id, s]) => [id, [VAN_STATUS[s]]]));
  return {
    regs: v.regs ?? { ...leden, [IK]: ik },
    notities: v.notities ?? (v.notitie ? { [IK]: v.notitie } : {}),
    reden: v.reden,
    geoorloofd: v.geoorloofd,
    redenen: v.redenen,
  };
}

export function concept(d: VaultData, key: string): Concept {
  if (d.concepten[key]) return d.concepten[key];
  const v = d.verantwoordingen[key];
  return v ? vanVerantwoording(v) : vulMeldingen(d, key, { regs: {}, notities: {}, reden: '', geoorloofd: false });
}

export function wijzigConcept(d: VaultData, key: string, fn: (c: Concept) => void): void {
  const c = structuredClone(concept(d, key));
  fn(c);
  d.concepten[key] = c;
}

/** Legt de les vast. Wie nog geen aanwezigheid heeft, wordt present. */
export function verantwoord(d: VaultData, o: Occ): void {
  const c = concept(d, o.key);
  const regs = { ...c.regs };
  for (const l of leerlingen(d)) {
    if (!inAfspraak(d, o.key, l.id)) delete regs[l.id];
    else if (!heeftAanwezigheid(regs[l.id])) regs[l.id] = zetCode(regs[l.id], 'P', true);
  }
  const ik = regs[IK] ?? [];
  const status: PresenceStatus = ik.includes('AB') || ik.includes('VR') ? 'absent' : ik.includes('TL') ? 'te laat' : ik.includes('UI') ? 'uitgestuurd' : 'aanwezig';
  const reden = status === 'aanwezig' ? '' : ik.includes('VR') ? 'Vrijstelling' : c.reden;
  d.verantwoordingen[o.key] = {
    key: o.key,
    date: o.date,
    subject: o.appt.subject ?? o.appt.title,
    lesNr: o.lesNr,
    status,
    huiswerkVergeten: ik.includes('HV'),
    materiaalVergeten: ik.includes('MV'),
    mobiel: ik.includes('MK'),
    ziek: reden === 'Ziek',
    vrijstelling: ik.includes('VR'),
    geoorloofd: status === 'aanwezig' || ik.includes('VR') || c.geoorloofd,
    reden,
    notitie: c.notities[IK] ?? '',
    personIds: d.verantwoordingen[o.key]?.personIds ?? [],
    regs,
    notities: c.notities,
    redenen: c.redenen,
  };
  delete d.concepten[o.key];
}
