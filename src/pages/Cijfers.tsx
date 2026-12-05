import { useState } from 'react';
import { Calculator, Plus, Sparkles, Trash2 } from 'lucide-react';
import { AiBox, Card, Empty, Field, go, GradeCell, Modal, PageHead, useRoute } from '../components/ui';
import { average, gradeAdvice, needed } from '../lib/ai';
import { fmtDM, grade, today, uid } from '../lib/dates';
import { SUBJECTS } from '../lib/seed';
import { toast, update, useData } from '../lib/store';
import { Grade } from '../lib/types';

function parseGrade(s: string): number | null {
  const v = Number(s.replace(',', '.'));
  if (!s.trim() || Number.isNaN(v)) return null;
  return Math.max(1, Math.min(10, v));
}

function AddGrade({ onClose, subject }: { onClose: () => void; subject?: string }) {
  const d = useData();
  const [g, setG] = useState({ subject: subject ?? 'Wiskunde', column: '', description: '', value: '', weight: '1', date: today(), period: '1' });
  const save = () => {
    const value = parseGrade(g.value);
    if (value === null) return toast('Vul een cijfer tussen 1 en 10 in.', 'fout');
    const column = g.column.trim() || `T${(d.gradeColumns[g.subject]?.length ?? 0) + 1}`;
    update((dd) => {
      dd.grades.push({ id: uid(), subject: g.subject, column, description: g.description.trim() || column, value, weight: Number(g.weight) || 0, date: g.date, period: Number(g.period) || 1 });
      dd.gradeColumns[g.subject] = Array.from(new Set([...(dd.gradeColumns[g.subject] ?? []), column]));
    });
    toast(`Cijfer ${grade(value)} voor ${g.subject} toegevoegd`);
    onClose();
  };
  return (
    <Modal title="Cijfer toevoegen" onClose={onClose} foot={<button className="btn primary" onClick={save}>Opslaan</button>}>
      <div className="grid2">
        <Field label="Vak">
          <select className="select" value={g.subject} onChange={(e) => setG({ ...g, subject: e.target.value })}>
            {SUBJECTS.map((s) => (
              <option key={s}>{s}</option>
            ))}
          </select>
        </Field>
        <Field label="Kolom (eigen naam)">
          <input className="input" list="cols" value={g.column} onChange={(e) => setG({ ...g, column: e.target.value })} placeholder="Bijv. PW2" />
          <datalist id="cols">
            {(d.gradeColumns[g.subject] ?? []).map((c) => (
              <option key={c} value={c} />
            ))}
          </datalist>
        </Field>
      </div>
      <Field label="Omschrijving">
        <input className="input" value={g.description} onChange={(e) => setG({ ...g, description: e.target.value })} placeholder="Bijv. Proefwerk hoofdstuk 3" />
      </Field>
      <div className="grid3">
        <Field label="Resultaat">
          <input className="input" inputMode="decimal" value={g.value} onChange={(e) => setG({ ...g, value: e.target.value })} placeholder="7,5" autoFocus />
        </Field>
        <Field label="Weegfactor">
          <input className="input" type="number" min={0} step={0.5} value={g.weight} onChange={(e) => setG({ ...g, weight: e.target.value })} />
        </Field>
        <Field label="Datum">
          <input className="input" type="date" value={g.date} onChange={(e) => setG({ ...g, date: e.target.value })} />
        </Field>
      </div>
    </Modal>
  );
}

function Latest() {
  const d = useData();
  const rows = [...d.grades].sort((a, b) => (a.date < b.date ? 1 : -1));
  const [sel, setSel] = useState<string | null>(rows[0]?.id ?? null);
  const g = rows.find((x) => x.id === sel);
  return (
    <div className="split right">
      <div className="card" style={{ overflow: 'hidden' }}>
        <div className="table-wrap" style={{ maxHeight: 'calc(100vh - 260px)' }}>
          <table className="t">
            <thead>
              <tr>
                <th className="c">Vak</th>
                <th className="c">Datum invoer</th>
                <th>Omschrijving</th>
                <th className="c">Resultaat</th>
                <th className="c">Weegfactor</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.id} className={r.id === sel ? 'sel' : ''} onClick={() => setSel(r.id)} style={{ cursor: 'pointer' }}>
                  <td className="c">{r.subject}</td>
                  <td className="c">{fmtDM(r.date)}</td>
                  <td>{r.description}</td>
                  <td className="c">
                    <GradeCell value={r.value} />
                  </td>
                  <td className="c">{r.weight}x</td>
                </tr>
              ))}
            </tbody>
          </table>
          {!rows.length && <Empty text="Nog geen cijfers." />}
        </div>
      </div>
      <Card title="Details">
        {g ? (
          <div className="stack" style={{ gap: 10 }}>
            <div style={{ color: 'var(--blue)', fontSize: 18, fontWeight: 600 }}>Toetsinformatie</div>
            <table className="t">
              <tbody>
                <tr><td><b>Resultaat</b></td><td><GradeCell value={g.value} /></td></tr>
                <tr><td><b>Weegfactor</b></td><td>{g.weight}x</td></tr>
                <tr><td><b>Omschrijving</b></td><td>{g.description}</td></tr>
                <tr><td><b>Vak</b></td><td>{g.subject}</td></tr>
                <tr><td><b>Kolom</b></td><td>{g.column}</td></tr>
                <tr><td><b>Cijferinvoer</b></td><td>{fmtDM(g.date)}</td></tr>
                <tr><td><b>Gemiddelde vak</b></td><td><GradeCell value={average(d.grades.filter((x) => x.subject === g.subject))} /></td></tr>
              </tbody>
            </table>
            <button
              className="btn danger sm"
              style={{ alignSelf: 'flex-start' }}
              onClick={() => {
                update((dd) => {
                  dd.grades = dd.grades.filter((x) => x.id !== g.id);
                });
                setSel(null);
              }}
            >
              <Trash2 size={14} /> Cijfer verwijderen
            </button>
          </div>
        ) : (
          <div className="empty">Kies een cijfer</div>
        )}
      </Card>
    </div>
  );
}

