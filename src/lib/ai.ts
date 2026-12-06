import { deadlinesOn, nextSchoolDay, occurrences, openVerantwoordingen } from './agenda';
import { addDays, DAYS_LONG, diffDays, euro, fmtDayMonth, fromMin, grade, monthKey, monthLabel, MONTHS, nowTime, parseIso, relDay, toMin, today, weekday } from './dates';
import { SUBJECTS } from './seed';
import { Grade, PlannerSession, VaultData } from './types';

export type QuickKind = 'afspraak' | 'taak' | 'huiswerk' | 'toets' | 'uitgave' | 'inkomst' | 'notitie';

export interface QuickParse {
  kind: QuickKind;
  title: string;
  date?: string;
  start?: string;
  end?: string;
  amount?: number;
  subject?: string;
  category?: string;
}

const ALIASES: Record<string, string> = {
  wi: 'Wiskunde', wis: 'Wiskunde', wiskunde: 'Wiskunde', ne: 'Nederlands', ned: 'Nederlands', en: 'Engels', eng: 'Engels',
  fa: 'Frans', fr: 'Frans', du: 'Duits', dutis: 'Duits', la: 'Latijn', gr: 'Grieks', na: 'Natuurkunde', sk: 'Scheikunde',
  bi: 'Biologie', bio: 'Biologie', ec: 'Economie', eco: 'Economie', gs: 'Geschiedenis', ges: 'Geschiedenis', ak: 'Aardrijkskunde',
  bv: 'Beeldende vorming', ckv: 'Beeldende vorming',
};

export function findSubject(text: string): string | undefined {
  const low = text.toLowerCase();
  for (const s of SUBJECTS) if (low.includes(s.toLowerCase())) return s;
  for (const w of low.split(/[^a-zà-ÿ]+/)) {
    if (w !== 'en' && ALIASES[w]) return ALIASES[w];
  }
  return undefined;
}

const DAY_WORDS = ['zondag', 'maandag', 'dinsdag', 'woensdag', 'donderdag', 'vrijdag', 'zaterdag'];
const DAY_SHORT: Record<string, number> = { zo: 0, ma: 1, di: 2, wo: 3, do: 4, vr: 5, za: 6 };

function parseDate(text: string, ref: string): { date?: string; rest: string } {
  let rest = text;
  let date: string | undefined;
  const take = (re: RegExp, fn: (m: RegExpMatchArray) => string | undefined) => {
    if (date) return;
    const m = rest.match(re);
    if (!m) return;
    const v = fn(m);
    if (v) {
      date = v;
      rest = rest.replace(m[0], ' ');
    }
  };
  take(/\bovermorgen\b/i, () => addDays(ref, 2));
  take(/\bmorgen\b/i, () => addDays(ref, 1));
  take(/\bvandaag\b|\bvanavond\b|\bvanmiddag\b/i, () => ref);
  take(/\bover (\d+) dag(en)?\b/i, (m) => addDays(ref, Number(m[1])));
  take(/\bover (\d+) we(e)?k(en)?\b/i, (m) => addDays(ref, 7 * Number(m[1])));
  take(/\bvolgende week\b/i, () => addDays(ref, 7));
  take(/\b(\d{1,2})[-/](\d{1,2})(?:[-/](\d{2,4}))?\b/, (m) => {
    const y = m[3] ? (m[3].length === 2 ? 2000 + Number(m[3]) : Number(m[3])) : parseIso(ref).getFullYear();
    const d = new Date(y, Number(m[2]) - 1, Number(m[1]));
    let s = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    if (!m[3] && s < ref) s = `${y + 1}${s.slice(4)}`;
    return s;
  });
  take(new RegExp(`\\b(\\d{1,2}) (${MONTHS.join('|')}|jan|feb|mrt|apr|jun|jul|aug|sep|okt|nov|dec)\\b`, 'i'), (m) => {
    const name = m[2].toLowerCase();
    const idx = MONTHS.findIndex((mm) => mm === name || mm.startsWith(name.slice(0, 3)));
    const y = parseIso(ref).getFullYear();
    let s = `${y}-${String(idx + 1).padStart(2, '0')}-${String(Number(m[1])).padStart(2, '0')}`;
    if (s < ref) s = `${y + 1}${s.slice(4)}`;
    return s;
  });
  take(new RegExp(`\\b(volgende )?(${DAY_WORDS.join('|')})\\b`, 'i'), (m) => {
    const target = DAY_WORDS.indexOf(m[2].toLowerCase());
    let n = (target - weekday(ref) + 7) % 7;
    if (n === 0) n = 7;
    if (m[1]) n += n < 7 ? 7 : 0;
    return addDays(ref, n);
  });
  take(/\b(ma|di|wo|do|vr|za|zo)\b/i, (m) => {
    const target = DAY_SHORT[m[1].toLowerCase()];
    let n = (target - weekday(ref) + 7) % 7;
    if (n === 0) n = 7;
    return addDays(ref, n);
  });
  return { date, rest };
}

