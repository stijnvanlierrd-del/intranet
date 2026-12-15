import { useState } from 'react';
import { ChevronLeft, ChevronRight, ChevronUp, Clock, MapPin, Maximize2, Minimize2, User, Users } from 'lucide-react';
import { Empty, go, PageHead } from '../components/ui';
import { itemsFor, Occ, occurrences } from '../lib/agenda';
import LessonItems from '../components/LessonItems';
import { AfspraakKlassen } from '../components/Klassen';
import { addDays, DAYS_LONG, DAYS_SHORT, fmtLong, MONTHS, parseIso, shortTime, today, weekday } from '../lib/dates';
import { toast, update, useData } from '../lib/store';
import '../cijfers.css';

type Tab = 'rooster' | 'details' | 'notities';

function initials(s: string): string {
  const w = s.trim().split(/\s+/);
  if (w.length === 1) return w[0].slice(0, 2);
  return w.map((x) => x[0]).join('').slice(0, 4);
}

export default function LesDetails({ occKey }: { occKey: string }) {
  const d = useData();
  const date = occKey.split('@')[1] ?? today();
  const o = occurrences(d, date, date).find((x) => x.key === occKey);
  const [tab, setTab] = useState<Tab>('rooster');
  const [hwOpen, setHwOpen] = useState(true);
  const [wide, setWide] = useState(false);
  const [note, setNote] = useState(() => d.lessonNotes?.[occKey] ?? '');

  if (!o) {
    return (
      <>
        <PageHead title="Les details" crumb="Les details" parent={{ label: 'Agenda', href: '#/agenda' }} />
        <Empty text="Deze les bestaat niet (meer)." action="Naar de agenda" onAction={() => go('agenda')} />
      </>
    );
  }

  const subject = o.appt.subject ?? o.appt.title;
  const persons = o.appt.personIds.map((id) => d.persons.find((p) => p.id === id)).filter((p) => p !== undefined);
  const tasks = itemsFor(d, o.key);
  const dayLessons = occurrences(d, o.date, o.date).filter((x) => x.appt.isLesson).sort((a, b) => (a.start < b.start ? -1 : 1));
  const title = [initials(subject), persons[0] ? initials(persons[0].name).toLowerCase() : '', o.cal?.name ?? ''].filter(Boolean).join(' – ');
  const dt = parseIso(o.date);
  const dayTitle = `${DAYS_SHORT[weekday(o.date)].toLowerCase()} ${dt.getDate()} ${MONTHS[dt.getMonth()].slice(0, 3)}.`;

  const otherLesson = (dir: number) => {
    for (let i = 1; i <= 60; i++) {
      const day = addDays(o.date, dir * i);
      const hit = occurrences(d, day, day).find((x) => x.appt.isLesson && (x.appt.subject ?? x.appt.title) === subject);
      if (hit) return go(`agenda/les/${encodeURIComponent(hit.key)}`);
    }
    toast(`Geen andere les ${subject} gevonden binnen twee maanden.`, 'info');
  };

  const openTasks = tasks.filter((x) => !x.done);
  const finish = () => {
    update((dd) => {
      dd.items.forEach((s) => {
        if (s.occKey === o.key) s.done = true;
      });
    });
    toast('Alles voor dit uur afgevinkt.');
  };

  const saveNote = () => {
    update((dd) => {
      dd.lessonNotes = { ...(dd.lessonNotes ?? {}), [occKey]: note };
    });
    toast('Aantekening opgeslagen.');
  };

  const lessonRow = (x: Occ) => (
    <div className="lesson-row" key={x.key}>
      <div className="lesson-num">{x.lesLabel ?? ''}</div>
      <button className={`lesson ${x.key === o.key ? 'current' : ''} ${x.cancelled ? 'cancelled' : ''}`} onClick={() => go(`agenda/les/${encodeURIComponent(x.key)}`)}>
        <div className="t">{x.appt.title}</div>
        <div className="m">
          {shortTime(x.start)} - {shortTime(x.end)}
          {x.appt.location ? ` • ${x.appt.location}` : ''}
        </div>
      </button>
    </div>
  );

  return (
    <>
      <PageHead
        title={title || subject}
        crumb="Les details"
        parent={{ label: 'Agenda', href: '#/agenda' }}
        actions={
          <button className="btn outline" onClick={finish} disabled={!openTasks.length}>
            Alles afvinken
          </button>
        }
      />
      <div className={`cf-wrap les-wrap ${wide ? 'wide' : ''}`}>
        <div className="les-main">
          <section className="les-box">
            <header>
              <span>Huiswerk, toetsen en info</span>
              <button onClick={() => setWide(!wide)} aria-label={wide ? 'Kleiner' : 'Groter'} title={wide ? 'Kleiner' : 'Groter'}>
                {wide ? <Minimize2 size={20} /> : <Maximize2 size={20} />}
              </button>
              <button onClick={() => setHwOpen(!hwOpen)} aria-label={hwOpen ? 'Inklappen' : 'Uitklappen'} className={hwOpen ? '' : 'closed'}>
                <ChevronUp size={24} />
              </button>
            </header>
            {hwOpen && (
              <>
                <div className="les-meta">
                  <div>
                    <b>Datum</b>
                    {fmtLong(o.date)}
                  </div>
                  <div>
                    <b>Lestijd</b>
                    {shortTime(o.start)} - {shortTime(o.end)}
                  </div>
                </div>
                <div style={{ padding: '8px 16px 16px' }}>
                  <LessonItems occ={o} />
                </div>
              </>
            )}
          </section>
          <section className="les-box">
            <header>
              <span className={o.appt.note ? '' : 'tile-title-empty'}>Informatie</span>
            </header>
            {o.appt.note && <div className="les-text">{o.appt.note}</div>}
          </section>
          <section className="les-box">
            <header><span>Klassen</span></header>
            <div style={{ padding: 16 }}><AfspraakKlassen o={o} /></div>
          </section>
          {o.appt.isLesson && !o.cancelled && (
            <section className="les-box">
              <header>
                <span>Verantwoorden</span>
              </header>
              <div style={{ padding: 16 }}>
                <p style={{ marginTop: 0 }}>{d.verantwoordingen[o.key] ? `Deze les is verantwoord. Jouw status: ${d.verantwoordingen[o.key].status}.` : 'Deze les is nog niet verantwoord.'}</p>
                <button className="btn primary" onClick={() => go(`agenda/verantwoorden/${encodeURIComponent(o.key)}`)}>Verantwoorden</button>
              </div>
            </section>
          )}
        </div>
        <aside className="cf-panel">
          <div className="cf-tabs" role="tablist">
            <button role="tab" className={tab === 'rooster' ? 'on' : ''} onClick={() => setTab('rooster')}>Lesrooster</button>
            <button role="tab" className={tab === 'details' ? 'on' : ''} onClick={() => setTab('details')}>Details</button>
            <button role="tab" className={tab === 'notities' ? 'on' : ''} onClick={() => setTab('notities')}>Aantekeningen</button>
          </div>
          {tab === 'rooster' && (
            <>
              <div className="les-side-box">
                <h3>{subject}</h3>
                <div className="les-nav">
                  <button onClick={() => otherLesson(-1)} aria-label="Vorige les">
                    <ChevronLeft size={22} />
                  </button>
                  <span>Bekijk andere lesuren</span>
                  <button onClick={() => otherLesson(1)} aria-label="Volgende les">
                    <ChevronRight size={22} />
                  </button>
                </div>
              </div>
              <div className="les-side-box list">
                <h3>Lessen van {dayTitle}</h3>
                <div className="les-day">{dayLessons.length ? dayLessons.map(lessonRow) : <div className="cf-empty">Geen lessen</div>}</div>
              </div>
            </>
          )}
          {tab === 'details' && (
            <div className="les-side-box">
              <div className="pop-row"><Clock size={18} /> {DAYS_LONG[weekday(o.date)]} {dt.getDate()} {MONTHS[dt.getMonth()]} • {shortTime(o.start)} - {shortTime(o.end)}</div>
              {o.appt.location && <div className="pop-row"><MapPin size={18} /> {o.appt.location}</div>}
              {persons.map((p) => (
                <div key={p.id} className="pop-row"><User size={18} /> {p.name}</div>
              ))}
              {o.cal && <div className="pop-row"><Users size={18} /> {o.cal.name}</div>}
              {o.cancelled && <div className="pop-alert">Deze les vervalt</div>}
            </div>
          )}
          {tab === 'notities' && (
            <div className="les-side-box">
              <label className="cf-lbl" htmlFor="les-note">Aantekening bij deze les</label>
              <textarea id="les-note" className="cf-input les-note" value={note} onChange={(e) => setNote(e.target.value)} placeholder="Wat wil je onthouden van deze les?" />
              <div className="cf-actions">
                <button className="btn primary sm" onClick={saveNote}>Opslaan</button>
              </div>
            </div>
          )}
        </aside>
      </div>
    </>
  );
}
