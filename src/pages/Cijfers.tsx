import { ReactNode, useState } from 'react';
import { Calculator, ChevronUp, Plus, Sparkles, Trash2, X } from 'lucide-react';
import { AiBox, Card, Empty, Field, go, GradeCell, Modal, PageHead, useRoute } from '../components/ui';
import { average, gradeAdvice, needed } from '../lib/ai';
import { fmtDM, grade, today, uid } from '../lib/dates';
import { SUBJECTS } from '../lib/seed';
import { toast, update, useData } from '../lib/store';
import { Grade } from '../lib/types';
import '../cijfers.css';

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

function schoolYear(): string {
  const now = new Date();
  const y = now.getMonth() >= 7 ? now.getFullYear() : now.getFullYear() - 1;
  return `${y}-${y + 1}`;
}

function SidePanel({ tab, setTab, details, weergave }: { tab: 'details' | 'weergave'; setTab: (t: 'details' | 'weergave') => void; details: ReactNode; weergave?: ReactNode }) {
  return (
    <aside className="cf-panel">
      <div className="cf-tabs" role="tablist">
        <button role="tab" className={tab === 'details' ? 'on' : ''} onClick={() => setTab('details')}>Details</button>
        {weergave && (
          <button role="tab" className={tab === 'weergave' ? 'on' : ''} onClick={() => setTab('weergave')}>Weergave</button>
        )}
      </div>
      <div className="cf-panel-body">{tab === 'details' || !weergave ? details : weergave}</div>
    </aside>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  const [open, setOpen] = useState(true);
  return (
    <section className={`cf-sec ${open ? 'open' : ''}`}>
      <button className="cf-sec-head" onClick={() => setOpen(!open)} aria-expanded={open}>
        <span>{title}</span>
        <ChevronUp size={22} />
      </button>
      {open && <div className="cf-sec-body">{children}</div>}
    </section>
  );
}

function GradeInfo({ g, subject, column, onDone }: { g?: Grade; subject: string; column: string; onDone?: () => void }) {
  const d = useData();
  const [val, setVal] = useState(g?.value !== null && g?.value !== undefined ? grade(g.value) : '');
  const [weight, setWeight] = useState(String(g?.weight ?? 1));
  const [desc, setDesc] = useState(g?.description ?? column);
  const save = () => {
    const v = parseGrade(val);
    if (v === null) return toast('Vul een cijfer tussen 1 en 10 in.', 'fout');
    update((dd) => {
      const ex = dd.grades.find((x) => x.subject === subject && x.column === column);
      if (ex) {
        ex.value = v;
        ex.weight = Number(weight.replace(',', '.')) || 0;
        ex.description = desc.trim() || column;
      } else {
        dd.grades.push({ id: uid(), subject, column, description: desc.trim() || column, value: v, weight: Number(weight.replace(',', '.')) || 0, date: today(), period: 1 });
      }
    });
    toast(`Cijfer ${grade(v)} opgeslagen`);
  };
  const avg = average(d.grades.filter((x) => x.subject === subject));
  return (
    <div className="cf-info">
      <h3>Toetsinformatie</h3>
      <dl>
        <dt>Vak</dt>
        <dd>{subject}</dd>
        <dt>Kolom</dt>
        <dd>{column}</dd>
        {g && (
          <>
            <dt>Cijferinvoer</dt>
            <dd>{fmtDM(g.date)}</dd>
          </>
        )}
        <dt>Gemiddelde vak</dt>
        <dd><GradeCell value={avg} /></dd>
      </dl>
      <label className="cf-lbl">Resultaat</label>
      <input className="cf-input" inputMode="decimal" value={val} onChange={(e) => setVal(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && save()} placeholder="7,5" />
      <label className="cf-lbl">Weegfactor</label>
      <input className="cf-input" inputMode="decimal" value={weight} onChange={(e) => setWeight(e.target.value)} />
      <label className="cf-lbl">Omschrijving</label>
      <input className="cf-input" value={desc} onChange={(e) => setDesc(e.target.value)} />
      <div className="cf-actions">
        <button className="btn primary sm" onClick={save}>Opslaan</button>
        {g && (
          <button
            className="btn danger sm"
            onClick={() => {
              update((dd) => {
                dd.grades = dd.grades.filter((x) => x.id !== g.id);
              });
              onDone?.();
            }}
          >
            <Trash2 size={14} /> Verwijderen
          </button>
        )}
      </div>
    </div>
  );
}

function Latest({ onAdd }: { onAdd: () => void }) {
  const d = useData();
  const rows = [...d.grades].sort((a, b) => (a.date < b.date ? 1 : -1));
  const [sel, setSel] = useState<string | null>(rows[0]?.id ?? null);
  const [tab, setTab] = useState<'details' | 'weergave'>('details');
  const g = rows.find((x) => x.id === sel);
  return (
    <div className="cf-wrap">
      <div className="cf-grid-box">
        <div className="cf-scroll">
          <table className="cf-latest">
            <thead>
              <tr>
                <th>Vak</th>
                <th>Datum invoer</th>
                <th className="l">Omschrijving</th>
                <th>Resultaat</th>
                <th>Weegfactor</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.id} className={r.id === sel ? 'sel' : ''} onClick={() => setSel(r.id)}>
                  <td>{r.subject}</td>
                  <td>{fmtDM(r.date)}</td>
                  <td className="l">{r.description}</td>
                  <td><span className="cf-val">{grade(r.value)}</span></td>
                  <td>{r.weight}x</td>
                </tr>
              ))}
            </tbody>
          </table>
          {!rows.length && <Empty text="Nog geen cijfers." action="Cijfer toevoegen" onAction={onAdd} />}
        </div>
      </div>
      <SidePanel
        tab={tab}
        setTab={setTab}
        details={
          <>
            {g ? <GradeInfo key={g.id} g={g} subject={g.subject} column={g.column} onDone={() => setSel(null)} /> : <div className="cf-empty">Kies een cijfer</div>}
            <button className="linkbtn cf-add" onClick={onAdd}>
              <Plus size={14} /> Cijfer toevoegen
            </button>
          </>
        }
      />
    </div>
  );
}

