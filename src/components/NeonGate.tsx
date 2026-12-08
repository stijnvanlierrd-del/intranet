import { FormEvent, ReactNode, useEffect, useState } from 'react';
import { KeyRound, Mail } from 'lucide-react';
import { currentUser, NeonUser, signIn } from '../lib/neon';
import { greeting } from '../lib/dates';

export default function NeonGate({ children }: { children: (user: NeonUser) => ReactNode }) {
  const [user, setUser] = useState<NeonUser | null | undefined>(undefined);
  const [email, setEmail] = useState('');
  const [pw, setPw] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    void currentUser().then(setUser);
  }, []);

  useEffect(() => {
    if (user === null) document.title = 'Aanmelden - Intranet';
  }, [user]);

  if (user === undefined) return <div className="lock gate-wait" />;
  if (user) return <>{children(user)}</>;

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    if (!email.trim() || !pw) return setError('Vul je e-mailadres en wachtwoord in.');
    setBusy(true);
    const err = await signIn(email.trim(), pw);
    if (err) {
      setBusy(false);
      return setError(err);
    }
    const u = await currentUser();
    setBusy(false);
    if (u) setUser(u);
    else setError('Aanmelden is niet gelukt. Probeer het opnieuw.');
  };

  return (
    <div className="lock">
      <header>
        <a className="wordmark adaptive" href="#/" aria-label="Intranet">
          <span className="long">Intranet</span>
          <span className="short" aria-hidden="true">I</span>
          <span className="dot">.</span>
        </a>
      </header>
      <div className="podium-container">
        <main className="podium">
          <h1>{greeting()},</h1>
          <form onSubmit={submit} autoComplete="on">
            <h2>Meld je aan met je account</h2>
            <div className="lf">
              <Mail size={16} />
              <input type="email" placeholder="E-mailadres" autoComplete="email" autoFocus value={email} onChange={(e) => setEmail(e.target.value)} />
            </div>
            <div className="lf">
              <KeyRound size={16} />
              <input type="password" placeholder="Wachtwoord" autoComplete="current-password" value={pw} onChange={(e) => setPw(e.target.value)} />
            </div>
            {error && <div className="lock-error">{error}</div>}
            <button className="lbtn" type="submit" disabled={busy}>
              {busy ? 'Even geduld…' : 'Aanmelden'}
            </button>
            <p className="lock-note">Je agenda wordt opgeslagen in je account. Nieuwe accounts aanmaken is niet mogelijk.</p>
          </form>
        </main>
      </div>
    </div>
  );
}
