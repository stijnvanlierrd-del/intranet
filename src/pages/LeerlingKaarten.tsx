import { useState } from 'react';
import { ChevronLeft, ChevronRight, Plus } from 'lucide-react';
import { download, Field, go, Modal, useRoute } from '../components/ui';
import { gemiddelde, getal, kolommenVan, MINIMUM_VAK, toon, waarde } from '../lib/cijfers';
import { addDays, DAYS_SHORT, fmtDayMonth, fmtShort, isoWeek, MONTHS_SHORT, startOfWeek, today, uid } from '../lib/dates';
import { periode, Periode, schuif } from '../lib/periode';
import { tellingen, Telcode, vanVerantwoording, wijzigLeerling } from '../lib/registraties';
import { toast, update, useData } from '../lib/store';
import { Leerling, LogItem, Opp, VaultData, Verzuimmelding } from '../lib/types';
import { lesBekend, redenVanCode } from '../lib/verzuim';
import { Box, Knoppen, Wijzig } from './Leerlingen';

const opgeslagen = () => toast('Wijzigingen zijn opgeslagen.');

function Tabs({ tabs, actief, basis }: { tabs: [string, string][]; actief: string; basis: string }) {
  return (
    <div className="mk-tabs" role="tablist">
      {tabs.map(([k, label]) => <button key={k} role="tab" aria-selected={actief === k} className={actief === k ? 'on' : ''} onClick={() => go(`${basis}/${k}`)}>{label}</button>)}
    </div>
  );
}

type TekstVeld = 'medisch' | 'huisarts' | 'zorg' | 'vrijeInfo' | 'vooropleiding' | 'stage' | 'kenmerk' | 'aanvullend';

export function TekstVak({ l, veld, title, leeg }: { l: Leerling; veld: TekstVeld; title: string; leeg: string }) {
  const [tekst, setTekst] = useState<string | null>(null);
  return (
    <Box title={title} acties={tekst === null && <Wijzig onWijzig={() => setTekst(l[veld] ?? '')} onVerwijder={l[veld] ? () => { update((dd) => wijzigLeerling(dd, l.id, { [veld]: undefined })); opgeslagen(); } : undefined} />}>
      {tekst === null ? <p className={l[veld] ? 'mk-tekst' : 'mk-leeg'}>{l[veld] || leeg}</p> : (
        <form onSubmit={(e) => { e.preventDefault(); update((dd) => wijzigLeerling(dd, l.id, { [veld]: tekst.trim() || undefined })); setTekst(null); opgeslagen(); }}>
          <textarea className="textarea" rows={6} autoFocus aria-label={title} value={tekst} onChange={(e) => setTekst(e.target.value)} />
          <Knoppen onStop={() => setTekst(null)} />
        </form>
      )}
    </Box>
  );
}

/* ---------- Begeleiding ---------- */

const CATEGORIEEN = ['Gesprek leerling', 'Gesprek ouders', 'Gedrag', 'Leerprestaties', 'Welzijn', 'Overig'];

