import { useState } from 'react';
import { Plus, Sparkles, Trash2 } from 'lucide-react';
import { AiBox, Card, Empty, Field, go, Modal, PageHead, WriteArea } from '../components/ui';
import { webgenOverview } from '../lib/ai';
import { occurrences } from '../lib/agenda';
import { addDays, euro, fmtShort, relDay, startOfWeek, today, uid } from '../lib/dates';
import { toast, update, useData } from '../lib/store';
import { Project, ProjectStatus } from '../lib/types';

const STATUSES: ProjectStatus[] = ['offerte', 'in uitvoering', 'opgeleverd', 'betaald'];

function ProjectModal({ p, onClose }: { p: Project | null; onClose: () => void }) {
  const [x, setX] = useState<Project>(p ?? { id: '', client: '', name: '', status: 'offerte', notes: '' });
  const save = () => {
    if (!x.client.trim() || !x.name.trim()) return toast('Vul klant en projectnaam in.', 'fout');
    update((d) => {
      if (!p) d.projects.push({ ...x, id: uid() });
      else {
        const i = d.projects.findIndex((y) => y.id === p.id);
        if (i >= 0) d.projects[i] = x;
      }
    });
    toast(p ? 'Project opgeslagen' : 'Project toegevoegd');
    onClose();
  };
  return (
    <Modal
      title={p ? `${p.client} – ${p.name}` : 'Nieuw project'}
      onClose={onClose}
      foot={
        <>
          {p && (
            <button
              className="btn danger"
              onClick={() => {
                update((d) => {
                  d.projects = d.projects.filter((y) => y.id !== p.id);
                });
                onClose();
              }}
            >
              <Trash2 size={16} /> Verwijderen
            </button>
          )}
          <button className="btn primary" onClick={save}>Opslaan</button>
        </>
      }
    >
      <div className="grid2">
        <Field label="Klant">
          <input className="input" autoFocus value={x.client} onChange={(e) => setX({ ...x, client: e.target.value })} />
        </Field>
        <Field label="Project">
          <input className="input" value={x.name} onChange={(e) => setX({ ...x, name: e.target.value })} />
        </Field>
      </div>
      <div className="grid3">
        <Field label="Status">
          <select className="select" value={x.status} onChange={(e) => setX({ ...x, status: e.target.value as ProjectStatus })}>
            {STATUSES.map((s) => (
              <option key={s}>{s}</option>
            ))}
          </select>
        </Field>
        <Field label="Deadline">
          <input className="input" type="date" value={x.deadline ?? ''} onChange={(e) => setX({ ...x, deadline: e.target.value || undefined })} />
        </Field>
        <Field label="Bedrag (€)">
          <input className="input" type="number" value={x.amount ?? ''} onChange={(e) => setX({ ...x, amount: e.target.value ? Number(e.target.value) : undefined })} />
        </Field>
      </div>
      <Field label="Notities">
        <WriteArea value={x.notes} onChange={(v) => setX({ ...x, notes: v })} />
      </Field>
    </Modal>
  );
}

