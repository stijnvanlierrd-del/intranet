import { useMemo, useState } from 'react';
import { Plus, Sparkles } from 'lucide-react';
import { parseQuickAdd, QuickKind, QuickParse } from '../lib/ai';
import { euro, relDay, today as todayIso, uid } from '../lib/dates';
import { setUi, toast, update } from '../lib/store';

const KINDS: QuickKind[] = ['afspraak', 'taak', 'huiswerk', 'toets', 'uitgave', 'inkomst', 'notitie'];

export function saveQuick(p: QuickParse) {
  update((d) => {
    const today = todayIso();
    switch (p.kind) {
      case 'afspraak':
        d.appointments.push({
          id: uid(), calendarId: 'eigen', title: p.title, date: p.date ?? today, start: p.start ?? '12:00', end: p.end ?? '13:00',
          repeat: 'none', cancelledDates: [], personIds: [],
        });
        break;
      case 'taak':
        d.tasks.push({ id: uid(), listId: d.taskLists[0]?.id ?? 'taken', title: p.title, done: false, star: false, deadline: p.date, myDay: p.date === today ? today : undefined, createdAt: today });
        break;
      case 'huiswerk':
      case 'toets':
        d.school.push({ id: uid(), kind: p.kind, subject: p.subject ?? 'Overig', title: p.title, date: p.date ?? today, done: false });
        break;
      case 'uitgave':
      case 'inkomst':
        d.transactions.push({ id: uid(), kind: p.kind, amount: p.amount ?? 0, description: p.title, category: p.category ?? 'Overig', date: p.date ?? today });
        break;
      case 'notitie':
        d.notes.unshift({ id: uid(), title: p.title.slice(0, 60), body: p.title, category: 'Algemeen', updatedAt: new Date().toISOString() });
        break;
    }
  });
  toast(`${p.kind.charAt(0).toUpperCase() + p.kind.slice(1)} toegevoegd: ${p.title}`);
}

export default function QuickAdd() {
  const [text, setText] = useState('');
  const [kind, setKind] = useState<QuickKind | null>(null);
  const parsed = useMemo(() => {
    const p = parseQuickAdd(text);
    return kind ? { ...p, kind } : p;
  }, [text, kind]);
  const close = () => setUi({ quickAdd: false });
  const submit = () => {
    if (!text.trim()) return;
    saveQuick(parsed);
    close();
  };
  const examples = ['morgen 15:00 tandarts', 'toets wiskunde vrijdag', 'huiswerk engels unit 3 maken do', '€4,50 lunch', 'notitie idee voor PWS', 'kamer opruimen'];
  return (
    <div className="overlay" onMouseDown={(e) => e.target === e.currentTarget && close()}>
      <div className="cmd" role="dialog" aria-label="Snel toevoegen">
        <div className="cmd-input">
          <Plus size={20} color="var(--blue)" />
          <input
            autoFocus
            placeholder='Typ in gewone taal, bijv. "morgen 15:00 tandarts"'
            value={text}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') submit();
              if (e.key === 'Escape') close();
            }}
          />
          <span className="kbdkey">↵</span>
        </div>
        <div className="cmd-body">
          {text.trim() ? (
            <div style={{ padding: 8 }}>
              <div className="row" style={{ marginBottom: 12 }}>
                <Sparkles size={15} color="var(--g-blue-deep)" />
                <span className="small muted">Herkend als</span>
                {KINDS.map((k) => (
                  <button key={k} className={`pill ${parsed.kind === k ? 'solid' : 'gray'}`} style={{ border: 0 }} onClick={() => setKind(k)}>
                    {k}
                  </button>
                ))}
              </div>
              <div className="card" style={{ padding: 14 }}>
                <div style={{ fontWeight: 700, fontSize: 16 }}>{parsed.title}</div>
                <div className="row small muted" style={{ marginTop: 6 }}>
                  {parsed.date && <span>📅 {relDay(parsed.date)}</span>}
                  {parsed.start && <span>🕒 {parsed.start}–{parsed.end}</span>}
                  {parsed.subject && <span>📚 {parsed.subject}</span>}
                  {parsed.amount !== undefined && <span>💶 {euro(parsed.amount)}</span>}
                  {parsed.category && <span>🏷️ {parsed.category}</span>}
                </div>
              </div>
              <div className="row" style={{ justifyContent: 'flex-end', marginTop: 12 }}>
                <button className="btn primary" onClick={submit}>
                  Toevoegen
                </button>
              </div>
            </div>
          ) : (
            <div>
              <div className="small muted" style={{ padding: '4px 12px 8px' }}>Voorbeelden</div>
              {examples.map((ex) => (
                <button key={ex} className="cmd-item" onClick={() => setText(ex)}>
                  <Sparkles size={14} color="var(--g-blue-deep)" /> {ex}
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