function Logboek({ l }: { l: Leerling }) {
  const d = useData();
  const [vorm, setVorm] = useState<LogItem | null>(null);
  const items = d.logboek.filter((x) => x.leerlingId === l.id).sort((a, b) => b.datum.localeCompare(a.datum));
  const notities = Object.values(d.verantwoordingen).map((v) => ({ v, tekst: vanVerantwoording(v).notities[l.id] })).filter((x) => x.tekst).sort((a, b) => b.v.date.localeCompare(a.v.date));
  const bestaat = !!vorm && d.logboek.some((x) => x.id === vorm.id);
  return (
    <>
      <Box title="Logboek" acties={<span className="mk-acties"><button onClick={() => setVorm({ id: uid(), leerlingId: l.id, datum: today(), categorie: CATEGORIEEN[0], titel: '', tekst: '', auteur: d.settings.name || 'Ik', gelezen: true })}><Plus size={15} /> Logboekitem</button></span>}>
        {items.length ? (
          <table className="mk-tabel">
            <thead><tr><th>Datum</th><th>Categorie</th><th>Titel</th><th>Auteur</th></tr></thead>
            <tbody>{items.map((x) => (
              <tr key={x.id} style={{ cursor: 'pointer', fontWeight: x.gelezen ? 400 : 700 }} onClick={() => { setVorm(x); if (!x.gelezen) update((dd) => { const y = dd.logboek.find((z) => z.id === x.id); if (y) y.gelezen = true; }); }}>
                <td>{fmtShort(x.datum)}</td><td>{x.categorie}</td><td>{x.titel}</td><td>{x.auteur}</td>
              </tr>
            ))}</tbody>
          </table>
        ) : <p className="mk-leeg">Er zijn nog geen logboekitems.</p>}
      </Box>
      <Box title="Lesnotities (LVS)">
        {notities.length ? <dl>{notities.map(({ v, tekst }) => <div key={v.key}><dt>{v.subject}, {fmtDayMonth(v.date)}</dt><dd>{tekst}</dd></div>)}</dl> : <p className="mk-leeg">Er zijn geen lesnotities.</p>}
      </Box>
      {vorm && (
        <Modal title={bestaat ? vorm.titel || 'Logboekitem' : 'Nieuw logboekitem'} onClose={() => setVorm(null)} foot={<>
          {bestaat && <button className="btn danger" style={{ marginRight: 'auto' }} onClick={() => { update((dd) => { dd.logboek = dd.logboek.filter((x) => x.id !== vorm.id); }); setVorm(null); }}>Verwijderen</button>}
          <button className="btn ghost" onClick={() => setVorm(null)}>Annuleren</button>
          <button className="btn primary" onClick={() => {
            if (!vorm.titel.trim()) return toast('Geef het logboekitem een titel.', 'fout');
            update((dd) => { dd.logboek = [...dd.logboek.filter((x) => x.id !== vorm.id), vorm]; });
            setVorm(null);
            opgeslagen();
          }}>Opslaan</button>
        </>}>
          <Field label="Datum"><input className="input" type="date" value={vorm.datum} onChange={(e) => setVorm({ ...vorm, datum: e.target.value })} /></Field>
          <Field label="Categorie"><select className="select" value={vorm.categorie} onChange={(e) => setVorm({ ...vorm, categorie: e.target.value })}>{CATEGORIEEN.map((c) => <option key={c}>{c}</option>)}</select></Field>
          <Field label="Titel"><input className="input" value={vorm.titel} onChange={(e) => setVorm({ ...vorm, titel: e.target.value })} /></Field>
          <Field label="Tekst"><textarea className="textarea" rows={6} value={vorm.tekst} onChange={(e) => setVorm({ ...vorm, tekst: e.target.value })} /></Field>
        </Modal>
      )}
    </>
  );
}

const SOORTEN: [Telcode, string][] = [['AB', 'Absent'], ['UI', 'Uitgestuurd'], ['TL', 'Te laat'], ['ZK', 'Ziek'], ['VR', 'Vrijstelling'], ['HV', 'Huiswerk vergeten'], ['MV', 'Materiaal vergeten'], ['MK', 'Mobiel in de klas']];

function registratiesVan(d: VaultData, id: string, van: string, tot: string) {
  return [
    ...Object.values(d.verantwoordingen).filter((v) => v.date >= van && v.date <= tot).flatMap((v) => tellingen(v, id).map((t) => ({ ...t, date: v.date }))),
    ...d.lesregistraties.filter((r) => r.leerlingId === id && r.date >= van && r.date <= tot && !lesBekend(d, r)).map((r) => ({ code: r.telcode as Telcode, ge: r.geoorloofd, date: r.date })),
  ];
}

const MAANDEN = ['Januari', 'Februari', 'Maart', 'April', 'Mei', 'Juni', 'Juli', 'Augustus', 'September', 'Oktober', 'November', 'December'];
const DAGEN_LANG = ['zondag', 'maandag', 'dinsdag', 'woensdag', 'donderdag', 'vrijdag', 'zaterdag'];
const datumLang = (s: string, jaar = true) => { const x = new Date(`${s}T12:00`); return `${DAGEN_LANG[x.getDay()]} ${x.getDate()} ${MAANDEN[x.getMonth()].toLowerCase()}${jaar ? ` ${x.getFullYear()}` : ''}`; };

