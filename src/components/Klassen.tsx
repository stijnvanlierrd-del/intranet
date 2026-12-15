import { Check, Copy } from 'lucide-react';
import { Occ } from '../lib/agenda';
import { alleKlassen, koppelVolgende, leerlingenVan, sorteer, volgende } from '../lib/registraties';
import { toast, update, useData } from '../lib/store';

export function KlasKiezer({ value, onChange }: { value: string[]; onChange: (k: string[]) => void }) {
  const d = useData();
  const klassen = [...new Set([...alleKlassen(d), ...value])];
  if (!klassen.length) return <span className="muted small">Er zijn nog geen klassen. Vul bij Leerlingen eerst een groep in.</span>;
  return (
    <div className="row" style={{ gap: 6 }}>
      {klassen.map((k) => {
        const on = value.includes(k);
        return (
          <button type="button" key={k} className={`klas-keuze ${on ? 'on' : ''}`} aria-pressed={on} onClick={() => onChange(on ? value.filter((x) => x !== k) : [...value, k])}>
            {on && <Check size={13} />}{k} · {leerlingenVan(d, [k]).length}
          </button>
        );
      })}
    </div>
  );
}

export function KlasLeerlingen({ klassen }: { klassen?: string[] }) {
  const d = useData();
  if (!klassen?.length) return <p className="muted small" style={{ margin: 0 }}>Geen klas gekoppeld: alle leerlingen horen bij deze afspraak.</p>;
  const ls = sorteer(leerlingenVan(d, klassen), 'achternaam');
  return <p className="small" style={{ margin: 0 }}><b>{ls.length} {ls.length === 1 ? 'leerling' : 'leerlingen'}</b>{ls.length ? `: ${ls.map((l) => l.name).join('; ')}` : ''}</p>;
}

/** Klassen van een bestaande afspraak; wijzigingen worden meteen opgeslagen. */
export function AfspraakKlassen({ o, onWijzig }: { o: Occ; onWijzig?: () => void }) {
  const d = useData();
  const klassen = o.appt.klassen ?? [];
  const anders = volgende(d, o).filter((a) => [...(a.klassen ?? [])].sort().join('|') !== [...klassen].sort().join('|')).length;
  return (
    <div className="stack" style={{ gap: 10 }}>
      <KlasKiezer
        value={klassen}
        onChange={(k) => {
          update((dd) => {
            const a = dd.appointments.find((x) => x.id === o.appt.id);
            if (a) a.klassen = k.length ? k : undefined;
          });
          onWijzig?.();
        }}
      />
      <KlasLeerlingen klassen={klassen} />
      {anders > 0 && (
        <button type="button" className="btn sm" style={{ alignSelf: 'flex-start', height: 'auto', minHeight: 30, whiteSpace: 'normal', textAlign: 'left' }} onClick={() => { update((dd) => koppelVolgende(dd, o, klassen)); toast(`Ook aangepast bij ${anders} volgende ${anders === 1 ? 'afspraak' : 'afspraken'}`); }}>
          <Copy size={14} /> Ook voor {anders} volgende keer {o.appt.title}
        </button>
      )}
    </div>
  );
}
