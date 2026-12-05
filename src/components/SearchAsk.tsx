import { useMemo, useState } from 'react';
import { ArrowRight, Bot, Search } from 'lucide-react';
import { answer, search } from '../lib/ai';
import { setUi, useData } from '../lib/store';
import { go } from './ui';

function isQuestion(q: string) {
  return /\?$/.test(q.trim()) || /^(wie|wat|wanneer|hoe|hoeveel|welke|waar|waarom|geef|maak|vat|plan|heb ik|moet ik|sta ik)\b/i.test(q.trim());
}

export default function SearchAsk() {
  const d = useData();
  const [q, setQ] = useState('');
  const [asked, setAsked] = useState<string | null>(null);
  const [sel, setSel] = useState(0);
  const hits = useMemo(() => search(d, q), [d, q]);
  const close = () => setUi({ search: false });
  const ask = () => setAsked(answer(q, d, true));
  const showAnswer = asked ?? (q.trim() && isQuestion(q) ? answer(q, d, true) : null);

  return (
    <div className="overlay" onMouseDown={(e) => e.target === e.currentTarget && close()}>
      <div className="cmd" role="dialog" aria-label="Zoek of vraag">
        <div className="cmd-input">
          <Search size={20} color="var(--blue)" />
          <input
            autoFocus
            placeholder="Zoek in alles of stel een vraag over je gegevens"
            value={q}
            onChange={(e) => {
              setQ(e.target.value);
              setAsked(null);
              setSel(0);
            }}
            onKeyDown={(e) => {
              if (e.key === 'Escape') close();
              if (e.key === 'ArrowDown') setSel((s) => Math.min(hits.length - 1, s + 1));
              if (e.key === 'ArrowUp') setSel((s) => Math.max(0, s - 1));
              if (e.key === 'Enter') {
                if (hits[sel] && !isQuestion(q)) {
                  go(hits[sel].route);
                  close();
                } else ask();
              }
            }}
          />
          <span className="kbdkey">⌘J</span>
        </div>
        <div className="cmd-body">
          {q.trim() && (
            <button className="cmd-item" onClick={ask}>
              <Bot size={16} color="var(--g-blue-deep)" /> <span>Vraag aan AI: “{q}”</span>
            </button>
          )}
          {showAnswer && (
            <div className="ai-box" style={{ margin: '6px 6px 10px' }}>
              <div className="ai-label">
                <Bot size={13} /> Antwoord (op je Mac)
              </div>
              {showAnswer}
            </div>
          )}
          {hits.map((h, i) => (
            <button
              key={`${h.type}-${h.title}-${i}`}
              className={`cmd-item ${i === sel ? 'on' : ''}`}
              onClick={() => {
                go(h.route);
                close();
              }}
            >
              <span className="pill gray">{h.type}</span>
              <span style={{ flex: 1, minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{h.title}</span>
              <span className="small muted">{h.detail}</span>
              <ArrowRight size={14} />
            </button>
          ))}
          {!q.trim() && (
            <div style={{ padding: 8 }}>
              {['Wanneer is mijn volgende toets?', 'Wat heb ik morgen?', 'Gemiddelde wiskunde', 'Hoeveel heb ik uitgegeven?', 'Welke deadlines heb ik?'].map((s) => (
                <button key={s} className="cmd-item" onClick={() => { setQ(s); setAsked(answer(s, d, true)); }}>
                  <Bot size={14} color="var(--g-blue-deep)" /> {s}
                </button>
              ))}
            </div>
          )}
          {q.trim() && !hits.length && !showAnswer && <div className="empty">Niets gevonden. Druk op Enter om het aan de AI te vragen.</div>}
        </div>
      </div>
    </div>
  );
}
