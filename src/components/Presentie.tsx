import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { Camera, Check, Images, List, TriangleAlert, UserPlus, X } from 'lucide-react';
import { uid } from '../lib/dates';
import { toast, update, useData } from '../lib/store';
import { PresenceStatus, VaultData } from '../lib/types';
import { Modal } from './ui';

export const STATUSES: PresenceStatus[] = ['aanwezig', 'te laat', 'absent', 'uitgestuurd'];
export const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/** Vult klasgenoten zonder eigen status aan met 'aanwezig'. */
export function alleLeden(d: VaultData, leden: Record<string, PresenceStatus> = {}): Record<string, PresenceStatus> {
  return Object.fromEntries(d.persons.filter((p) => p.role === 'klasgenoot').map((p) => [p.id, leden[p.id] ?? 'aanwezig']));
}

async function pasfoto(file: File): Promise<string> {
  const img = await createImageBitmap(file);
  const side = Math.min(img.width, img.height);
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 200;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Geen canvas');
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, 200, 200);
  ctx.drawImage(img, (img.width - side) / 2, (img.height - side) / 2, side, side, 0, 0, 200, 200);
  return canvas.toDataURL('image/jpeg', 0.8);
}

function Foto({ name, photo }: { name: string; photo?: string }) {
  const initials = name.trim().split(/\s+/).filter(Boolean).map((x) => x[0]);
  return (
    <span className="pres-foto">
      {photo ? <img src={photo} alt={`Foto van ${name}`} /> : <span aria-hidden="true">{`${initials[0] ?? '?'}${initials.length > 1 ? initials[initials.length - 1] : ''}`.toUpperCase()}</span>}
    </span>
  );
}

export function PresentieOverzicht({ eigen, leden, onEigen, onLeden }: {
  eigen: PresenceStatus;
  leden: Record<string, PresenceStatus>;
  onEigen: (s: PresenceStatus) => void;
  onLeden: (l: Record<string, PresenceStatus>) => void;
}) {
  const d = useData();
  const [name, setName] = useState('');
  const view = d.settings.presentieView ?? 'lijst';
  const rows = [
    { id: '', name: d.settings.name || 'Ik', photo: d.settings.photo },
    ...d.persons.filter((p) => p.role === 'klasgenoot'),
  ].sort((a, b) => a.name.localeCompare(b.name, 'nl'));

  const setPhoto = (id: string, photo?: string) =>
    update((dd) => {
      if (!id) dd.settings.photo = photo;
      else {
        const p = dd.persons.find((x) => x.id === id);
        if (p) p.photo = photo;
      }
    });

  const add = () => {
    if (!name.trim()) return toast('Vul een naam in.', 'fout');
    update((dd) => {
      dd.persons.push({ id: uid(), name: name.trim(), role: 'klasgenoot' });
    });
    setName('');
  };

  return (
    <div className="pres">
      <div className="pres-head">
        <b>Overzicht op naam ({rows.length})</b>
        <div className="seg" role="group" aria-label="Weergave">
          {(['lijst', 'fotoboek'] as const).map((w) => (
            <button key={w} type="button" className={view === w ? 'on' : ''} aria-pressed={view === w} onClick={() => update((dd) => { dd.settings.presentieView = w; })}>
              {w === 'lijst' ? <List size={15} /> : <Images size={15} />} {cap(w)}
            </button>
          ))}
        </div>
      </div>
      <ul className={view === 'lijst' ? 'pres-lijst' : 'pres-boek'}>
        {rows.map((r) => {
          const status = r.id ? leden[r.id] ?? 'aanwezig' : eigen;
          return (
            <li key={r.id || 'ik'} className={status === 'aanwezig' ? '' : 'afwijkend'}>
              <span className="pres-fotovak">
                <Foto name={r.name} photo={r.photo} />
                {view === 'fotoboek' && (
                  <span className="pres-fotoknoppen">
                    <label title={r.photo ? 'Andere foto kiezen' : 'Foto toevoegen'}>
                      <Camera size={15} />
                      <input
                        type="file"
                        accept="image/*"
                        aria-label={`Foto kiezen voor ${r.name}`}
                        onChange={async (e) => {
                          const input = e.target;
                          const f = input.files?.[0];
                          input.value = '';
                          if (!f) return;
                          try {
                            setPhoto(r.id, await pasfoto(f));
                          } catch {
                            toast('Deze foto kan niet worden gelezen. Kies een JPG of PNG.', 'fout');
                          }
                        }}
                      />
                    </label>
                    {r.photo && (
                      <button type="button" aria-label={`Foto van ${r.name} verwijderen`} onClick={() => setPhoto(r.id)}>
                        <X size={15} />
                      </button>
                    )}
                  </span>
                )}
              </span>
              <span className="pres-naam">{r.name}{!r.id && <span className="muted"> (jij)</span>}</span>
              <select
                className="select"
                aria-label={`Status van ${r.name}`}
                value={status}
                onChange={(e) => {
                  const s = e.target.value as PresenceStatus;
                  if (r.id) onLeden({ ...leden, [r.id]: s });
                  else onEigen(s);
                }}
              >
                {STATUSES.map((s) => <option key={s} value={s}>{cap(s)}</option>)}
              </select>
            </li>
          );
        })}
      </ul>
      <div className="pres-add">
        <input
          className="input"
          placeholder="Naam van klasgenoot"
          aria-label="Naam van klasgenoot"
          value={name}
          onChange={(e) => setName(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              add();
            }
          }}
        />
        <button type="button" className="btn" onClick={add}><UserPlus size={16} /> Toevoegen</button>
      </div>
    </div>
  );
}

export function BevestigVerantwoorden({ wat, onConfirm, onClose }: { wat: string; onConfirm: () => void; onClose: () => void }) {
  useEffect(() => {
    // Capture, zodat Escape niet ook het venster eronder sluit.
    const k = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      e.stopImmediatePropagation();
      onClose();
    };
    window.addEventListener('keydown', k, true);
    return () => window.removeEventListener('keydown', k, true);
  }, [onClose]);
  return createPortal(
    <Modal
      title="Verantwoorden"
      onClose={onClose}
      foot={
        <>
          <button type="button" className="btn" autoFocus onClick={onClose}>Annuleren</button>
          <button type="button" className="btn primary" onClick={() => { onClose(); onConfirm(); }}>
            <Check size={16} /> Ja, verantwoorden
          </button>
        </>
      }
    >
      <div className="pres-bevestig">
        <TriangleAlert size={24} />
        <div>
          <p>Je staat op het punt {wat} te verantwoorden.</p>
          <p><b>Weet je het zeker?</b></p>
        </div>
      </div>
    </Modal>,
    document.body,
  );
}
