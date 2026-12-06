import { useMemo, useState } from 'react';
import { Download, Plus, Search, Trash2 } from 'lucide-react';
import { Card, download, Empty, Field, PageHead, WriteArea } from '../components/ui';
import { occurrences } from '../lib/agenda';
import { addDays, DAYS_LONG, fmtDM, relDay, schoolYearStart, startOfWeek, today, uid } from '../lib/dates';
import { SUBJECTS } from '../lib/seed';
import { toast, update, useData } from '../lib/store';
import { ABS_TYPES, AbsenceRecord, AbsType, VaultData } from '../lib/types';

export function registrations(d: VaultData): AbsenceRecord[] {
  const out: AbsenceRecord[] = [...d.absences];
  for (const v of Object.values(d.verantwoordingen)) {
    const base = { date: v.date, lesNr: v.lesNr, subject: v.subject, note: [v.reden, v.notitie].filter(Boolean).join(' · '), source: 'eigen' as const, personIds: v.personIds };
    if (v.status === 'absent') out.push({ ...base, id: `${v.key}-a`, type: v.ziek ? 'ziek' : v.vrijstelling ? 'vrijstelling' : 'afwezig', geoorloofd: v.geoorloofd });
    if (v.status === 'te laat') out.push({ ...base, id: `${v.key}-l`, type: 'te laat', geoorloofd: v.geoorloofd });
    if (v.status === 'uitgestuurd') out.push({ ...base, id: `${v.key}-u`, type: 'uitgestuurd', geoorloofd: false });
    if (v.huiswerkVergeten) out.push({ ...base, id: `${v.key}-h`, type: 'huiswerk vergeten', geoorloofd: false });
    if (v.materiaalVergeten) out.push({ ...base, id: `${v.key}-m`, type: 'materiaal vergeten', geoorloofd: false });
    if (v.mobiel) out.push({ ...base, id: `${v.key}-t`, type: 'mobiel in de klas', geoorloofd: false });
  }
  return out.sort((a, b) => (a.date < b.date ? 1 : -1));
}

type Period = 'week' | 'maand' | 'schooljaar';
type Group = 'vak' | 'persoon';
type Tab = 'inzicht' | 'registraties' | 'rooster' | 'meldingen';

