export type ID = string;

export type Repeat = 'none' | 'daily' | 'workdays' | 'weekly' | 'biweekly';

export const REPEAT_LABEL: Record<Repeat, string> = {
  none: 'Niet herhalen',
  daily: 'Elke dag',
  workdays: 'Elke werkdag',
  weekly: 'Wekelijks',
  biweekly: 'Om de week',
};

export type CalendarKind = 'eigen' | 'rooster' | 'abonnement';

export interface CalendarDef {
  id: ID;
  name: string;
  color: string;
  visible: boolean;
  kind: CalendarKind;
  url?: string;
  lastSync?: string;
  since?: string;
}

export interface Appointment {
  id: ID;
  calendarId: ID;
  title: string;
  date: string;
  start: string;
  end: string;
  location?: string;
  subject?: string;
  isLesson?: boolean;
  repeat: Repeat;
  repeatUntil?: string;
  cancelledDates: string[];
  personIds: ID[];
  /** Gekoppelde klassen; leeg betekent: alle leerlingen. */
  klassen?: string[];
  note?: string;
}

export type PresenceStatus = 'aanwezig' | 'te laat' | 'absent' | 'uitgestuurd';

export interface Verantwoording {
  key: string;
  date: string;
  subject: string;
  lesNr?: number;
  status: PresenceStatus;
  huiswerkVergeten: boolean;
  materiaalVergeten: boolean;
  mobiel: boolean;
  ziek: boolean;
  vrijstelling: boolean;
  geoorloofd: boolean;
  reden: string;
  notitie: string;
  personIds: ID[];
  /** Oude vorm, alleen nog gelezen. */
  leden?: Record<ID, PresenceStatus>;
  redenen?: Record<ID, Reden>;
  regs?: Record<ID, Code[]>;
  notities?: Record<ID, string>;
}

export type Code = 'P' | 'AB' | 'VR' | 'TL' | 'UI' | 'OL' | 'HV' | 'MV' | 'MK';

export interface Reden {
  reden: string;
  geoorloofd: boolean;
}

export interface Concept {
  /** Reden per klasgenoot; die van jezelf staat in reden en geoorloofd. */
  redenen?: Record<ID, Reden>;
  regs: Record<ID, Code[]>;
  notities: Record<ID, string>;
  reden: string;
  geoorloofd: boolean;
}

export interface Leerling {
  id: ID;
  name: string;
  photo?: string;
  group?: string;
  birthday?: string;
  kenmerk?: string;
  nr?: string;
  email?: string;
  phone?: string;
  address?: string;
  ouders?: Ouder[];
  aanvullend?: string;
  studie?: string;
  medisch?: string;
  huisarts?: string;
  zorg?: string;
  vrijeInfo?: string;
  vooropleiding?: string;
  stage?: string;
  opp?: Opp;
  portfolio?: Record<'wie' | 'wat' | 'wil' | 'overig', string>;
}

export interface Opp {
  algemeen: string;
  analyse: string;
  handelingsdeel: string;
  status: 'concept' | 'gepubliceerd' | 'afgesloten';
  gewijzigd: string;
}

export interface Ouder {
  id: ID;
  name: string;
  relatie: string;
  phone: string;
  email: string;
}

export interface Maatregel {
  id: ID;
  leerlingId: ID;
  soort: string;
  date: string;
  start: string;
  end: string;
  omschrijving: string;
  gemeld?: boolean;
  verantwoord?: string;
  status?: MxStatus;
  defId?: ID;
  bron?: string;
  notitie?: string;
  historie?: MxHistorie[];
}

export type MxStatus = 'gepland' | 'ongepland' | 'gemeld' | 'ingetrokken';

export interface MxHistorie {
  op: string;
  date: string;
  start: string;
  end: string;
  reden: string;
}

export interface CijferJaar {
  id: ID;
  leerlingId: ID;
  naam: string;
  schooljaar: string;
  kolommen: string[];
  vakken: { vak: string; waarden: Record<string, string> }[];
}