function parseTime(text: string): { start?: string; end?: string; rest: string } {
  let rest = text;
  const norm = (h: string, m?: string) => `${String(Number(h)).padStart(2, '0')}:${(m ?? '00').padStart(2, '0')}`;
  const range = rest.match(/\b(\d{1,2})[:.](\d{2})\s*(?:-|–|tot)\s*(\d{1,2})[:.](\d{2})\b/);
  if (range) {
    rest = rest.replace(range[0], ' ');
    return { start: norm(range[1], range[2]), end: norm(range[3], range[4]), rest };
  }
  const single = rest.match(/\b(?:om\s+)?(\d{1,2})[:.](\d{2})\b/) || rest.match(/\b(?:om\s+)?(\d{1,2})\s*(?:u|uur)\b/);
  if (single) {
    rest = rest.replace(single[0], ' ');
    const start = norm(single[1], single[2]);
    return { start, end: fromMin(toMin(start) + 60), rest };
  }
  return { rest };
}

export const CATEGORIES: [string, RegExp][] = [
  ['Eten en drinken', /lunch|eten|kantine|snack|pizza|mcdonald|restaurant|koffie|drinken|supermarkt|albert heijn|jumbo|lidl|boodschap/i],
  ['Abonnementen', /spotify|netflix|abonnement|icloud|youtube|disney|apple music|chatgpt|hosting/i],
  ['Vervoer', /trein|bus|ov|ns\b|benzine|fiets|scooter|tank/i],
  ['School', /boek|school|schrift|rekenmachine|excursie|schoolreis/i],
  ['Kleding', /kleding|schoenen|jas|broek|shirt|trui/i],
  ['Uitgaan', /bioscoop|film|concert|feest|uitgaan|festival/i],
  ['Telefoon en tech', /telefoon|hoesje|oplader|laptop|kabel|game|steam|playstation|xbox/i],
  ['Cadeaus', /cadeau|verjaardag/i],
  ['WebGen', /website|webgen|klant|factuur|domein|offerte/i],
  ['Werk', /bijbaan|salaris|loon|werk/i],
  ['Zakgeld', /zakgeld/i],
];

export function categorize(description: string, kind: 'uitgave' | 'inkomst' = 'uitgave'): string {
  for (const [name, re] of CATEGORIES) if (re.test(description)) return name;
  return kind === 'inkomst' ? 'Overige inkomsten' : 'Overig';
}

function clean(s: string): string {
  return s.replace(/\s+/g, ' ').replace(/^[\s,:;-]+|[\s,:;-]+$/g, '').trim();
}

export function parseQuickAdd(input: string, ref = today()): QuickParse {
  let text = ` ${input.trim()} `;
  let kind: QuickKind | undefined;
  const prefix = text.match(/^\s*(afspraak|taak|todo|huiswerk|hw|toets|proefwerk|pw|so|uitgave|inkomst|notitie|note)\s*[:\s]/i);
  if (prefix) {
    const p = prefix[1].toLowerCase();
    kind = p === 'todo' ? 'taak' : p === 'hw' ? 'huiswerk' : ['proefwerk', 'pw', 'so'].includes(p) ? 'toets' : p === 'note' ? 'notitie' : (p as QuickKind);
    if (p === 'toets' || p === 'proefwerk' || p === 'pw' || p === 'so') text = text.replace(prefix[0], ` ${prefix[1]} `);
    else text = text.replace(prefix[0], ' ');
  }
  let amount: number | undefined;
  const money = text.match(/(?:€\s*(\d+(?:[.,]\d{1,2})?))|(?:\b(\d+(?:[.,]\d{1,2})?)\s*(?:euro|eur)\b)/i);
  if (money) {
    amount = Number((money[1] ?? money[2]).replace(',', '.'));
    text = text.replace(money[0], ' ');
  }
  const income = /\b(inkomst|verdiend|ontvangen|gekregen|salaris|betaald gekregen|zakgeld)\b/i.test(text);
  if (!kind && amount !== undefined) kind = income ? 'inkomst' : 'uitgave';
  const { date, rest: r1 } = parseDate(text, ref);
  const { start, end, rest: r2 } = parseTime(r1);
  const subject = findSubject(r2);
  if (!kind) {
    if (/\b(toets|proefwerk|pw|so|tentamen|overhoring|examen)\b/i.test(r2)) kind = 'toets';
    else if (/\b(huiswerk|opgaven|opdracht|leren|maken|lezen)\b/i.test(r2) && subject) kind = 'huiswerk';
    else if (start) kind = 'afspraak';
    else if (/\b(notitie|idee|onthoud)\b/i.test(r2)) kind = 'notitie';
    else kind = 'taak';
  }
  let title = clean(r2.replace(/\b(om|op|voor|tot)\s*$/i, ''));
  title = title.replace(/\b(inkomst|uitgave)\b/i, '').trim();
  if (!title) title = kind === 'toets' && subject ? `Toets ${subject}` : 'Zonder titel';
  title = title.charAt(0).toUpperCase() + title.slice(1);
  return {
    kind,
    title,
    date: date ?? (kind === 'afspraak' || kind === 'uitgave' || kind === 'inkomst' ? ref : kind === 'huiswerk' || kind === 'toets' ? addDays(ref, 1) : undefined),
    start,
    end,
    amount,
    subject,
    category: kind === 'uitgave' || kind === 'inkomst' ? categorize(title, kind) : undefined,
  };
}

export function average(grades: Grade[]): number | null {
  const valid = grades.filter((g) => g.value !== null && g.weight > 0);
  const w = valid.reduce((s, g) => s + g.weight, 0);
  if (!w) return null;
  return valid.reduce((s, g) => s + (g.value ?? 0) * g.weight, 0) / w;
}

