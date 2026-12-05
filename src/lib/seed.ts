import { addDays, startOfWeek, today } from './dates';
import { Appointment, Grade, Settings, VaultData } from './types';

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

const ROSTER: [number, number, string, string][] = [
  [1, 1, 'Latijn', '123'], [1, 2, 'Economie', '103'], [1, 3, 'Natuurkunde', '123'], [1, 4, 'Frans', '109'], [1, 5, 'Wiskunde', '127'], [1, 6, 'Duits', '115'],
  [2, 5, 'Nederlands', '004'], [2, 6, 'Grieks', '114'], [2, 7, 'Engels', '117'],
  [3, 1, 'Scheikunde', '205'], [3, 2, 'Onderzoekend leren', '020'], [3, 3, 'Mentorles', '110'], [3, 4, 'Economie', '103'], [3, 5, 'Biologie', '202'], [3, 6, 'Engels', '117'],
  [4, 1, 'Scheikunde', '205'], [4, 2, 'Wiskunde', '214'], [4, 3, 'Nederlands', '113'], [4, 4, 'Duits', '115'], [4, 5, 'Beeldende vorming', '004'], [4, 6, 'Beeldende vorming', '004'],
  [5, 1, 'Aardrijkskunde', '020'], [5, 2, 'Geschiedenis', '019'], [5, 3, 'Grieks', '114'], [5, 4, 'Biologie', '202'], [5, 5, 'Latijn', '110'], [5, 6, 'Engels', '117'],
];

function roster(settings: Settings): Appointment[] {
  const monday = startOfWeek(today());
  return ROSTER.map(([day, nr, subject, room], i) => {
    const slot = settings.lessons.find((l) => l.nr === nr) ?? settings.lessons[0];
    return {
      id: `les-${i}`,
      calendarId: 'rooster',
      title: subject,
      subject,
      date: addDays(monday, day - 1),
      start: slot.start,
      end: slot.end,
      location: room,
      isLesson: true,
      repeat: 'weekly',
      cancelledDates: [],
      personIds: [],
    };
  });
}

function sampleGrades(): Grade[] {
  const t = today();
  const rows: [string, string, string, number, number, number][] = [
    ['Duits', 'SO1', 'SO hoofdstuk 2', 7.4, 1, 6],
    ['Scheikunde', 'SO1', 'SO 2.1 – 2.2', 6.8, 1, 9],
    ['Biologie', 'T1', 'Toets thema 2', 7.0, 3, 11],
    ['Economie', 'T1', 'Toets hoofdstuk 1', 6.2, 2, 12],
    ['Latijn', 'PW1', 'Proefwerk tekstbegrip', 6.9, 2, 13],
    ['Frans', 'T1', 'Leestoets', 5.4, 2, 14],
    ['Duits', 'PW1', 'Proefwerk hoofdstuk 1', 7.1, 2, 17],
    ['Scheikunde', 'SO2', 'SO symbolen', 8.3, 1, 17],
    ['Wiskunde', 'PW1', 'Proefwerk hoofdstuk 2', 7.6, 2, 30],
    ['Biologie', 'PO1', 'Praktische opdracht', 7.5, 1, 31],
    ['Beeldende vorming', 'PO1', 'Diepte en ruimte', 6.7, 1, 31],
    ['Nederlands', 'SO1', 'Formuleren', 6.1, 1, 31],
    ['Engels', 'T1', 'Vocabulary test', 7.9, 1, 20],
    ['Geschiedenis', 'T1', 'Toets hoofdstuk 1', 6.6, 2, 22],
    ['Aardrijkskunde', 'T1', 'Toets klimaat', 7.2, 2, 24],
    ['Natuurkunde', 'T1', 'Toets beweging', 5.9, 2, 19],
    ['Grieks', 'SO1', 'SO werkwoorden', 6.4, 1, 3],
    ['Wiskunde', 'SO1', 'SO formules', 8.0, 1, 40],
    ['Nederlands', 'T1', 'Leesvaardigheid', 6.8, 2, 45],
    ['Engels', 'SO1', 'Grammar', 6.9, 1, 38],
  ];
  return rows.map(([subject, column, description, value, weight, ago], i) => ({
    id: `g${i}`,
    subject,
    column,
    description,
    value,
    weight,
    date: addDays(t, -ago),
    period: 1,
  }));
}