export interface LesRegistratie {
  id: ID;
  leerlingId: ID;
  date: string;
  lesNr?: number;
  vak: string;
  docent: string;
  groep: string;
  code: string;
  omschrijving: string;
  telcode: 'AB' | 'ZK' | 'TL' | 'UI' | 'HV' | 'MV' | 'MK' | 'VR';
  geoorloofd: boolean;
}

export interface AbsReden {
  code: string;
  omschrijving: string;
  soort: 'ziek' | 'absent';
  geoorloofd: boolean;
  gearchiveerd?: boolean;
}

export interface Verzuimmelding {
  id: ID;
  leerlingId: ID;
  soort: 'ziek' | 'afwezig';
  reden: string;
  van: string;
  vanTijd: string;
  tot?: string;
  totTijd?: string;
  herhaalTot?: string;
  opmerking: string;
  door: string;
  aangemaakt: string;
  beter?: string;
}

export interface MxDef {
  id: ID;
  type: 'terugkom' | 'logboek';
  titel: string;
  omschrijving: string;
  drempel: number;
  registratie: 'AB' | 'ZK' | 'TL' | 'UI' | 'MK' | 'HV' | 'MV';
  schoneLei: boolean;
  aantal: number;
  duur: number;
  berichtLeerling: boolean;
  berichtOuder: boolean;
  taak?: string;
  toewijzen?: string;
  studies: string[];
  aangemaakt: string;
}

export interface MxBerichtTekst {
  aanhef: 'Hallo' | 'Beste' | 'Geachte';
  extra: string;
  afsluiting: string;
}

export interface MxInstellingen {
  auto: boolean;
  planOp: 'moment' | 'dag';
  doorZiek: boolean;
  doorAfwezig: boolean;
  doorNietGemeld: boolean;
  uitzonderingen: { id: ID; van: string; tot: string; naam: string }[];
  afwijkend: boolean;
  momenten: { id: ID; dag: number; start: string; end: string }[];
  resets: string[];
  berichten: Record<string, MxBerichtTekst>;
}

export type Voortgang = 'Niet gestart' | 'Mee bezig' | 'Ingeleverd' | 'Beoordeeld';

export interface Opdracht {
  id: ID;
  subject: string;
  name: string;
  date: string;
  time: string;
  tekst: string;
  afgerond: boolean;
  per: Record<ID, { voortgang: Voortgang; beoordeling?: string }>;
}

export interface Studiewijzer {
  id: ID;
  subject: string;
  name: string;
  tekst: string;
  van?: string;
  tot?: string;
  groepen?: string[];
  onderdelen?: SwOnderdeel[];
}

export interface SwOnderdeel {
  id: ID;
  titel: string;
  kleur: string;
  inhoud: string;
  zichtbaar: boolean;
  van?: string;
  tot?: string;
}

export interface CijferKolom {
  id: ID;
  groep: string;
  vak: string;
  kop: string;
  naam: string;
  omschrijving: string;
  docentOmschrijving?: string;
  weging: number;
  periode: number;
  pta: boolean;
  afname?: string;
  invoer?: string;
  toetsId?: ID;
}

export interface CijferWaarde {
  v: string;
  telt?: boolean;
  inhalen?: boolean;
  vrij?: boolean;
}

export type Toetsvorm = 'Proefwerk' | 'Tentamen' | 'SO' | 'MO';

export interface Toets {
  id: ID;
  titel: string;
  vorm: Toetsvorm;
  vak: string;
  groep: string;
  datum: string;
  kolomId?: ID;
  uitslagen: Record<ID, string>;
  gepubliceerd?: string;
  afgerond: boolean;
}

export interface Toestemming {
  id: ID;
  naam: string;
  antwoorden: Record<ID, 'ja' | 'nee' | 'nvt'>;
}

export interface Bron {
  id: ID;
  parent: string;
  naam: string;
  soort: 'map' | 'bestand' | 'url';
  url?: string;
  data?: string;
  type?: string;
  grootte?: number;
  verwijderdUit?: string;
}

export interface ActOnderdeel {
  id: ID;
  titel: string;
  kleur: string;
  max: number;
  gewenst: number;
  inhoud: string;
  inschrijvingen: Record<ID, 'zelf' | 'verplicht'>;
}

