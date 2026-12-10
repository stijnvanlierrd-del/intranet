import { useState } from 'react';
import { Ban, CalendarX2, Link2, RefreshCw, Undo2, Unlink } from 'lucide-react';
import { cancelRange } from '../lib/agenda';
import { addDays, fmtLong, today } from '../lib/dates';
import { fetchIcs, mergeRooster, roosterFromIcs } from '../lib/ics';
import { getData, toast, update, useData } from '../lib/store';
import { Card, Field, Modal } from './ui';

const SIX_HOURS = 6 * 60 * 60 * 1000;

export async function syncRooster(url?: string, quiet = false): Promise<boolean> {
  const d = getData();
  const link = (url ?? d?.calendars.find((c) => c.id === 'rooster')?.url ?? '').trim();
  if (!link) return false;
  try {
    const fresh = roosterFromIcs(await fetchIcs(link));
    update((dd) => {
      let cal = dd.calendars.find((c) => c.id === 'rooster');
      if (!cal) {
        cal = { id: 'rooster', name: 'Rooster', color: '#3a86ee', visible: true, kind: 'rooster' };
        dd.calendars.unshift(cal);
      }
      if (cal.url !== link) cal.since = today();
      cal.url = link;
      cal.lastSync = new Date().toISOString();
      const t = today();
      const used = new Set<string>([...dd.items.map((x) => x.occKey), ...Object.keys(dd.verantwoordingen), ...Object.keys(dd.concepten), ...Object.keys(dd.lessonNotes)].map((k) => k.split('@')[0]));
      dd.appointments = [...dd.appointments.filter((a) => a.calendarId !== 'rooster'), ...mergeRooster(dd.appointments, fresh, (a) => a.date < t || used.has(a.id))];
    });
    if (!quiet) toast(`Rooster bijgewerkt: ${fresh.length} lessen`);
    return true;
  } catch (e) {
    if (!quiet) toast(e instanceof Error ? e.message : 'Het rooster kon niet worden opgehaald.', 'fout');
    return false;
  }
}

export function syncRoosterIfStale(): void {
  const cal = getData()?.calendars.find((c) => c.id === 'rooster');
  if (!cal?.url) return;
  if (cal.lastSync && Date.now() - new Date(cal.lastSync).getTime() < SIX_HOURS) return;
  void syncRooster(undefined, true);
}

export function RoosterKoppelen() {
  const d = useData();
  const cal = d.calendars.find((c) => c.id === 'rooster');
  const [url, setUrl] = useState(cal?.url ?? '');
  const [busy, setBusy] = useState(false);
  const count = d.appointments.filter((a) => a.calendarId === 'rooster').length;

  const link = async () => {
    setBusy(true);
    await syncRooster(url);
    setBusy(false);
  };

  const unlink = () => {
    update((dd) => {
      dd.appointments = dd.appointments.filter((a) => a.calendarId !== 'rooster');
      const c = dd.calendars.find((x) => x.id === 'rooster');
      if (c) {
        c.url = undefined;
        c.lastSync = undefined;
        c.since = undefined;
      }
    });
    setUrl('');
    toast('Rooster ontkoppeld', 'info');
  };

  return (
    <Card
      title="Rooster"
      sub="Plak de ics-link (iCal) van je rooster, bijvoorbeeld uit Magister of Zermelo. Het vaste voorbeeldrooster is weg; alleen je eigen rooster staat in de agenda."
      className="span2"
    >
      <Field label="Ics-link (https:// of webcal://)">
        <input className="input" value={url} onChange={(e) => setUrl(e.target.value)} placeholder="webcal://…/rooster.ics" spellCheck={false} />
      </Field>
      <div className="row" style={{ marginTop: 12, justifyContent: 'space-between' }}>
        <span className="small muted">
          {cal?.url
            ? `${count} lessen gekoppeld${cal.lastSync ? ` · bijgewerkt ${new Date(cal.lastSync).toLocaleString('nl-NL', { hour12: false, dateStyle: 'short', timeStyle: 'short' })}` : ''}`
            : 'Nog geen rooster gekoppeld.'}
        </span>
        <div className="row">
          {cal?.url && (
            <button className="btn ghost danger" onClick={unlink}>
              <Unlink size={15} /> Ontkoppelen
            </button>
          )}
          {cal?.url && url.trim() === cal.url && (
            <button className="btn" disabled={busy} onClick={() => void link()}>
              <RefreshCw size={15} /> Bijwerken
            </button>
          )}
          {url.trim() !== (cal?.url ?? '') && (
            <button className="btn primary" disabled={busy || !url.trim()} onClick={() => void link()}>
              <Link2 size={15} /> {busy ? 'Koppelen…' : 'Rooster koppelen'}
            </button>
          )}
        </div>
      </div>
      <p className="small muted" style={{ marginTop: 10 }}>
        Het rooster wordt automatisch bijgewerkt als je de site opent. Lessen die je zelf laat vervallen en je verantwoordingen blijven bewaard.
      </p>
    </Card>
  );
}

export function VervallenModal({ onClose, from: initial }: { onClose: () => void; from?: string }) {
  const [from, setFrom] = useState(initial ?? today());
  const [to, setTo] = useState(initial ?? today());
  const [all, setAll] = useState(false);
  const run = (on: boolean) => {
    if (to < from) return toast('De einddatum ligt voor de begindatum.', 'fout');
    let n = 0;
    update((dd) => {
      n = cancelRange(dd, from, to, on, !all);
    });
    toast(n ? `${n} ${n === 1 ? 'les' : 'lessen'} ${on ? 'laten vervallen' : 'gaan weer door'}` : 'Geen lessen gevonden in deze periode.', n ? 'ok' : 'info');
    if (n) onClose();
  };
  return (
    <Modal
      title="Rooster laten vervallen"
      onClose={onClose}
      foot={
        <>
          <button className="btn" onClick={() => run(false)}>
            <Undo2 size={16} /> Gaat weer door
          </button>
          <button className="btn primary" onClick={() => run(true)}>
            <Ban size={16} /> Laten vervallen
          </button>
        </>
      }
    >
      <p className="small muted" style={{ marginTop: 0 }}>
        <CalendarX2 size={14} /> Bijvoorbeeld bij een studiedag, excursie, toetsweek of als je ziek bent. Vervallen lessen hoef je niet te verantwoorden.
      </p>
      <div className="grid2">
        <Field label="Van">
          <input className="input" type="date" value={from} onChange={(e) => { setFrom(e.target.value); if (e.target.value > to) setTo(e.target.value); }} />
        </Field>
        <Field label="Tot en met">
          <input className="input" type="date" value={to} min={from} onChange={(e) => setTo(e.target.value)} />
        </Field>
      </div>
      <div className="row" style={{ gap: 8 }}>
        <button type="button" className="btn sm ghost" onClick={() => { setFrom(today()); setTo(today()); }}>Vandaag</button>
        <button type="button" className="btn sm ghost" onClick={() => { setFrom(addDays(today(), 1)); setTo(addDays(today(), 1)); }}>Morgen</button>
        <button type="button" className="btn sm ghost" onClick={() => { setFrom(today()); setTo(addDays(today(), 6)); }}>Komende week</button>
      </div>
      <label className="check">
        <input type="checkbox" checked={all} onChange={(e) => setAll(e.target.checked)} /> Ook andere afspraken laten vervallen (niet alleen lessen)
      </label>
      <p className="small muted">{from === to ? fmtLong(from) : `${fmtLong(from)} t/m ${fmtLong(to)}`}</p>
    </Modal>
  );
}
