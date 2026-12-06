import { today } from './dates';
import { Settings, VaultData } from './types';

export const SUBJECTS = [
  'Nederlands', 'Engels', 'Frans', 'Duits', 'Latijn', 'Grieks', 'Wiskunde', 'Natuurkunde',
  'Scheikunde', 'Biologie', 'Economie', 'Geschiedenis', 'Aardrijkskunde', 'Beeldende vorming', 'Onderzoekend leren', 'Mentorles',
];

export const SUBJECT_COLORS: Record<string, string> = {
  Nederlands: '#3a86ee', Engels: '#1d4f9a', Frans: '#e0569b', Duits: '#2a63b8', Latijn: '#0fa58c', Grieks: '#13a3b8',
  Wiskunde: '#2f6bdc', Natuurkunde: '#ad46d6', Scheikunde: '#e6463c', Biologie: '#5ea6f6', Economie: '#d99a00',
  Geschiedenis: '#9a6b3f', Aardrijkskunde: '#3b9e9e', 'Beeldende vorming': '#d64a8a', 'Onderzoekend leren': '#5d7fa3', Mentorles: '#6b7a99',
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
  absenceThreshold: 3,
  autoLockMinutes: 30,
  agendaView: 'schoolweek',
};

export const SEED_IDS = {
  appointments: ['a-sport', 'a-klant'],
  persons: ['p1', 'p2', 'p3', 'p4'],
  tasks: ['t1', 't2', 't3'],
  school: ['s1', 's2', 's3', 's4'],
  grades: Array.from({ length: 20 }, (_, i) => `g${i}`),
  absences: ['ab1', 'ab2', 'ab3', 'ab4', 'ab5', 'ab6'],
  transactions: ['f1', 'f2', 'f3', 'f4', 'f5', 'f6'],
  projects: ['w1', 'w2', 'w3'],
  notes: ['n1', 'n2'],
  planner: ['pl1'],
};

export function seedVault(name: string): VaultData {
  const t = today();
  const settings: Settings = { ...DEFAULT_SETTINGS, name };
  return {
    version: 3,
    updatedAt: new Date().toISOString(),
    settings,
    calendars: [
      { id: 'rooster', name: 'Rooster', color: '#3a86ee', visible: true, kind: 'rooster' },
      { id: 'eigen', name: 'Persoonlijk', color: '#2a63b8', visible: true, kind: 'eigen' },
      { id: 'planner', name: 'Schoolplanner', color: '#5ea6f6', visible: true, kind: 'planner' },
      { id: 'webgen', name: 'WebGen', color: '#1d4f9a', visible: true, kind: 'eigen' },
    ],
    appointments: [],
    verantwoordingen: {},
    persons: [],
    taskLists: [{ id: 'taken', name: 'Taken', color: '#3a86ee' }],
    tasks: [],
    school: [],
    grades: [],
    gradeColumns: {},
    absences: [],
    absenceReports: [],
    transactions: [],
    projects: [],
    notes: [],
    noteCategories: ['Algemeen', 'School', 'Persoonlijk'],
    planner: [],
    folders: [],
    files: [],
    councils: [
      {
        id: 'c1',
        name: 'Leerlingenraad',
        members: [{ id: 'm0', name: name || 'Ik', role: 'voorzitter', hasPasskey: true, joinedAt: t }],
        invites: [],
        meetings: [],
      },
    ],
    chats: [],
  };
}