function meldingTijd(m: Verzuimmelding) {
  const heleDag = (t?: string) => !t || t === '00:00' || t === '23:59';
  const eind = m.tot ?? m.beter?.slice(0, 10);
  const eindTijd = m.tot ? m.totTijd : m.beter?.slice(11, 16);
  if (!eind || eind === m.van) {
    if (heleDag(m.vanTijd) && heleDag(eindTijd)) return datumLang(m.van);
    return `${datumLang(m.van)} om ${m.vanTijd}${eindTijd && !heleDag(eindTijd) && eind === m.van ? ` - ${eindTijd}` : ''}`;
  }
  if (heleDag(m.vanTijd) && (heleDag(eindTijd) || !m.tot)) {
    const dagVoor = m.tot ? eind : addDays(eind, -1);
    return dagVoor === m.van ? datumLang(m.van) : `${datumLang(m.van, false)} t/m ${datumLang(dagVoor, false)}`;
  }
  return `${datumLang(m.van, false)} om ${m.vanTijd} t/m ${datumLang(eind, false)} om ${eindTijd}`;
}

function Meldingenlijst({ l }: { l: Leerling }) {
  const d = useData();
  const [q, setQ] = useState('');
  const z = q.trim().toLowerCase();
  const ms = d.meldingen.filter((m) => m.leerlingId === l.id).sort((a, b) => `${b.van}${b.vanTijd}`.localeCompare(`${a.van}${a.vanTijd}`));
  const titel = (m: Verzuimmelding) => (m.soort === 'ziek' ? 'Ziek' : redenVanCode(d, m.reden)?.omschrijving === 'Ondersteuning' ? 'Ondersteuning' : `Absent: ${m.reden === 'ES' ? 'Elders stage' : redenVanCode(d, m.reden)?.omschrijving.toLowerCase() ?? 'afwezig'}`);
  const zicht = ms.filter((m) => !z || `${titel(m)} ${m.opmerking}`.toLowerCase().includes(z));
  return (
    <Box title="Meldingen">
      <div className="lr-kop"><span>{zicht.length} meldingen</span><input className="m6-in" type="search" placeholder="Zoeken op type of opmerking" value={q} onChange={(e) => setQ(e.target.value)} /></div>
      {zicht.length ? <ul className="lr-lijst">{zicht.map((m) => (
        <li key={m.id}><b>{titel(m)}{m.beter && m.soort === 'ziek' && <span className="lr-beter">Beter gemeld</span>}</b><span>{meldingTijd(m)}</span>{m.opmerking && <small>{m.opmerking}</small>}</li>
      ))}</ul> : <p className="mk-leeg">Er zijn geen meldingen. <button className="link" onClick={() => go('aanwezigheid/meldingen')}>Nieuwe verzuimmelding</button></p>}
    </Box>
  );
}

function Lesregistraties({ l }: { l: Leerling }) {
  const d = useData();
  const [q, setQ] = useState('');
  const z = q.trim().toLowerCase();
  const rs = d.lesregistraties.filter((r) => r.leerlingId === l.id && (!z || `${r.code} ${r.omschrijving} ${r.vak} ${r.docent} ${r.groep}`.toLowerCase().includes(z))).sort((a, b) => `${b.date}${String(b.lesNr ?? 0).padStart(2, '0')}`.localeCompare(`${a.date}${String(a.lesNr ?? 0).padStart(2, '0')}`));
  const maanden = [...new Set(rs.map((r) => r.date.slice(0, 7)))];
  return (
    <Box title="Lesregistraties">
      <div className="lr-kop"><span>{rs.length} lesregistraties</span><input className="m6-in" type="search" placeholder="Zoek op code, omschrijving of les" value={q} onChange={(e) => setQ(e.target.value)} /></div>
      {maanden.length ? maanden.map((m) => (
        <section key={m}>
          <h4 className="lr-maand">{MAANDEN[Number(m.slice(5)) - 1]}</h4>
          <ul className="lr-lijst">{rs.filter((r) => r.date.startsWith(m)).map((r) => (
            <li key={r.id} className="lr-reg">
              <i className="lr-code">{r.code}</i>
              <span><b>{r.omschrijving}</b><span>{[r.vak, r.docent, r.groep].filter(Boolean).join(' - ')}</span></span>
              <span className="lr-wanneer">{DAYS_SHORT[new Date(`${r.date}T12:00`).getDay()]} {Number(r.date.slice(8))} {MAANDEN[Number(r.date.slice(5, 7)) - 1].toLowerCase()}<em>{r.lesNr ? `${r.lesNr}e uur` : 'e uur'}</em></span>
            </li>
          ))}</ul>
        </section>
      )) : <p className="mk-leeg">Er zijn geen geïmporteerde lesregistraties.</p>}
    </Box>
  );
}