export function seedVault(name: string): VaultData {
  const t = today();
  const settings: Settings = { ...DEFAULT_SETTINGS, name };
  const grades = sampleGrades();
  const gradeColumns: Record<string, string[]> = {};
  for (const g of grades) {
    gradeColumns[g.subject] = Array.from(new Set([...(gradeColumns[g.subject] ?? []), g.column]));
  }
  return {
    version: 1,
    updatedAt: new Date().toISOString(),
    settings,
    calendars: [
      { id: 'rooster', name: 'Rooster', color: '#3a86ee', visible: true, kind: 'rooster' },
      { id: 'eigen', name: 'Persoonlijk', color: '#2a63b8', visible: true, kind: 'eigen' },
      { id: 'planner', name: 'Schoolplanner', color: '#5ea6f6', visible: true, kind: 'planner' },
      { id: 'webgen', name: 'WebGen', color: '#1d4f9a', visible: true, kind: 'eigen' },
    ],
    appointments: [
      ...roster(settings),
      {
        id: 'a-sport', calendarId: 'eigen', title: 'Sporten', date: addDays(startOfWeek(t), 1), start: '17:00', end: '18:30',
        location: 'Sporthal', repeat: 'weekly', cancelledDates: [], personIds: [],
      },
      {
        id: 'a-klant', calendarId: 'webgen', title: 'Overleg klant', date: addDays(t, 2), start: '16:30', end: '17:10',
        repeat: 'none', cancelledDates: [], personIds: [],
      },
    ],
    verantwoordingen: {},
    persons: [
      { id: 'p1', name: 'Mentor', role: 'mentor' },
      { id: 'p2', name: 'Docent wiskunde', role: 'docent', subject: 'Wiskunde' },
      { id: 'p3', name: 'Klasgenoot', role: 'klasgenoot' },
      { id: 'p4', name: 'Ouder', role: 'ouder' },
    ],
    taskLists: [
      { id: 'taken', name: 'Taken', color: '#3a86ee' },
      { id: 'thuis', name: 'Thuis', color: '#2a63b8' },
      { id: 'webgen', name: 'WebGen', color: '#1d4f9a' },
    ],
    tasks: [
      { id: 't1', listId: 'taken', title: 'Boeken voor Frans terugbrengen', done: false, star: true, deadline: addDays(t, 1), createdAt: t },
      { id: 't2', listId: 'thuis', title: 'Kamer opruimen', done: false, star: false, myDay: t, createdAt: t },
      { id: 't3', listId: 'webgen', title: 'Offerte sturen voor nieuwe website', done: false, star: false, deadline: addDays(t, 3), createdAt: t },
    ],
    school: [
      { id: 's1', kind: 'huiswerk', subject: 'Latijn', title: 'Vertaling tekst 12 maken', date: addDays(t, 2), done: false },
      { id: 's2', kind: 'huiswerk', subject: 'Natuurkunde', title: 'Opgaven 4.1 t/m 4.8', date: addDays(t, 2), done: false },
      { id: 's3', kind: 'toets', subject: 'Wiskunde', title: 'Proefwerk hoofdstuk 3', date: addDays(t, 9), done: false },
      { id: 's4', kind: 'toets', subject: 'Engels', title: 'Woordjes unit 3', date: addDays(t, 5), done: false },
    ],
    grades,
    gradeColumns,
    absences: [
      { id: 'ab1', date: addDays(t, -20), lesNr: 1, subject: 'Latijn', type: 'te laat', geoorloofd: false, note: '', source: 'magister' },
      { id: 'ab2', date: addDays(t, -15), lesNr: 3, subject: 'Natuurkunde', type: 'huiswerk vergeten', geoorloofd: false, note: '', source: 'magister' },
      { id: 'ab3', date: addDays(t, -12), lesNr: 1, subject: 'Scheikunde', type: 'ziek', geoorloofd: true, note: 'Ziek gemeld', source: 'magister' },
      { id: 'ab4', date: addDays(t, -12), lesNr: 2, subject: 'Wiskunde', type: 'ziek', geoorloofd: true, note: 'Ziek gemeld', source: 'magister' },
      { id: 'ab5', date: addDays(t, -6), lesNr: 5, subject: 'Wiskunde', type: 'te laat', geoorloofd: false, note: '', source: 'magister' },
      { id: 'ab6', date: addDays(t, -4), lesNr: 6, subject: 'Engels', type: 'materiaal vergeten', geoorloofd: false, note: '', source: 'magister' },
    ],
    absenceReports: [],
    transactions: [
      { id: 'f1', kind: 'inkomst', amount: 450, description: 'Website opgeleverd', category: 'WebGen', date: addDays(t, -40) },
      { id: 'f2', kind: 'uitgave', amount: 12.5, description: 'Lunch kantine', category: 'Eten en drinken', date: addDays(t, -3) },
      { id: 'f3', kind: 'uitgave', amount: 9.99, description: 'Spotify', category: 'Abonnementen', date: addDays(t, -10) },
      { id: 'f4', kind: 'inkomst', amount: 120, description: 'Bijbaan', category: 'Werk', date: addDays(t, -8) },
      { id: 'f5', kind: 'uitgave', amount: 34.95, description: 'Schoolboek', category: 'School', date: addDays(t, -70) },
      { id: 'f6', kind: 'inkomst', amount: 300, description: 'Hosting jaarbetaling', category: 'WebGen', date: addDays(t, -100) },
    ],
    projects: [
      { id: 'w1', client: 'Bakkerij', name: 'Nieuwe website', status: 'in uitvoering', deadline: addDays(t, 12), amount: 650, notes: 'Menu en openingstijden toevoegen.' },
      { id: 'w2', client: 'Sportclub', name: 'Ledenpagina', status: 'offerte', deadline: addDays(t, 20), amount: 400, notes: '' },
      { id: 'w3', client: 'Kapper', name: 'Online afspraken', status: 'opgeleverd', amount: 300, notes: 'Factuur nog sturen.' },
    ],
    notes: [
      { id: 'n1', title: 'Ideeën profielwerkstuk', body: 'Onderwerp kiezen voor maart. Misschien iets met duurzame energie. Moet nog met de mentor overleggen en een begeleider vragen.', category: 'School', updatedAt: new Date().toISOString() },
      { id: 'n2', title: 'WebGen afspraken', body: 'Klanten betalen 50% vooraf. Ik moet de algemene voorwaarden nog schrijven en het logo vernieuwen.', category: 'WebGen', updatedAt: new Date().toISOString() },
    ],
    noteCategories: ['Algemeen', 'School', 'WebGen', 'Persoonlijk'],
    planner: [
      { id: 'pl1', date: t, start: '19:00', end: '19:45', subject: 'Wiskunde', what: 'Paragraaf 3.1 en 3.2 oefenen', repeat: 'none', evaluations: {} },
    ],
    folders: [
      { id: 'fd1', name: 'School', icloudOnly: false },
      { id: 'fd2', name: 'WebGen', icloudOnly: false },
      { id: 'fd3', name: 'Archief', icloudOnly: true },
    ],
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
    magisterImportedAt: new Date().toISOString(),
  };
}