export function needed(grades: Grade[], target: number, weight: number): number | null {
  const valid = grades.filter((g) => g.value !== null && g.weight > 0);
  const W = valid.reduce((s, g) => s + g.weight, 0);
  const S = valid.reduce((s, g) => s + (g.value ?? 0) * g.weight, 0);
  if (weight <= 0) return null;
  return (target * (W + weight) - S) / weight;
}

export function subjectAverages(d: VaultData): { subject: string; avg: number | null; count: number }[] {
  const subjects = Array.from(new Set(d.grades.map((g) => g.subject))).sort();
  return subjects.map((s) => {
    const gs = d.grades.filter((g) => g.subject === s);
    return { subject: s, avg: average(gs), count: gs.length };
  });
}

export function briefing(d: VaultData): string {
  const t = today();
  const day = nextSchoolDay(d, t);
  const occ = occurrences(d, t, t).filter((o) => !o.cancelled);
  const lessons = occ.filter((o) => o.appt.isLesson);
  const other = occ.filter((o) => !o.appt.isLesson && !o.appt.plannerSessionId);
  const tasks = d.tasks.filter((x) => !x.done && (x.myDay === t || (x.deadline && x.deadline <= t)));
  const hw = d.school.filter((s) => !s.done && s.kind === 'huiswerk' && s.date <= addDays(t, 1));
  const tests = d.school.filter((s) => !s.done && s.kind === 'toets' && s.date >= t && diffDays(t, s.date) <= 7);
  const open = openVerantwoordingen(d).length;
  const parts: string[] = [];
  const name = d.settings.name ? `, ${d.settings.name}` : '';
  const h = new Date().getHours();
  parts.push(`${h < 12 ? 'Goedemorgen' : h < 18 ? 'Goedemiddag' : 'Goedenavond'}${name}.`);
  if (lessons.length) {
    parts.push(`Je hebt vandaag ${lessons.length} ${lessons.length === 1 ? 'les' : 'lessen'}, van ${lessons[0].start} tot ${lessons[lessons.length - 1].end}.`);
  } else if (day !== t) {
    parts.push(`Vandaag heb je geen lessen. Je volgende schooldag is ${relDay(day)}.`);
  }
  if (other.length) parts.push(`Afspraken: ${other.map((o) => `${o.appt.title} om ${o.start}`).join(', ')}.`);
  if (hw.length) parts.push(`Huiswerk voor ${hw.length === 1 ? 'binnenkort' : 'de komende dag'}: ${hw.map((x) => `${x.subject} (${x.title})`).join(', ')}.`);
  if (tests.length) parts.push(`Toetsen deze week: ${tests.map((x) => `${x.subject} ${relDay(x.date)}`).join(', ')}.`);
  if (tasks.length) parts.push(`${tasks.length} ${tasks.length === 1 ? 'taak staat' : 'taken staan'} voor vandaag klaar.`);
  if (open) parts.push(`Nog ${open} ${open === 1 ? 'les' : 'lessen'} te verantwoorden.`);
  const low = subjectAverages(d).filter((s) => s.avg !== null && (s.avg ?? 10) < 5.5);
  if (low.length) parts.push(`Let op: ${low.map((s) => `${s.subject} (${grade(s.avg)})`).join(', ')} staat onder de 5,5.`);
  if (parts.length === 1) parts.push('Er staat niets dringends op de planning. Een goed moment om vooruit te werken.');
  return parts.join(' ');
}

export interface Suggestion {
  start: string;
  end: string;
  subject: string;
  what: string;
}

export function planDay(d: VaultData, date: string): Suggestion[] {
  const occ = occurrences(d, date, date).filter((o) => !o.cancelled);
  const busy = occ.map((o) => [toMin(o.start), toMin(o.end)] as [number, number]).sort((a, b) => a[0] - b[0]);
  const isToday = date === today();
  let cursor = Math.max(toMin('15:30'), isToday ? toMin(nowTime()) + 10 : 0);
  const lastLesson = occ.filter((o) => o.appt.isLesson).reduce((m, o) => Math.max(m, toMin(o.end)), 0);
  cursor = Math.max(cursor, lastLesson + 30);
  cursor = Math.ceil(cursor / 15) * 15;
  const endOfDay = toMin('21:30');
  const work: { subject: string; what: string; len: number }[] = [];
  for (const s of d.school.filter((x) => !x.done).sort((a, b) => (a.date < b.date ? -1 : 1))) {
    const days = diffDays(date, s.date);
    if (s.kind === 'huiswerk' && days >= 0 && days <= 3) work.push({ subject: s.subject, what: s.title, len: 45 });
    if (s.kind === 'toets' && days >= 0 && days <= 10) work.push({ subject: s.subject, what: `Leren voor ${s.title}`, len: days <= 2 ? 60 : 40 });
  }
  for (const t of d.tasks.filter((x) => !x.done && (x.myDay === date || x.star || (x.deadline && x.deadline <= addDays(date, 2))))) {
    work.push({ subject: 'Taak', what: t.title, len: 25 });
  }
  const out: Suggestion[] = [];
  for (const w of work) {
    let placed = false;
    while (!placed && cursor + w.len <= endOfDay) {
      const s = cursor;
      const e = cursor + w.len;
      const clash = busy.find(([bs, be]) => s < be && e > bs);
      if (clash) {
        cursor = Math.ceil(clash[1] / 15) * 15;
        continue;
      }
      out.push({ start: fromMin(s), end: fromMin(e), subject: w.subject, what: w.what });
      cursor = e + 10;
      placed = true;
    }
  }
  return out;
}

