import { useState } from 'react';
import { ListChecks, Pin, Plus, Search, Sparkles, Trash2, Type, Wand2 } from 'lucide-react';
import { AiBox, Card, Empty, Field, Modal, PageHead, WriteHelp } from '../components/ui';
import { expand, extractTasks, improve, summarize, titleFor } from '../lib/ai';
import { fmtShort, today, uid } from '../lib/dates';
import { toast, update, useData } from '../lib/store';
import { Note } from '../lib/types';

function Editor({ n, onClose }: { n: Note; onClose: () => void }) {
  const d = useData();
  const [x, setX] = useState<Note>(n);
  const [out, setOut] = useState<{ label: string; text: string; tasks?: string[] } | null>(null);
  const save = (close = true) => {
    update((dd) => {
      const i = dd.notes.findIndex((y) => y.id === x.id);
      const v = { ...x, title: x.title.trim() || titleFor(x.body), updatedAt: new Date().toISOString() };
      if (i >= 0) dd.notes[i] = v;
      else dd.notes.unshift(v);
    });
    if (close) onClose();
  };
  return (
    <Modal
      wide
      title={x.title || 'Notitie'}
      onClose={() => save(true)}
      foot={
        <>
          <button
            className="btn danger"
            onClick={() => {
              update((dd) => {
                dd.notes = dd.notes.filter((y) => y.id !== x.id);
              });
              onClose();
            }}
          >
            <Trash2 size={16} /> Verwijderen
          </button>
          <button className="btn primary" onClick={() => save(true)}>Opslaan</button>
        </>
      }
    >
      <div className="grid2">
        <Field label="Titel">
          <input className="input" value={x.title} onChange={(e) => setX({ ...x, title: e.target.value })} placeholder="Laat leeg: de AI bedenkt er een" />
        </Field>
        <Field label="Categorie">
          <select className="select" value={x.category} onChange={(e) => setX({ ...x, category: e.target.value })}>
            {d.noteCategories.map((c) => (
              <option key={c}>{c}</option>
            ))}
          </select>
        </Field>
      </div>
      <textarea className="textarea" style={{ minHeight: 220 }} value={x.body} onChange={(e) => setX({ ...x, body: e.target.value })} placeholder="Schrijf je notitie…" autoFocus={!n.body} />
      <WriteHelp value={x.body} onChange={(v) => setX({ ...x, body: v })} />
      <div className="row">
        <button className="btn sm" onClick={() => setOut({ label: 'Samenvatting', text: summarize(x.body) })}>
          <Sparkles size={14} /> Samenvatten
        </button>
        <button className="btn sm" onClick={() => setOut({ label: 'Verbeterd', text: improve(x.body) })}>
          <Wand2 size={14} /> Verbeteren
        </button>
        <button className="btn sm" onClick={() => setOut({ label: 'Uitgewerkt', text: expand(x.body) })}>
          <Plus size={14} /> Uitwerken
        </button>
        <button className="btn sm" onClick={() => {
          const tasks = extractTasks(x.body);
          setOut({ label: 'Taken', text: tasks.length ? tasks.map((t) => `• ${t}`).join('\n') : 'Geen taken gevonden.', tasks });
        }}>
          <ListChecks size={14} /> Taken eruit halen
        </button>
        <button className="btn sm" onClick={() => setX({ ...x, title: titleFor(x.body) })}>
          <Type size={14} /> Titel bedenken
        </button>
      </div>
      {out && (
        <AiBox label={out.label}>
          {out.text}
          <div className="row" style={{ justifyContent: 'flex-end', marginTop: 8 }}>
            {out.tasks && out.tasks.length > 0 ? (
              <button
                className="btn sm primary"
                onClick={() => {
                  update((dd) => {
                    for (const t of out.tasks ?? []) dd.tasks.push({ id: uid(), listId: dd.taskLists[0]?.id ?? 'taken', title: t, done: false, star: false, createdAt: today() });
                  });
                  toast(`${out.tasks?.length} taken toegevoegd aan je to-do's`);
                  setOut(null);
                }}
              >
                Naar to-do's
              </button>
            ) : (
              <>
                <button className="btn sm" onClick={() => setX({ ...x, body: `${x.body}\n\n${out.label}:\n${out.text}` })}>Onderaan toevoegen</button>
                <button className="btn sm primary" onClick={() => { setX({ ...x, body: out.text }); setOut(null); }}>Vervangen</button>
              </>
            )}
          </div>
        </AiBox>
      )}
    </Modal>
  );
}