interface Col {
  key: string;
  period: number;
  name: string;
  nr: string;
  kind: 'cijfer' | 'gem' | 'eind';
}

function Overview({ onAdd }: { onAdd: () => void }) {
  const d = useData();
  const subjects = Array.from(new Set([...Object.keys(d.gradeColumns), ...d.grades.map((g) => g.subject)])).sort((a, b) => a.localeCompare(b, 'nl'));
  const allPeriods = Array.from(new Set([1, ...d.grades.map((g) => g.period || 1)])).sort((a, b) => a - b);
  const [periods, setPeriods] = useState<number[]>(allPeriods);
  const [soort, setSoort] = useState<'actief' | 'gem'>('actief');
  const [kolom, setKolom] = useState<'nummers' | 'namen'>('nummers');
  const [tab, setTab] = useState<'details' | 'weergave'>('weergave');
  const [sel, setSel] = useState<{ subject: string; column: string } | null>(null);
  const [editing, setEditing] = useState<{ subject: string; column: string } | null>(null);
  const [newCol, setNewCol] = useState<{ subject: string; name: string } | null>(null);

  const periodOf = (name: string): number => {
    const g = d.grades.find((x) => x.column === name);
    return g?.period || 1;
  };
  const shown = allPeriods.filter((p) => periods.includes(p));
  const groups = shown.map((p) => {
    const names: string[] = [];
    subjects.forEach((s) => (d.gradeColumns[s] ?? []).forEach((c) => periodOf(c) === p && !names.includes(c) && names.push(c)));
    d.grades.forEach((g) => (g.period || 1) === p && !names.includes(g.column) && names.push(g.column));
    const cols: Col[] = soort === 'gem' ? [] : names.map((n, i) => ({ key: `${p}:${n}`, period: p, name: n, nr: String(p * 100 + i + 1), kind: 'cijfer' }));
    cols.push({ key: `${p}:gem`, period: p, name: `Gem. P${p}`, nr: String(p * 100 + 90), kind: 'gem' });
    return { p, cols };
  });
  const eind: Col = { key: 'eind', period: 0, name: 'Eindcijfer', nr: '991', kind: 'eind' };

  const cell = (s: string, c: string): Grade | undefined => d.grades.find((g) => g.subject === s && g.column === c);
  const has = (s: string, c: string) => (d.gradeColumns[s] ?? []).includes(c) || !!cell(s, c);

  const saveCell = (s: string, c: string, raw: string) => {
    const v = parseGrade(raw);
    update((dd) => {
      const ex = dd.grades.find((g) => g.subject === s && g.column === c);
      if (ex) {
        if (v === null) dd.grades = dd.grades.filter((g) => g !== ex);
        else ex.value = v;
      } else if (v !== null) {
        dd.grades.push({ id: uid(), subject: s, column: c, description: c, value: v, weight: 1, date: today(), period: periodOf(c) });
        dd.gradeColumns[s] = Array.from(new Set([...(dd.gradeColumns[s] ?? []), c]));
      }
    });
    setEditing(null);
  };

  const selGrade = sel ? cell(sel.subject, sel.column) : undefined;
  const isSel = (s: string, c: string) => sel?.subject === s && sel.column === c;

  const renderCell = (s: string, col: Col) => {
    if (col.kind !== 'cijfer') {
      const gs = d.grades.filter((g) => g.subject === s && (col.kind === 'eind' ? shown.includes(g.period || 1) : (g.period || 1) === col.period));
      const avg = average(gs);
      return (
        <td key={col.key} className={`gem ${avg === null ? 'none' : ''}`} title={col.name}>
          {avg === null ? '' : grade(Math.round(avg * 10) / 10)}
        </td>
      );
    }
    const g = cell(s, col.name);
    const exists = has(s, col.name);
    const ed = editing?.subject === s && editing.column === col.name;
    return (
      <td
        key={col.key}
        className={`${g && g.value !== null ? '' : 'none'} ${isSel(s, col.name) ? 'sel' : ''} ${g && g.value !== null && g.value < 5.5 ? 'low' : ''}`}
        title={`${s} · ${col.name}${g ? ` · ${g.description} · ${g.weight}x` : exists ? '' : ' · nog geen cijfer'}`}
        onClick={() => {
          setSel({ subject: s, column: col.name });
          setTab('details');
        }}
        onDoubleClick={() => setEditing({ subject: s, column: col.name })}
      >
        {ed ? (
          <input
            className="cf-cell-input"
            autoFocus
            defaultValue={g?.value !== null && g?.value !== undefined ? grade(g.value) : ''}
            onBlur={(e) => saveCell(s, col.name, e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') (e.target as HTMLInputElement).blur();
              if (e.key === 'Escape') setEditing(null);
            }}
          />
        ) : g && g.value !== null ? (
          grade(g.value)
        ) : (
          ''
        )}
      </td>
    );
  };

  const label = (c: Col) => (kolom === 'nummers' ? c.nr : c.name);

  return (
    <div className="cf-wrap">
      <div className="cf-grid-box">
        <div className="cf-scroll">
          <table className="cf-grid">
            <thead>
              <tr className="per">
                <th rowSpan={2} className="vak">Vak</th>
                {groups.map((gr) => (
                  <th key={gr.p} colSpan={gr.cols.length}>P{gr.p}</th>
                ))}
                <th className="eind-h">Eind</th>
                <th rowSpan={2} className="rest" />
              </tr>
              <tr className="nrs">
                {groups.flatMap((gr) => gr.cols).map((c) => (
                  <th key={c.key} title={c.name}>
                    <span>{label(c)}</span>
                  </th>
                ))}
                <th title={eind.name}>
                  <span>{kolom === 'nummers' ? eind.nr : 'Eind'}</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {subjects.map((s) => (
                <tr key={s}>
                  <td className="vak">
                    <span>{s}</span>
                    <button className="cf-plus" aria-label={`Kolom toevoegen bij ${s}`} title="Kolom toevoegen" onClick={() => setNewCol({ subject: s, name: '' })}>
                      <Plus size={13} />
                    </button>
                  </td>
                  {groups.flatMap((gr) => gr.cols).map((c) => renderCell(s, c))}
                  {renderCell(s, eind)}
                  <td className="rest" />
                </tr>
              ))}
            </tbody>
          </table>
          {!subjects.length && <Empty text="Nog geen cijfers." action="Cijfer toevoegen" onAction={onAdd} />}
        </div>
      </div>
      <SidePanel
        tab={tab}
        setTab={setTab}
        details={
          <>
            {sel ? (
              <GradeInfo key={`${sel.subject}:${sel.column}:${selGrade?.id ?? ''}`} g={selGrade} subject={sel.subject} column={sel.column} onDone={() => setSel(null)} />
            ) : (
              <div className="cf-empty">Kies een cel in het overzicht</div>
            )}
            <button className="linkbtn cf-add" onClick={onAdd}>
              <Plus size={14} /> Cijfer toevoegen
            </button>
          </>
        }
        weergave={
          <>
            <Section title="Toon selectie">
              <label className="cf-lbl">Schooljaar</label>
              <select className="cf-select" value={schoolYear()} onChange={() => undefined}>
                <option value={schoolYear()}>{schoolYear()}</option>
              </select>
              <label className="cf-lbl">Cijfersoort</label>
              <select className="cf-select" value={soort} onChange={(e) => setSoort(e.target.value === 'gem' ? 'gem' : 'actief')}>
                <option value="actief">Actieve cijferperiode</option>
                <option value="gem">Alleen gemiddelden</option>
              </select>
              <label className="cf-lbl">Cijferperiodes</label>
              <div className="cf-chips">
                {[...periods].sort((a, b) => b - a).map((p) => (
                  <span key={p} className="cf-chip">
                    P{p}
                    <button aria-label={`P${p} weghalen`} onClick={() => setPeriods(periods.filter((x) => x !== p))}>
                      <X size={17} strokeWidth={3.5} />
                    </button>
                  </span>
                ))}
                <select
                  className="cf-chip-add"
                  aria-label="Periode toevoegen"
                  value=""
                  onChange={(e) => e.target.value && setPeriods([...periods, Number(e.target.value)])}
                >
                  <option value="" />
                  {[...allPeriods, Math.max(...allPeriods) + 1].filter((p) => !periods.includes(p)).map((p) => (
                    <option key={p} value={p}>P{p}</option>
                  ))}
                </select>
              </div>
            </Section>
            <Section title="Toon overzicht">
              <label className="cf-lbl">Kolomweergave</label>
              <select className="cf-select" value={kolom} onChange={(e) => setKolom(e.target.value === 'namen' ? 'namen' : 'nummers')}>
                <option value="nummers">Kolomnummers</option>
                <option value="namen">Kolomnamen</option>
              </select>
            </Section>
          </>
        }
      />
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
          <Field label="Naam">
            <input className="input" autoFocus value={newCol.name} onChange={(e) => setNewCol({ ...newCol, name: e.target.value })} placeholder="Bijv. PO2" />
          </Field>
          <p className="small muted">Dubbelklik daarna op de lege cel om een cijfer in te vullen.</p>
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
          <div className="seg cf-seg">
            <button className={view === 'laatste' ? 'on' : ''} onClick={() => go('cijfers')}>Bekijk laatste cijfers</button>
            <button className={view === 'overzicht' ? 'on' : ''} onClick={() => go('cijfers/overzicht')}>Bekijk cijferoverzicht</button>
          </div>
        }
      />
      {view === 'laatste' ? <Latest onAdd={() => setAdd(true)} /> : <Overview onAdd={() => setAdd(true)} />}
      <div className="grid2 cf-extra">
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