function Verzuim({ l }: { l: Leerling }) {
  const d = useData();
  const [soort, setSoort] = useState<Periode>('jaar');
  const [dag, setDag] = useState(today());
  const p = periode(soort, dag);
  const regs = registratiesVan(d, l.id, p.van, p.tot);
  const bakken: { label: string; van: string; tot: string }[] = [];
  if (soort === 'jaar') {
    const j = Number(p.van.slice(0, 4));
    for (let i = 0; i < 12; i++) {
      const m = (7 + i) % 12;
      const y = j + (7 + i >= 12 ? 1 : 0);
      const van = `${y}-${String(m + 1).padStart(2, '0')}-01`;
      bakken.push({ label: MONTHS_SHORT[m], van, tot: `${van.slice(0, 8)}31` });
    }
  } else if (soort === 'maand') {
    for (let w = startOfWeek(p.van); w <= p.tot; w = addDays(w, 7)) bakken.push({ label: `wk ${isoWeek(w)}`, van: w, tot: addDays(w, 6) });
  } else {
    for (let i = 0; i < 5; i++) { const x = addDays(p.van, i); bakken.push({ label: `${DAYS_SHORT[(i + 1) % 7]} ${Number(x.slice(8))}`, van: x, tot: x }); }
  }
  const tel = (xs: typeof regs) => [xs.filter((x) => !x.ge).length, xs.filter((x) => x.ge).length] as const;
  const max = Math.max(1, ...bakken.map((b) => { const [o, g] = tel(regs.filter((r) => r.date >= b.van && r.date <= b.tot)); return Math.max(o, g); }));
  const [totO, totG] = tel(regs);
  return (
    <Box title="Verzuim">
      <div className="vz-schakel" role="group" aria-label="Periode">
        {(['week', 'maand', 'jaar'] as Periode[]).map((s) => <button key={s} className={soort === s ? 'on' : ''} aria-pressed={soort === s} onClick={() => setSoort(s)}>{s[0].toUpperCase() + s.slice(1)}</button>)}
      </div>
      <div className="vz-periode">
        <button aria-label="Vorige periode" onClick={() => setDag(schuif(soort, dag, -1))}><ChevronLeft size={26} /></button>
        <div>{p.label}<small>{p.nu || ' '}</small></div>
        <button aria-label="Volgende periode" onClick={() => setDag(schuif(soort, dag, 1))}><ChevronRight size={26} /></button>
      </div>
      <div className="vz-grafiek" role="img" aria-label={`Verzuim ${p.label}: ${totO} ongeoorloofd, ${totG} geoorloofd`}>
        {bakken.map((b) => {
          const [o, g] = tel(regs.filter((r) => r.date >= b.van && r.date <= b.tot));
          return (
            <div key={b.van} className="vz-kolom" title={`${b.label}: ${o} ongeoorloofd, ${g} geoorloofd`}>
              <div className="vz-staven"><i className="o" style={{ height: `${(o / max) * 100}%` }} /><i className="g" style={{ height: `${(g / max) * 100}%` }} /></div>
              <small>{b.label}</small>
            </div>
          );
        })}
      </div>
      <h3 style={{ margin: '18px 0 0', fontSize: 15 }}>Totalen per soort</h3>
      <div className="vz-totalen">
        <div className="vz-tot groot"><b>Totaal registraties</b><span>{regs.length}</span><em><i />{totO}<i className="g" />{totG}</em></div>
        {SOORTEN.map(([c, label]) => {
          const [o, g] = tel(regs.filter((r) => r.code === c));
          return <div key={c} className="vz-tot"><b>{label}</b><span>{o + g}</span><em><i />{o}<i className="g" />{g}</em></div>;
        })}
      </div>
    </Box>
  );
}