export function studyPlan(subject: string, topic: string, from: string, testDate: string, start = '19:00'): (Suggestion & { date: string })[] {
  const steps = [
    'Stof doorlezen en hoofdzaken markeren',
    'Samenvatting of mindmap maken',
    'Begrippen en woordjes leren',
    'Opgaven oefenen',
    'Moeilijke onderdelen herhalen',
    'Oefentoets maken en nakijken',
    'Laatste herhaling',
  ];
  const days = Math.max(1, diffDays(from, testDate));
  const sessions = Math.min(days, steps.length);
  const out: (Suggestion & { date: string })[] = [];
  for (let i = 0; i < sessions; i++) {
    const offset = Math.round((i * days) / sessions);
    const date = addDays(from, Math.min(offset, days - 1));
    const step = steps[Math.round((i * (steps.length - 1)) / Math.max(1, sessions - 1))] ?? steps[i];
    out.push({ date, start, end: fromMin(toMin(start) + (i === sessions - 1 ? 60 : 45)), subject, what: `${step}${topic ? ` – ${topic}` : ''}` });
  }
  return out;
}

export function splitTask(title: string): string[] {
  const parts = title.split(/,|;| en | daarna | dan /i).map((s) => s.trim()).filter((s) => s.length > 2);
  if (parts.length > 1) return parts.map((p) => p.charAt(0).toUpperCase() + p.slice(1));
  const low = title.toLowerCase();
  if (/website|site|webshop/.test(low)) return ['Wensen van de klant op een rij zetten', 'Ontwerp schetsen', 'Pagina’s bouwen', 'Teksten en afbeeldingen plaatsen', 'Testen op telefoon en computer', 'Opleveren en factuur sturen'];
  if (/werkstuk|verslag|presentatie|essay|pws/.test(low)) return ['Onderwerp en hoofdvraag bepalen', 'Bronnen zoeken', 'Indeling maken', 'Eerste versie schrijven', 'Feedback vragen', 'Eindversie afmaken en inleveren'];
  if (/leren|toets|proefwerk/.test(low)) return ['Stof doorlezen', 'Samenvatting maken', 'Oefenen met opgaven', 'Oefentoets maken', 'Laatste herhaling'];
  if (/opruimen|schoonmaken/.test(low)) return ['Alles van de vloer pakken', 'Spullen sorteren: houden, weg, ergens anders', 'Afstoffen en zuigen', 'Weggooien wat weg mag'];
  if (/verhuizen|inpakken/.test(low)) return ['Dozen regelen', 'Per kamer inpakken', 'Dozen labelen', 'Vervoer regelen'];
  return [`Uitzoeken wat er nodig is voor: ${title}`, 'Eerste stap zetten (15 minuten)', 'Het grootste deel afmaken', 'Controleren en afronden'];
}

function sentences(text: string): string[] {
  return text
    .replace(/\n+/g, '. ')
    .split(/(?<=[.!?])\s+/)
    .map((s) => s.trim())
    .filter((s) => s.length > 1);
}

const STOP = new Set('de het een en van in is op te dat die voor met zijn aan er niet ook als bij om je ik we wij jij hij zij ze maar dan nog wel naar door over uit of tot dus heb heeft was wordt moet kan zal mijn meer'.split(' '));

export function summarize(text: string): string {
  const ss = sentences(text);
  if (ss.length <= 2) return ss.join(' ');
  const freq = new Map<string, number>();
  for (const w of text.toLowerCase().split(/[^a-zà-ÿ0-9]+/)) if (w.length > 2 && !STOP.has(w)) freq.set(w, (freq.get(w) ?? 0) + 1);
  const scored = ss.map((s, i) => {
    const ws = s.toLowerCase().split(/[^a-zà-ÿ0-9]+/).filter((w) => w.length > 2 && !STOP.has(w));
    const score = ws.reduce((a, w) => a + (freq.get(w) ?? 0), 0) / Math.max(4, ws.length) + (i === 0 ? 0.5 : 0);
    return { s, i, score };
  });
  const keep = Math.max(2, Math.ceil(ss.length / 3));
  return scored
    .sort((a, b) => b.score - a.score)
    .slice(0, keep)
    .sort((a, b) => a.i - b.i)
    .map((x) => x.s)
    .join(' ');
}

export function improve(text: string): string {
  let t = text.replace(/[ \t]+/g, ' ').replace(/ ([,.!?;:])/g, '$1').replace(/([,.!?;:])(?=[A-Za-zÀ-ÿ])/g, '$1 ');
  t = t.replace(/\bik\b(?=\s)/g, 'ik').replace(/\s+\n/g, '\n');
  const fixes: [RegExp, string][] = [
    [/\bff\b/gi, 'even'], [/\bmss\b/gi, 'misschien'], [/\bwnr\b/gi, 'wanneer'], [/\bnie\b/gi, 'niet'], [/\bidd\b/gi, 'inderdaad'],
    [/\bkzal\b/gi, 'ik zal'], [/\bkga\b/gi, 'ik ga'], [/\bzowiezo\b/gi, 'sowieso'], [/\bals ik\b/g, 'als ik'], [/\bperse\b/gi, 'per se'],
    [/\bhun hebben\b/gi, 'zij hebben'], [/\bgroter als\b/gi, 'groter dan'], [/\bmeer als\b/gi, 'meer dan'], [/\bbeter als\b/gi, 'beter dan'],
  ];
  for (const [re, r] of fixes) t = t.replace(re, r);
  t = t
    .split('\n')
    .map((line) =>
      line
        .split(/(?<=[.!?])\s+/)
        .map((s) => (s ? s.charAt(0).toUpperCase() + s.slice(1) : s))
        .join(' '),
    )
    .join('\n')
    .trim();
  if (t && !/[.!?:)]$/.test(t) && !t.includes('\n')) t += '.';
  return t;
}