export interface Activiteit {
  id: ID;
  titel: string;
  inleiding: string;
  zichtbaarVan: string;
  zichtbaarTot: string;
  inschrijfVan: string;
  inschrijfTot: string;
  min: number;
  max: number;
  deelnemers: ID[];
  onderdelen: ActOnderdeel[];
}

export interface Bericht {
  id: ID;
  map: string;
  van: string;
  aan: string[];
  cc: string[];
  onderwerp: string;
  inhoud: string;
  datum: string;
  gelezen: boolean;
  prioriteit?: boolean;
  bijlagen?: { naam: string; data: string }[];
}

export interface KwtUur {
  id: ID;
  date: string;
  lesNr: number;
  titel: string;
  docent: string;
  lokaal: string;
  max: number;
  inschrijvingen: Record<ID, 'zelf' | 'verplicht'>;
}

export interface LogItem {
  id: ID;
  leerlingId: ID;
  datum: string;
  categorie: string;
  titel: string;
  tekst: string;
  auteur: string;
  gelezen: boolean;
}

export interface Mededeling {
  id: ID;
  van: string;
  titel: string;
  tekst: string;
  datum: string;
  gelezen: boolean;
}

export type PersonRole = 'docent' | 'mentor' | 'klasgenoot' | 'ouder' | 'anders';

export interface Person extends Leerling {
  role: PersonRole;
  subject?: string;
}

export type ItemKind = 'huiswerk' | 'toets' | 'so' | 'mondeling' | 'informatie';

export const ITEM_KINDS: ItemKind[] = ['huiswerk', 'toets', 'so', 'mondeling', 'informatie'];

export const ITEM_LABEL: Record<ItemKind, string> = {
  huiswerk: 'Huiswerk',
  toets: 'Toets',
  so: 'SO',
  mondeling: 'Mondeling',
  informatie: 'Informatie',
};

export interface LessonItem {
  id: ID;
  occKey: string;
  date: string;
  subject: string;
  kind: ItemKind;
  title: string;
  done: boolean;
}

export interface LessonSlot {
  nr: number;
  start: string;
  end: string;
}

export interface BreakSlot {
  start: string;
  end: string;
  label: string;
}

export interface Settings {
  name: string;
  lessons: LessonSlot[];
  breaks: BreakSlot[];
  agendaView: 'dag' | 'schoolweek' | 'week' | 'maand';
  presentieView?: 'lijst' | 'fotoboek';
  presentieSort?: 'achternaam' | 'voornaam';
  klas?: string;
  geboren?: string;
  kenmerk?: string;
  photo?: string;
  profiel?: Omit<Leerling, 'id' | 'name' | 'photo' | 'group' | 'birthday' | 'kenmerk'>;
  signalering?: Record<string, number>;
  cijferAlles?: boolean;
  doorsturen?: boolean;
  mobiel?: string;
  email?: string;
}

export interface VaultData {
  version: number;
  updatedAt: string;
  settings: Settings;
  calendars: CalendarDef[];
  appointments: Appointment[];
  verantwoordingen: Record<string, Verantwoording>;
  concepten: Record<string, Concept>;
  persons: Person[];
  items: LessonItem[];
  lessonNotes: Record<string, string>;
  maatregelen: Maatregel[];
  opdrachten: Opdracht[];
  studiewijzers: Studiewijzer[];
  kolommen: CijferKolom[];
  cijfers: Record<ID, Record<ID, CijferWaarde>>;
  toetsen: Toets[];
  toestemmingen: Toestemming[];
  bronnen: Bron[];
  activiteiten: Activiteit[];
  berichten: Bericht[];
  mappen: string[];
  kwt: KwtUur[];
  logboek: LogItem[];
  mededelingen: Mededeling[];
  absredenen: AbsReden[];
  meldingen: Verzuimmelding[];
  lesregistraties: LesRegistratie[];
  cijferjaren: CijferJaar[];
  mxDefs: MxDef[];
  mx: MxInstellingen;
  mxLog: string[];
}
