export type ID = string;

export type Repeat = 'none' | 'daily' | 'workdays' | 'weekly' | 'biweekly';

export const REPEAT_LABEL: Record<Repeat, string> = {
  none: 'Niet herhalen',
  daily: 'Elke dag',
  workdays: 'Elke werkdag',
  weekly: 'Wekelijks',
  biweekly: 'Om de week',
};

export type CalendarKind = 'eigen' | 'rooster' | 'planner' | 'abonnement' | 'school';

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
  plannerSessionId?: ID;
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
}

export type PersonRole = 'docent' | 'mentor' | 'klasgenoot' | 'ouder' | 'anders';

export interface Person {
  id: ID;
  name: string;
  role: PersonRole;
  subject?: string;
}

export interface TaskList {
  id: ID;
  name: string;
  color: string;
}

export interface Task {
  id: ID;
  listId: ID;
  title: string;
  done: boolean;
  star: boolean;
  deadline?: string;
  myDay?: string;
  note?: string;
  createdAt: string;
  doneAt?: string;
  parentId?: ID;
}

export type SchoolKind = 'huiswerk' | 'toets';

export interface SchoolItem {
  id: ID;
  kind: SchoolKind;
  subject: string;
  title: string;
  date: string;
  done: boolean;
  note?: string;
}

export interface Grade {
  id: ID;
  subject: string;
  column: string;
  description: string;
  value: number | null;
  weight: number;
  date: string;
  period: number;
}

export type AbsType =
  | 'afwezig'
  | 'uitgestuurd'
  | 'te laat'
  | 'ziek'
  | 'vrijstelling'
  | 'huiswerk vergeten'
  | 'materiaal vergeten'
  | 'mobiel in de klas';

export const ABS_TYPES: AbsType[] = [
  'afwezig',
  'uitgestuurd',
  'te laat',
  'ziek',
  'vrijstelling',
  'huiswerk vergeten',
  'materiaal vergeten',
  'mobiel in de klas',
];

export interface AbsenceRecord {
  id: ID;
  date: string;
  lesNr?: number;
  subject: string;
  type: AbsType;
  geoorloofd: boolean;
  note: string;
  source: 'magister' | 'eigen';
  personIds?: ID[];
}

export interface AbsenceReport {
  id: ID;
  date: string;
  until?: string;
  reason: string;
  note: string;
}

export type TxKind = 'uitgave' | 'inkomst';

export interface Transaction {
  id: ID;
  kind: TxKind;
  amount: number;
  description: string;
  category: string;
  date: string;
}

export type ProjectStatus = 'offerte' | 'in uitvoering' | 'opgeleverd' | 'betaald';

export interface Project {
  id: ID;
  client: string;
  name: string;
  status: ProjectStatus;
  deadline?: string;
  amount?: number;
  notes: string;
}

export interface Note {
  id: ID;
  title: string;
  body: string;
  category: string;
  updatedAt: string;
  pinned?: boolean;
}

export interface Evaluation {
  rating: number;
  done: string;
  todo: string;
  carried?: boolean;
}

export interface PlannerSession {
  id: ID;
  date: string;
  start: string;
  end: string;
  subject: string;
  what: string;
  repeat: Repeat;
  evaluations: Record<string, Evaluation>;
}

export interface FileFolder {
  id: ID;
  name: string;
  parentId?: ID;
  icloudOnly: boolean;
}

export interface FileMeta {
  id: ID;
  folderId?: ID;
  name: string;
  size: number;
  type: string;
  createdAt: string;
}

export interface CouncilMember {
  id: ID;
  name: string;
  role: string;
  hasPasskey: boolean;
  joinedAt: string;
}

export interface CouncilInvite {
  code: string;
  name: string;
  createdAt: string;
  used: boolean;
}

export interface Meeting {
  id: ID;
  title: string;
  date: string;
  raw: string;
}

export interface Council {
  id: ID;
  name: string;
  members: CouncilMember[];
  invites: CouncilInvite[];
  meetings: Meeting[];
}

export interface ChatMessage {
  role: 'user' | 'ai';
  text: string;
  at: string;
}

export interface Chat {
  id: ID;
  title: string;
  useData: boolean;
  messages: ChatMessage[];
  updatedAt: string;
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
  absenceThreshold: number;
  autoLockMinutes: number;
  agendaView: 'dag' | 'schoolweek' | 'week' | 'maand';
  hiddenTiles?: string[];
}

export interface VaultData {
  version: number;
  updatedAt: string;
  settings: Settings;
  calendars: CalendarDef[];
  appointments: Appointment[];
  verantwoordingen: Record<string, Verantwoording>;
  persons: Person[];
  taskLists: TaskList[];
  tasks: Task[];
  school: SchoolItem[];
  grades: Grade[];
  gradeColumns: Record<string, string[]>;
  absences: AbsenceRecord[];
  absenceReports: AbsenceReport[];
  transactions: Transaction[];
  projects: Project[];
  notes: Note[];
  noteCategories: string[];
  planner: PlannerSession[];
  folders: FileFolder[];
  files: FileMeta[];
  councils: Council[];
  chats: Chat[];
  magisterImportedAt?: string;
  lessonNotes?: Record<string, string>;
}
