import { KeyboardEvent, useState } from 'react';
import { Plus, Printer, RefreshCw } from 'lucide-react';
import { Foto } from '../components/Presentie';
import { afdruk, csv, excel, Keuzes, M6, Menu, Paneel, Rij, Rond, tabelHtml, Widget } from '../components/m6';
import { download, Field, Modal, useRoute } from '../components/ui';
import { gemiddelde, getal, kolommenVan, telt, toon, volgendeKop, waarde, ondergrens } from '../lib/cijfers';
import { fmtShort, today, uid } from '../lib/dates';
import { leerlingen, sorteer } from '../lib/registraties';
import { toast, update, useData } from '../lib/store';
import { CijferKolom, CijferWaarde, Leerling, Toets, Toetsvorm, VaultData } from '../lib/types';
import { fullSubject, VAKKEN } from '../lib/vakken';

function vakkenVan(d: VaultData): string[] {
  const uitRooster = d.appointments.filter((a) => a.isLesson).map((a) => fullSubject(a.subject ?? a.title));
  const lijst = [...new Set([...uitRooster, ...d.kolommen.map((k) => k.vak)])].filter((v) => VAKKEN.includes(v));
  return lijst.length ? lijst.sort((a, b) => a.localeCompare(b, 'nl')) : VAKKEN;
}

function groepenVan(d: VaultData): string[] {
  const g = [...new Set(leerlingen(d).map((l) => l.group).filter((x): x is string => !!x))].sort();
  return g.length ? g : ['Zonder groep'];
}

const leden = (d: VaultData, groep: string) => sorteer(leerlingen(d).filter((l) => (l.group ?? 'Zonder groep') === groep), 'achternaam');

function useKeuze() {
  const d = useData();
  const groepen = groepenVan(d);
  const vakken = vakkenVan(d);
  const [groep, setGroep] = useState(groepen[0]);
  const [vak, setVak] = useState(() => d.kolommen.find((k) => k.groep === groepen[0])?.vak ?? vakken[0]);
  return { groep: groepen.includes(groep) ? groep : groepen[0], vak, setGroep, setVak, groepen, vakken };
}

function Kiezers({ k }: { k: ReturnType<typeof useKeuze> }) {
  return (
    <>
      <select className="m6-in" aria-label="Groep" value={k.groep} onChange={(e) => k.setGroep(e.target.value)}>{k.groepen.map((g) => <option key={g}>{g}</option>)}</select>
      <select className="m6-in" aria-label="Vak" value={k.vak} onChange={(e) => k.setVak(e.target.value)}>{k.vakken.map((v) => <option key={v}>{v}</option>)}</select>
    </>
  );
}

function zetCijfer(d: VaultData, kolomId: string, id: string, patch: Partial<CijferWaarde>) {
  const rij = (d.cijfers[kolomId] ??= {});
  const nieuw: CijferWaarde = { ...rij[id], ...patch, v: patch.v ?? rij[id]?.v ?? '' };
  if (!nieuw.v && !nieuw.inhalen && !nieuw.vrij && nieuw.telt !== false) delete rij[id];
  else rij[id] = nieuw;
  const k = d.kolommen.find((x) => x.id === kolomId);
  if (k) k.invoer = today();
}

function nieuweKolom(groep: string, vak: string, kop: string, extra: Partial<CijferKolom> = {}): CijferKolom {
  return { id: uid(), groep, vak, kop, naam: kop, omschrijving: '', weging: 1, periode: 1, pta: false, ...extra };
}

