import { useEffect, useState } from 'react';
import { Cloud, Download, Fingerprint, HardDrive, KeyRound, Lock, Plus, RotateCcw, Trash2, Upload, UserPlus } from 'lucide-react';
import { signOut } from '../lib/neon';
import { EXT } from '../lib/mode';
import { Card, download, Empty, Field, PageHead, TimeInput, useRoute } from '../components/ui';
import { RoosterKoppelen } from '../components/Rooster';
import { unsealJson } from '../lib/crypto';
import { fmtDM, iso, uid } from '../lib/dates';
import { DEFAULT_SETTINGS, SUBJECTS } from '../lib/seed';
import { getSession, lock, persistNow, setSessionHeader, setSessionStick, toast, update, useData, useSync } from '../lib/store';
import { ABS_TYPES, AbsType, PersonRole, Settings, VaultData } from '../lib/types';
import { forgetRemembered, loadRemembered, rememberPreference, saveRemembered, setRememberPreference } from '../lib/remember';
import { canPickFolders, changePassword, DirHandle, getDir, isLocalhost, pickFolder, readStickFromDir, readVaultFile, registerPasskey, setDir, stickKeyFile, VaultFile, writeStickToDir } from '../lib/vault';

type Tab = 'algemeen' | 'rooster' | 'personen' | 'beveiliging' | 'gegevens' | 'sneltoetsen';
const TABS: [Tab, string][] = [
  ['algemeen', 'Algemeen'],
  ['rooster', 'Rooster'],
  ['personen', 'Personen'],
  ['beveiliging', 'Beveiliging'],
  ['gegevens', 'Gegevens'],
  ['sneltoetsen', 'Sneltoetsen'],
];
const ROLES: PersonRole[] = ['docent', 'mentor', 'klasgenoot', 'ouder', 'anders'];

function when(v: string | false | undefined): string {
  if (v === false) return 'niet verbonden';
  if (!v) return 'nog niet opgeslagen';
  return `opgeslagen om ${new Date(v).toLocaleTimeString('nl-NL', { hourCycle: 'h23', hour: '2-digit', minute: '2-digit', second: '2-digit' })}`;
}

function setS(fn: (s: Settings) => void) {
  update((d) => fn(d.settings));
}

function Algemeen() {
  const d = useData();
  const s = d.settings;
  return (
    <Card title="Algemeen">
      <div className="grid2">
        <Field label="Je naam">
          <input className="input" value={s.name} onChange={(e) => setS((x) => { x.name = e.target.value; })} />
        </Field>
        <Field label="Standaardweergave agenda">
          <select className="select" value={s.agendaView} onChange={(e) => setS((x) => { x.agendaView = e.target.value as Settings['agendaView']; })}>
            <option value="dag">Dag</option>
            <option value="schoolweek">Schoolweek</option>
            <option value="week">Week</option>
            <option value="maand">Maand</option>
          </select>
        </Field>
        <Field label="Automatisch vergrendelen na (minuten zonder activiteit)">
          <input className="input" type="number" min={1} max={240} value={s.autoLockMinutes} onChange={(e) => setS((x) => { x.autoLockMinutes = Math.max(1, Number(e.target.value) || 30); })} />
        </Field>
        <Field label="Afwezigheid: cel rood vanaf">
          <input className="input" type="number" min={1} value={s.absenceThreshold} onChange={(e) => setS((x) => { x.absenceThreshold = Math.max(1, Number(e.target.value) || 3); })} />
        </Field>
      </div>
      {s.hiddenTiles && s.hiddenTiles.length > 0 && (
        <button className="btn sm" onClick={() => setS((x) => { x.hiddenTiles = []; })}>
          <RotateCcw size={14} /> Alle tegels op Vandaag weer tonen
        </button>
      )}
    </Card>
  );
}

