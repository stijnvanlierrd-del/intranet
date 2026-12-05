import { createAuthClient } from '@neon/neon-js/auth';

const URL = import.meta.env.VITE_NEON_AUTH_URL ?? 'https://ep-summer-cloud-bgetfhbq.neonauth.c-9.eu-central-1.aws.neon.tech/neondb/auth';

export const authClient = createAuthClient(URL);

export interface NeonUser {
  name: string;
  email: string;
}

export async function currentUser(): Promise<NeonUser | null> {
  try {
    const r = await authClient.getSession();
    const u = r.data?.user;
    return r.data?.session && u ? { name: u.name ?? '', email: u.email } : null;
  } catch {
    return null;
  }
}

function dutch(message: string | undefined): string {
  const m = (message ?? '').toLowerCase();
  if (m.includes('invalid email or password') || m.includes('invalid password') || m.includes('user not found')) return 'E-mailadres of wachtwoord klopt niet.';
  if (m.includes('already exists')) return 'Er bestaat al een account met dit e-mailadres.';
  if (m.includes('password') && (m.includes('short') || m.includes('least'))) return 'Het wachtwoord is te kort (minimaal 8 tekens).';
  if (m.includes('invalid email')) return 'Dit is geen geldig e-mailadres.';
  if (m.includes('verify') || m.includes('verified')) return 'Bevestig eerst je e-mailadres via de link in je mail.';
  if (m.includes('fetch') || m.includes('network')) return 'Geen verbinding met de aanmeldserver.';
  return 'Aanmelden is niet gelukt. Probeer het opnieuw.';
}

export async function signIn(email: string, password: string): Promise<string | null> {
  try {
    const r = await authClient.signIn.email({ email, password });
    return r.error ? dutch(r.error.message) : null;
  } catch (e) {
    return dutch(e instanceof Error ? e.message : '');
  }
}

export async function signUp(name: string, email: string, password: string): Promise<string | null> {
  try {
    const r = await authClient.signUp.email({ name, email, password });
    return r.error ? dutch(r.error.message) : null;
  } catch (e) {
    return dutch(e instanceof Error ? e.message : '');
  }
}

export async function signOut(): Promise<void> {
  try {
    await authClient.signOut();
  } finally {
    location.reload();
  }
}
