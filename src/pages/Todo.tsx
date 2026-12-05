import { useState } from 'react';
import { CalendarClock, Check, List, Plus, Scissors, Star, Sun, Trash2, Sparkles, Eraser, Inbox } from 'lucide-react';
import { Card, Empty, PageHead } from '../components/ui';
import { splitTask } from '../lib/ai';
import { relDay, today, uid } from '../lib/dates';
import { toast, update, useData } from '../lib/store';
import { Task } from '../lib/types';

type Smart = 'mijndag' | 'belangrijk' | 'gepland' | 'alle';

export default function Todo() {
  const d = useData();
  const t = today();
  const [sel, setSel] = useState<string>('mijndag');
  const [title, setTitle] = useState('');
  const [newList, setNewList] = useState('');
  const [showDone, setShowDone] = useState(false);
  const [editing, setEditing] = useState<string | null>(null);

  const smart: [Smart, string, JSX.Element, (x: Task) => boolean][] = [
    ['mijndag', 'Mijn dag', <Sun size={18} />, (x) => x.myDay === t],
    ['belangrijk', 'Belangrijk', <Star size={18} />, (x) => x.star],
    ['gepland', 'Gepland', <CalendarClock size={18} />, (x) => !!x.deadline],
    ['alle', 'Alle taken', <Inbox size={18} />, () => true],
  ];
  const smartDef = smart.find((s) => s[0] === sel);
  const filter = smartDef ? smartDef[3] : (x: Task) => x.listId === sel;
  const list = d.taskLists.find((l) => l.id === sel);
  const tasks = d.tasks.filter(filter);
  const openTasks = tasks.filter((x) => !x.done).sort((a, b) => Number(b.star) - Number(a.star) || (a.deadline ?? 'z').localeCompare(b.deadline ?? 'z'));
  const doneTasks = tasks.filter((x) => x.done);

  const mod = (id: string, fn: (x: Task) => void) =>
    update((dd) => {
      const x = dd.tasks.find((y) => y.id === id);
      if (x) fn(x);
    });

  const add = () => {
    if (!title.trim()) return;
    update((dd) => {
      dd.tasks.push({
        id: uid(),
        listId: list?.id ?? dd.taskLists[0]?.id ?? 'taken',
        title: title.trim(),
        done: false,
        star: sel === 'belangrijk',
        myDay: sel === 'mijndag' ? t : undefined,
        deadline: sel === 'gepland' ? t : undefined,
        createdAt: t,
      });
    });
    setTitle('');
  };

  const split = (x: Task) => {
    const parts = splitTask(x.title);
    update((dd) => {
      for (const p of parts) dd.tasks.push({ id: uid(), listId: x.listId, title: p, done: false, star: false, deadline: x.deadline, myDay: x.myDay, createdAt: t, parentId: x.id });
    });
    toast(`Opgesplitst in ${parts.length} kleinere taken`);
  };

  const title_ = smartDef ? smartDef[1] : list?.name ?? "To-do's";

  return (
    <>
      <PageHead
        title={sel === 'mijndag' ? "Mijn To Do's voor vandaag" : title_}
        crumb={sel === 'mijndag' ? 'Vandaag' : title_}
        parent={{ label: 'To Do', href: '#/todo' }}
        band
      />
      <div className="split">
        <Card bodyClass="card-body side-list">
          {smart.map(([id, label, icon, f]) => (
            <button key={id} className={sel === id ? 'on' : ''} onClick={() => setSel(id)}>
              {icon} {label} <span className="n">{d.tasks.filter((x) => !x.done && f(x)).length}</span>
            </button>
          ))}
          <div style={{ height: 1, background: 'var(--line)', margin: '10px 0' }} />
          {d.taskLists.map((l) => (
            <button key={l.id} className={sel === l.id ? 'on' : ''} onClick={() => setSel(l.id)}>
              <List size={18} color={l.color} /> {l.name}
              <span className="n">{d.tasks.filter((x) => !x.done && x.listId === l.id).length}</span>
            </button>
          ))}
          <div className="row" style={{ marginTop: 10, flexWrap: 'nowrap' }}>
            <input className="input" placeholder="Nieuwe lijst" value={newList} onChange={(e) => setNewList(e.target.value)} onKeyDown={(e) => {
              if (e.key === 'Enter' && newList.trim()) {
                const id = uid();
                update((dd) => {
                  dd.taskLists.push({ id, name: newList.trim(), color: ['#1f97f9', '#f5821f', '#7c5cff', '#2ea043', '#e0569b'][dd.taskLists.length % 5] });
                });
                setNewList('');
                setSel(id);
              }
            }} />
          </div>
        </Card>
        <Card
          title={
            <span className="todo-title">
              {sel === 'mijndag' ? "To Do's voor vandaag" : title_} <span className="todo-count">{openTasks.length}</span>
            </span>
          }
          className="todo-card"
          actions={
            <>
              {doneTasks.length > 0 && (
                <button
                  className="btn sm"
                  onClick={() => {
                    const ids = new Set(doneTasks.map((x) => x.id));
                    update((dd) => {
                      dd.tasks = dd.tasks.filter((x) => !ids.has(x.id));
                    });
                    toast(`${ids.size} voltooide taken opgeruimd`, 'info');
                  }}
                >
                  <Eraser size={14} /> Voltooide opruimen
                </button>
              )}
              {list && d.taskLists.length > 1 && (
                <button
                  className="btn sm danger"
                  onClick={() => {
                    update((dd) => {
                      dd.taskLists = dd.taskLists.filter((x) => x.id !== list.id);
                      dd.tasks = dd.tasks.filter((x) => x.listId !== list.id);
                    });
                    setSel('alle');
                  }}
                >
                  <Trash2 size={14} /> Lijst verwijderen
                </button>
              )}
            </>
          }
        >
          {openTasks.map((x) => (
            <div key={x.id} className="task">
              <button className="circle" aria-label="Afvinken" onClick={() => mod(x.id, (y) => { y.done = true; y.doneAt = t; })} />
              <div className="tt">
                {editing === x.id ? (
                  <input
                    className="input"
                    autoFocus
                    defaultValue={x.title}
                    onBlur={(e) => {
                      const v = e.target.value.trim();
                      if (v) mod(x.id, (y) => { y.title = v; });
                      setEditing(null);
                    }}
                    onKeyDown={(e) => e.key === 'Enter' && (e.target as HTMLInputElement).blur()}
                  />
                ) : (
                  <div onDoubleClick={() => setEditing(x.id)} style={{ cursor: 'text' }}>{x.title}</div>
                )}
                <div className="sub row" style={{ gap: 8 }}>
                  <span className="todo-tag">{d.taskLists.find((l) => l.id === x.listId)?.name ?? 'Taak'}</span>
                  {x.myDay === t && <span>☀︎ Mijn dag</span>}
                  {x.deadline && <span style={{ color: x.deadline < t ? 'var(--red)' : undefined }}>Deadline {relDay(x.deadline)}</span>}
                  {x.parentId && <span>deeltaak</span>}
                </div>
              </div>
              <input
                type="date"
                className="input hide-sm"
                style={{ width: 150, height: 32 }}
                value={x.deadline ?? ''}
                onChange={(e) => mod(x.id, (y) => { y.deadline = e.target.value || undefined; })}
                aria-label="Deadline"
              />
              <button className="btn sm icon ghost" title="Mijn dag" onClick={() => mod(x.id, (y) => { y.myDay = y.myDay === t ? undefined : t; })}>
                <Sun size={15} color={x.myDay === t ? 'var(--orange)' : undefined} />
              </button>
              <button className="btn sm icon ghost" title="AI: opsplitsen" onClick={() => split(x)}>
                <Scissors size={15} />
              </button>
              <button className={`star ${x.star ? 'on' : ''}`} aria-label="Belangrijk" onClick={() => mod(x.id, (y) => { y.star = !y.star; })}>
                <Star size={18} fill={x.star ? 'currentColor' : 'none'} />
              </button>
              <button
                className="btn sm icon ghost danger"
                aria-label="Verwijderen"
                onClick={() => update((dd) => {
                  dd.tasks = dd.tasks.filter((y) => y.id !== x.id);
                })}
              >
                <Trash2 size={14} />
              </button>
            </div>
          ))}
          {!openTasks.length && !(sel === 'mijndag' && doneTasks.length) && <Empty text="Geen open To Do's hier." />}
          {sel === 'mijndag'
            ? doneTasks.map((x) => (
                <div key={x.id} className="task done">
                  <button className="circle on" aria-label="Terugzetten" onClick={() => mod(x.id, (y) => { y.done = false; })}>
                    <Check size={13} />
                  </button>
                  <div className="tt">
                    <div>{x.title}</div>
                    <div className="sub row" style={{ gap: 8 }}>
                      <span className="todo-tag">{d.taskLists.find((l) => l.id === x.listId)?.name ?? 'Taak'}</span>
                    </div>
                  </div>
                </div>
              ))
            : doneTasks.length > 0 && (
                <div style={{ marginTop: 14 }}>
                  <button className="btn sm ghost" onClick={() => setShowDone(!showDone)}>
                    <Check size={14} /> Voltooid ({doneTasks.length})
                  </button>
                  {showDone &&
                    doneTasks.map((x) => (
                      <div key={x.id} className="task done" style={{ marginTop: 8 }}>
                        <button className="circle on" aria-label="Terugzetten" onClick={() => mod(x.id, (y) => { y.done = false; })}>
                          <Check size={13} />
                        </button>
                        <div className="tt">{x.title}</div>
                      </div>
                    ))}
                </div>
              )}
          <div className="todo-add">
            <input className="input" placeholder="Nieuwe To Do" value={title} onChange={(e) => setTitle(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && add()} aria-label="Nieuwe To Do" />
            <button className="btn primary" onClick={add}>
              <Plus size={16} /> To Do's toevoegen
            </button>
          </div>
          <p className="small muted" style={{ marginTop: 14 }}>
            <Sparkles size={12} /> Dubbelklik om een taak te hernoemen. Met de schaar splitst de AI een grote taak op in kleinere.
          </p>
        </Card>
      </div>
    </>
  );
}