function Terugkomers({ l }: { l: Leerling }) {
  const d = useData();
  const maatregelen = d.maatregelen.filter((m) => m.leerlingId === l.id).sort((a, b) => b.date.localeCompare(a.date));
  return (
    <Box title="Terugkommaatregelen" acties={<span className="mk-acties"><button onClick={() => go('aanwezigheid/terugkomers')}>Bekijken</button></span>}>
      {maatregelen.length ? <dl>{maatregelen.map((m) => <div key={m.id}><dt>{m.soort}, {fmtDayMonth(m.date)}</dt><dd>{m.start} - {m.end}{m.omschrijving ? ` • ${m.omschrijving}` : ''} • {m.gemeld === undefined ? 'Nog niet afgehandeld' : m.gemeld ? 'Gemeld' : 'Niet gemeld'}</dd></div>)}</dl> : <p className="mk-leeg">Er zijn geen terugkommaatregelen.</p>}
    </Box>
  );
}

function Toetsen({ l }: { l: Leerling }) {
  const d = useData();
  const gemist = d.kolommen.filter((k) => waarde(d, k.id, l.id)?.inhalen);
  return (
    <Box title="Gemiste toetsen">
      {gemist.length ? <dl>{gemist.map((k) => <div key={k.id}><dt>{k.vak}: {k.naam}</dt><dd>{k.afname ? `afgenomen op ${fmtShort(k.afname)}` : 'datum onbekend'} • nog inhalen</dd></div>)}</dl> : <p className="mk-leeg">Er zijn geen gemiste toetsen.</p>}
    </Box>
  );
}

const BEGELEIDING: [string, string][] = [['logboek', 'Logboek'], ['verzuim', 'Verzuim'], ['kenmerken', 'Kenmerken'], ['zorg', 'Zorg'], ['toetsen', 'Toetsen'], ['terugkomers', 'Terugkomers'], ['vrij', 'Vrije info']];

export function Begeleiding({ l }: { l: Leerling }) {
  const route = useRoute();
  const tab = BEGELEIDING.find(([k]) => k === route[3])?.[0] ?? 'logboek';
  return (
    <>
      <Tabs tabs={BEGELEIDING} actief={tab} basis={`leerlingen/${l.id}/begeleiding`} />
      {tab === 'logboek' && <Logboek l={l} />}
      {tab === 'verzuim' && <><Verzuim l={l} /><Meldingenlijst l={l} /><Lesregistraties l={l} /></>}
      {tab === 'kenmerken' && <TekstVak l={l} veld="kenmerk" title="Kenmerken" leeg="Er zijn geen kenmerken. Een kenmerk geeft het blauwe uitroepteken bij het verantwoorden." />}
      {tab === 'zorg' && <TekstVak l={l} veld="zorg" title="Zorg" leeg="Er is geen zorginformatie." />}
      {tab === 'toetsen' && <Toetsen l={l} />}
      {tab === 'terugkomers' && <Terugkomers l={l} />}
      {tab === 'vrij' && <TekstVak l={l} veld="vrijeInfo" title="Vrije info" leeg="Er is geen vrije informatie." />}
    </>
  );
}

/* ---------- OPP ---------- */

const STAPPEN: [keyof Pick<Opp, 'algemeen' | 'analyse' | 'handelingsdeel'>, string, string][] = [
  ['algemeen', 'Algemene gegevens', 'Uitstroomprofiel, onderbouwing en betrokkenen.'],
  ['analyse', 'Analyse', 'Belemmerende en bevorderende factoren.'],
  ['handelingsdeel', 'Handelingsdeel', 'Doelen, aanpak en evaluatiemomenten.'],
];