export function shorter(text: string): string {
  const filler = /\b(eigenlijk|gewoon|best wel|heel erg|echt|een beetje|natuurlijk|zeg maar|als het ware|in principe|op zich)\s*/gi;
  const ss = sentences(text.replace(filler, ''));
  const keep = Math.max(1, Math.ceil(ss.length * 0.6));
  return improve(ss.slice(0, keep).join(' '));
}

export function formal(text: string): string {
  const map: [RegExp, string][] = [
    [/\b(hoi|hey|hallo|hee)\b/gi, 'Beste'], [/\bdoei\b|\bdag!?$|\bgroetjes\b|\bxx?\b/gi, 'Met vriendelijke groet'],
    [/\bjij\b/gi, 'u'], [/\bjou\b/gi, 'u'], [/\bjouw\b/gi, 'uw'], [/\bje\b/gi, 'u'], [/\bjullie\b/gi, 'u'],
    [/\boké\b|\bokee\b|\bok\b/gi, 'akkoord'], [/\bsuper\b/gi, 'zeer'], [/\bchill\b/gi, 'prettig'], [/\bff\b/gi, 'even'],
    [/\bkun je\b/gi, 'zou u'], [/\bmag ik\b/gi, 'zou ik'], [/\btoffe?\b/gi, 'goede'], [/!+/g, '.'],
  ];
  let t = text;
  for (const [re, r] of map) t = t.replace(re, r);
  return improve(t);
}

export function expand(text: string): string {
  const base = improve(text);
  const tasks = extractTasks(text);
  const subject = findSubject(text);
  const extra: string[] = [];
  extra.push('Toelichting: hieronder staat wat dit inhoudt en wat de volgende stappen zijn.');
  if (subject) extra.push(`Dit hoort bij het vak ${subject}.`);
  if (tasks.length) extra.push(`Volgende stappen:\n${tasks.map((t) => `- ${t}`).join('\n')}`);
  else extra.push('Volgende stap: bepaal wanneer je hiermee verdergaat en zet het in je planner.');
  return `${base}\n\n${extra.join('\n')}`;
}

export function extractTasks(text: string): string[] {
  const verbs = /^(bel|stuur|mail|maak|schrijf|vraag|regel|koop|lees|leer|plan|check|controleer|bestel|betaal|zoek|bespreek|lever|print|haal|breng|reserveer)\b/i;
  const out: string[] = [];
  for (const raw of text.split(/\n|(?<=[.!?])\s+/)) {
    const s = raw.replace(/^[-*•\s]+|\[ ?\]\s*/g, '').trim();
    if (!s) continue;
    const m = s.match(/\b(?:moet|moeten|nog|niet vergeten|todo|actie)\b[:\s]*(.*)/i);
    if (verbs.test(s)) out.push(s.replace(/[.!]$/, ''));
    else if (m && m[1] && m[1].length > 3) out.push(m[1].replace(/^(ik|we|nog)\s+/i, '').replace(/[.!]$/, ''));
  }
  return Array.from(new Set(out.map((t) => t.charAt(0).toUpperCase() + t.slice(1)))).slice(0, 12);
}

export function titleFor(text: string): string {
  const first = sentences(text)[0] ?? text;
  const words = first.replace(/[.!?]$/, '').split(/\s+/).filter((w) => !['ik', 'we', 'de', 'het', 'een'].includes(w.toLowerCase()));
  const t = words.slice(0, 6).join(' ');
  return t ? t.charAt(0).toUpperCase() + t.slice(1) : 'Nieuwe notitie';
}

export function gradeAdvice(d: VaultData): string[] {
  const avgs = subjectAverages(d).filter((s) => s.avg !== null);
  if (!avgs.length) return ['Er zijn nog geen cijfers om advies over te geven.'];
  const out: string[] = [];
  const total = avgs.reduce((s, a) => s + (a.avg ?? 0), 0) / avgs.length;
  out.push(`Je gemiddelde over alle vakken is ${grade(total)}.`);
  const low = avgs.filter((a) => (a.avg ?? 10) < 5.5).sort((a, b) => (a.avg ?? 0) - (b.avg ?? 0));
  const edge = avgs.filter((a) => (a.avg ?? 10) >= 5.5 && (a.avg ?? 10) < 6.5);
  const best = [...avgs].sort((a, b) => (b.avg ?? 0) - (a.avg ?? 0)).slice(0, 2);
  if (low.length) {
    for (const l of low) {
      const n = needed(d.grades.filter((g) => g.subject === l.subject), 5.5, 2);
      out.push(`${l.subject} staat op ${grade(l.avg)}. Met een ${grade(Math.min(10, Math.max(1, n ?? 0)))} op je volgende toets (weging 2) sta je weer voldoende. Plan hier deze week twee extra leersessies voor.`);
    }
  } else out.push('Alle vakken staan voldoende. Goed bezig!');
  if (edge.length) out.push(`Let op bij ${edge.map((e) => `${e.subject} (${grade(e.avg)})`).join(', ')}: dit zit dicht bij de grens. Eén tegenvaller kan je onvoldoende maken.`);
  out.push(`Je sterkste vakken zijn ${best.map((b) => `${b.subject} (${grade(b.avg)})`).join(' en ')}.`);
  const upcoming = d.school.filter((s) => s.kind === 'toets' && !s.done && s.date >= today()).sort((a, b) => (a.date < b.date ? -1 : 1))[0];
  if (upcoming) out.push(`Je eerstvolgende toets is ${upcoming.subject} (${upcoming.title}) op ${fmtDayMonth(upcoming.date)}. Begin minstens ${Math.min(7, Math.max(2, diffDays(today(), upcoming.date)))} dagen van tevoren.`);
  return out;
}