function Invoer() {
  const d = useData();
  const k = useKeuze();
  const [tab, setTab] = useState('details');
  const [kolomId, setKolomId] = useState<string | null>(null);
  const [cel, setCel] = useState<{ k: string; l: string } | null>(null);
  const [toonK, setToonK] = useState('alles');
  const [vorm, setVorm] = useState<CijferKolom | null>(null);
  const [vul, setVul] = useState<{ soort: 'vullen' | 'kopieren'; waarde: string; bron: string } | null>(null);
  const [net, setNet] = useState<string>('');
  const [nieuw, setNieuw] = useState<{ k: string; l: string; v: string } | null>(null);
  const alle = kolommenVan(d, k.groep, k.vak);
  const kolommen = alle.filter((x) => toonK === 'alles' || (toonK === 'pta' ? x.pta : Object.values(d.cijfers[x.id] ?? {}).some((w) => w.inhalen)));
  const rows = leden(d, k.groep);
  const kolom = alle.find((x) => x.id === kolomId) ?? null;

  const kolomToevoegen = (voor: 'T' | 'D' | 'H') => {
    if (voor === 'H' && !kolom) return toast('Kies eerst de kolom waarvoor je een herkansing maakt.', 'fout');
    const kop = voor === 'H' && kolom ? `H-${kolom.kop}` : volgendeKop(d, k.groep, k.vak, voor);
    if (alle.some((x) => x.kop === kop)) return toast(`Kolom ${kop} bestaat al.`, 'fout');
    const nk = nieuweKolom(k.groep, k.vak, kop, { naam: voor === 'H' ? `Herkansing ${kolom?.naam ?? ''}` : voor === 'D' ? 'Docentkolom' : kop, weging: voor === 'D' ? 0 : 1, periode: kolom?.periode ?? 1, afname: today() });
    update((dd) => { dd.kolommen.push(nk); });
    setKolomId(nk.id);
    setVorm(nk);
    setTab('details');
  };

  const cijferMenu = (patch: (w: CijferWaarde | undefined) => Partial<CijferWaarde>, wat: string) => {
    if (!cel) return toast('Kies eerst een cijfer.', 'fout');
    update((dd) => zetCijfer(dd, cel.k, cel.l, patch(waarde(dd, cel.k, cel.l))));
    toast(wat);
  };

  const exportRijen = () => [
    ['Leerling', 'Groep', ...kolommen.map((x) => `${x.kop} (${x.weging}x)`), 'GEM'],
    ...rows.map((l) => [l.name, l.group ?? '', ...kolommen.map((x) => waarde(d, x.id, l.id)?.v ?? ''), toon(gemiddelde(d, alle, l.id))]),
  ];

  const toets = (e: KeyboardEvent<HTMLInputElement>, x: CijferKolom, l: Leerling) => {
    const ci = kolommen.indexOf(x);
    const ri = rows.indexOf(l);
    const w0 = waarde(d, x.id, l.id);
    const ga = (c: number, r: number) => document.querySelector<HTMLInputElement>(`[data-cel="${c}-${r}"]`)?.focus();
    if (e.key === 'Delete' && w0) { e.preventDefault(); update((dd) => { delete dd.cijfers[x.id]?.[l.id]; }); }
    else if (e.key === 'Backspace' && (w0?.inhalen || w0?.vrij)) { e.preventDefault(); update((dd) => { delete dd.cijfers[x.id]?.[l.id]; }); }
    else if (e.shiftKey && (e.key === '@' || e.key === '"' || e.code === 'Digit2')) { e.preventDefault(); update((dd) => zetCijfer(dd, x.id, l.id, { telt: waarde(dd, x.id, l.id)?.telt === false })); }
    else if (e.shiftKey && (e.code === 'KeyH' || e.key === 'H')) { e.preventDefault(); update((dd) => zetCijfer(dd, x.id, l.id, { inhalen: !waarde(dd, x.id, l.id)?.inhalen, vrij: false })); }
    else if (e.shiftKey && (e.code === 'KeyV' || e.key === 'V')) { e.preventDefault(); update((dd) => zetCijfer(dd, x.id, l.id, { vrij: !waarde(dd, x.id, l.id)?.vrij, inhalen: false })); }
    else if (e.key === 'Enter' || e.key === 'ArrowDown') { e.preventDefault(); ga(ci, ri + 1); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); ga(ci, ri - 1); }
    else if (e.key === 'ArrowRight' && e.currentTarget.selectionStart === e.currentTarget.value.length) ga(ci + 1, ri);
    else if (e.key === 'ArrowLeft' && e.currentTarget.selectionStart === 0) ga(ci - 1, ri);
  };

  const opslaanKolom = () => {
    if (!vorm) return;
    if (!vorm.kop.trim()) return toast('Vul een kolomkop in.', 'fout');
    update((dd) => { dd.kolommen = dd.kolommen.map((x) => (x.id === vorm.id ? vorm : x)); });
    toast('Toetsinformatie opgeslagen');
  };

  const paneel = (
    <Paneel tabs={[['weergave', 'weergave'], ['kolommen', 'kolommen'], ['details', 'details']]} tab={tab} onTab={setTab}>
      {tab === 'weergave' && (
        <>
          <Widget titel="Toon groep"><div className="m6-rij" style={{ display: 'grid', gap: 8 }}><Kiezers k={k} /></div></Widget>
          <Widget titel="Overzicht">
            <label className="m6-rij" style={{ display: 'flex', gap: 8 }}><input type="checkbox" checked={!!d.settings.cijferAlles} onChange={(e) => update((dd) => { dd.settings.cijferAlles = e.target.checked; })} /> toon alle kolommen van de actieve periode</label>
          </Widget>
        </>
      )}
      {tab === 'kolommen' && (
        <Widget titel="Kolommen">
          <Keuzes opties={[['alles', 'alles tonen'], ['pta', 'alleen PTA'], ['inhaal', 'alleen inhaal']]} waarde={toonK} onKies={setToonK} />
        </Widget>
      )}
      {tab === 'details' && (vorm && kolom ? (
        <Widget titel="Toetsinformatie" inklap={false}>
          <Rij label="Kolomkop"><input className="m6-in" value={vorm.kop} onChange={(e) => setVorm({ ...vorm, kop: e.target.value })} /></Rij>
          <Rij label="Kolomnaam"><input className="m6-in" value={vorm.naam} onChange={(e) => setVorm({ ...vorm, naam: e.target.value })} /></Rij>
          <Rij label="Kolomomschrijving"><textarea className="m6-in" rows={2} value={vorm.omschrijving} onChange={(e) => setVorm({ ...vorm, omschrijving: e.target.value })} /></Rij>
          <Rij label="Docentomschrijving"><textarea className="m6-in" rows={2} value={vorm.docentOmschrijving ?? ''} onChange={(e) => setVorm({ ...vorm, docentOmschrijving: e.target.value })} /></Rij>
          <Rij label="Kolom weegfactor"><input className="m6-in" type="number" min={0} step={0.5} value={vorm.weging} onChange={(e) => setVorm({ ...vorm, weging: Number(e.target.value) || 0 })} /></Rij>
          <Rij label="Periode"><select className="m6-in" value={vorm.periode} onChange={(e) => setVorm({ ...vorm, periode: Number(e.target.value) })}>{[1, 2, 3, 4].map((p) => <option key={p} value={p}>Periode {p}</option>)}</select></Rij>
          <Rij label="PTA"><label style={{ display: 'flex', gap: 6 }}><input type="checkbox" checked={vorm.pta} onChange={(e) => setVorm({ ...vorm, pta: e.target.checked })} /> telt mee voor het PTA</label></Rij>
          <Rij label="Afnamedatum"><input className="m6-in" type="date" value={vorm.afname ?? ''} onChange={(e) => setVorm({ ...vorm, afname: e.target.value })} /></Rij>
          <Rij label="Invoerdatum">{vorm.invoer ? fmtShort(vorm.invoer) : '–'}</Rij>
          <div className="m6-knoppen">
            <button className="m6-tekstknop" onClick={() => setVorm(kolom)}>annuleren</button>
            <button className="m6-knop" onClick={opslaanKolom}>opslaan</button>
          </div>
        </Widget>
      ) : <div className="m6-leeg">Klik op een kolomkop om de toetsinformatie te bekijken.</div>)}
    </Paneel>
  );

  return (
    <M6 className="cf6" titel="Cijfers" sub={`${k.groep} - ${k.vak}`} paneel={paneel} acties={
      <>
        <Kiezers k={k} />
        <Menu label="kolom" items={[
          ['Nieuwe kolom', () => kolomToevoegen('T')],
          ['Docentkolom', () => kolomToevoegen('D')],
          ['Herkansingskolom', () => kolomToevoegen('H')],
          ['Vullen', () => (kolom ? setVul({ soort: 'vullen', waarde: '', bron: '' }) : toast('Kies eerst een kolom.', 'fout'))],
          ['Kopiëren', () => (kolom ? setVul({ soort: 'kopieren', waarde: '', bron: alle.find((x) => x.id !== kolom.id)?.id ?? '' }) : toast('Kies eerst een kolom.', 'fout'))],
          ['Legen', () => { if (kolom && window.confirm(`Alle cijfers in ${kolom.kop} wissen?`)) update((dd) => { dd.cijfers[kolom.id] = {}; }); }, !kolom],
          ['Kolom verwijderen', () => { if (kolom && window.confirm(`Kolom ${kolom.kop} met alle cijfers verwijderen?`)) { update((dd) => { dd.kolommen = dd.kolommen.filter((x) => x.id !== kolom.id); delete dd.cijfers[kolom.id]; }); setKolomId(null); setVorm(null); } }, !kolom],
        ]} />
        <Menu label="cijfers" items={[
          ['Cijfer toevoegen', () => { if (!alle.length) return toast('Maak eerst een kolom met het plusje.', 'fout'); setNieuw({ k: cel?.k ?? kolomId ?? alle[0].id, l: cel?.l ?? rows[0]?.id ?? '', v: '' }); }],
          ['Cijfer verwijderen', () => { if (!cel || !waarde(d, cel.k, cel.l)) return toast('Klik eerst op het cijfer dat je wilt verwijderen.', 'fout'); update((dd) => { delete dd.cijfers[cel.k]?.[cel.l]; }); toast('Cijfer verwijderd'); }],
          ['Telt niet mee (Shift+2)', () => cijferMenu((w) => ({ telt: w?.telt === false }), 'Aangepast: telt niet mee')],
          ['Inhalen (Shift+H)', () => cijferMenu((w) => ({ inhalen: !w?.inhalen, vrij: false }), 'Aangepast: inhalen')],
          ['Vrijstelling (Shift+V)', () => cijferMenu((w) => ({ vrij: !w?.vrij, inhalen: false }), 'Aangepast: vrijstelling')],
        ]} />
        <Menu label="export" items={[
          ['CSV', () => download(`cijfers-${k.groep}-${k.vak}.csv`, csv(exportRijen()), 'text/csv')],
          ['Excel', () => download(`cijfers-${k.groep}-${k.vak}.xls`, excel(`${k.groep} ${k.vak}`, exportRijen()), 'application/vnd.ms-excel')],
        ]} />
        <span className="m6-rondjes">
          <Rond titel="Printen" onClick={() => afdruk(`Cijfers ${k.groep} - ${k.vak}`, tabelHtml(exportRijen()))}><Printer size={18} /></Rond>
          <Rond titel="Verversen" onClick={() => setNet(String(Date.now()))}><RefreshCw size={18} /></Rond>
        </span>
      </>
    }>
      {!rows.length ? (
        <div className="m6-tabelwrap"><div className="m6-leeg">Er zitten nog geen leerlingen in deze groep. Voeg leerlingen toe bij Leerlingen.</div></div>
      ) : (
        <div className="m6-tabelwrap" key={net}>
          <table className="m6-tabel">
            <thead>
              <tr>
                <th className="naamcel">Lesgroep {k.groep} ({rows.length})</th>
                <th className="profiel">Profiel</th>
                {kolommen.map((x) => (
                  <th key={x.id} className={`kol ${x.pta ? 'pta' : ''} ${x.id === kolomId ? 'sel' : ''}`} title={`${x.naam}${x.omschrijving ? ` – ${x.omschrijving}` : ''}`}>
                    <button onClick={() => { setKolomId(x.id); setVorm(x); setTab('details'); }}>{x.pta && <i className="pta-tag" />}{x.kop}</button>
                  </th>
                ))}
                <th className="kol gem">GEM</th>
                <th style={{ width: 40 }}><button className="m6-tekstknop" aria-label="Nieuwe kolom" title="Nieuwe kolom" onClick={() => kolomToevoegen('T')}><Plus size={17} /></button></th>
              </tr>
              <tr>
                <th>Weegfactor</th>
                <th />
                {kolommen.map((x) => <th key={x.id} className={`kol ${x.pta ? 'pta' : ''}`}>{x.weging}x</th>)}
                <th className="kol gem" />
                <th />
              </tr>
            </thead>
            <tbody>
              {rows.map((l, ri) => (
                <tr key={l.id}>
                  <td className="naamcel"><span className="m6-persoon"><Foto name={l.name} photo={l.photo} /><span>{l.name}</span></span></td>
                  <td className="profiel">{l.studie ?? ''}</td>
                  {kolommen.map((x, ci) => {
                    const w = waarde(d, x.id, l.id);
                    const n = getal(w?.v);
                    const sleutel = `${x.id}:${l.id}`;
                    return (
                      <td key={x.id} className={`kol ${x.pta ? 'pta' : ''} ${w?.inhalen ? 'inhalen' : ''} ${w?.vrij ? 'vrij' : ''} ${net === sleutel ? 'net' : ''}`}>
                        <input
                          data-cel={`${ci}-${ri}`}
                          className={`cel ${n !== null && n < 5.5 ? 'onv' : ''} ${w?.telt === false ? 'telt-niet' : ''}`}
                          aria-label={`${x.kop} van ${l.name}`}
                          value={w?.inhalen ? 'Inh' : w?.vrij ? 'Vr' : w?.v ?? ''}
                          readOnly={!!w?.inhalen || !!w?.vrij}
                          onFocus={(e) => { setCel({ k: x.id, l: l.id }); e.currentTarget.select(); }}
                          onKeyDown={(e) => toets(e, x, l)}
                          onChange={(e) => {
                            const v = e.target.value.replace('.', ',');
                            if (v && !/^\d{0,2}(,\d?)?$/.test(v)) return;
                            update((dd) => zetCijfer(dd, x.id, l.id, { v }));
                          }}
                          onBlur={(e) => {
                            const v = e.target.value;
                            if (v && !w?.inhalen && !w?.vrij && getal(v) === null) {
                              toast(`${v} is geen geldig cijfer (1,0 tot en met 10,0).`, 'fout');
                              update((dd) => zetCijfer(dd, x.id, l.id, { v: '' }));
                            } else if (v && getal(v) !== null) {
                              const af = ondergrens(d, x.id, toon(getal(v)));
                              if (af !== toon(getal(v))) toast(`${toon(getal(v))} is afgerond naar 5,0, het minimum voor ${x.vak}.`, 'info');
                              update((dd) => zetCijfer(dd, x.id, l.id, { v: af }));
                              setNet(sleutel);
                            }
                          }}
                        />
                      </td>
                    );
                  })}
                  <td className="kol gem" style={{ fontFamily: "'DM Mono', monospace" }}>{(() => { const g = gemiddelde(d, alle, l.id); return <span style={{ color: g !== null && g < 5.5 ? '#d9363e' : undefined }}>{toon(g)}</span>; })()}</td>
                  <td />
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr>
                <td>Gemiddelde</td><td />
                {kolommen.map((x) => {
                  const ns = rows.map((l) => telt(waarde(d, x.id, l.id))).filter((n): n is number => n !== null);
                  return <td key={x.id} className="kol">{ns.length ? toon(Math.round((ns.reduce((a, b) => a + b, 0) / ns.length) * 10) / 10) : ''}</td>;
                })}
                <td className="kol gem" /><td />
              </tr>
              <tr>
                <td>Aantal onvoldoendes</td><td />
                {kolommen.map((x) => <td key={x.id} className="kol">{rows.filter((l) => { const n = telt(waarde(d, x.id, l.id)); return n !== null && n < 5.5; }).length}</td>)}
                <td className="kol gem">{rows.filter((l) => { const g = gemiddelde(d, alle, l.id); return g !== null && g < 5.5; }).length}</td><td />
              </tr>
            </tfoot>
          </table>
        </div>
      )}
      {!kolommen.length && rows.length > 0 && <p className="m6-leeg">Nog geen kolommen. Kies kolom › Nieuwe kolom om te beginnen.</p>}
      {nieuw && (
        <Modal title="Cijfer toevoegen" onClose={() => setNieuw(null)} foot={<>
          <button className="btn ghost" onClick={() => setNieuw(null)}>Annuleren</button>
          <button className="btn primary" onClick={() => {
            const n = getal(nieuw.v);
            if (!nieuw.l) return toast('Kies een leerling.', 'fout');
            if (n === null) return toast('Vul een cijfer in van 1,0 tot en met 10,0.', 'fout');
            update((dd) => zetCijfer(dd, nieuw.k, nieuw.l, { v: ondergrens(dd, nieuw.k, toon(n)), inhalen: false, vrij: false }));
            setNet(`${nieuw.k}:${nieuw.l}`);
            setNieuw(null);
            toast('Cijfer toegevoegd');
          }}>Toevoegen</button>
        </>}>
          <Field label="Leerling"><select className="select" value={nieuw.l} onChange={(e) => setNieuw({ ...nieuw, l: e.target.value })}>{rows.map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}</select></Field>
          <Field label="Kolom"><select className="select" value={nieuw.k} onChange={(e) => setNieuw({ ...nieuw, k: e.target.value })}>{alle.map((x) => <option key={x.id} value={x.id}>{x.kop} – {x.naam} ({x.weging}x)</option>)}</select></Field>
          <Field label="Cijfer"><input className="input" autoFocus inputMode="decimal" placeholder="Bijvoorbeeld 7,5" value={nieuw.v} onChange={(e) => setNieuw({ ...nieuw, v: e.target.value.replace('.', ',') })} /></Field>
          {waarde(d, nieuw.k, nieuw.l)?.v ? <p className="muted small">Er staat al een {waarde(d, nieuw.k, nieuw.l)?.v}. Dat cijfer wordt vervangen.</p> : null}
        </Modal>
      )}
      {vul && kolom && (
        <Modal title={vul.soort === 'vullen' ? `${kolom.kop} vullen` : `Kopiëren naar ${kolom.kop}`} onClose={() => setVul(null)} foot={<>
          <button className="btn ghost" onClick={() => setVul(null)}>Annuleren</button>
          <button className="btn primary" onClick={() => {
            if (vul.soort === 'vullen') {
              if (getal(vul.waarde) === null) return toast('Vul een cijfer van 1,0 tot en met 10,0 in.', 'fout');
              update((dd) => rows.forEach((l) => { if (!waarde(dd, kolom.id, l.id)?.v) zetCijfer(dd, kolom.id, l.id, { v: ondergrens(dd, kolom.id, toon(getal(vul.waarde))) }); }));
            } else {
              if (!vul.bron) return toast('Kies een bronkolom.', 'fout');
              update((dd) => rows.forEach((l) => { const w = waarde(dd, vul.bron, l.id); if (w) zetCijfer(dd, kolom.id, l.id, { ...w, v: ondergrens(dd, kolom.id, w.v) }); }));
            }
            toast('Kolom bijgewerkt');
            setVul(null);
          }}>Uitvoeren</button>
        </>}>
          {vul.soort === 'vullen' ? (
            <Field label="Lege cellen vullen met"><input className="input" autoFocus value={vul.waarde} onChange={(e) => setVul({ ...vul, waarde: e.target.value })} /></Field>
          ) : (
            <Field label="Kopiëren uit kolom"><select className="select" value={vul.bron} onChange={(e) => setVul({ ...vul, bron: e.target.value })}>{alle.filter((x) => x.id !== kolom.id).map((x) => <option key={x.id} value={x.id}>{x.kop} – {x.naam}</option>)}</select></Field>
          )}
        </Modal>
      )}
    </M6>
  );
}

const VORMEN: Toetsvorm[] = ['Proefwerk', 'Tentamen', 'SO', 'MO'];

function Toetsinvoer() {
  const d = useData();
  const [zoek, setZoek] = useState('');
  const [tab, setTab] = useState('open');
  const [sel, setSel] = useState<string | null>(null);
  const [nieuw, setNieuw] = useState<Toets | null>(null);
  const lijst = d.toetsen.filter((t) => (tab === 'open' ? !t.afgerond : t.afgerond) && `${t.titel} ${t.groep} ${t.vak}`.toLowerCase().includes(zoek.toLowerCase())).sort((a, b) => b.datum.localeCompare(a.datum));
  const toets = d.toetsen.find((t) => t.id === sel) ?? null;
  const rows = toets ? leden(d, toets.groep) : [];
  const kolommen = toets ? kolommenVan(d, toets.groep, toets.vak) : [];
  const groepen = groepenVan(d);

  const publiceer = (afronden: boolean) => {
    if (!toets) return;
    update((dd) => {
      const t = dd.toetsen.find((x) => x.id === toets.id);
      if (!t) return;
      let kid = t.kolomId;
      if (!kid || !dd.kolommen.some((k) => k.id === kid)) {
        const k = nieuweKolom(t.groep, t.vak, volgendeKop(dd, t.groep, t.vak, 'T'), { naam: t.titel, omschrijving: t.vorm, weging: t.vorm === 'SO' ? 1 : 2, afname: t.datum, toetsId: t.id });
        dd.kolommen.push(k);
        kid = k.id;
        t.kolomId = kid;
      }
      for (const [lid, v] of Object.entries(t.uitslagen)) zetCijfer(dd, kid, lid, v === 'Inh' ? { inhalen: true, v: '' } : v === 'Vr' ? { vrij: true, v: '' } : { v: ondergrens(dd, kid, v), inhalen: false, vrij: false });
      t.gepubliceerd = today();
      if (afronden) t.afgerond = true;
    });
    toast(afronden ? 'Cijfers gepubliceerd en toets afgerond' : 'Cijfers gepubliceerd');
    if (afronden) setSel(null);
  };

  return (
    <M6 titel="Toetsinvoer" sub={toets ? `${toets.titel} · ${toets.groep} · ${toets.vak}` : undefined} acties={<>
      <button className="m6-knop" onClick={() => setNieuw({ id: uid(), titel: '', vorm: 'Proefwerk', vak: vakkenVan(d)[0], groep: groepen[0], datum: today(), uitslagen: {}, afgerond: false })}><Plus size={16} /> Nieuwe toets</button>
      {toets && <button className="m6-knop licht" onClick={() => setNieuw({ ...toets, id: uid(), titel: `Herkansing ${toets.titel}`, uitslagen: {}, kolomId: undefined, afgerond: false, gepubliceerd: undefined, datum: today() })}>Nieuwe herkansing</button>}
    </>}>
      <div className="m6-kolommen">
        <div className="m6-links">
          <div className="vw-tabs" style={{ padding: '8px 8px 0' }}>
            <button className={tab === 'open' ? 'on' : ''} onClick={() => setTab('open')}>Niet afgerond</button>
            <button className={tab === 'klaar' ? 'on' : ''} onClick={() => setTab('klaar')}>Afgerond</button>
          </div>
          <div style={{ padding: 8 }}><input className="m6-in" style={{ width: '100%' }} type="search" placeholder="Filteren in deze lijst" value={zoek} onChange={(e) => setZoek(e.target.value)} /></div>
          <ul className="m6-lijst">
            {lijst.map((t) => (
              <li key={t.id}><button className={sel === t.id ? 'on' : ''} onClick={() => setSel(t.id)}>
                <span style={{ flex: 1 }}><b>{t.titel}</b><br /><small>{t.groep} · {t.vak} · {fmtShort(t.datum)}</small></span>
                <span className="m6-pil rand">{t.vorm}</span>
              </button></li>
            ))}
            {!lijst.length && <li className="m6-leeg">{tab === 'open' ? 'Er zijn geen openstaande toetsen.' : 'Er zijn nog geen afgeronde toetsen.'}</li>}
          </ul>
        </div>
        <div>
          {toets ? (
            <>
              <div className="bm-balk">
                <label style={{ display: 'flex', alignItems: 'center', gap: 6 }}>Cijferkolom
                  <select className="m6-in" value={toets.kolomId ?? ''} disabled={toets.afgerond} onChange={(e) => update((dd) => { const t = dd.toetsen.find((x) => x.id === toets.id); if (t) t.kolomId = e.target.value || undefined; })}>
                    <option value="">Nieuwe kolom aanmaken</option>
                    {kolommen.map((k) => <option key={k.id} value={k.id}>{k.kop} – {k.naam}</option>)}
                  </select>
                </label>
                {!toets.afgerond && <>
                  <button onClick={() => publiceer(false)}>Publiceren</button>
                  <button onClick={() => publiceer(true)}>Publiceren en afronden</button>
                </>}
                {toets.afgerond && <button onClick={() => update((dd) => { const t = dd.toetsen.find((x) => x.id === toets.id); if (t) t.afgerond = false; })}>Heropenen</button>}
                <button onClick={() => { if (window.confirm(`Toets “${toets.titel}” verwijderen? Gepubliceerde cijfers blijven staan.`)) { update((dd) => { dd.toetsen = dd.toetsen.filter((x) => x.id !== toets.id); }); setSel(null); } }}>Verwijderen</button>
              </div>
              {toets.gepubliceerd && <p className="m6-rij" style={{ color: '#2f7a35' }}>Gepubliceerd op {fmtShort(toets.gepubliceerd)}</p>}
              <table className="m6-tabel">
                <thead><tr><th>Leerling</th><th style={{ width: 120 }}>Uitslag</th><th>Inhalen / vrijstelling</th></tr></thead>
                <tbody>
                  {rows.map((l) => {
                    const v = toets.uitslagen[l.id] ?? '';
                    const zet = (nv: string) => update((dd) => { const t = dd.toetsen.find((x) => x.id === toets.id); if (!t) return; if (nv) t.uitslagen[l.id] = nv; else delete t.uitslagen[l.id]; });
                    return (
                      <tr key={l.id}>
                        <td><span className="m6-persoon"><Foto name={l.name} photo={l.photo} /><span>{l.name}</span></span></td>
                        <td><input className="m6-in" style={{ width: 80, color: getal(v) !== null && (getal(v) ?? 10) < 5.5 ? '#d9363e' : undefined }} disabled={toets.afgerond || v === 'Inh' || v === 'Vr'} aria-label={`Uitslag van ${l.name}`} value={v === 'Inh' || v === 'Vr' ? v : v} onChange={(e) => { const nv = e.target.value.replace('.', ','); if (!nv || /^\d{0,2}(,\d?)?$/.test(nv)) zet(nv); }} onBlur={() => { if (v && v !== 'Inh' && v !== 'Vr' && getal(v) === null) { toast(`${v} is geen geldig cijfer.`, 'fout'); zet(''); } }} /></td>
                        <td>
                          <label style={{ marginRight: 14 }}><input type="checkbox" disabled={toets.afgerond} checked={v === 'Inh'} onChange={(e) => zet(e.target.checked ? 'Inh' : '')} /> inhalen</label>
                          <label><input type="checkbox" disabled={toets.afgerond} checked={v === 'Vr'} onChange={(e) => zet(e.target.checked ? 'Vr' : '')} /> vrijstelling</label>
                        </td>
                      </tr>
                    );
                  })}
                  {!rows.length && <tr><td colSpan={3} className="m6-leeg">Er zitten geen leerlingen in groep {toets.groep}.</td></tr>}
                </tbody>
              </table>
            </>
          ) : <div className="m6-leeg">Kies een toets uit de lijst om cijfers in te voeren.</div>}
        </div>
      </div>
      {nieuw && (
        <Modal title="Nieuwe toets" onClose={() => setNieuw(null)} foot={<>
          <button className="btn ghost" onClick={() => setNieuw(null)}>Annuleren</button>
          <button className="btn primary" onClick={() => {
            if (!nieuw.titel.trim()) return toast('Geef de toets een titel.', 'fout');
            update((dd) => { dd.toetsen.push(nieuw); });
            setSel(nieuw.id);
            setTab('open');
            setNieuw(null);
          }}>Opslaan</button>
        </>}>
          <Field label="Titel"><input className="input" autoFocus value={nieuw.titel} onChange={(e) => setNieuw({ ...nieuw, titel: e.target.value })} /></Field>
          <Field label="Soort"><select className="select" value={nieuw.vorm} onChange={(e) => setNieuw({ ...nieuw, vorm: e.target.value as Toetsvorm })}>{VORMEN.map((v) => <option key={v}>{v}</option>)}</select></Field>
          <Field label="Groep"><select className="select" value={nieuw.groep} onChange={(e) => setNieuw({ ...nieuw, groep: e.target.value })}>{groepen.map((g) => <option key={g}>{g}</option>)}</select></Field>
          <Field label="Vak"><select className="select" value={nieuw.vak} onChange={(e) => setNieuw({ ...nieuw, vak: e.target.value })}>{vakkenVan(d).map((v) => <option key={v}>{v}</option>)}</select></Field>
          <Field label="Afnamedatum"><input className="input" type="date" value={nieuw.datum} onChange={(e) => setNieuw({ ...nieuw, datum: e.target.value })} /></Field>
        </Modal>
      )}
    </M6>
  );
}

function Overzicht() {
  const d = useData();
  const groepen = groepenVan(d);
  const [groep, setGroep] = useState(groepen[0]);
  const g = groepen.includes(groep) ? groep : groepen[0];
  const rows = leden(d, g);
  const vakken = [...new Set(d.kolommen.filter((k) => k.groep === g).map((k) => k.vak))].sort((a, b) => a.localeCompare(b, 'nl'));
  const rijen = [['Leerling', ...vakken], ...rows.map((l) => [l.name, ...vakken.map((v) => toon(gemiddelde(d, kolommenVan(d, g, v), l.id)))])];
  return (
    <M6 titel="Cijferoverzicht" sub={`Groep ${g}`} acties={<>
      <select className="m6-in" aria-label="Groep" value={g} onChange={(e) => setGroep(e.target.value)}>{groepen.map((x) => <option key={x}>{x}</option>)}</select>
      <Menu label="export" items={[['CSV', () => download(`cijferoverzicht-${g}.csv`, csv(rijen), 'text/csv')], ['Excel', () => download(`cijferoverzicht-${g}.xls`, excel(`Cijferoverzicht ${g}`, rijen), 'application/vnd.ms-excel')]]} />
      <Rond titel="Printen" onClick={() => afdruk(`Cijferoverzicht ${g}`, tabelHtml(rijen))}><Printer size={18} /></Rond>
    </>}>
      <div className="m6-tabelwrap cf6">
        {vakken.length && rows.length ? (
          <table className="m6-tabel">
            <thead><tr><th>Leerling</th>{vakken.map((v) => <th key={v} className="kol" style={{ width: 90 }}>{v}</th>)}</tr></thead>
            <tbody>
              {rows.map((l) => (
                <tr key={l.id}>
                  <td><span className="m6-persoon"><Foto name={l.name} photo={l.photo} /><a href={`#/leerlingen/${l.id}/resultaten`}>{l.name}</a></span></td>
                  {vakken.map((v) => { const n = gemiddelde(d, kolommenVan(d, g, v), l.id); return <td key={v} className="kol" style={{ fontFamily: "'DM Mono', monospace", color: n !== null && n < 5.5 ? '#d9363e' : undefined }}>{toon(n)}</td>; })}
                </tr>
              ))}
            </tbody>
          </table>
        ) : <div className="m6-leeg">Er zijn nog geen cijfers voor groep {g}. Voer cijfers in bij Invoer groep/vak.</div>}
      </div>
    </M6>
  );
}

export default function Cijfers() {
  const route = useRoute();
  if (route[1] === 'toetsinvoer') return <Toetsinvoer />;
  if (route[1] === 'overzicht') return <Overzicht />;
  return <Invoer />;
}
