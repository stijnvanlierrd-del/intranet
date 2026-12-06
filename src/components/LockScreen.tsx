import { EXT } from '../lib/mode';
import { FormEvent, useEffect, useRef, useState } from 'react';
import { CircleUser, Cloud, Fingerprint, KeyRound, ShieldCheck, Usb } from 'lucide-react';
import { greeting } from '../lib/dates';
import { unsealJson } from '../lib/crypto';
import { openSession, scheduleSave } from '../lib/store';
import { seedVault } from '../lib/seed';
import { VaultData } from '../lib/types';
import {
  canPickFolders, createVault, readVaultFile, dirReady, getDir, Header, isLocalhost, loadHeader, newestCopy, parseStick, pickFolder,
  readStickFromDir, saveHeader, saveVaultFile, setDir, StickKey, stickKeyFile, unlockWithPasskey, unlockWithPassword,
  Unlocked, VaultFile, writeStickToDir, sameUser, unlockWithUser, addUserWrap,
} from '../lib/vault';
import { sealJson } from '../lib/crypto';
import { download } from './ui';
import { forgetRemembered, loadRemembered, rememberPreference, saveRemembered, setRememberPreference } from '../lib/remember';

type Step = 'name' | 'password' | 'stick' | 'unlock';

function Wordmark() {
  return (
    <a className="wordmark adaptive" href="#/" aria-label="Intranet">
      <span className="long">Intranet</span>
      <span className="short" aria-hidden="true">I</span>
      <span className="dot">.</span>
    </a>
  );
}

function Art() {
  return (
    <div className="lock-art" aria-hidden="true">
      <div className="lock-glow" />
      <div className="glass-orb" style={{ width: 300, height: 300, right: 80, top: 380 }} />
      <div className="glass-card-art tall" style={{ right: 40, top: 470, width: 340 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, fontWeight: 800, fontSize: 20 }}>
          <ShieldCheck size={26} /> Kluis
        </div>
        <div style={{ fontFamily: 'Open Sans', fontSize: 13, marginTop: 8, color: '#25292f' }}>
          Drie sleutels: je stick, je wachtwoord en een sleuteldeel. Alles versleuteld met AES-256-GCM.
        </div>
        <div className="glass-chip">
          <Usb size={18} /> Stick + <Fingerprint size={18} /> Touch ID
        </div>
        <img className="glass-img" src="./kluis.svg" alt="" width={96} height={96} />
        <div className="glass-lines">
          <span style={{ width: '82%' }} />
          <span style={{ width: '64%' }} />
          <span style={{ width: '74%' }} />
        </div>
      </div>
    </div>
  );
}

async function openVault(header: Header, unlocked: Unlocked, stick: StickKey | null) {
  if (EXT) {
    const dir = await getDir('stickDir');
    if (!dir || !(await dirReady(dir, true))) throw new Error('Steek je USB-stick erin en kies hem met "Stick kiezen". Al je gegevens staan op de stick.');
  }
  const { file, source, all } = await newestCopy();
  let data: VaultData;
  if (file) {
    data = await unsealJson<VaultData>(unlocked.key, file.payload);
  } else {
    data = seedVault(header.name);
  }
  openSession({ header, unlocked, stick }, data, source || 'nieuw');
  const stale = all.some((c) => c.updatedAt !== file?.updatedAt) || all.length < (EXT ? 1 : 3);
  if (stale) scheduleSave(200);
}