export function financeInsight(d: VaultData): string[] {
  const now = monthKey(today());
  const months: string[] = [];
  for (let i = 5; i >= 0; i--) {
    const dt = parseIso(`${now}-01`);
    dt.setMonth(dt.getMonth() - i);
    months.push(`${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}`);
  }
  const sum = (m: string, k: 'uitgave' | 'inkomst') => d.transactions.filter((t) => t.kind === k && monthKey(t.date) === m).reduce((s, t) => s + t.amount, 0);
  const out: string[] = [];
  const inNow = sum(now, 'inkomst');
  const outNow = sum(now, 'uitgave');
  out.push(`Deze maand: ${euro(inNow)} binnen en ${euro(outNow)} uitgegeven, dus ${inNow - outNow >= 0 ? 'een plus' : 'een min'} van ${euro(Math.abs(inNow - outNow))}.`);
  const totalOut = months.reduce((s, m) => s + sum(m, 'uitgave'), 0);
  const totalIn = months.reduce((s, m) => s + sum(m, 'inkomst'), 0);
  out.push(`Over de laatste 6 maanden gemiddeld ${euro(totalIn / 6)} inkomsten en ${euro(totalOut / 6)} uitgaven per maand.`);
  const cats = new Map<string, number>();
  for (const t of d.transactions.filter((x) => x.kind === 'uitgave' && months.includes(monthKey(x.date)))) cats.set(t.category, (cats.get(t.category) ?? 0) + t.amount);
  const top = [...cats.entries()].sort((a, b) => b[1] - a[1]);
  if (top.length) out.push(`Je geeft het meest uit aan ${top[0][0]} (${euro(top[0][1])}).${top[1] ? ` Daarna komt ${top[1][0]} (${euro(top[1][1])}).` : ''}`);
  const subs = d.transactions.filter((t) => t.category === 'Abonnementen' && t.kind === 'uitgave');
  if (subs.length) out.push(`Je hebt ${new Set(subs.map((s) => s.description.toLowerCase())).size} abonnement(en). Check of je ze allemaal nog gebruikt.`);
  const webgen = d.transactions.filter((t) => t.category === 'WebGen' && t.kind === 'inkomst').reduce((s, t) => s + t.amount, 0);
  if (webgen) out.push(`WebGen heeft in totaal ${euro(webgen)} opgeleverd.`);
  return out;
}

export function webgenOverview(d: VaultData): string[] {
  const by = (s: string) => d.projects.filter((p) => p.status === s);
  const out: string[] = [];
  out.push(`${d.projects.length} projecten: ${by('offerte').length} offerte, ${by('in uitvoering').length} in uitvoering, ${by('opgeleverd').length} opgeleverd en ${by('betaald').length} betaald.`);
  const open = by('opgeleverd').reduce((s, p) => s + (p.amount ?? 0), 0);
  if (open) out.push(`Er staat nog ${euro(open)} open aan opgeleverde projecten die nog niet betaald zijn. Stuur een herinnering.`);
  const pipeline = by('offerte').reduce((s, p) => s + (p.amount ?? 0), 0);
  if (pipeline) out.push(`Openstaande offertes zijn samen ${euro(pipeline)} waard.`);
  const soon = d.projects.filter((p) => p.deadline && p.status !== 'betaald' && p.status !== 'opgeleverd' && diffDays(today(), p.deadline) <= 14).sort((a, b) => ((a.deadline ?? '') < (b.deadline ?? '') ? -1 : 1));
  if (soon.length) out.push(`Binnen twee weken: ${soon.map((p) => `${p.client} – ${p.name} (${relDay(p.deadline ?? today())})`).join(', ')}.`);
  if (!d.projects.length) out.push('Voeg je eerste project toe om een overzicht te krijgen.');
  return out;
}

export interface SearchHit {
  type: string;
  title: string;
  detail: string;
  route: string;
}

