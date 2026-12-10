import { useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { itemsFor, KIND_ORDER, Occ } from '../lib/agenda';
import { uid } from '../lib/dates';
import { toast, update, useData } from '../lib/store';
import { ITEM_KINDS, ITEM_LABEL, ItemKind, LessonItem } from '../lib/types';

export function sortItems(xs: LessonItem[]): LessonItem[] {
  return [...xs].sort((a, b) => KIND_ORDER.indexOf(a.kind) - KIND_ORDER.indexOf(b.kind));
}

export function KindPill({ kind }: { kind: ItemKind }) {
  return <span className={`item-pill k-${kind}`}>{ITEM_LABEL[kind]}</span>;
}

export default function LessonItems({ occ, compact, kinds = ITEM_KINDS }: { occ: Occ; compact?: boolean; kinds?: ItemKind[] }) {
  const d = useData();
  const items = sortItems(itemsFor(d, occ.key)).filter((x) => kinds.includes(x.kind));
  const [kind, setKind] = useState<ItemKind>(kinds[0]);
  const [title, setTitle] = useState('');
  const subject = occ.appt.subject ?? occ.appt.title;

  const add = () => {
    const t = title.trim();
    if (!t) return toast('Schrijf eerst wat er moet gebeuren.', 'fout');
    update((dd) => {
      dd.items.push({ id: uid(), occKey: occ.key, date: occ.date, subject, kind, title: t, done: false });
    });
    setTitle('');
    toast(`${ITEM_LABEL[kind]} toegevoegd aan ${occ.lesLabel ? `het ${occ.lesLabel}e uur` : 'deze les'}`);
  };

  return (
    <div className={`les-items ${compact ? 'compact' : ''}`}>
      {items.length ? (
        <ul className="les-item-list">
          {items.map((x) => (
            <li key={x.id} className={x.done ? 'done' : ''}>
              <label className="check">
                <input
                  type="checkbox"
                  checked={x.done}
                  onChange={() =>
                    update((dd) => {
                      const y = dd.items.find((z) => z.id === x.id);
                      if (y) y.done = !y.done;
                    })
                  }
                />
                <KindPill kind={x.kind} />
                <span className="les-item-title">{x.title}</span>
              </label>
              <button
                type="button"
                className="btn sm icon ghost danger"
                aria-label="Verwijderen"
                onClick={() =>
                  update((dd) => {
                    dd.items = dd.items.filter((z) => z.id !== x.id);
                  })
                }
              >
                <Trash2 size={14} />
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <p className="muted small les-items-empty">Nog niets bij deze les. Wat je hier toevoegt, hoort alleen bij dit lesuur.</p>
      )}
      <div className="les-item-add">
        <select className="select" value={kind} onChange={(e) => setKind(e.target.value as ItemKind)} aria-label="Soort">
          {kinds.map((k) => (
            <option key={k} value={k}>
              {ITEM_LABEL[k]}
            </option>
          ))}
        </select>
        <input
          className="input"
          placeholder={kind === 'huiswerk' ? 'Bijv. opgaven 4.1 t/m 4.8 maken' : kind === 'informatie' ? 'Bijv. boek meenemen' : 'Bijv. hoofdstuk 3'}
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              add();
            }
          }}
        />
        <button type="button" className="btn primary" onClick={add}>
          <Plus size={15} /> Toevoegen
        </button>
      </div>
    </div>
  );
}
