import { VAKKEN } from './vakken';
import { Settings, VaultData, AbsReden, MxInstellingen } from './types';

export const SUBJECTS = VAKKEN;

export const SUBJECT_COLORS: Record<string, string> = {
  Nederlands: '#3a86ee', Engels: '#1d4f9a', Frans: '#e0569b', Duits: '#2a63b8', Latijn: '#0fa58c', Grieks: '#13a3b8',
  Wiskunde: '#2f6bdc', Natuurkunde: '#ad46d6', Scheikunde: '#e6463c', Biologie: '#5ea6f6', Economie: '#d99a00',
  Geschiedenis: '#9a6b3f', Aardrijkskunde: '#3b9e9e', 'Beeldende vorming': '#d64a8a', 'Onderzoekend leren': '#5d7fa3', Mentorlesuur: '#6b7a99', 'Lichamelijke opvoeding': '#3a86ee',
};

export function subjectColor(s: string): string {
  return SUBJECT_COLORS[s] ?? '#3a86ee';
}

export const DEFAULT_SETTINGS: Settings = {
  name: '',
  lessons: [
    { nr: 1, start: '08:30', end: '09:20' },
    { nr: 2, start: '09:20', end: '10:10' },
    { nr: 3, start: '10:30', end: '11:20' },
    { nr: 4, start: '11:20', end: '12:10' },
    { nr: 5, start: '12:40', end: '13:30' },
    { nr: 6, start: '13:30', end: '14:20' },
    { nr: 7, start: '14:20', end: '15:10' },
    { nr: 8, start: '15:10', end: '16:00' },
  ],
  breaks: [
    { start: '10:10', end: '10:30', label: 'Pauze' },
    { start: '12:10', end: '12:40', label: 'Lunchpauze' },
  ],
  agendaView: 'schoolweek',
};

export const STANDAARD_REDENEN: AbsReden[] = [
  { code: 'Z', omschrijving: 'Ziek', soort: 'ziek', geoorloofd: true },
  { code: 'T', omschrijving: 'Dokter of tandarts', soort: 'absent', geoorloofd: true },
  { code: 'F', omschrijving: 'Familieomstandigheden', soort: 'absent', geoorloofd: true },
  { code: 'BV', omschrijving: 'Bijzonder verlof', soort: 'absent', geoorloofd: true },
  { code: 'S', omschrijving: 'Schoolactiviteit', soort: 'absent', geoorloofd: true },
  { code: 'AG', omschrijving: 'Geoorloofd', soort: 'absent', geoorloofd: true },
  { code: 'EG', omschrijving: 'Elders aanwezig', soort: 'absent', geoorloofd: true },
  { code: 'ES', omschrijving: 'Elders stage', soort: 'absent', geoorloofd: true },
  { code: 'OS', omschrijving: 'Ondersteuning', soort: 'absent', geoorloofd: true },
  { code: 'O', omschrijving: 'Ongeoorloofd', soort: 'absent', geoorloofd: false },
];

export const STANDAARD_MX: MxInstellingen = {
  auto: true,
  planOp: 'moment',
  doorZiek: true,
  doorAfwezig: true,
  doorNietGemeld: true,
  uitzonderingen: [],
  afwijkend: false,
  momenten: [{ id: 'm1', dag: -1, start: '15:30', end: '16:30' }],
  resets: [],
  berichten: {},
};

export function emptyData(name: string): VaultData {
  return {
    version: 4,
    updatedAt: new Date().toISOString(),
    settings: { ...DEFAULT_SETTINGS, name },
    calendars: [
      { id: 'rooster', name: 'Rooster', color: '#3a86ee', visible: true, kind: 'rooster' },
      { id: 'eigen', name: 'Persoonlijk', color: '#2a63b8', visible: true, kind: 'eigen' },
    ],
    appointments: [],
    verantwoordingen: {},
    concepten: {},
    persons: [],
    items: [],
    lessonNotes: {},
    maatregelen: [],
    opdrachten: [],
    studiewijzers: [],
    kolommen: [],
    cijfers: {},
    toetsen: [],
    toestemmingen: [],
    bronnen: [],
    activiteiten: [],
    berichten: [],
    mappen: [],
    kwt: [],
    logboek: [],
    mededelingen: [],
    absredenen: STANDAARD_REDENEN,
    meldingen: [],
    lesregistraties: [],
    cijferjaren: [],
    mxDefs: [],
    mx: STANDAARD_MX,
    mxLog: [],
  };
}

export function normalize(d: Partial<VaultData> | null | undefined, name: string): VaultData {
  const base = emptyData(name);
  if (!d) return base;
  const settings = { ...base.settings, ...(d.settings ?? {}) };
  const calendars = (d.calendars ?? base.calendars).filter((c) => c.kind === 'eigen' || c.kind === 'rooster' || c.kind === 'abonnement');
  if (!calendars.some((c) => c.id === 'rooster')) calendars.unshift(base.calendars[0]);
  return {
    version: 4,
    updatedAt: d.updatedAt ?? base.updatedAt,
    settings: { name: settings.name, lessons: settings.lessons, breaks: settings.breaks, agendaView: settings.agendaView, presentieView: settings.presentieView, photo: settings.photo, presentieSort: settings.presentieSort, klas: settings.klas, geboren: settings.geboren, kenmerk: settings.kenmerk, profiel: settings.profiel, signalering: settings.signalering, cijferAlles: settings.cijferAlles, doorsturen: settings.doorsturen, mobiel: settings.mobiel, email: settings.email },
    calendars,
    appointments: (d.appointments ?? []).filter((a) => calendars.some((c) => c.id === a.calendarId)),
    verantwoordingen: d.verantwoordingen ?? {},
    concepten: d.concepten ?? {},
    persons: d.persons ?? [],
    items: d.items ?? [],
    lessonNotes: d.lessonNotes ?? {},
    maatregelen: d.maatregelen ?? [],
    opdrachten: d.opdrachten ?? [],
    studiewijzers: d.studiewijzers ?? [],
    kolommen: d.kolommen ?? [],
    cijfers: d.cijfers ?? {},
    toetsen: d.toetsen ?? [],
    toestemmingen: d.toestemmingen ?? [],
    bronnen: d.bronnen ?? [],
    activiteiten: d.activiteiten ?? [],
    berichten: d.berichten ?? [],
    mappen: d.mappen ?? [],
    kwt: d.kwt ?? [],
    logboek: d.logboek ?? [],
    mededelingen: d.mededelingen ?? [],
    absredenen: d.absredenen ? [...d.absredenen, ...STANDAARD_REDENEN.filter((r) => !d.absredenen?.some((x) => x.code === r.code))] : STANDAARD_REDENEN,
    meldingen: d.meldingen ?? [],
    lesregistraties: d.lesregistraties ?? [],
    cijferjaren: d.cijferjaren ?? [],
    mxDefs: d.mxDefs ?? [],
    mx: { ...STANDAARD_MX, ...(d.mx ?? {}) },
    mxLog: d.mxLog ?? [],
  };
}