export function OppKaart({ l }: { l: Leerling }) {
  const [stap, setStap] = useState(0);
  const [vorm, setVorm] = useState<Opp | null>(null);
  const opp = l.opp;
  const zet = (o: Opp | undefined, tekst: string) => { update((dd) => wijzigLeerling(dd, l.id, { opp: o })); toast(tekst); };
  if (!opp && !vorm) {
    return <Box title="Ontwikkelingsperspectiefplan"><p className="mk-leeg">Er is nog geen OPP voor deze leerling.</p><button className="btn" onClick={() => setVorm({ algemeen: '', analyse: '', handelingsdeel: '', status: 'concept', gewijzigd: today() })}><Plus size={15} /> OPP aanmaken</button></Box>;
  }
  if (vorm) {
    const [k, label, hint] = STAPPEN[stap];
    return (
      <Box title={`OPP – stap ${stap + 1} van 3: ${label}`}>
        <div className="mk-tabs">{STAPPEN.map(([x, lab], i) => <button key={x} className={i === stap ? 'on' : ''} onClick={() => setStap(i)}>{i + 1}. {lab}</button>)}</div>
        <p className="muted">{hint}</p>
        <textarea className="textarea" rows={10} aria-label={label} value={vorm[k]} onChange={(e) => setVorm({ ...vorm, [k]: e.target.value })} />
        <div className="mk-knoppen">
          <button className="btn ghost" onClick={() => setVorm(null)}>Annuleren</button>
          {stap > 0 && <button className="btn" onClick={() => setStap(stap - 1)}>Vorige</button>}
          {stap < 2 ? <button className="btn primary" onClick={() => setStap(stap + 1)}>Volgende</button> : <button className="btn primary" onClick={() => { zet({ ...vorm, gewijzigd: today() }, 'OPP opgeslagen'); setVorm(null); }}>Opslaan</button>}
        </div>
      </Box>
    );
  }
  if (!opp) return null;
  const tekst = STAPPEN.map(([k, label]) => `${label}\n${opp[k] || '-'}`).join('\n\n');
  return (
    <Box title="Samenvatting OPP" acties={<span className="mk-acties">
      {opp.status !== 'afgesloten' && <button onClick={() => { setStap(0); setVorm(opp); }}>Wijzigen</button>}
      {opp.status === 'concept' && <button onClick={() => zet({ ...opp, status: 'gepubliceerd' }, 'OPP gepubliceerd')}>Publiceren</button>}
      {opp.status === 'gepubliceerd' && <button onClick={() => zet({ ...opp, status: 'afgesloten' }, 'OPP afgesloten')}>Afsluiten</button>}
      <button onClick={() => download(`OPP ${l.name}.txt`, `Ontwikkelingsperspectiefplan ${l.name}\nStatus: ${opp.status}\n\n${tekst}`)}>Exporteren</button>
      <button onClick={() => { if (window.confirm('Dit OPP verwijderen?')) zet(undefined, 'OPP verwijderd'); }}>Verwijderen</button>
    </span>}>
      <p><span className="m6-pil">{opp.status}</span> <span className="muted">laatst gewijzigd {fmtShort(opp.gewijzigd)}</span></p>
      <dl>{STAPPEN.map(([k, label]) => <div key={k}><dt>{label}</dt><dd className="mk-tekst">{opp[k] || '–'}</dd></div>)}</dl>
    </Box>
  );
}

/* ---------- Opleiding ---------- */

export function Opleiding({ l }: { l: Leerling }) {
  const d = useData();
  const route = useRoute();
  const tab = route[3] === 'vakken' ? 'vakken' : route[3] === 'stage' ? 'stage' : 'vooropleiding';
  const vakken = [...new Set(d.kolommen.filter((k) => k.groep === (l.group ?? 'Zonder groep')).map((k) => k.vak))].sort((a, b) => a.localeCompare(b, 'nl'));
  return (
    <>
      <Tabs tabs={[['vooropleiding', 'Vooropleiding'], ['vakken', 'Vakken'], ['stage', 'Stage']]} actief={tab} basis={`leerlingen/${l.id}/opleiding`} />
      <Box title="Huidige opleiding"><dl><div><dt>Groep</dt><dd>{l.group ?? '–'}</dd></div><div><dt>Studie</dt><dd>{l.studie ?? '–'}</dd></div></dl></Box>
      {tab === 'vooropleiding' && <TekstVak l={l} veld="vooropleiding" title="Vooropleiding" leeg="Er is geen vooropleiding vastgelegd." />}
      {tab === 'vakken' && <Box title="Vakken">{vakken.length ? <ul className="mk-lijst">{vakken.map((v) => <li key={v}>{v}</li>)}</ul> : <p className="mk-leeg">Er zijn nog geen vakken met cijferkolommen voor deze groep.</p>}</Box>}
      {tab === 'stage' && <TekstVak l={l} veld="stage" title="Stage" leeg="Er is geen stage vastgelegd." />}
    </>
  );
}

