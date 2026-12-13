import { ReactNode, useEffect, useRef, useState } from 'react';
import { ChevronDown, ChevronLeft, ChevronsLeft, ChevronsRight, ChevronUp } from 'lucide-react';
import { useTitel } from './ui';

export function M6({ titel, tab, sub, terug, acties, paneel, children, className }: {
  titel: string;
  tab?: string;
  sub?: ReactNode;
  terug?: () => void;
  acties?: ReactNode;
  paneel?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  useTitel(tab ?? titel);
  return (
    <div className={`m6 ${className ?? ''}`}>
      <header className="m6-kop">
        {terug && <button className="m6-terug" aria-label="Terug" onClick={terug}><ChevronLeft size={20} strokeWidth={2.6} /></button>}
        <div className="m6-titel">
          <h1>{titel}<span>.</span></h1>
          {sub && <div className="m6-sub">{sub}</div>}
        </div>
        {acties && <div className="m6-acties">{acties}</div>}
      </header>
      <div className="m6-raster">
        <div className="m6-hoofd">{children}</div>
        {paneel}
      </div>
    </div>
  );
}

export function Paneel({ tabs, tab, onTab, children }: { tabs: [string, string][]; tab: string; onTab: (t: string) => void; children: ReactNode }) {
  const [dicht, setDicht] = useState(false);
  if (dicht) return <button className="m6-paneelopen" aria-label="Zijpaneel uitklappen" onClick={() => setDicht(false)}><ChevronsLeft size={18} /></button>;
  return (
    <aside className="m6-paneel">
      <div className="m6-paneeltabs" role="tablist">
        {tabs.map(([k, l]) => <button key={k} role="tab" aria-selected={tab === k} className={tab === k ? 'on' : ''} onClick={() => onTab(k)}>{l}</button>)}
        <button className="dicht" aria-label="Zijpaneel inklappen" onClick={() => setDicht(true)}><ChevronsRight size={16} /></button>
      </div>
      <div className="m6-paneelin">{children}</div>
    </aside>
  );
}

export function Widget({ titel, children, inklap = true, icoon, foot, className }: { titel: ReactNode; children: ReactNode; inklap?: boolean; icoon?: ReactNode; foot?: ReactNode; className?: string }) {
  const [open, setOpen] = useState(true);
  return (
    <section className={`m6-widget ${className ?? ''}`}>
      <header>
        <h3>{icoon}{titel}</h3>
        {inklap && <button aria-label={open ? 'Inklappen' : 'Uitklappen'} aria-expanded={open} onClick={() => setOpen(!open)}>{open ? <ChevronUp size={18} /> : <ChevronDown size={18} />}</button>}
      </header>
      {open && <div className="m6-widgetin">{children}</div>}
      {open && foot && <footer>{foot}</footer>}
    </section>
  );
}

export type MenuItem = [string, () => void, boolean?];

export function Menu({ label, items }: { label: string; items: MenuItem[] }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const sluit = (e: MouseEvent) => !ref.current?.contains(e.target as Node) && setOpen(false);
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    window.addEventListener('mousedown', sluit);
    window.addEventListener('keydown', esc);
    return () => { window.removeEventListener('mousedown', sluit); window.removeEventListener('keydown', esc); };
  }, [open]);
  return (
    <div className="m6-menu" ref={ref}>
      <button className="m6-menuknop" aria-haspopup="menu" aria-expanded={open} onClick={() => setOpen(!open)}>{label} <ChevronDown size={15} /></button>
      {open && (
        <div className="m6-menulijst" role="menu">
          {items.map(([l, fn, uit]) => <button key={l} role="menuitem" disabled={uit} onClick={() => { setOpen(false); fn(); }}>{l}</button>)}
        </div>
      )}
    </div>
  );
}

export function Rond({ titel, onClick, children, disabled }: { titel: string; onClick: () => void; children: ReactNode; disabled?: boolean }) {
  return <button className="m6-rond" title={titel} aria-label={titel} onClick={onClick} disabled={disabled}>{children}</button>;
}

export function Rij({ label, children }: { label: string; children: ReactNode }) {
  return <div className="m6-rij"><b>{label}</b><div>{children}</div></div>;
}

export function Keuzes({ opties, waarde, onKies }: { opties: [string, string][]; waarde: string; onKies: (k: string) => void }) {
  return (
    <ul className="m6-keuzes">
      {opties.map(([k, l]) => <li key={k}><button className={waarde === k ? 'on' : ''} aria-pressed={waarde === k} onClick={() => onKies(k)}>{l}</button></li>)}
    </ul>
  );
}

export function csv(rijen: (string | number)[][]): string {
  return rijen.map((r) => r.map((c) => {
    const s = String(c);
    return /[;"\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  }).join(';')).join('\n');
}

export function excel(titel: string, rijen: (string | number)[][]): string {
  const esc = (s: string | number) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;');
  return `<html><head><meta charset="utf-8"></head><body><table><caption>${esc(titel)}</caption>${rijen.map((r, i) => `<tr>${r.map((c) => (i ? `<td>${esc(c)}</td>` : `<th>${esc(c)}</th>`)).join('')}</tr>`).join('')}</table></body></html>`;
}

export function afdruk(titel: string, html: string) {
  const w = window.open('', '_blank');
  if (!w) return;
  w.document.write(`<!doctype html><html lang="nl"><head><meta charset="utf-8"><title>${titel}</title><style>body{font:12px Arial,sans-serif;margin:24px}h1{font-size:20px;color:#1a8cf0}table{border-collapse:collapse;width:100%}th,td{border:1px solid #ccc;padding:4px 6px;text-align:left}th{background:#eee}</style></head><body><h1>${titel}</h1>${html}</body></html>`);
  w.document.close();
  w.focus();
  w.print();
}

export function tabelHtml(rijen: (string | number)[][]): string {
  const esc = (s: string | number) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;');
  return `<table>${rijen.map((r, i) => `<tr>${r.map((c) => (i ? `<td>${esc(c)}</td>` : `<th>${esc(c)}</th>`)).join('')}</tr>`).join('')}</table>`;
}