export default function Notities() {
  const d = useData();
  const [q, setQ] = useState('');
  const [cat, setCat] = useState('Alle');
  const [open, setOpen] = useState<Note | null>(null);
  const [newCat, setNewCat] = useState('');
  const notes = d.notes
    .filter((n) => (cat === 'Alle' || n.category === cat) && (!q || `${n.title} ${n.body}`.toLowerCase().includes(q.toLowerCase())))
    .sort((a, b) => Number(!!b.pinned) - Number(!!a.pinned) || (a.updatedAt < b.updatedAt ? 1 : -1));
  const create = () => setOpen({ id: uid(), title: '', body: '', category: cat === 'Alle' ? 'Algemeen' : cat, updatedAt: new Date().toISOString() });
  return (
    <>
      <PageHead
        title="Notities"
        crumb="Notities"
        actions={
          <button className="btn primary" onClick={create}>
            <Plus size={16} /> Nieuwe notitie
          </button>
        }
      />
      <div className="split">
        <Card bodyClass="card-body side-list">
          <div className="row" style={{ flexWrap: 'nowrap', marginBottom: 10 }}>
            <Search size={16} color="var(--muted)" />
            <input className="input" placeholder="Zoeken" value={q} onChange={(e) => setQ(e.target.value)} />
          </div>
          {['Alle', ...d.noteCategories].map((c) => (
            <button key={c} className={cat === c ? 'on' : ''} onClick={() => setCat(c)}>
              {c} <span className="n">{c === 'Alle' ? d.notes.length : d.notes.filter((n) => n.category === c).length}</span>
            </button>
          ))}
          <input
            className="input"
            style={{ marginTop: 10 }}
            placeholder="Nieuwe categorie"
            value={newCat}
            onChange={(e) => setNewCat(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && newCat.trim() && !d.noteCategories.includes(newCat.trim())) {
                update((dd) => {
                  dd.noteCategories.push(newCat.trim());
                });
                setCat(newCat.trim());
                setNewCat('');
              }
            }}
          />
        </Card>
        <div>
          <div className="notes-grid">
            {notes.map((n) => (
              <div key={n.id} className="card note-card" onClick={() => setOpen(n)}>
                <div className="row" style={{ justifyContent: 'space-between', flexWrap: 'nowrap' }}>
                  <b style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{n.title}</b>
                  <button
                    className={`star ${n.pinned ? 'on' : ''}`}
                    aria-label="Vastzetten"
                    onClick={(e) => {
                      e.stopPropagation();
                      update((dd) => {
                        const x = dd.notes.find((y) => y.id === n.id);
                        if (x) x.pinned = !x.pinned;
                      });
                    }}
                  >
                    <Pin size={15} />
                  </button>
                </div>
                <p>{n.body}</p>
                <div className="row small muted" style={{ marginTop: 8 }}>
                  <span className="pill gray">{n.category}</span>
                  <span>{fmtShort(n.updatedAt.slice(0, 10))}</span>
                </div>
              </div>
            ))}
          </div>
          {!notes.length && (
            <Card>
              <Empty text={q ? 'Geen notities gevonden.' : 'Nog geen notities in deze categorie.'} action="Nieuwe notitie" onAction={create} />
            </Card>
          )}
        </div>
      </div>
      {open && <Editor n={open} onClose={() => setOpen(null)} />}
    </>
  );
}