/* ---------- Resultaten ---------- */

export function Resultaten({ l }: { l: Leerling }) {
  const d = useData();
  const route = useRoute();
  const tab = route[3] === 'cijfers' || route[3] === 'jaren' ? route[3] : 'laatste';
  const groep = l.group ?? 'Zonder groep';
  const mijn = d.kolommen.filter((k) => k.groep === groep);
  const laatste = mijn.map((k) => ({ k, w: waarde(d, k.id, l.id) })).filter((x) => x.w && (x.w.v || x.w.inhalen || x.w.vrij)).sort((a, b) => (b.k.invoer ?? '').localeCompare(a.k.invoer ?? '')).slice(0, 25);
  const vakken = [...new Set(mijn.map((k) => k.vak))].sort((a, b) => a.localeCompare(b, 'nl'));
  const cel = (v: string) => { const n = getal(v); return <span style={{ fontFamily: "'DM Mono', monospace", color: n !== null && n < 5.5 ? '#d9363e' : undefined }}>{v}</span>; };
  return (
    <>
      <Tabs tabs={[['laatste', 'Laatste cijfers'], ['cijfers', 'Cijfers'], ['jaren', 'Vorige schooljaren']]} actief={tab} basis={`leerlingen/${l.id}/resultaten`} />
      {tab === 'jaren' ? <VorigeJaren l={l} /> : tab === 'laatste' ? (
        <Box title="Laatste cijfers">
          {laatste.length ? (
            <table className="mk-tabel">
              <thead><tr><th>Vak</th><th>Omschrijving</th><th>Ingevoerd</th><th>Weging</th><th>Cijfer</th></tr></thead>
              <tbody>{laatste.map(({ k, w }) => <tr key={k.id}><td>{k.vak}</td><td>{k.naam}</td><td>{k.invoer ? fmtShort(k.invoer) : '–'}</td><td>{k.weging}x</td><td>{w?.inhalen ? 'Inh' : w?.vrij ? 'Vr' : cel(w?.v ?? '')}</td></tr>)}</tbody>
            </table>
          ) : <p className="mk-leeg">Er zijn nog geen cijfers.</p>}
        </Box>
      ) : (
        <Box title="Cijfers">
          {vakken.length ? (
            <div className="scrollx">
              <table className="mk-tabel">
                <thead><tr><th>Vak</th><th>Cijfers</th><th>Gemiddelde</th></tr></thead>
                <tbody>{vakken.map((v) => {
                  const ks = kolommenVan(d, groep, v);
                  return <tr key={v}><td>{v}</td><td>{ks.map((k) => { const w = waarde(d, k.id, l.id); return <span key={k.id} title={`${k.kop}: ${k.naam} (${k.weging}x)`} style={{ marginRight: 10 }}>{w?.inhalen ? 'Inh' : w?.vrij ? 'Vr' : w?.v ? cel(w.v) : '–'}</span>; })}</td><td>{cel(toon(gemiddelde(d, ks, l.id)))}</td></tr>;
                })}</tbody>
              </table>
            </div>
          ) : <p className="mk-leeg">Er zijn nog geen cijfers.</p>}
        </Box>
      )}
    </>
  );
}

