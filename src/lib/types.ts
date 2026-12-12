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
  profiel?: Pick<Leerling, 'nr' | 'email' | 'phone' | 'address' | 'ouders' | 'aanvullend'>;
  signalering?: Record<string, number>;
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
}
