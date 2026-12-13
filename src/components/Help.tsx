import { useEffect, useState } from 'react';
import { Modal } from './ui';

const VRAGEN: [string, string][] = [
  ['Hoe verantwoord ik een les?', 'Open de les in de agenda of kies Verantwoorden in het menu. Registreer afwijkingen zoals absent of te laat en klik op Verantwoorden. Wie geen registratie heeft, wordt present gemeld.'],
  ['Hoe voer ik cijfers in?', 'Kies Cijfers › Invoer groep/vak, kies de groep en het vak en maak met kolom › Nieuwe kolom een toetskolom. Typ de cijfers in de cellen; met Enter ga je naar de volgende leerling. Shift+H markeert inhalen, Shift+V een vrijstelling en Shift+2 een cijfer dat niet meetelt.'],
  ['Wat is het verschil tussen Toetsinvoer en Invoer groep/vak?', 'Bij Toetsinvoer werk je per toets en publiceer je de uitslagen in één keer naar een cijferkolom. Bij Invoer groep/vak zie je alle kolommen en het gemiddelde van een groep.'],
  ['Hoe stuur ik een bericht aan ouders?', 'Kies Berichten › Nieuw bericht en typ de naam van de leerling. Ouders en verzorgers die bij de leerling zijn vastgelegd, verschijnen in de lijst.'],
  ['Kan ik een verzonden bericht intrekken?', 'Ja, tot 24 uur na verzenden. Open het bericht in Verzonden items en kies Dit bericht intrekken.'],
  ['Wat doet de beperkte modus?', 'In de beperkte modus worden foto’s en persoonlijke details vervaagd, zodat je veilig je scherm kunt delen in de klas. Terugschakelen naar de volledige modus vraagt om een bevestiging.'],
];

const NIEUW: [string, string][] = [
  ['Vandaag', 'Een startscherm met je lessen van vandaag en morgen, mededelingen, logboekformulieren en notificaties.'],
  ['Cijfers', 'Toetsinvoer, invoer per groep en vak en een cijferoverzicht, met export naar CSV en Excel.'],
  ['ELO Bronnen', 'Mappen, bestanden en links in je eigen bibliotheek, met prullenbak.'],
  ['Activiteiten', 'Activiteiten met onderdelen waarvoor leerlingen worden ingeschreven.'],
  ['Detailkaarten', 'Verzuimoverzicht met grafiek, OPP, opleiding, resultaten en portfolio per leerling.'],
];

const TOUR: [string, string][] = [
  ['Het menu', 'Links staat het hoofdmenu met Vandaag, Leerlingen, Agenda, Verantwoorden, Cijfers en meer. Met Inklappen maak je meer ruimte.'],
  ['De balk links', 'Hier vind je zoeken, berichten, help, de beperkte modus en je eigen gegevens.'],
  ['Het zijpaneel', 'Veel schermen hebben rechts een zijpaneel met de tabbladen weergave en details. Klap het in met de dubbele pijl.'],
  ['Opslaan', 'Alles wordt automatisch opgeslagen. Het wolkje links onderin laat zien of het gelukt is.'],
];

export function HelpMenu({ onClose }: { onClose: () => void }) {
  const [scherm, setScherm] = useState<'faq' | 'nieuw' | 'tour' | null>(null);
  const [stap, setStap] = useState(0);
  useEffect(() => {
    const k = (e: KeyboardEvent) => e.key === 'Escape' && !scherm && onClose();
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  }, [onClose, scherm]);
  if (scherm === 'faq') return <Modal title="Veelgestelde vragen" onClose={onClose}><div className="hp-faq">{VRAGEN.map(([v, a]) => <details key={v}><summary>{v}</summary><p>{a}</p></details>)}</div></Modal>;
  if (scherm === 'nieuw') return <Modal title="Nieuw in Intranet" onClose={onClose}><div className="hp-faq">{NIEUW.map(([v, a]) => <p key={v}><b>{v}</b><br />{a}</p>)}</div></Modal>;
  if (scherm === 'tour') {
    const [t, tekst] = TOUR[stap];
    return (
      <Modal title={`${t} (${stap + 1}/${TOUR.length})`} onClose={onClose} foot={<>
        {stap > 0 && <button className="btn ghost" onClick={() => setStap(stap - 1)}>Vorige</button>}
        {stap < TOUR.length - 1 ? <button className="btn primary" onClick={() => setStap(stap + 1)}>Volgende</button> : <button className="btn primary" onClick={onClose}>Klaar</button>}
      </>}><p>{tekst}</p></Modal>
    );
  }
  return (
    <>
      <div className="drawer-scrim" style={{ display: 'block', opacity: 0, zIndex: 59 }} onClick={onClose} />
      <div className="hp-menu" role="menu">
        <button role="menuitem" onClick={() => setScherm('faq')}>Veelgestelde vragen</button>
        <button role="menuitem" onClick={() => setScherm('nieuw')}>Nieuw in Intranet</button>
        <button role="menuitem" onClick={() => setScherm('tour')}>Tour opnieuw bekijken</button>
      </div>
    </>
  );
}
