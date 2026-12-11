import { useState } from 'react';
import { CalendarDays, ClipboardList } from 'lucide-react';
import { occurrences } from '../lib/agenda';
import { addDays, fmtShort, today } from '../lib/dates';
import { leerlingen } from '../lib/registraties';
import { useData } from '../lib/store';
import { Foto } from './Presentie';
import { Modal } from './ui';

export default function Zoeken({ onClose }: { onClose: () => void }) {
  const d = useData();
  const [zoek, setZoek] = useState('');
  const q = zoek.trim().toLowerCase();
  const mensen = q ? leerlingen(d).filter((l) => `${l.name} ${l.group ?? ''} ${l.nr ?? ''}`.toLowerCase().includes(q)).slice(0, 8) : [];
  const lessen = q ? occurrences(d, today(), addDays(today(), 14)).filter((o) => o.appt.isLesson && o.appt.title.toLowerCase().includes(q)).slice(0, 6) : [];
  const opdrachten = q ? d.opdrachten.filter((o) => `${o.name} ${o.subject}`.toLowerCase().includes(q)).slice(0, 6) : [];
  return (
    <Modal title="Zoeken" onClose={onClose}>
      <input className="input" type="search" autoFocus aria-label="Zoeken" placeholder="Leerling, les of opdracht" value={zoek} onChange={(e) => setZoek(e.target.value)} />
      <ul className="zk-lijst" onClick={(e) => (e.target as HTMLElement).closest('a') && onClose()}>
        {mensen.map((l) => <li key={l.id}><a href={`#/leerlingen/${l.id}`}><Foto name={l.name} photo={l.photo} /> {l.name} <small>{l.group}</small></a></li>)}
        {lessen.map((o) => <li key={o.key}><a href={`#/agenda/les/${encodeURIComponent(o.key)}`}><CalendarDays size={18} /> {o.appt.title} <small>{fmtShort(o.date)}, {o.start}</small></a></li>)}
        {opdrachten.map((o) => <li key={o.id}><a href="#/elo/opdrachten"><ClipboardList size={18} /> {o.name} <small>{o.subject}</small></a></li>)}
      </ul>
      {q && !mensen.length && !lessen.length && !opdrachten.length && <p className="muted">Niets gevonden.</p>}
    </Modal>
  );
}