export function search(d: VaultData, q: string): SearchHit[] {
  const s = q.trim().toLowerCase();
  if (!s) return [];
  const hit = (...xs: (string | undefined)[]) => xs.some((x) => x?.toLowerCase().includes(s));
  const out: SearchHit[] = [];
  for (const a of d.appointments) if (hit(a.title, a.location, a.note)) out.push({ type: 'Afspraak', title: a.title, detail: `${relDay(a.date)} ${a.start}`, route: 'agenda' });
  for (const t of d.tasks) if (hit(t.title, t.note)) out.push({ type: 'Taak', title: t.title, detail: t.done ? 'Afgerond' : t.deadline ? `Deadline ${relDay(t.deadline)}` : 'Open', route: 'todo' });
  for (const x of d.school) if (hit(x.title, x.subject)) out.push({ type: x.kind === 'toets' ? 'Toets' : 'Huiswerk', title: `${x.subject}: ${x.title}`, detail: relDay(x.date), route: 'school' });
  for (const g of d.grades) if (hit(g.subject, g.description)) out.push({ type: 'Cijfer', title: `${g.subject} – ${g.description}`, detail: grade(g.value), route: 'cijfers' });
  for (const n of d.notes) if (hit(n.title, n.body, n.category)) out.push({ type: 'Notitie', title: n.title, detail: n.category, route: 'notities' });
  for (const t of d.transactions) if (hit(t.description, t.category)) out.push({ type: t.kind === 'inkomst' ? 'Inkomst' : 'Uitgave', title: t.description, detail: euro(t.amount), route: 'financien' });
  for (const p of d.projects) if (hit(p.client, p.name, p.notes)) out.push({ type: 'Project', title: `${p.client} – ${p.name}`, detail: p.status, route: 'webgen' });
  for (const f of d.files) if (hit(f.name)) out.push({ type: 'Bestand', title: f.name, detail: '', route: 'bestanden' });
  for (const p of d.planner) if (hit(p.subject, p.what)) out.push({ type: 'Leersessie', title: `${p.subject}: ${p.what}`, detail: relDay(p.date), route: 'planner' });
  for (const c of d.councils) for (const m of c.meetings) if (hit(m.title, m.raw)) out.push({ type: 'Notulen', title: m.title, detail: c.name, route: 'raden' });
  return out.slice(0, 40);
}

export function answer(question: string, d: VaultData, useData: boolean): string {
  const q = question.toLowerCase().trim();
  if (!q) return 'Stel een vraag of geef een opdracht.';
  if (!useData) {
    if (/samenvat/.test(q)) return summarize(question.replace(/^.*?samenvat\w*[:\s]*/i, '')) || 'Plak de tekst na je vraag, dan vat ik hem samen.';
    if (/verbeter/.test(q)) return improve(question.replace(/^.*?verbeter\w*[:\s]*/i, ''));
    if (/formeel/.test(q)) return formal(question.replace(/^.*?formeel\w*[:\s]*/i, ''));
    if (/opsplits|splits|stappen/.test(q)) return splitTask(question.replace(/^.*?(opsplitsen|splits|stappen)\w*[:\s]*/i, '')).map((s, i) => `${i + 1}. ${s}`).join('\n');
    return 'In deze chat gebruik ik je gegevens niet. Ik kan wel tekst samenvatten, verbeteren, formeler maken of een taak opsplitsen. Zet "Mijn gegevens gebruiken" aan voor vragen over je agenda, cijfers of geld.';
  }
  const t = today();
  const subject = findSubject(q);
  if (/briefing|mijn dag|vandaag/.test(q) && !/geld|uitgeg/.test(q)) return briefing(d);
  if (/toets|proefwerk/.test(q)) {
    const list = d.school.filter((s) => s.kind === 'toets' && !s.done && s.date >= t && (!subject || s.subject === subject)).sort((a, b) => (a.date < b.date ? -1 : 1));
    if (!list.length) return subject ? `Er staat geen toets voor ${subject} gepland.` : 'Er staan geen toetsen gepland.';
    if (/volgende|eerst/.test(q)) return `Je volgende toets is ${list[0].subject}: ${list[0].title}, ${relDay(list[0].date)} (${fmtDayMonth(list[0].date)}).`;
    return `Geplande toetsen:\n${list.map((s) => `- ${s.subject}: ${s.title} – ${relDay(s.date)}`).join('\n')}`;
  }
  if (/huiswerk/.test(q)) {
    const list = d.school.filter((s) => s.kind === 'huiswerk' && !s.done && (!subject || s.subject === subject)).sort((a, b) => (a.date < b.date ? -1 : 1));
    if (!list.length) return 'Je hebt geen openstaand huiswerk.';
    return `Openstaand huiswerk:\n${list.map((s) => `- ${s.subject}: ${s.title} – ${relDay(s.date)}`).join('\n')}`;
  }
  if (/gemiddel|cijfer|sta ik|halen/.test(q)) {
    if (subject) {
      const gs = d.grades.filter((g) => g.subject === subject);
      const avg = average(gs);
      const n = needed(gs, 5.5, 1);
      return `Je gemiddelde voor ${subject} is ${grade(avg)} (${gs.length} cijfers). Voor een 5,5 heb je bij een toets met weging 1 minimaal een ${grade(Math.max(1, Math.min(10, n ?? 1)))} nodig.`;
    }
    return gradeAdvice(d).join('\n');
  }
  if (/geld|uitgeg|uitgave|inkomst|verdien|financ/.test(q)) return financeInsight(d).join('\n');
  if (/project|klant|webgen|offerte/.test(q)) return webgenOverview(d).join('\n');
  if (/afwezig|te laat|verzuim|absent/.test(q)) {
    const n = d.absences.length + Object.values(d.verantwoordingen).filter((v) => v.status !== 'aanwezig').length;
    const late = d.absences.filter((a) => a.type === 'te laat').length + Object.values(d.verantwoordingen).filter((v) => v.status === 'te laat').length;
    return `Je hebt ${n} registraties, waarvan ${late} keer te laat. Bekijk de details bij Afwezigheid.`;
  }
  if (/morgen|rooster|les(sen)?\b|agenda|wanneer/.test(q)) {
    const day = /morgen/.test(q) ? addDays(t, 1) : /overmorgen/.test(q) ? addDays(t, 2) : nextSchoolDay(d, t);
    const occ = occurrences(d, day, day).filter((o) => !o.cancelled);
    if (subject) {
      const next = occurrences(d, t, addDays(t, 14)).find((o) => o.appt.subject === subject && !o.cancelled);
      return next ? `Je volgende les ${subject} is ${relDay(next.date)} om ${next.start}${next.appt.location ? ` in ${next.appt.location}` : ''}.` : `Ik vind geen les ${subject} in de komende twee weken.`;
    }
    if (!occ.length) return `${relDay(day)} staat er niets in je agenda.`;
    return `${relDay(day).charAt(0).toUpperCase() + relDay(day).slice(1)} (${DAYS_LONG[weekday(day)]}):\n${occ.map((o) => `- ${o.lesLabel ? `${o.lesLabel.replace("-", "e–")}e uur ` : ''}${o.start}–${o.end} ${o.appt.title}${o.appt.location ? ` (${o.appt.location})` : ''}`).join('\n')}`;
  }
  if (/taak|taken|todo|to-do/.test(q)) {
    const open = d.tasks.filter((x) => !x.done);
    return open.length ? `Open taken (${open.length}):\n${open.slice(0, 12).map((x) => `- ${x.title}${x.deadline ? ` (deadline ${relDay(x.deadline)})` : ''}${x.star ? ' ★' : ''}`).join('\n')}` : 'Je hebt geen open taken.';
  }
  if (/deadline/.test(q)) {
    const list: string[] = [];
    for (let i = 0; i < 14; i++) for (const dl of deadlinesOn(d, addDays(t, i))) if (!dl.done) list.push(`- ${relDay(dl.date)}: ${dl.label}`);
    return list.length ? `Deadlines de komende twee weken:\n${list.join('\n')}` : 'Geen deadlines de komende twee weken.';
  }
  const hits = search(d, q.replace(/^(zoek|waar is|vind)\s+/i, ''));
  if (hits.length) return `Dit vond ik in je gegevens:\n${hits.slice(0, 8).map((h) => `- ${h.type}: ${h.title}${h.detail ? ` (${h.detail})` : ''}`).join('\n')}`;
  return 'Daar heb ik geen antwoord op gevonden in je gegevens. Probeer bijvoorbeeld: "wanneer is mijn volgende toets", "gemiddelde wiskunde", "wat heb ik morgen" of "hoeveel heb ik uitgegeven".';
}

