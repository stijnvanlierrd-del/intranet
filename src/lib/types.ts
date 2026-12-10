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
  leden?: Record<ID, PresenceStatus>;
}

export type PersonRole = 'docent' | 'mentor' | 'klasgenoot' | 'ouder' | 'anders';

export interface Person {
  id: ID;
  name: string;
  role: PersonRole;
  subject?: string;
  photo?: string;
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
  photo?: string;
}

export interface VaultData {
  version: number;
  updatedAt: string;
  settings: Settings;
  calendars: CalendarDef[];
  appointments: Appointment[];
  verantwoordingen: Record<string, Verantwoording>;
  persons: Person[];
  items: LessonItem[];
  lessonNotes: Record<string, string>;
}