function Lestijden() {
  const d = useData();
  const s = d.settings;
  return (
    <div className="dash">
      <RoosterKoppelen />
      <Card title="Lesuren" sub="Na het laatste lesuur tellen de nummers gewoon door in je agenda." className="span2">
        <table className="t">
          <thead>
            <tr>
              <th>Uur</th>
              <th>Begin</th>
              <th>Einde</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {s.lessons.map((l, i) => (
              <tr key={i}>
                <td><b>{l.nr}</b></td>
                <td><TimeInput className="input" style={{ height: 32 }} value={l.start} onChange={(e) => setS((x) => { x.lessons[i].start = e.target.value; })} /></td>
                <td><TimeInput className="input" style={{ height: 32 }} value={l.end} onChange={(e) => setS((x) => { x.lessons[i].end = e.target.value; })} /></td>
                <td>
                  <button className="btn sm icon ghost danger" aria-label="Lesuur verwijderen" onClick={() => setS((x) => {
                    x.lessons.splice(i, 1);
                    x.lessons.forEach((y, j) => { y.nr = j + 1; });
                  })}>
                    <Trash2 size={14} />
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        <div className="row" style={{ marginTop: 10 }}>
          <button className="btn sm" onClick={() => setS((x) => {
            const last = x.lessons[x.lessons.length - 1];
            const [h, m] = (last?.end ?? '08:30').split(':').map(Number);
            const start = `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
            const e = h * 60 + m + 50;
            x.lessons.push({ nr: x.lessons.length + 1, start, end: `${String(Math.floor(e / 60)).padStart(2, '0')}:${String(e % 60).padStart(2, '0')}` });
          })}>
            <Plus size={14} /> Lesuur toevoegen
          </button>
          <button className="btn sm ghost" onClick={() => setS((x) => { x.lessons = structuredClone(DEFAULT_SETTINGS.lessons); x.breaks = structuredClone(DEFAULT_SETTINGS.breaks); })}>
            <RotateCcw size={14} /> Standaardtijden
          </button>
        </div>
      </Card>
      <Card title="Pauzes">
        <ul className="list">
          {s.breaks.map((b, i) => (
            <li key={i} style={{ flexWrap: 'wrap' }}>
              <input className="input" style={{ height: 32, flex: '1 1 100%' }} value={b.label} onChange={(e) => setS((x) => { x.breaks[i].label = e.target.value; })} />
              <TimeInput className="input" style={{ height: 32, flex: 1 }} value={b.start} onChange={(e) => setS((x) => { x.breaks[i].start = e.target.value; })} />
              <TimeInput className="input" style={{ height: 32, flex: 1 }} value={b.end} onChange={(e) => setS((x) => { x.breaks[i].end = e.target.value; })} />
              <button className="btn sm icon ghost danger" aria-label="Pauze verwijderen" onClick={() => setS((x) => { x.breaks.splice(i, 1); })}>
                <Trash2 size={14} />
              </button>
            </li>
          ))}
        </ul>
        <button className="btn sm" style={{ marginTop: 10 }} onClick={() => setS((x) => { x.breaks.push({ label: 'Pauze', start: '12:10', end: '12:40' }); })}>
          <Plus size={14} /> Pauze toevoegen
        </button>
      </Card>
    </div>
  );
}

function Personen() {
  const d = useData();
  const [name, setName] = useState('');
  const [role, setRole] = useState<PersonRole>('docent');
  const [subject, setSubject] = useState('');
  const add = () => {
    if (!name.trim()) return toast('Vul een naam in.', 'fout');
    update((dd) => {
      dd.persons.push({ id: uid(), name: name.trim(), role, subject: subject || undefined });
    });
    setName('');
    setSubject('');
  };
  return (
    <Card title="Personen" sub="Koppel docenten, mentoren, klasgenoten en ouders aan afspraken en verantwoordingen.">
      <div className="row" style={{ marginBottom: 12 }}>
        <input className="input" style={{ flex: '2 1 180px' }} placeholder="Naam" value={name} onChange={(e) => setName(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && add()} />
        <select className="select" style={{ flex: '1 1 120px' }} value={role} onChange={(e) => setRole(e.target.value as PersonRole)}>
          {ROLES.map((r) => <option key={r}>{r}</option>)}
        </select>
        <select className="select" style={{ flex: '1 1 140px' }} value={subject} onChange={(e) => setSubject(e.target.value)}>
          <option value="">Geen vak</option>
          {SUBJECTS.map((x) => <option key={x}>{x}</option>)}
        </select>
        <button className="btn primary" onClick={add}><UserPlus size={16} /> Toevoegen</button>
      </div>
      <div className="table-wrap">
        <table className="t">
          <thead>
            <tr><th>Naam</th><th>Rol</th><th>Vak</th><th /></tr>
          </thead>
          <tbody>
            {d.persons.map((p) => (
              <tr key={p.id}>
                <td><input className="input" style={{ height: 32 }} value={p.name} onChange={(e) => update((dd) => { const x = dd.persons.find((y) => y.id === p.id); if (x) x.name = e.target.value; })} /></td>
                <td>
                  <select className="select" style={{ height: 32 }} value={p.role} onChange={(e) => update((dd) => { const x = dd.persons.find((y) => y.id === p.id); if (x) x.role = e.target.value as PersonRole; })}>
                    {ROLES.map((r) => <option key={r}>{r}</option>)}
                  </select>
                </td>
                <td>{p.subject ?? '—'}</td>
                <td>
                  <button className="btn sm icon ghost danger" aria-label="Verwijderen" onClick={() => update((dd) => { dd.persons = dd.persons.filter((x) => x.id !== p.id); })}>
                    <Trash2 size={14} />
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {!d.persons.length && <Empty text="Nog geen personen." />}
      </div>
    </Card>
  );
}

function Beveiliging() {
  const sync = useSync();
  const autoLock = useData().settings.autoLockMinutes;
  const s = getSession();
  const [dirs, setDirs] = useState<{ stick?: string; icloud?: string }>({});
  const [pw, setPw] = useState({ a: '', b: '' });
  const [busy, setBusy] = useState(false);
  const [remembered, setRemembered] = useState<boolean | null>(null);
  useEffect(() => {
    void loadRemembered().then((r) => setRemembered(!!r?.password));
  }, []);

  const refresh = async () => {
    const [st, ic] = await Promise.all([getDir('stickDir'), getDir('icloudDir')]);
    setDirs({ stick: st?.name, icloud: ic?.name });
  };
  useEffect(() => {
    void refresh();
  }, []);

  if (!s) return null;
  const h = s.header;

  const chooseStick = async () => {
    try {
      const dir: DirHandle = await pickFolder('intranet-stick');
      const found = await readStickFromDir(dir);
      if (found && found.stickId !== h.stickId) return toast('Op deze stick staat een sleutel van een andere kluis.', 'fout');
      if (!found) {
        if (!s.stick) return toast('Deze map heeft nog geen sleutel. Open de kluis eerst met de stick-sleutel.', 'fout');
        await writeStickToDir(dir, s.stick);
      }
      await setDir('stickDir', dir);
      setSessionStick(found ?? s.stick);
      await persistNow();
      await refresh();
      toast('Stick gekoppeld als sleutel.');
    } catch (e) {
      if (e instanceof Error && e.name !== 'AbortError') toast(e.message, 'fout');
    }
  };

  const chooseIcloud = async () => {
    try {
      const dir = await pickFolder('intranet-icloud');
      await setDir('icloudDir', dir);
      await persistNow();
      await refresh();
      toast('iCloud Drive-map gekoppeld.');
    } catch (e) {
      if (e instanceof Error && e.name !== 'AbortError') toast(e.message, 'fout');
    }
  };

  const passkey = async () => {
    setBusy(true);
    try {
      const nh = await registerPasskey(h, s.unlocked, s.stick);
      setSessionHeader(nh);
      toast(nh.passkey?.mode === 'prf' ? 'Passkey (Touch ID) ingesteld.' : 'Passkey ingesteld met een sleutel op dit apparaat.');
    } catch (e) {
      toast(e instanceof Error ? e.message : 'Passkey instellen mislukt.', 'fout');
    }
    setBusy(false);
  };

  const password = async () => {
    if (pw.a.length < 8) return toast('Kies een wachtwoord van minstens 8 tekens.', 'fout');
    if (pw.a !== pw.b) return toast('De wachtwoorden zijn niet gelijk.', 'fout');
    if (!s.stick) return toast('Steek de stick in om je wachtwoord te wijzigen.', 'fout');
    setBusy(true);
    try {
      setSessionHeader(await changePassword(h, s.unlocked, s.stick, pw.a));
      if (rememberPreference() && remembered) await saveRemembered(h.name, pw.a);
      setPw({ a: '', b: '' });
      toast('Wachtwoord gewijzigd.');
    } catch {
      toast('Wachtwoord wijzigen mislukt.', 'fout');
    }
    setBusy(false);
  };

  return (
    <div className="dash">
      <Card title="Opslag" className="span2">
        <ul className="list">
          <li>
            <HardDrive size={18} color="var(--blue)" />
            <span style={{ flex: 1 }}>
              <b>Stick</b> {h.stickLabel} <span className="muted small">({h.stickId})</span>
              <div className="small muted">{EXT ? `Sleutel en al je gegevens staan op de stick · ${when(sync.stick)} · ` : 'Alleen de sleutel staat op de stick, je gegevens niet · '}{dirs.stick ? `map: ${dirs.stick}` : 'nog geen map gekoppeld'}{s.stick ? ' · sleutel aanwezig' : ' · stick niet ingestoken'}</div>
            </span>
            <button className="btn sm" onClick={() => void chooseStick()} disabled={!canPickFolders()}>Map kiezen</button>
          </li>
          {!EXT && <li>
            <Cloud size={18} color="var(--blue)" />
            <span style={{ flex: 1 }}>
              <b>iCloud Drive</b> <span className="pill">hier staan je gegevens</span>
              <div className="small muted">{dirs.icloud ? `Map: ${dirs.icloud} · ${when(sync.icloud)}` : 'Nog geen map gekoppeld: kies je Intranet-map in iCloud Drive'}</div>
            </span>
            <span className="row" style={{ gap: 6 }}>
              {dirs.icloud && (
                <button className="btn sm ghost" onClick={() => void setDir('icloudDir', null).then(refresh)}>Loskoppelen</button>
              )}
              <button className="btn sm" onClick={() => void chooseIcloud()} disabled={!canPickFolders()}>Map kiezen</button>
            </span>
          </li>}
          {!EXT && <li>
            <Lock size={18} color="var(--blue)" />
            <span style={{ flex: 1 }}>
              <b>Deze browser</b>
              <div className="small muted">{when(sync.local)} · geopend vanaf {sync.openedFrom ?? 'onbekend'}</div>
            </span>
            <button className="btn sm" onClick={() => void persistNow().then(() => toast('Overal opgeslagen'))}>Nu opslaan</button>
          </li>}
          {EXT && <li>
            <Lock size={18} color="var(--blue)" />
            <span style={{ flex: 1 }}>
              <b>Deze browser</b>
              <div className="small muted">Bewaart geen gegevens. Alles staat op de stick.</div>
            </span>
            <button className="btn sm" onClick={() => void persistNow().then(() => toast('Opgeslagen op de stick'))}>Nu opslaan</button>
          </li>}
        </ul>
        {!canPickFolders() && (
          <p className="small muted" style={{ marginTop: 10 }}>
            Deze browser kan geen mappen koppelen. Open Intranet in Chrome, Edge of Arc om automatisch in iCloud Drive op te slaan. Hier werkt de stick met het sleutelbestand.
          </p>
        )}
      </Card>
      <Card title="Ontgrendelen">
        <ul className="list">
          <li><KeyRound size={16} /> <span style={{ flex: 1 }}>Gebruikersnaam + wachtwoord</span> <span className={`pill ${h.wraps.pwUser ? 'green' : 'gray'}`}>{h.wraps.pwUser ? 'aan' : 'na volgende keer inloggen'}</span></li>
          <li><KeyRound size={16} /> <span style={{ flex: 1 }}>Stick + wachtwoord</span> <span className="pill green">aan</span></li>
          <li>
            <UserPlus size={16} /> <span style={{ flex: 1 }}>Gebruikersnaam en wachtwoord onthouden op deze Mac</span>
            {remembered ? (
              <button
                className="btn sm"
                onClick={() => {
                  void forgetRemembered().then(() => {
                    setRememberPreference(false);
                    setRemembered(false);
                    toast('Opgeslagen inloggegevens vergeten.');
                  });
                }}
              >
                Vergeten
              </button>
            ) : (
              <span className="pill gray">uit</span>
            )}
          </li>
          <li><Fingerprint size={16} /> <span style={{ flex: 1 }}>Stick + passkey</span> <span className={`pill ${h.wraps.passkeyStick ? 'green' : 'gray'}`}>{h.wraps.passkeyStick ? 'aan' : 'uit'}</span></li>
          <li><Fingerprint size={16} /> <span style={{ flex: 1 }}>Alleen passkey (alleen op localhost)</span> <span className={`pill ${h.wraps.passkeyOnly ? 'green' : 'gray'}`}>{h.wraps.passkeyOnly ? 'aan' : 'uit'}</span></li>
        </ul>
        <button className="btn primary" style={{ marginTop: 10 }} disabled={busy} onClick={() => void passkey()}>
          <Fingerprint size={16} /> {h.passkey ? 'Passkey opnieuw instellen' : 'Passkey instellen'}
        </button>
        {!isLocalhost() && <p className="small muted">Ontgrendelen met alleen een passkey kan alleen als je Intranet op deze Mac opent (localhost).</p>}
      </Card>
      <Card title="Wachtwoord wijzigen">
        <div className="stack" style={{ gap: 10 }}>
          <Field label="Nieuw wachtwoord">
            <input className="input" type="password" autoComplete="new-password" value={pw.a} onChange={(e) => setPw({ ...pw, a: e.target.value })} />
          </Field>
          <Field label="Herhaal">
            <input className="input" type="password" autoComplete="new-password" value={pw.b} onChange={(e) => setPw({ ...pw, b: e.target.value })} onKeyDown={(e) => e.key === 'Enter' && void password()} />
          </Field>
          <button className="btn primary" disabled={busy} onClick={() => void password()}>Wijzigen</button>
        </div>
      </Card>
      <Card title="Stick-sleutel">
        <p className="small">De stick-sleutel is een van de drie sleutels van je kluis. Bewaar een reservekopie op een veilige plek.</p>
        <button className="btn" disabled={!s.stick} onClick={() => s.stick && download(`${h.stickLabel || 'stick'}.intranet-sleutel`, stickKeyFile(s.stick))}>
          <Download size={16} /> Stick-sleutel downloaden
        </button>
      </Card>
      <Card title="Vergrendelen">
        <p className="small">Intranet vergrendelt vanzelf als de stick eruit gaat, na {autoLock} minuten zonder activiteit, of met ⌘⇧L.</p>
        <button className="btn danger" onClick={() => lock()}>
          <Lock size={16} /> Nu vergrendelen
        </button>
        {!EXT && <button className="btn outline" style={{ marginLeft: 8 }} onClick={() => { lock(); void signOut(); }}>
          Afmelden bij account
        </button>}
      </Card>
    </div>
  );
}

function splitLine(line: string): string[] {
  return line.split(/\t|;|,(?=(?:[^"]*"[^"]*")*[^"]*$)/).map((x) => x.trim().replace(/^"|"$/g, ''));
}

function toIso(v: string): string {
  const m = v.match(/^(\d{1,2})[-/.](\d{1,2})[-/.](\d{4})/);
  if (m) return `${m[3]}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}`;
  if (/^\d{4}-\d{2}-\d{2}/.test(v)) return v.slice(0, 10);
  return iso(new Date());
}

function Gegevens() {
  const d = useData();
  const [kind, setKind] = useState<'cijfers' | 'afwezigheid'>('cijfers');
  const [text, setText] = useState('');

  const exportBackup = async () => {
    await persistNow();
    const f = await readVaultFile('local');
    if (!f) return toast('Er is nog geen kluis opgeslagen.', 'fout');
    download(`intranet-backup-${iso(new Date())}.json`, JSON.stringify(f), 'application/json');
  };

  const importBackup = async (file: File | undefined) => {
    const s = getSession();
    if (!file || !s) return;
    try {
      const f = JSON.parse(await file.text()) as VaultFile;
      const v = await unsealJson<VaultData>(s.unlocked.key, f.payload);
      update((dd) => {
        Object.assign(dd, v);
      });
      toast(`Back-up van ${fmtDM(f.updatedAt.slice(0, 10))} teruggezet.`);
    } catch {
      toast('Deze back-up hoort niet bij deze kluis of is beschadigd.', 'fout');
    }
  };

  const runImport = () => {
    const rows = text.split(/\r?\n/).map((l) => l.trim()).filter(Boolean).map(splitLine);
    const body = rows.filter((r) => !/^(vak|datum)$/i.test(r[0]));
    if (!body.length) return toast('Plak eerst regels uit Magister.', 'fout');
    let n = 0;
    update((dd) => {
      for (const r of body) {
        if (kind === 'cijfers') {
          const [subject, description, value, weight, date] = r;
          const v = Number((value ?? '').replace(',', '.'));
          if (!subject || Number.isNaN(v)) continue;
          const column = (description || `T${(dd.gradeColumns[subject]?.length ?? 0) + 1}`).slice(0, 18);
          dd.gradeColumns[subject] = Array.from(new Set([...(dd.gradeColumns[subject] ?? []), column]));
          dd.grades.push({ id: uid(), subject, column, description: description || column, value: v, weight: Number((weight ?? '1').replace(',', '.')) || 1, date: toIso(date ?? ''), period: 1 });
        } else {
          const [date, les, subject, type, geo] = r;
          const t = (ABS_TYPES.find((x) => x === (type ?? '').toLowerCase()) ?? 'afwezig') as AbsType;
          if (!date) continue;
          dd.absences.push({ id: uid(), date: toIso(date), lesNr: Number(les) || undefined, subject: subject || 'Onbekend', type: t, geoorloofd: /^(ja|j|geoorloofd|true|1)$/i.test(geo ?? ''), note: '', source: 'magister' });
        }
        n++;
      }
      if (n) dd.magisterImportedAt = new Date().toISOString();
    });
    toast(n ? `${n} regels ingelezen` : 'Geen geldige regels gevonden.', n ? 'ok' : 'fout');
    if (n) setText('');
  };

  return (
    <div className="dash">
      <Card title="Magister-gegevens inlezen" className="span2" sub={d.magisterImportedAt ? `Laatst ingelezen op ${fmtDM(d.magisterImportedAt.slice(0, 10))}` : 'Eenmalig je cijfers en afwezigheid uit Magister overnemen.'}>
        <div className="seg" style={{ marginBottom: 10 }}>
          <button className={kind === 'cijfers' ? 'on' : ''} onClick={() => setKind('cijfers')}>Cijfers</button>
          <button className={kind === 'afwezigheid' ? 'on' : ''} onClick={() => setKind('afwezigheid')}>Afwezigheid</button>
        </div>
        <p className="small muted">
          {kind === 'cijfers'
            ? 'Eén cijfer per regel: vak; omschrijving; cijfer; weging; datum (dd-mm-jjjj). Kopiëren uit een Magister-tabel of Excel werkt ook.'
            : `Eén registratie per regel: datum; lesuur; vak; soort (${ABS_TYPES.join(', ')}); geoorloofd (ja/nee).`}
        </p>
        <textarea
          className="textarea"
          style={{ minHeight: 160, fontFamily: 'ui-monospace, Menlo, monospace', fontSize: 13 }}
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder={kind === 'cijfers' ? 'Wiskunde; Hoofdstuk 3; 7,4; 2; 12-11-2026' : '14-11-2026; 3; Engels; te laat; nee'}
        />
        <div className="row" style={{ marginTop: 10 }}>
          <button className="btn primary" onClick={runImport}><Upload size={16} /> Inlezen</button>
          <label className="btn">
            Bestand kiezen (.csv)
            <input type="file" accept=".csv,.txt,.tsv" hidden onChange={(e) => { void e.target.files?.[0]?.text().then(setText); e.target.value = ''; }} />
          </label>
        </div>
      </Card>
      <Card title="Back-up">
        <p className="small">Een back-up is net zo versleuteld als je kluis. Alleen jij kunt hem openen.</p>
        <div className="stack" style={{ gap: 8 }}>
          <button className="btn" onClick={() => void exportBackup()}><Download size={16} /> Back-up downloaden</button>
          <label className="btn">
            <Upload size={16} /> Back-up terugzetten
            <input type="file" accept=".json" hidden onChange={(e) => { void importBackup(e.target.files?.[0]); e.target.value = ''; }} />
          </label>
        </div>
      </Card>
      <Card title="Wat dit apparaat wel en niet kan" className="span3">
        <ul style={{ margin: 0, paddingLeft: 18 }} className="small">
          <li>De stick wordt herkend aan de sleutel op de stick (met een eigen serienummer), niet aan het hardware-serienummer: een browser mag dat niet uitlezen.</li>
          <li>Het sleuteldeel dat bij Neon zou staan, wordt nu in deze browser bewaard. Een eigen server is nodig om dat deel echt los te houden.</li>
          <li>Automatisch starten bij het inloggen op de Mac en opnieuw starten na een crash vraagt een klein hulpprogramma op de Mac. De pagina's zelf kunnen op Vercel of op localhost staan.</li>
          <li>De AI draait volledig in deze pagina, zonder internet. Apple Intelligence kan pas meedoen met dat hulpprogramma op de Mac.</li>
        </ul>
      </Card>
    </div>
  );
}

function Sneltoetsen() {
  const rows: [string, string][] = [
    ['⌘K', 'Snel toevoegen'],
    ['⌘J', 'Zoeken of een vraag stellen'],
    ['⌘⇧L', 'Vergrendelen'],
    ['⌘1', 'Vandaag'],
    ['⌘2', 'Agenda'],
    ['⌘3', 'Planner'],
    ['⌘4', "To-do's"],
    ['⌘5', 'School'],
    ['⌘6', 'Cijfers'],
    ['⌘7', 'Afwezigheid'],
    ['⌘8', 'Financiën'],
    ['⌘9', 'Notities'],
  ];
  return (
    <Card title="Sneltoetsen">
      <table className="t">
        <tbody>
          {rows.map(([k, v]) => (
            <tr key={k}>
              <td style={{ width: 90 }}><kbd className="kbdkey">{k}</kbd></td>
              <td>{v}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </Card>
  );
}

export default function Instellingen() {
  const route = useRoute();
  const [tab, setTab] = useState<Tab>(TABS.some(([k]) => k === route[1]) ? (route[1] as Tab) : 'algemeen');
  useEffect(() => {
    if (TABS.some(([k]) => k === route[1])) setTab(route[1] as Tab);
  }, [route[1]]);
  return (
    <>
      <PageHead title="Instellingen" crumb="Instellingen" />
      <div className="tabs" style={{ marginBottom: 16 }}>
        {TABS.filter(([k]) => !(EXT && k === 'beveiliging')).map(([k, l]) => (
          <button key={k} className={tab === k ? 'on' : ''} onClick={() => setTab(k)}>{l}</button>
        ))}
      </div>
      {tab === 'algemeen' && <Algemeen />}
      {tab === 'rooster' && <Lestijden />}
      {tab === 'personen' && <Personen />}
      {tab === 'beveiliging' && <Beveiliging />}
      {tab === 'gegevens' && <Gegevens />}
      {tab === 'sneltoetsen' && <Sneltoetsen />}
    </>
  );
}