function VorigeJaren({ l }: { l: Leerling }) {
  const d = useData();
  const jaren = d.cijferjaren.filter((j) => j.leerlingId === l.id).sort((a, b) => b.schooljaar.localeCompare(a.schooljaar));
  const [id, setId] = useState('');
  const j = jaren.find((x) => x.id === id) ?? jaren[0];
  if (!j) return <Box title="Vorige schooljaren"><p className="mk-leeg">Er zijn geen cijfers van vorige schooljaren.</p></Box>;
  const periodes = [...new Set(j.kolommen.map((k) => (k.startsWith('9') ? 'EIND' : `P${k[0]}`)))];
  const gem = (k: string) => /^\d9\d$/.test(k) || k.startsWith('9');
  const kleur = (v: string) => { const n = getal(v); return n !== null && n < 5.5 ? '#d9363e' : undefined; };
  return (
    <Box title="Vorige schooljaren" acties={<select className="m6-in" aria-label="Schooljaar" value={j.id} onChange={(e) => setId(e.target.value)}>{jaren.map((x) => <option key={x.id} value={x.id}>{x.naam} ({x.schooljaar})</option>)}</select>}>
      <div className="vj-wrap">
        <table className="vj-tabel">
          <thead>
            <tr><th rowSpan={2} className="vj-vak">Vak</th>{periodes.map((p) => <th key={p} colSpan={j.kolommen.filter((k) => (k.startsWith('9') ? 'EIND' : `P${k[0]}`) === p).length} className="vj-per">{p}</th>)}</tr>
            <tr>{j.kolommen.map((k) => <th key={k} className={`vj-kop ${gem(k) ? 'gem' : ''}`}><span>{k}</span></th>)}</tr>
          </thead>
          <tbody>
            {j.vakken.map((v) => (
              <tr key={v.vak}>
                <td className="vj-vak">{v.vak}</td>
                {j.kolommen.map((k) => { const w = v.waarden[k]; return <td key={k} className={`${gem(k) ? 'gem' : ''} ${w ? '' : 'leeg'} ${w === 'Vr' ? 'vr' : ''}`} style={{ color: w ? kleur(w) : undefined }}>{k.startsWith('9') && w && getal(w) !== null ? String(Math.round(MINIMUM_VAK.test(v.vak) ? Math.max(5, getal(w) ?? 0) : getal(w) ?? 0)) : w ?? ''}</td>; })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Box>
  );
}

/* ---------- Portfolio ---------- */

const PORTFOLIO: ['wie' | 'wat' | 'wil' | 'overig', string][] = [['wie', 'Wie ben ik'], ['wat', 'Wat kan ik'], ['wil', 'Wat wil ik'], ['overig', 'Overig']];

export function Portfolio({ l }: { l: Leerling }) {
  const [vorm, setVorm] = useState<Record<'wie' | 'wat' | 'wil' | 'overig', string> | null>(null);
  const p = l.portfolio;
  return (
    <Box title="Profiel" acties={!vorm && <Wijzig onWijzig={() => setVorm(p ?? { wie: '', wat: '', wil: '', overig: '' })} />}>
      {vorm ? (
        <form onSubmit={(e) => { e.preventDefault(); update((dd) => wijzigLeerling(dd, l.id, { portfolio: vorm })); setVorm(null); opgeslagen(); }}>
          {PORTFOLIO.map(([k, label]) => <Field key={k} label={label}><textarea className="textarea" rows={3} value={vorm[k]} onChange={(e) => setVorm({ ...vorm, [k]: e.target.value })} /></Field>)}
          <Knoppen onStop={() => setVorm(null)} />
        </form>
      ) : <dl>{PORTFOLIO.map(([k, label]) => <div key={k}><dt>{label}</dt><dd className="mk-tekst">{p?.[k] || '–'}</dd></div>)}</dl>}
    </Box>
  );
}

export function ToestemmingenBox({ l }: { l: Leerling }) {
  const d = useData();
  if (!d.toestemmingen.length) return null;
  const tekst = { ja: 'Gegeven', nee: 'Geweigerd', nvt: 'Niet van toepassing' };
  return (
    <Box title="Toestemmingen" acties={<span className="mk-acties"><button onClick={() => go('toestemmingen')}>Wijzigen</button></span>}>
      <dl>{d.toestemmingen.map((t) => <div key={t.id}><dt>{t.naam}</dt><dd>{t.antwoorden[l.id] ? tekst[t.antwoorden[l.id]] : 'Niet ingevuld'}</dd></div>)}</dl>
    </Box>
  );
}