export function councilSummary(raw: string): { besluiten: string[]; acties: { wie: string; wat: string }[]; vragen: string[]; risicos: string[]; volgende: string[]; samenvatting: string } {
  const besluiten: string[] = [];
  const acties: { wie: string; wat: string }[] = [];
  const vragen: string[] = [];
  const risicos: string[] = [];
  const volgende: string[] = [];
  const plain: string[] = [];
  for (const line of raw.split('\n')) {
    const l = line.trim();
    if (!l) continue;
    const m = l.match(/^\/(besluit|actie|vraag|risico|volgende)\s*(.*)$/i);
    if (!m) {
      plain.push(l);
      continue;
    }
    const body = m[2].trim();
    switch (m[1].toLowerCase()) {
      case 'besluit':
        besluiten.push(body);
        break;
      case 'actie': {
        const who = body.match(/@([\wÀ-ÿ-]+)/);
        acties.push({ wie: who ? who[1] : 'iemand', wat: body.replace(/@[\wÀ-ÿ-]+\s*/, '').trim() });
        break;
      }
      case 'vraag':
        vragen.push(body);
        break;
      case 'risico':
        risicos.push(body);
        break;
      case 'volgende':
        volgende.push(body);
        break;
    }
  }
  const bits: string[] = [];
  if (plain.length) bits.push(summarize(plain.join('. ')));
  if (besluiten.length) bits.push(`Er ${besluiten.length === 1 ? 'is 1 besluit' : `zijn ${besluiten.length} besluiten`} genomen.`);
  if (acties.length) bits.push(`${acties.length} ${acties.length === 1 ? 'actie' : 'acties'} verdeeld over ${new Set(acties.map((a) => a.wie)).size} ${new Set(acties.map((a) => a.wie)).size === 1 ? 'persoon' : 'personen'}.`);
  if (vragen.length) bits.push(`${vragen.length} open ${vragen.length === 1 ? 'vraag' : 'vragen'}.`);
  if (risicos.length) bits.push(`${risicos.length} ${risicos.length === 1 ? 'risico' : "risico's"} benoemd.`);
  return { besluiten, acties, vragen, risicos, volgende, samenvatting: bits.join(' ') || 'Nog niets genotuleerd.' };
}

export function monthsBack(n: number): string[] {
  const now = monthKey(today());
  const out: string[] = [];
  for (let i = n - 1; i >= 0; i--) {
    const dt = parseIso(`${now}-01`);
    dt.setMonth(dt.getMonth() - i);
    out.push(`${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}`);
  }
  return out;
}

export { monthLabel };

export function planToSessions(s: Suggestion[], date: string): PlannerSession[] {
  return s.map((x, i) => ({ id: `${Date.now()}-${i}`, date, start: x.start, end: x.end, subject: x.subject, what: x.what, repeat: 'none', evaluations: {} }));
}
