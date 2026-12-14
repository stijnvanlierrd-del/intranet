import { CijferKolom, CijferWaarde, VaultData } from './types';

export function getal(v: string | undefined): number | null {
  if (!v) return null;
  const n = Number(v.replace(',', '.'));
  return Number.isFinite(n) && n >= 1 && n <= 10 ? n : null;
}

export const toon = (n: number | null) => (n === null ? '' : n.toFixed(1).replace('.', ','));

export function waarde(d: VaultData, kolomId: string, leerlingId: string): CijferWaarde | undefined {
  return d.cijfers[kolomId]?.[leerlingId];
}

export function telt(w: CijferWaarde | undefined): number | null {
  if (!w || w.telt === false || w.inhalen || w.vrij) return null;
  return getal(w.v);
}

/** Gewogen gemiddelde; een herkansingskolom vervangt het origineel als die hoger is. */
export function gemiddelde(d: VaultData, kolommen: CijferKolom[], leerlingId: string): number | null {
  let som = 0;
  let wt = 0;
  for (const k of kolommen) {
    if (k.kop.startsWith('H-')) continue;
    let c = telt(waarde(d, k.id, leerlingId));
    const her = kolommen.find((x) => x.kop === `H-${k.kop}`);
    const h = her ? telt(waarde(d, her.id, leerlingId)) : null;
    if (h !== null && (c === null || h > c)) c = h;
    if (c === null || k.weging <= 0) continue;
    som += c * k.weging;
    wt += k.weging;
  }
  return wt ? Math.round((som / wt) * 10) / 10 : null;
}

export function kolommenVan(d: VaultData, groep: string, vak: string): CijferKolom[] {
  return d.kolommen.filter((k) => k.groep === groep && k.vak === vak).sort((a, b) => a.periode - b.periode || (a.afname ?? '').localeCompare(b.afname ?? '') || a.kop.localeCompare(b.kop));
}

export function volgendeKop(d: VaultData, groep: string, vak: string, voor = 'T'): string {
  const n = d.kolommen.filter((k) => k.groep === groep && k.vak === vak && k.kop.startsWith(voor)).length + 1;
  return `${voor}${n}`;
}

/** Bij Grieks en Latijn is 5,0 het laagste cijfer: lager wordt afgerond naar 5,0. */
export const MINIMUM_VAK = /grieks|latijn/i;
export function ondergrens(d: VaultData, kolomId: string, v: string): string {
  const k = d.kolommen.find((x) => x.id === kolomId);
  const n = getal(v);
  return k && MINIMUM_VAK.test(k.vak) && n !== null && n < 5 ? '5,0' : v;
}
