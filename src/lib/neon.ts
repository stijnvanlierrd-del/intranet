import { createClient } from '@neon/neon-js';

const DB_URL: string = import.meta.env.VITE_NEON_DATABASE_URL ?? 'https://ep-summer-cloud-bgetfhbq.c-9.eu-central-1.aws.neon.tech/neondb';

export const neon = createClient(DB_URL);
export const authClient = neon.auth;

export interface NeonUser {
  id: string;
  name: string;
  email: string;
}

export async function currentUser(): Promise<NeonUser | null> {
  try {
    const r = await authClient.getSession();
    const u = r.data?.user;
    return r.data?.session && u ? { id: u.id, name: u.name ?? '', email: u.email } : null;
  } catch {
    return null;
  }
}

function dutch(message: string | undefined): string {
  const m = (message ?? '').toLowerCase();
  if (m.includes('invalid') || m.includes('credentials') || m.includes('user not found')) return 'E-mailadres of wachtwoord klopt niet.';
  if (m.includes('verify') || m.includes('verified')) return 'Bevestig eerst je e-mailadres via de link in je mail.';
  if (m.includes('fetch') || m.includes('network')) return 'Geen verbinding met de aanmeldserver.';
  if (m.includes('too many') || m.includes('rate')) return 'Te veel pogingen. Wacht even en probeer het opnieuw.';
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

export async function signOut(): Promise<void> {
  try {
    await authClient.signOut();
  } finally {
    location.reload();
  }
}