function Overview() {
  const d = useData();
  const subjects = Array.from(new Set([...Object.keys(d.gradeColumns), ...d.grades.map((g) => g.subject)])).sort();
  const maxCols = Math.max(1, ...subjects.map((s) => (d.gradeColumns[s] ?? []).length));
  const [edit, setEdit] = useState<{ subject: string; column: string } | null>(null);
  const [newCol, setNewCol] = useState<{ subject: string; name: string; weight: string } | null>(null);
  const cell = (s: string, c: string): Grade | undefined => d.grades.find((g) => g.subject === s && g.column === c);

  const saveCell = (s: string, c: string, raw: string) => {
    const v = parseGrade(raw);
    update((dd) => {
      const ex = dd.grades.find((g) => g.subject === s && g.column === c);
      if (ex) {
        if (v === null) dd.grades = dd.grades.filter((g) => g !== ex);
        else ex.value = v;
      } else if (v !== null) dd.grades.push({ id: uid(), subject: s, column: c, description: c, value: v, weight: 1, date: today(), period: 1 });
    });
    setEdit(null);
  };

  return (
    <div className="card" style={{ overflow: 'hidden' }}>
      <div className="table-wrap">
        <table className="t">
          <thead>
            <tr>
              <th>Vak</th>
              {Array.from({ length: maxCols }, (_, i) => (
                <th key={i} className="c">{i + 1}</th>
              ))}
              <th className="c">Gem.</th>
              <th className="c">Eind</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {subjects.map((s) => {
              const cols = d.gradeColumns[s] ?? [];
              const avg = average(d.grades.filter((g) => g.subject === s));
              return (
                <tr key={s}>
                  <td style={{ fontWeight: 600 }}>{s}</td>
                  {Array.from({ length: maxCols }, (_, i) => {
                    const c = cols[i];
                    if (!c) return <td key={i} />;
                    const g = cell(s, c);
                    const editing = edit?.subject === s && edit.column === c;
                    return (
                      <td key={i} className="c" title={`${c}${g ? ` · ${g.description} · weging ${g.weight}` : ''}`} onClick={() => setEdit({ subject: s, column: c })} style={{ cursor: 'pointer' }}>
                        {editing ? (
                          <input
                            className="input"
                            style={{ width: 64, height: 30, textAlign: 'center' }}
                            autoFocus
                            defaultValue={g?.value !== null && g?.value !== undefined ? grade(g.value) : ''}
                            onBlur={(e) => saveCell(s, c, e.target.value)}
                            onKeyDown={(e) => e.key === 'Enter' && (e.target as HTMLInputElement).blur()}
                          />
                        ) : (
                          <div>
                            <GradeCell value={g?.value} />
                            <div className="small muted">{c}{g ? ` · ${g.weight}x` : ''}</div>
                          </div>
                        )}
                      </td>
                    );
                  })}
                  <td className="c"><GradeCell value={avg} /></td>
                  <td className="c"><b>{avg === null ? '—' : grade(Math.round(avg * 10) / 10)}</b></td>
                  <td>
                    <button className="btn sm icon ghost" aria-label="Kolom toevoegen" onClick={() => setNewCol({ subject: s, name: '', weight: '1' })}>
                      <Plus size={14} />
                    </button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
        {!subjects.length && <Empty text="Nog geen cijfers." />}
      </div>
      {newCol && (
        <Modal
          title={`Kolom toevoegen bij ${newCol.subject}`}
          onClose={() => setNewCol(null)}
          foot={
            <button
              className="btn primary"
              onClick={() => {
                if (!newCol.name.trim()) return toast('Geef de kolom een naam.', 'fout');
                update((dd) => {
                  dd.gradeColumns[newCol.subject] = Array.from(new Set([...(dd.gradeColumns[newCol.subject] ?? []), newCol.name.trim()]));
                });
                setNewCol(null);
              }}
            >
              Toevoegen
            </button>
          }
        >
          <div className="grid2">
            <Field label="Naam">
              <input className="input" autoFocus value={newCol.name} onChange={(e) => setNewCol({ ...newCol, name: e.target.value })} placeholder="Bijv. PO2" />
            </Field>
            <Field label="Standaard weging">
              <input className="input" type="number" value={newCol.weight} onChange={(e) => setNewCol({ ...newCol, weight: e.target.value })} />
            </Field>
          </div>
          <p className="small muted">Klik daarna op de lege cel om een cijfer in te vullen.</p>
        </Modal>
      )}
    </div>
  );
}

function Rekenhulp() {
  const d = useData();
  const subjects = Array.from(new Set(d.grades.map((g) => g.subject))).sort();
  const [s, setS] = useState(subjects[0] ?? 'Wiskunde');
  const [target, setTarget] = useState('5,5');
  const [weight, setWeight] = useState('2');
  const [what, setWhat] = useState('');
  const gs = d.grades.filter((g) => g.subject === s);
  const avg = average(gs);
  const t = Number(target.replace(',', '.')) || 5.5;
  const w = Number(weight.replace(',', '.')) || 1;
  const n = needed(gs, t, w);
  const hypo = parseGrade(what);
  const after = hypo !== null ? average([...gs, { id: 'h', subject: s, column: 'h', description: '', value: hypo, weight: w, date: today(), period: 1 }]) : null;
  return (
    <Card title={<><Calculator size={16} /> Rekenhulp</>} sub="Wat moet ik nog halen?">
      <div className="stack" style={{ gap: 12 }}>
        <div className="grid3">
          <Field label="Vak">
            <select className="select" value={s} onChange={(e) => setS(e.target.value)}>
              {subjects.map((x) => (
                <option key={x}>{x}</option>
              ))}
            </select>
          </Field>
          <Field label="Gewenst gemiddelde">
            <input className="input" value={target} onChange={(e) => setTarget(e.target.value)} />
          </Field>
          <Field label="Weging volgende toets">
            <input className="input" value={weight} onChange={(e) => setWeight(e.target.value)} />
          </Field>
        </div>
        <div className="ai-box" style={{ whiteSpace: 'normal' }}>
          Nu: <GradeCell value={avg} /> ({gs.length} cijfers). Voor een {grade(t)} moet je minimaal een{' '}
          <b style={{ fontSize: 18 }}>{n === null ? '—' : grade(Math.max(1, n))}</b> halen.
          {n !== null && n > 10 && <div className="small" style={{ color: 'var(--red)' }}>Dat lukt niet met één toets van deze weging.</div>}
          {n !== null && n <= 1 && <div className="small" style={{ color: 'var(--green)' }}>Dat gemiddelde haal je sowieso.</div>}
        </div>
        <Field label="En als ik dit haal…">
          <input className="input" value={what} onChange={(e) => setWhat(e.target.value)} placeholder="Bijv. 6,8" />
        </Field>
        {after !== null && (
          <div>
            Dan wordt je eindcijfer <GradeCell value={after} /> (afgerond {grade(Math.round(after * 10) / 10)}).
          </div>
        )}
      </div>
    </Card>
  );
}

export default function Cijfers() {
  const route = useRoute();
  const view = route[1] === 'overzicht' ? 'overzicht' : 'laatste';
  const d = useData();
  const [add, setAdd] = useState(false);
  const [advice, setAdvice] = useState<string[] | null>(null);
  return (
    <>
      <PageHead
        title={view === 'overzicht' ? 'Cijferoverzicht' : 'Laatste cijfers'}
        crumb={view === 'overzicht' ? 'Cijferoverzicht' : 'Laatste cijfers'}
        actions={
          <>
            <button className="btn" onClick={() => setAdd(true)}>
              <Plus size={16} /> Cijfer
            </button>
            <div className="seg">
              <button className={view === 'laatste' ? 'on' : ''} onClick={() => go('cijfers')}>Bekijk laatste cijfers</button>
              <button className={view === 'overzicht' ? 'on' : ''} onClick={() => go('cijfers/overzicht')}>Bekijk cijferoverzicht</button>
            </div>
          </>
        }
      />
      {view === 'laatste' ? <Latest /> : <Overview />}
      <div className="grid2" style={{ marginTop: 16, alignItems: 'start' }}>
        <Rekenhulp />
        <Card
          title="Studieadvies"
          actions={
            <button className="btn sm primary" onClick={() => setAdvice(gradeAdvice(d))}>
              <Sparkles size={14} /> Advies vragen
            </button>
          }
        >
          {advice ? <AiBox label="Studieadvies (op je Mac)">{advice.join('\n\n')}</AiBox> : <p className="muted">De AI kijkt naar je gemiddelden en je komende toetsen en zegt waar je aandacht nodig is.</p>}
          {d.magisterImportedAt && <p className="small muted" style={{ marginTop: 10 }}>Cijfers eenmalig ingelezen. Nieuwe cijfers voeg je zelf toe.</p>}
        </Card>
      </div>
      {add && <AddGrade onClose={() => setAdd(false)} />}
    </>
  );
}
