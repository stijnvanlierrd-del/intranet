export const VAKKEN = [
  'Latijn', 'Grieks', 'Nederlands', 'Engels', 'Frans', 'Duits', 'Wiskunde', 'Natuurkunde', 'Scheikunde', 'Biologie',
  'Economie', 'Geschiedenis', 'Aardrijkskunde', 'Beeldende vorming', 'Onderzoekend leren', 'Mentorlesuur', 'Lichamelijke opvoeding',
];

const AFKORTINGEN: Record<string, string> = {
  la: 'Latijn', lat: 'Latijn', latijn: 'Latijn', ltc: 'Latijn',
  gr: 'Grieks', grc: 'Grieks', gtc: 'Grieks', grieks: 'Grieks', griek: 'Grieks',
  ne: 'Nederlands', ned: 'Nederlands', net: 'Nederlands', nl: 'Nederlands', nederlands: 'Nederlands',
  en: 'Engels', eng: 'Engels', entl: 'Engels', engels: 'Engels',
  fa: 'Frans', fr: 'Frans', fra: 'Frans', fatl: 'Frans', frans: 'Frans',
  du: 'Duits', dui: 'Duits', dutl: 'Duits', duits: 'Duits',
  wi: 'Wiskunde', wis: 'Wiskunde', wa: 'Wiskunde', wb: 'Wiskunde', wc: 'Wiskunde', wd: 'Wiskunde', wia: 'Wiskunde', wib: 'Wiskunde', wic: 'Wiskunde', wid: 'Wiskunde',
  wisa: 'Wiskunde', wisb: 'Wiskunde', wisc: 'Wiskunde', wisd: 'Wiskunde', wiskunde: 'Wiskunde',
  na: 'Natuurkunde', nat: 'Natuurkunde', nask: 'Natuurkunde', natuurkunde: 'Natuurkunde',
  sk: 'Scheikunde', sch: 'Scheikunde', schk: 'Scheikunde', scheikunde: 'Scheikunde',
  bi: 'Biologie', bio: 'Biologie', biol: 'Biologie', biologie: 'Biologie',
  ec: 'Economie', eco: 'Economie', econ: 'Economie', economie: 'Economie',
  gs: 'Geschiedenis', ges: 'Geschiedenis', gesch: 'Geschiedenis', geschiedenis: 'Geschiedenis',
  ak: 'Aardrijkskunde', aar: 'Aardrijkskunde', aardr: 'Aardrijkskunde', aardrijkskunde: 'Aardrijkskunde',
  bv: 'Beeldende vorming', bevo: 'Beeldende vorming', bkv: 'Beeldende vorming', tek: 'Beeldende vorming', ckv: 'Beeldende vorming',
  ol: 'Onderzoekend leren', ondl: 'Onderzoekend leren', onl: 'Onderzoekend leren', ozl: 'Onderzoekend leren',
  mr: 'Mentorlesuur', men: 'Mentorlesuur', ment: 'Mentorlesuur', mentor: 'Mentorlesuur', mentoruur: 'Mentorlesuur', mentorles: 'Mentorlesuur', mentorlesuur: 'Mentorlesuur',
  lo: 'Lichamelijke opvoeding', gym: 'Lichamelijke opvoeding', sport: 'Lichamelijke opvoeding',
};

const KORT: Record<string, string> = {
  Latijn: 'LA', Grieks: 'GR', Nederlands: 'NE', Engels: 'EN', Frans: 'FA', Duits: 'DU', Wiskunde: 'WI', Natuurkunde: 'NA', Scheikunde: 'SK',
  Biologie: 'BI', Economie: 'EC', Geschiedenis: 'GS', Aardrijkskunde: 'AK', 'Beeldende vorming': 'BV', 'Onderzoekend leren': 'OL', Mentorlesuur: 'MR', 'Lichamelijke opvoeding': 'LO',
};

export function vakcode(subject: string): string {
  return KORT[fullSubject(subject)] ?? subject;
}

export function fullSubject(raw: string): string {
  const text = raw.trim();
  if (!text) return raw;
  const lower = text.toLowerCase();
  const full = VAKKEN.find((v) => lower.includes(v.toLowerCase()));
  if (full) return full;
  const tokens = lower.split(/[\s\-–.,/|:;()[\]_]+/).filter(Boolean);
  for (const t of tokens) {
    const plain = t.replace(/\d+$/, '');
    const hit = AFKORTINGEN[t] ?? AFKORTINGEN[plain];
    if (hit) return hit;
  }
  return text;
}