export default function WebGen() {
  const d = useData();
  const t = today();
  const [edit, setEdit] = useState<Project | null | 'new'>(null);
  const [ai, setAi] = useState<string[] | null>(null);
  const [note, setNote] = useState('');
  const mon = startOfWeek(t);
  const week = occurrences(d, mon, addDays(mon, 6)).filter((o) => o.appt.calendarId === 'webgen' || /klant|webgen|website/i.test(o.appt.title));
  const deadlines = d.projects.filter((p) => p.deadline && p.status !== 'betaald').sort((a, b) => ((a.deadline ?? '') < (b.deadline ?? '') ? -1 : 1));
  const notes = d.notes.filter((n) => n.category === 'WebGen');

  const move = (p: Project, s: ProjectStatus) =>
    update((dd) => {
      const x = dd.projects.find((y) => y.id === p.id);
      if (x) x.status = s;
    });

  return (
    <>
      <PageHead
        title="WebGen"
        crumb="WebGen"
        actions={
          <>
            <button className="btn" onClick={() => setAi(webgenOverview(d))}>
              <Sparkles size={16} /> AI-overzicht
            </button>
            <button className="btn primary" onClick={() => setEdit('new')}>
              <Plus size={16} /> Nieuw project
            </button>
          </>
        }
      />
      {ai && (
        <div style={{ marginBottom: 16 }}>
          <AiBox label="Overzicht (op je Mac)">{ai.join('\n')}</AiBox>
        </div>
      )}
      <div className="kanban" style={{ marginBottom: 16 }}>
        {STATUSES.map((s) => {
          const ps = d.projects.filter((p) => p.status === s);
          return (
            <div
              key={s}
              className="card col"
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                const id = e.dataTransfer.getData('text/plain');
                const p = d.projects.find((x) => x.id === id);
                if (p) move(p, s);
              }}
            >
              <h4>
                {s} <span>{euro(ps.reduce((a, p) => a + (p.amount ?? 0), 0))}</span>
              </h4>
              {ps.map((p) => (
                <div key={p.id} className="pcard" draggable onDragStart={(e) => e.dataTransfer.setData('text/plain', p.id)} onClick={() => setEdit(p)}>
                  <div style={{ fontWeight: 700 }}>{p.client}</div>
                  <div className="small">{p.name}</div>
                  <div className="row small muted" style={{ marginTop: 6, justifyContent: 'space-between' }}>
                    <span>{p.amount ? euro(p.amount) : ''}</span>
                    {p.deadline && <span style={{ color: p.deadline < t && s !== 'betaald' ? 'var(--red)' : undefined }}>{relDay(p.deadline)}</span>}
                  </div>
                  <select
                    className="select"
                    style={{ height: 28, marginTop: 6, fontSize: 12 }}
                    value={p.status}
                    onClick={(e) => e.stopPropagation()}
                    onChange={(e) => move(p, e.target.value as ProjectStatus)}
                    aria-label="Status"
                  >
                    {STATUSES.map((x) => (
                      <option key={x}>{x}</option>
                    ))}
                  </select>
                </div>
              ))}
              {!ps.length && <div className="small muted" style={{ fontStyle: 'italic' }}>Sleep een project hierheen</div>}
            </div>
          );
        })}
      </div>
      <div className="dash">
        <Card title="Deadlines">
          <ul className="list">
            {deadlines.map((p) => (
              <li key={p.id} style={{ cursor: 'pointer' }} onClick={() => setEdit(p)}>
                <span className={`pill ${(p.deadline ?? '') < t ? 'red' : 'orange'}`}>{relDay(p.deadline ?? t)}</span>
                <span style={{ flex: 1 }}>
                  {p.client} – {p.name}
                </span>
              </li>
            ))}
          </ul>
          {!deadlines.length && <Empty text="Geen deadlines." />}
        </Card>
        <Card title="Agenda deze week" foot={<a href="#/agenda/week">agenda openen</a>}>
          <ul className="list">
            {week.map((o) => (
              <li key={o.key}>
                <span className="pill">{fmtShort(o.date)} {o.start}</span>
                <span>{o.appt.title}</span>
              </li>
            ))}
          </ul>
          {!week.length && <Empty text="Geen WebGen-afspraken deze week." action="Afspraak maken" onAction={() => go('agenda')} />}
        </Card>
        <Card title="Notities" foot={<a href="#/notities">alle notities</a>}>
          <div className="row" style={{ flexWrap: 'nowrap', marginBottom: 10 }}>
            <input className="input" placeholder="Snelle notitie" value={note} onChange={(e) => setNote(e.target.value)} onKeyDown={(e) => {
              if (e.key === 'Enter' && note.trim()) {
                update((dd) => {
                  dd.notes.unshift({ id: uid(), title: note.trim().slice(0, 60), body: note.trim(), category: 'WebGen', updatedAt: new Date().toISOString() });
                });
                setNote('');
              }
            }} />
          </div>
          <ul className="list">
            {notes.slice(0, 6).map((n) => (
              <li key={n.id} style={{ flexDirection: 'column', alignItems: 'flex-start', gap: 2 }}>
                <b>{n.title}</b>
                <span className="small muted">{n.body.slice(0, 120)}</span>
              </li>
            ))}
          </ul>
          {!notes.length && <div className="empty">Nog geen notities.</div>}
        </Card>
      </div>
      {edit && <ProjectModal p={edit === 'new' ? null : edit} onClose={() => setEdit(null)} />}
    </>
  );
}
