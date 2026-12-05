import { FormEvent, ReactNode, useEffect, useState } from 'react';
import { CircleUser, KeyRound, Mail } from 'lucide-react';
import { currentUser, NeonUser, signIn, signUp } from '../lib/neon';
import { greeting } from '../lib/dates';

export default function NeonGate({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<NeonUser | null | undefined>(undefined);
  const [mode, setMode] = useState<'in' | 'up'>('in');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [pw, setPw] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    void currentUser().then(setUser);
  }, []);

  useEffect(() => {
    if (user === null) document.title = mode === 'in' ? 'Aanmelden - Intranet' : 'Account maken - Intranet';
  }, [user, mode]);

  if (user === undefined) return <div className="lock gate-wait" />;
  if (user) return <>{children}</>;

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    if (!email.trim() || !pw) return setError('Vul je e-mailadres en wachtwoord in.');
    if (mode === 'up' && pw.length < 8) return setError('Kies een wachtwoord van minimaal 8 tekens.');
    setBusy(true);
    const err = mode === 'in' ? await signIn(email.trim(), pw) : await signUp(name.trim() || email.split('@')[0], email.trim(), pw);
    if (err) {
      setBusy(false);
      return setError(err);
    }
    const u = await currentUser();
    setBusy(false);
    if (u) setUser(u);
    else setError(mode === 'up' ? 'Account gemaakt. Bevestig je e-mailadres en meld je daarna aan.' : 'Aanmelden is niet gelukt. Probeer het opnieuw.');
  };

  return (
    <div className="lock">
      <header>
        <a className="wordmark adaptive" href="#/" aria-label="Intranet">
          <span className="long">Intranet</span>
          <span className="short" aria-hidden="true">I</span>
          <span className="dot">.</span>
        </a>
        <span className="status-pill">
          <img src="./favicon.svg" alt="" width={18} height={18} />
          Stap 1 van 2
        </span>
      </header>
      <div className="podium-container">
        <main className="podium">
          <h1>{greeting()},</h1>
          <form onSubmit={submit} autoComplete="on">
            <h2>{mode === 'in' ? 'Meld je aan met je account' : 'Maak een account aan'}</h2>
            {mode === 'up' && (
              <div className="lf">
                <CircleUser size={17} fill="currentColor" stroke="#fff" strokeWidth={2.2} />
                <input placeholder="Je naam" autoComplete="name" value={name} onChange={(e) => setName(e.target.value)} />
              </div>
            )}
            <div className="lf">
              <Mail size={16} />
              <input type="email" placeholder="E-mailadres" autoComplete="email" autoFocus value={email} onChange={(e) => setEmail(e.target.value)} />
            </div>
            <div className="lf">
              <KeyRound size={16} />
              <input
                type="password"
                placeholder={mode === 'in' ? 'Wachtwoord' : 'Wachtwoord (minimaal 8 tekens)'}
                autoComplete={mode === 'in' ? 'current-password' : 'new-password'}
                value={pw}
                onChange={(e) => setPw(e.target.value)}
              />
            </div>
            {error && <div className="lock-error">{error}</div>}
            <button className="lbtn" type="submit" disabled={busy}>
              {busy ? 'Even geduld…' : mode === 'in' ? 'Aanmelden' : 'Account maken'}
            </button>
            <p className="lock-note">
              {mode === 'in' ? 'Nog geen account? ' : 'Heb je al een account? '}
              <button
                type="button"
                onClick={() => {
                  setMode(mode === 'in' ? 'up' : 'in');
                  setError('');
                }}
              >
                {mode === 'in' ? 'Account maken' : 'Aanmelden'}
              </button>
            </p>
            <p className="lock-note">Na het aanmelden open je je kluis met je eigen wachtwoord, stick of Touch ID.</p>
          </form>
        </main>
      </div>
    </div>
  );
}
