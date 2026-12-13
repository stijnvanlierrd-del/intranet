import { useState } from 'react';
import { Leerling } from '../lib/types';
import { Modal } from './ui';

function schud<T>(xs: T[]): T[] {
  const ys = [...xs];
  for (let i = ys.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [ys[i], ys[j]] = [ys[j], ys[i]];
  }
  return ys;
}

function vraagVan(pool: Leerling[], wie: Leerling): Leerling[] {
  return schud([wie, ...schud(pool.filter((x) => x.id !== wie.id)).slice(0, 3)]);
}

export default function WieIsWie({ rows, onClose }: { rows: Leerling[]; onClose: () => void }) {
  const metFoto = rows.filter((l) => l.photo);
  const pool = metFoto.length >= 4 ? metFoto : rows;
  const [volgorde, setVolgorde] = useState(() => schud(pool));
  const [i, setI] = useState(0);
  const [opties, setOpties] = useState(() => (volgorde[0] ? vraagVan(pool, volgorde[0]) : []));
  const [gekozen, setGekozen] = useState<string | null>(null);
  const [goed, setGoed] = useState(0);

  if (pool.length < 2) {
    return <Modal title="Wie is wie?" onClose={onClose}><p>Er zijn minstens twee leerlingen nodig om te spelen.</p></Modal>;
  }

  const klaar = i >= volgorde.length;
  const wie = volgorde[i];
  const opnieuw = () => {
    const v = schud(pool);
    setVolgorde(v);
    setI(0);
    setOpties(vraagVan(pool, v[0]));
    setGekozen(null);
    setGoed(0);
  };
  const volgende = () => {
    const n = i + 1;
    setI(n);
    setGekozen(null);
    if (n < volgorde.length) setOpties(vraagVan(pool, volgorde[n]));
  };

  return (
    <Modal title="Wie is wie?" onClose={onClose} foot={klaar ? <>
      <button className="btn ghost" onClick={onClose}>Sluiten</button>
      <button className="btn primary" onClick={opnieuw}>Opnieuw spelen</button>
    </> : <>
      <span className="muted" style={{ marginRight: 'auto' }}>{i + 1} van {volgorde.length} · {goed} goed</span>
      <button className="btn primary" disabled={!gekozen} onClick={volgende}>{i === volgorde.length - 1 ? 'Uitslag' : 'Volgende'}</button>
    </>}>
      {klaar ? (
        <div className="wiw-uitslag">
          <b>{goed} van de {volgorde.length}</b>
          <p>{goed === volgorde.length ? 'Alles goed, je kent iedereen!' : goed >= volgorde.length * 0.7 ? 'Bijna iedereen herkend.' : 'Speel nog een keer om de namen te oefenen.'}</p>
        </div>
      ) : (
        <>
          {metFoto.length < 4 && <p className="muted">Er zijn te weinig pasfoto's, daarom zie je de initialen en de groep. Voeg pasfoto's toe via Leerlingen voor het echte spel.</p>}
          <div className="wiw-foto">
            {pool === metFoto && wie.photo ? <img src={wie.photo} alt="Wie is dit?" /> : <span>{wie.name.split(/\s+/).map((x) => x[0]).join('').slice(0, 3).toUpperCase()}<small>{wie.group ?? ''}</small></span>}
          </div>
          <div className="wiw-opties" role="group" aria-label="Kies de naam">
            {opties.map((l) => {
              const staat = !gekozen ? '' : l.id === wie.id ? 'goed' : l.id === gekozen ? 'fout' : '';
              return (
                <button key={l.id} className={`btn ${staat}`} disabled={!!gekozen} onClick={() => { setGekozen(l.id); if (l.id === wie.id) setGoed(goed + 1); }}>
                  {l.name}
                </button>
              );
            })}
          </div>
          <p aria-live="polite" className="wiw-melding">{gekozen ? (gekozen === wie.id ? 'Goed!' : `Helaas, dit is ${wie.name}.`) : ' '}</p>
        </>
      )}
    </Modal>
  );
}