export default function LockScreen({ reason }: { reason?: string }) {
  const [header, setHeader] = useState<Header | null>(() => loadHeader());
  const [step, setStep] = useState<Step>(header ? 'unlock' : 'name');
  const [name, setName] = useState('');
  const [pw, setPw] = useState('');
  const [pw2, setPw2] = useState('');
  const [stick, setStick] = useState<StickKey | null>(null);
  const [stickFromDir, setStickFromDir] = useState(false);
  const [stickNeedsPermission, setStickNeedsPermission] = useState(false);
  const [error, setError] = useState(reason ?? '');
  const [busy, setBusy] = useState(false);
  const [created, setCreated] = useState<{ header: Header; stick: StickKey; unlocked: Unlocked } | null>(null);
  const [savedKey, setSavedKey] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const restoreRef = useRef<HTMLInputElement>(null);
  const [terms, setTerms] = useState(false);
  const [icloudSet, setIcloudSet] = useState(false);
  const [remember, setRemember] = useState(() => rememberPreference());

  useEffect(() => {
    if (step !== 'unlock') return;
    let alive = true;
    void loadRemembered().then((r) => {
      if (!alive || !r) return;
      setName((v) => v || r.name);
      setPw((v) => v || r.password);
    });
    return () => {
      alive = false;
    };
  }, [step]);

  const keepLogin = async (user: string, password: string) => {
    setRememberPreference(remember);
    if (remember) await saveRemembered(user.trim(), password);
    else await forgetRemembered();
  };

  useEffect(() => {
    document.title = header ? 'Ontgrendelen - Intranet' : 'Aanmelden';
  }, [header]);

  useEffect(() => {
    if (step !== 'unlock') return;
    let alive = true;
    const probe = async () => {
      const dir = await getDir('stickDir');
      if (!dir) return;
      if (!(await dirReady(dir, false))) {
        if (alive) setStickNeedsPermission(true);
        return;
      }
      const s = await readStickFromDir(dir);
      if (!alive) return;
      setStickNeedsPermission(false);
      if (s) {
        setStick(s);
        setStickFromDir(true);
      } else if (stickFromDir) {
        setStick(null);
        setStickFromDir(false);
      }
    };
    void probe();
    const t = window.setInterval(probe, 4000);
    return () => {
      alive = false;
      window.clearInterval(t);
    };
  }, [step, stickFromDir]);

  const connectStick = async () => {
    setError('');
    const dir = await getDir('stickDir');
    if (dir && (await dirReady(dir, true))) {
      const s = await readStickFromDir(dir);
      if (s) {
        setStick(s);
        setStickFromDir(true);
        setStickNeedsPermission(false);
        return;
      }
    }
    fileRef.current?.click();
  };

  const onStickFile = async (f: File | undefined) => {
    if (!f) return;
    try {
      const s = parseStick(await f.text());
      if (header && s.stickId !== header.stickId) throw new Error('Deze stick hoort niet bij deze kluis (ander serienummer).');
      setStick(s);
      setStickFromDir(false);
      setError('');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Kan de stick-sleutel niet lezen.');
    }
  };

  const onRestore = async (f: File | undefined) => {
    if (!f) return;
    try {
      const file = JSON.parse(await f.text()) as VaultFile;
      if (!file.header || !file.payload) throw new Error();
      saveHeader(file.header);
      await saveVaultFile('local', file);
      setHeader(file.header);
      setStep('unlock');
      setError('Back-up teruggezet. Log in met je gebruikersnaam en wachtwoord.');
    } catch {
      setError('Dit is geen geldige back-up van je kluis.');
    }
  };

  const openExisting = async () => {
    setError('');
    if (!canPickFolders()) {
      restoreRef.current?.click();
      return;
    }
    try {
      const dir = await pickFolder(EXT ? 'stick' : 'intranet-icloud');
      await setDir(EXT ? 'stickDir' : 'icloudDir', dir);
      const file = await readVaultFile(EXT ? 'stickDir' : 'icloudDir');
      if (!file?.header) {
        setError(EXT ? 'Op deze stick staat geen kluis. Kies je USB-stick.' : 'In deze map staat geen kluis. Kies je Intranet-map in iCloud Drive.');
        return;
      }
      saveHeader(file.header);
      if (!EXT) await saveVaultFile('local', file);
      setHeader(file.header);
      setStep('unlock');
      setError(file.header.passkey ? 'Kluis gevonden. Log in met je wachtwoordsleutel of je wachtwoord.' : 'Kluis gevonden. Log in met je wachtwoord.');
    } catch (err) {
      if (err instanceof Error && err.name !== 'AbortError') setError(err.message);
    }
  };

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    if (step === 'name') {
      if (!name.trim()) return setError('Vul je gebruikersnaam in.');
      setStep('password');
      return;
    }
    if (step === 'password') {
      if (pw.length < 8) return setError('Kies een wachtwoord van minimaal 8 tekens.');
      if (pw !== pw2) return setError('De wachtwoorden zijn niet hetzelfde.');
      setBusy(true);
      try {
        const res = await createVault(name.trim(), pw, 'Mijn stick');
        setCreated(res);
        setStep('stick');
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Aanmaken mislukt.');
      }
      setBusy(false);
      return;
    }
    if (step === 'stick') {
      if (!created) return;
      if (!savedKey) return setError('Zet eerst de stick-sleutel op je stick.');
      setBusy(true);
      saveHeader(created.header);
      const data = seedVault(created.header.name);
      await keepLogin(created.header.name, pw);
      openSession({ header: created.header, unlocked: created.unlocked, stick: created.stick }, data, 'nieuw');
      const payload = await sealJson(created.unlocked.key, data);
      await saveVaultFile(EXT ? 'stickDir' : 'local', { header: created.header, payload, updatedAt: data.updatedAt });
      scheduleSave(100);
      return;
    }
    if (!header) return;
    if (!name.trim()) return setError('Vul je gebruikersnaam in.');
    if (!pw) return setError('Vul je wachtwoord in.');
    setBusy(true);
    try {
      if (stick) {
        if (!sameUser(header, name)) throw new Error('Gebruikersnaam of wachtwoord klopt niet.');
        const unlocked = await unlockWithPassword(header, pw, stick);
        const h = header.wraps.pwUser ? header : await addUserWrap(header, unlocked, pw);
        if (h !== header) saveHeader(h);
        await keepLogin(name, pw);
        await openVault(h, unlocked, stick);
      } else {
        const unlocked = await unlockWithUser(header, name, pw);
        await keepLogin(name, pw);
        await openVault(header, unlocked, null);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Ontgrendelen mislukt.');
      setBusy(false);
    }
  };

  const passkey = async () => {
    if (!header) return;
    setError('');
    if (!header.passkey) {
      setError('Je hebt nog geen passkey. Ontgrendel met je wachtwoord en zet Touch ID aan bij Instellingen.');
      return;
    }
    setBusy(true);
    try {
      const unlocked = await unlockWithPasskey(header, stick);
      await openVault(header, unlocked, stick);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Passkey mislukt.');
      setBusy(false);
    }
  };

  const chooseStickFolder = async () => {
    if (!created) return;
    try {
      const dir = await pickFolder('stick');
      await writeStickToDir(dir, created.stick);
      await setDir('stickDir', dir);
      setSavedKey(true);
      setError('');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Map kiezen mislukt.');
    }
  };

  const chooseIcloudFolder = async () => {
    try {
      const dir = await pickFolder('intranet-icloud');
      await setDir('icloudDir', dir);
      setIcloudSet(true);
      setError('');
    } catch (e) {
      if (e instanceof Error && e.name !== 'AbortError') setError(e.message);
    }
  };

  const downloadKey = () => {
    if (!created) return;
    download('intranet.stick', stickKeyFile(created.stick));
    setSavedKey(true);
    setError('');
  };

  const g = greeting();
  const firstName = header?.name?.split(' ')[0];

  return (
    <div className="lock">
      <header>
        <Wordmark />
        {header ? (
          <span className="status-pill">
            <img src="./favicon.svg" alt="" width={18} height={18} />
            Vergrendeld
          </span>
        ) : (
          <button type="button" className="status-pill" onClick={() => restoreRef.current?.click()} title="Een back-up van je kluis terugzetten">
            <img src="./favicon.svg" alt="" width={18} height={18} />
            Back-up terugzetten
          </button>
        )}
      </header>
      <Art />
      <div className="podium-container">
        <main className="podium">
          <h1>
            {g}
            {firstName ? ` ${firstName}` : ''},
          </h1>
          <form onSubmit={submit} autoComplete="on">
            {step === 'name' && (
              <>
                <h2>Vul je gebruikersnaam in</h2>
                <div className="lf disabled">
                  <ShieldCheck size={17} fill="currentColor" stroke="#f0f2f5" strokeWidth={2.2} />
                  <input disabled value={EXT ? "Nieuwe kluis op je USB-stick" : "Nieuwe kluis op deze Mac"} aria-label="Kluis" />
                </div>
                <div className="lf">
                  <CircleUser size={17} fill="currentColor" stroke="#fff" strokeWidth={2.2} />
                  <input placeholder="Je gebruikersnaam" value={name} onChange={(e) => setName(e.target.value)} />
                </div>
                {error && <div className="lock-error">{error}</div>}
                <button className="lbtn" type="submit">Doorgaan</button>
                <div className="divider">
                  <span>of</span>
                </div>
                <button className="lbtn outline" type="button" onClick={() => void openExisting()}>
                  {EXT ? <><Usb size={16} /> Bestaande kluis op stick openen</> : <><Fingerprint size={16} /> Inloggen met wachtwoordsleutel</>}
                </button>
              </>
            )}
            {step === 'password' && (
              <>
                <h2>Kies een wachtwoord voor je kluis</h2>
                <div className="lf">
                  <KeyRound size={16} />
                  <input type="password" autoFocus placeholder="Wachtwoord (minimaal 8 tekens)" value={pw} onChange={(e) => setPw(e.target.value)} />
                </div>
                <div className="lf">
                  <KeyRound size={16} />
                  <input type="password" placeholder="Herhaal wachtwoord" value={pw2} onChange={(e) => setPw2(e.target.value)} />
                </div>
                {error && <div className="lock-error">{error}</div>}
                <button className="lbtn" type="submit" disabled={busy}>
                  {busy ? 'Sleutels maken…' : 'Kluis aanmaken'}
                </button>
                <p className="lock-note">
                  Je wachtwoord wordt nergens opgeslagen. Vergeet je het, dan kan niemand je kluis meer openen.{' '}
                  <button type="button" onClick={() => setStep('name')}>Terug</button>
                </p>
              </>
            )}
            {step === 'stick' && created && (
              <>
                <h2>Zet de sleutel op je USB-stick</h2>
                <div className={`lf ${savedKey ? 'ok' : 'disabled'}`}>
                  <Usb size={16} />
                  <span>{savedKey ? `Stick ${created.stick.stickId} klaar` : `Serienummer ${created.stick.stickId}`}</span>
                </div>
                {canPickFolders() ? (
                  <button className="lbtn outline" type="button" onClick={chooseStickFolder} style={{ marginBottom: 12 }}>
                    <Usb size={16} /> Stick kiezen en sleutel opslaan
                  </button>
                ) : null}
                {!EXT && (
                  <button className="lbtn outline" type="button" onClick={downloadKey} style={{ marginBottom: 20 }}>
                    <KeyRound size={16} /> Sleutelbestand downloaden
                  </button>
                )}
                {error && <div className="lock-error">{error}</div>}
                {canPickFolders() && !EXT && (
                  <button className={`lbtn outline ${icloudSet ? 'done' : ''}`} type="button" onClick={chooseIcloudFolder} style={{ marginBottom: 20 }}>
                    <Cloud size={16} /> {icloudSet ? 'iCloud Drive-map gekozen' : 'iCloud Drive-map kiezen voor je gegevens'}
                  </button>
                )}
                <button className="lbtn" type="submit" disabled={busy}>Naar mijn intranet</button>
                <p className="lock-note">
                  {EXT
                    ? 'Je sleutel en al je gegevens komen versleuteld op de USB-stick. Zonder stick opent het intranet niet.'
                    : canPickFolders()
                    ? 'Op de stick komt alleen de sleutel. Je gegevens gaan versleuteld naar iCloud Drive (maak daar bijvoorbeeld een map Intranet).'
                    : 'Bewaar het bestand intranet.stick op je USB-stick. Bij het ontgrendelen kies je dat bestand.'}
                </p>
              </>
            )}
            {step === 'unlock' && header && (
              <>
                <h2>Log in met je gebruikersnaam en wachtwoord</h2>
                <div className="lf">
                  <CircleUser size={17} fill="currentColor" stroke="#fff" strokeWidth={2.2} />
                  <input autoFocus name="username" placeholder="Je gebruikersnaam" value={name} onChange={(e) => setName(e.target.value)} autoComplete="username" />
                </div>
                <div className="lf">
                  <KeyRound size={16} />
                  <input type="password" name="password" placeholder="Je wachtwoord" value={pw} onChange={(e) => setPw(e.target.value)} autoComplete="current-password" />
                </div>
                <label className="remember-line">
                  <input type="checkbox" checked={remember} onChange={(e) => setRemember(e.target.checked)} />
                  <span>Gebruikersnaam en wachtwoord onthouden op deze Mac</span>
                </label>
                <div className="stick-line">
                  <Usb size={14} />
                  <span>{stick ? `Stick ${stick.stickId} herkend` : stickNeedsPermission ? 'Stick gevonden, toegang nodig' : EXT ? 'Geen stick: steek hem erin' : 'Geen stick (niet nodig)'}</span>
                  <button type="button" onClick={connectStick}>{stick ? 'Wijzig' : stickNeedsPermission ? 'Verbinden' : 'Stick kiezen'}</button>
                </div>
                {error && <div className="lock-error">{error}</div>}
                <button className="lbtn" type="submit" disabled={busy}>
                  {busy ? 'Inloggen…' : 'Inloggen'}
                </button>
                <div className="divider">
                  <span>of</span>
                </div>
                <button className="lbtn outline" type="button" onClick={passkey} disabled={busy}>
                  <Fingerprint size={16} /> Inloggen met wachtwoordsleutel
                </button>
                {isLocalhost() && header.wraps.passkeyOnly && !stick && (
                  <p className="lock-note">Op localhost kan dit ook zonder stick.</p>
                )}
              </>
            )}
          </form>
          <input ref={fileRef} type="file" accept=".stick,.json,application/json" hidden onChange={(e) => void onStickFile(e.target.files?.[0])} />
          <input ref={restoreRef} type="file" accept=".json,application/json" hidden onChange={(e) => void onRestore(e.target.files?.[0])} />
        </main>
      </div>
      <footer>
        <a className="product-link" href="#/">Intranet</a>
        <a
          href="#/"
          title="Draait op je eigen Mac, zonder datacenter"
          onClick={(e) => {
            e.preventDefault();
            setTerms(true);
          }}
        >
          Groen aangedreven
        </a>
        <a
          href="#/"
          title="Bekijk de voorwaarden"
          onClick={(e) => {
            e.preventDefault();
            setTerms(true);
          }}
        >
          Voorwaarden
        </a>
      </footer>
      {terms && (
        <div className="overlay" onClick={() => setTerms(false)}>
          <div className="modal" role="dialog" aria-label="Voorwaarden" onClick={(e) => e.stopPropagation()} style={{ maxWidth: 520 }}>
            <div className="modal-head"><h3>Voorwaarden</h3></div>
            <div className="modal-body">
              <p>{EXT ? 'Intranet is alleen voor jou. Je gegevens worden versleuteld met AES-256-GCM en staan alleen op je USB-stick, samen met je sleutel. In de browser blijft niets achter.' : 'Intranet is alleen voor jou. Je gegevens worden versleuteld met AES-256-GCM en opgeslagen in je eigen iCloud Drive (en in deze browser). Op de USB-stick staat alleen je sleutel.'}</p>
              <p>Zonder je gebruikersnaam en wachtwoord (of je stick met wachtwoordsleutel) kan niemand je kluis openen, ook wij niet. Ben je je wachtwoord kwijt, dan opent alleen je stick met je wachtwoordsleutel de kluis nog. Bewaar dus een reservekopie van de stick-sleutel.</p>
            </div>
            <div className="modal-foot"><button className="btn primary" onClick={() => setTerms(false)}>Sluiten</button></div>
          </div>
        </div>
      )}
    </div>
  );
}