export default function Afwezigheid() {
  const d = useData();
  const t = today();
  const [tab, setTab] = useState<Tab>('inzicht');
  const [period, setPeriod] = useState<Period>('schooljaar');
  const [group, setGroup] = useState<Group>('vak');
  const [geo, setGeo] = useState<'alle' | 'geoorloofd' | 'ongeoorloofd'>('alle');
  const [q, setQ] = useState('');
  const [form, setForm] = useState({ date: t, lesNr: '1', subject: 'Wiskunde', type: 'te laat' as AbsType, geoorloofd: false, note: '' });
  const [melding, setMelding] = useState({ date: t, until: t, reason: 'Ziek', note: '' });

  const all = useMemo(() => registrations(d), [d]);
  const from = period === 'week' ? startOfWeek(t) : period === 'maand' ? `${t.slice(0, 7)}-01` : schoolYearStart(t);
  const inPeriod = all.filter((r) => r.date >= from && r.date <= t && (geo === 'alle' || (geo === 'geoorloofd') === r.geoorloofd));
  const keyOf = (r: AbsenceRecord): string[] =>
    group === 'vak' ? [r.subject] : r.personIds && r.personIds.length ? r.personIds.map((id) => d.persons.find((p) => p.id === id)?.name ?? 'Onbekend') : ['Niemand gekoppeld'];
  const groups = Array.from(new Set(inPeriod.flatMap(keyOf))).sort();
  const count = (g: string, type: AbsType) => inPeriod.filter((r) => r.type === type && keyOf(r).includes(g)).length;
  const thr = d.settings.absenceThreshold;

  const csv = () => {
    const head = ['Datum', 'Lesuur', 'Vak', 'Soort', 'Geoorloofd', 'Notitie', 'Bron'];
    const rows = (tab === 'inzicht' ? inPeriod : all).map((r) => [fmtDM(r.date), r.lesNr ?? '', r.subject, r.type, r.geoorloofd ? 'ja' : 'nee', r.note.replace(/[\n;]/g, ' '), r.source]);
    const text = [head, ...rows].map((r) => r.join(';')).join('\n');
    download(`afwezigheid-${t}.csv`, `﻿${text}`, 'text/csv');
  };

  const filtered = all.filter((r) => {
    const s = q.toLowerCase();
    return !s || [r.subject, r.type, r.note, fmtDM(r.date)].some((x) => x.toLowerCase().includes(s));
  });

  const weekStart = startOfWeek(t);
  const roster = occurrences(d, weekStart, addDays(weekStart, 4), false).filter((o) => o.appt.isLesson);
  const nrs = Array.from(new Set(roster.map((o) => o.lesNr ?? 0))).sort((a, b) => a - b);

  const saveMelding = () => {
    if (melding.until < melding.date) return toast('De einddatum ligt voor de begindatum.', 'fout');
    const lessons = occurrences(d, melding.date, melding.until, false).filter((o) => o.appt.isLesson && !o.cancelled);
    update((dd) => {
      dd.absenceReports.unshift({ id: uid(), date: melding.date, until: melding.until, reason: melding.reason, note: melding.note });
      for (const o of lessons) {
        dd.verantwoordingen[o.key] = {
          key: o.key, date: o.date, subject: o.appt.subject ?? o.appt.title, lesNr: o.lesNr, status: 'absent', huiswerkVergeten: false, materiaalVergeten: false,
          mobiel: false, ziek: melding.reason === 'Ziek', vrijstelling: melding.reason === 'Vrijstelling', geoorloofd: true, reden: melding.reason, notitie: melding.note, personIds: [],
        };
      }
    });
    toast(`Absentie gemeld (${lessons.length} lessen verantwoord)`);
    setMelding({ ...melding, note: '' });
  };

  return (
    <>
      <PageHead
        title="Afwezigheid"
        crumb="Afwezigheid"
        actions={
          <>
            <div className="seg">
              {(['inzicht', 'registraties', 'rooster', 'meldingen'] as Tab[]).map((x) => (
                <button key={x} className={tab === x ? 'on' : ''} onClick={() => setTab(x)}>
                  {x === 'inzicht' ? 'Inzicht' : x === 'registraties' ? 'Lesregistraties' : x === 'rooster' ? 'Rooster' : 'Absentiemeldingen'}
                </button>
              ))}
            </div>
            <button className="btn" onClick={csv}>
              <Download size={16} /> CSV
            </button>
          </>
        }
      />
      {tab === 'inzicht' && (
        <>
          <div className="kpis">
            <div className="card kpi">
              <div className="v">{inPeriod.length}</div>
              <div className="l">registraties ({period})</div>
            </div>
            <div className="card kpi">
              <div className="v" style={{ color: 'var(--green)' }}>{inPeriod.filter((r) => r.geoorloofd).length}</div>
              <div className="l">geoorloofd</div>
            </div>
            <div className="card kpi">
              <div className="v" style={{ color: 'var(--red)' }}>{inPeriod.filter((r) => !r.geoorloofd).length}</div>
              <div className="l">ongeoorloofd</div>
            </div>
            <div className="card kpi">
              <div className="v">{inPeriod.filter((r) => r.type === 'te laat').length}</div>
              <div className="l">keer te laat</div>
            </div>
          </div>
          <Card
            title="Registraties per soort"
            actions={
              <>
                <select className="select" style={{ width: 130 }} value={period} onChange={(e) => setPeriod(e.target.value as Period)} aria-label="Periode">
                  <option value="week">Deze week</option>
                  <option value="maand">Deze maand</option>
                  <option value="schooljaar">Schooljaar</option>
                </select>
                <select className="select" style={{ width: 130 }} value={group} onChange={(e) => setGroup(e.target.value as Group)} aria-label="Groeperen">
                  <option value="vak">Per vak</option>
                  <option value="persoon">Per persoon</option>
                </select>
                <select className="select" style={{ width: 150 }} value={geo} onChange={(e) => setGeo(e.target.value as typeof geo)} aria-label="Geoorloofd">
                  <option value="alle">Alles</option>
                  <option value="geoorloofd">Geoorloofd</option>
                  <option value="ongeoorloofd">Ongeoorloofd</option>
                </select>
                <label className="check small">
                  Drempel
                  <input
                    className="input"
                    type="number"
                    min={1}
                    style={{ width: 64, height: 32 }}
                    value={thr}
                    onChange={(e) => update((dd) => {
                      dd.settings.absenceThreshold = Math.max(1, Number(e.target.value) || 1);
                    })}
                  />
                </label>
              </>
            }
            bodyClass=""
          >
            <div className="table-wrap">
              <table className="t">
                <thead>
                  <tr>
                    <th>{group === 'vak' ? 'Vak' : 'Persoon'}</th>
                    {ABS_TYPES.map((x) => (
                      <th key={x} className="c" style={{ whiteSpace: 'normal', fontSize: 12 }}>{x}</th>
                    ))}
                    <th className="c">Totaal</th>
                  </tr>
                </thead>
                <tbody>
                  {groups.map((g) => {
                    const total = ABS_TYPES.reduce((s, x) => s + count(g, x), 0);
                    return (
                      <tr key={g}>
                        <td style={{ fontWeight: 600 }}>{g}</td>
                        {ABS_TYPES.map((x) => {
                          const n = count(g, x);
                          return (
                            <td key={x} className={`c ${n >= thr ? 'hot' : ''}`}>
                              {n || <span className="muted">·</span>}
                            </td>
                          );
                        })}
                        <td className={`c ${total >= thr * 2 ? 'hot' : ''}`}><b>{total}</b></td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
              {!groups.length && <Empty text="Geen registraties in deze periode." />}
            </div>
          </Card>
        </>
      )}
      {tab === 'registraties' && (
        <div className="split right">
          <Card
            title="Lesregistraties"
            actions={
              <div className="row" style={{ flexWrap: 'nowrap' }}>
                <Search size={16} color="var(--muted)" />
                <input className="input" style={{ width: 220 }} placeholder="Zoeken" value={q} onChange={(e) => setQ(e.target.value)} />
              </div>
            }
            bodyClass=""
          >
            <div className="table-wrap" style={{ maxHeight: 560 }}>
              <table className="t">
                <thead>
                  <tr>
                    <th>Datum</th>
                    <th className="c">Uur</th>
                    <th>Vak</th>
                    <th>Soort</th>
                    <th>Status</th>
                    <th>Notitie</th>
                    <th />
                  </tr>
                </thead>
                <tbody>
                  {filtered.map((r) => (
                    <tr key={r.id}>
                      <td>{fmtDM(r.date)}</td>
                      <td className="c">{r.lesNr ?? ''}</td>
                      <td>{r.subject}</td>
                      <td><span className="pill gray">{r.type}</span></td>
                      <td><span className={`pill ${r.geoorloofd ? 'green' : 'red'}`}>{r.geoorloofd ? 'geoorloofd' : 'ongeoorloofd'}</span></td>
                      <td className="small">{r.note}</td>
                      <td>
                        {r.source === 'magister' ? (
                          <button
                            className="btn sm icon ghost danger"
                            aria-label="Verwijderen"
                            onClick={() => update((dd) => {
                              dd.absences = dd.absences.filter((x) => x.id !== r.id);
                            })}
                          >
                            <Trash2 size={14} />
                          </button>
                        ) : (
                          <span className="small muted">agenda</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {!filtered.length && <Empty text="Niets gevonden." />}
            </div>
          </Card>
          <Card title="Registratie toevoegen">
            <div className="stack" style={{ gap: 10 }}>
              <div className="grid2">
                <Field label="Datum">
                  <input className="input" type="date" value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} />
                </Field>
                <Field label="Lesuur">
                  <input className="input" type="number" min={1} value={form.lesNr} onChange={(e) => setForm({ ...form, lesNr: e.target.value })} />
                </Field>
              </div>
              <Field label="Vak">
                <select className="select" value={form.subject} onChange={(e) => setForm({ ...form, subject: e.target.value })}>
                  {SUBJECTS.map((s) => (
                    <option key={s}>{s}</option>
                  ))}
                </select>
              </Field>
              <Field label="Soort">
                <select className="select" value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value as AbsType })}>
                  {ABS_TYPES.map((x) => (
                    <option key={x}>{x}</option>
                  ))}
                </select>
              </Field>
              <label className="check">
                <input type="checkbox" checked={form.geoorloofd} onChange={(e) => setForm({ ...form, geoorloofd: e.target.checked })} /> Geoorloofd
              </label>
              <Field label="Notitie">
                <input className="input" value={form.note} onChange={(e) => setForm({ ...form, note: e.target.value })} />
              </Field>
              <button
                className="btn primary"
                onClick={() => {
                  update((dd) => {
                    dd.absences.push({ id: uid(), date: form.date, lesNr: Number(form.lesNr) || undefined, subject: form.subject, type: form.type, geoorloofd: form.geoorloofd, note: form.note, source: 'magister' });
                  });
                  toast('Registratie toegevoegd');
                }}
              >
                <Plus size={16} /> Toevoegen
              </button>
            </div>
          </Card>
        </div>
      )}
      {tab === 'rooster' && (
        <Card title="Rooster deze week" sub={`Week van ${fmtDM(weekStart)}`} bodyClass="">
          <div className="table-wrap">
            <table className="t">
              <thead>
                <tr>
                  <th className="c">Uur</th>
                  {[0, 1, 2, 3, 4].map((i) => (
                    <th key={i}>{DAYS_LONG[i + 1]}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {nrs.map((n) => (
                  <tr key={n}>
                    <td className="c"><span className="pill solid">{n}</span></td>
                    {[0, 1, 2, 3, 4].map((i) => {
                      const o = roster.find((x) => x.date === addDays(weekStart, i) && x.lesNr !== undefined && x.lesNr <= n && n <= (x.lesEnd ?? x.lesNr));
                      const v = o ? d.verantwoordingen[o.key] : undefined;
                      return (
                        <td key={i}>
                          {o ? (
                            <div>
                              <b style={{ textDecoration: o.cancelled ? 'line-through' : undefined }}>{o.appt.title}</b>
                              <div className="small muted">
                                {o.start} · {o.appt.location}
                                {v && v.status !== 'aanwezig' ? <span className="pill red" style={{ marginLeft: 6 }}>{v.status}</span> : null}
                              </div>
                            </div>
                          ) : null}
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
            {!nrs.length && <Empty text="Geen rooster gevonden." />}
          </div>
        </Card>
      )}
      {tab === 'meldingen' && (
        <div className="split right">
          <Card title="Absentiemeldingen">
            <ul className="list">
              {d.absenceReports.map((m) => (
                <li key={m.id}>
                  <span className="pill orange">{m.reason}</span>
                  <span style={{ flex: 1 }}>
                    {relDay(m.date)}
                    {m.until && m.until !== m.date ? ` t/m ${relDay(m.until)}` : ''}
                    {m.note ? ` · ${m.note}` : ''}
                  </span>
                  <span className="small muted">{fmtDM(m.date)}</span>
                </li>
              ))}
            </ul>
            {!d.absenceReports.length && <Empty text="Nog geen absentiemeldingen." />}
          </Card>
          <Card title="Absentie melden">
            <div className="stack" style={{ gap: 10 }}>
              <div className="grid2">
                <Field label="Van">
                  <input className="input" type="date" value={melding.date} onChange={(e) => setMelding({ ...melding, date: e.target.value, until: e.target.value > melding.until ? e.target.value : melding.until })} />
                </Field>
                <Field label="Tot en met">
                  <input className="input" type="date" value={melding.until} onChange={(e) => setMelding({ ...melding, until: e.target.value })} />
                </Field>
              </div>
              <Field label="Reden">
                <select className="select" value={melding.reason} onChange={(e) => setMelding({ ...melding, reason: e.target.value })}>
                  {['Ziek', 'Dokter of tandarts', 'Vrijstelling', 'Familie', 'Overig'].map((r) => (
                    <option key={r}>{r}</option>
                  ))}
                </select>
              </Field>
              <Field label="Toelichting">
                <WriteArea value={melding.note} onChange={(v) => setMelding({ ...melding, note: v })} rows={2} />
              </Field>
              <button className="btn primary" onClick={saveMelding}>Melden</button>
              <p className="small muted">Alle lessen in deze periode worden als geoorloofd absent verantwoord.</p>
            </div>
          </Card>
        </div>
      )}
    </>
  );
}
