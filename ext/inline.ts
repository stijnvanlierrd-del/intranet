import { addDays, EigenLes, isOpen, relDay, sortLessen, todayIso } from './lesuren';

export const MARK = 'data-intranet';
const TIME_RE = /(\d{1,2}):(\d{2})\s*[-–]\s*(\d{1,2}):(\d{2})/;
const MONTHS = ['januari', 'februari', 'maart', 'april', 'mei', 'juni', 'juli', 'augustus', 'september', 'oktober', 'november', 'december'];
const DATE_RE = new RegExp(`(\\d{1,2})\\s+(${MONTHS.join('|')})`, 'i');
const PILL_WORDS = /^(huiswerk|toets|proefwerk|schriftelijk|mondeling|tentamen|informatie|notitie|vervalt|gewijzigd)$/i;

const ours = (el: Element) => !!el.closest(`[${MARK}]`);
const minutes = (h: string, m: string) => Number(h) * 60 + Number(m);

function metaElements(): HTMLElement[] {
  const out = new Set<HTMLElement>();
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  for (let n = walker.nextNode(); n; n = walker.nextNode()) {
    const el = n.parentElement;
    if (!el || ours(el) || !TIME_RE.test(n.textContent ?? '')) continue;
    if ((el.textContent ?? '').length > 80) continue;
    if (el.closest('header, nav, aside, [role="navigation"], input, textarea, select')) continue;
    out.add(el);
  }
  return [...out];
}

function rowOf(meta: HTMLElement, all: HTMLElement[]): HTMLElement | null {
  let a: HTMLElement = meta;
  for (let i = 0; i < 10 && a.parentElement && a.parentElement !== document.body; i++) {
    const p: HTMLElement = a.parentElement;
    if (all.some((m) => m !== meta && p.contains(m) && !a.contains(m))) return a;
    a = p;
  }
  return null;
}

function dateNear(container: HTMLElement): string | null {
  let node: Element | null = container;
  for (let up = 0; up < 5 && node; up++) {
    let sib: Element | null = node.previousElementSibling;
    for (let k = 0; k < 4 && sib; k++) {
      if (!ours(sib)) {
        const m = (sib.textContent ?? '').match(DATE_RE);
        if (m && (sib.textContent ?? '').length < 60) return toIso(Number(m[1]), MONTHS.indexOf(m[2].toLowerCase()));
      }
      sib = sib.previousElementSibling;
    }
    node = node.parentElement;
  }
  return null;
}

function toIso(day: number, month: number): string {
  const now = new Date();
  let y = now.getFullYear();
  if (month < now.getMonth() - 6) y += 1;
  else if (month > now.getMonth() + 6) y -= 1;
  return `${y}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

function textNodes(root: Node): Text[] {
  const out: Text[] = [];
  const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  for (let n = w.nextNode(); n; n = w.nextNode()) if ((n.textContent ?? '').trim()) out.push(n as Text);
  return out;
}

function startOf(row: HTMLElement): number {
  const m = (row.textContent ?? '').match(TIME_RE);
  return m ? minutes(m[1], m[2]) : 0;
}

function pillOf(row: HTMLElement): HTMLElement | null {
  for (const t of textNodes(row)) {
    if (!PILL_WORDS.test((t.textContent ?? '').trim())) continue;
    let el = t.parentElement;
    while (el && el.parentElement && el.parentElement !== row && (el.parentElement.textContent ?? '').trim() === (t.textContent ?? '').trim()) el = el.parentElement;
    return el;
  }
  return null;
}

export interface Group {
  container: HTMLElement;
  rows: HTMLElement[];
  date: string | null;
}

export function findGroups(): Group[] {
  const metas = metaElements();
  const map = new Map<HTMLElement, HTMLElement[]>();
  for (const m of metas) {
    const r = rowOf(m, metas) ?? (m.closest('li') as HTMLElement | null);
    if (!r?.parentElement || ours(r)) continue;
    if (getComputedStyle(r).position === 'absolute') continue;
    const list = map.get(r.parentElement) ?? [];
    if (!list.includes(r)) list.push(r);
    map.set(r.parentElement, list);
  }
  return [...map.entries()].map(([container, rows]) => ({ container, rows, date: dateNear(container) }));
}

function makeRow(template: HTMLElement, pillTemplate: HTMLElement | null, l: EigenLes, withDay: boolean, onOpen: (id: string) => void): HTMLElement {
  const clone = template.cloneNode(true) as HTMLElement;
  clone.querySelectorAll('[id]').forEach((e) => e.removeAttribute('id'));
  clone.removeAttribute('id');
  const strip = (e: Element) => e.classList.remove('active', 'selected', 'is-active', 'current', 'cancelled', 'vervallen');
  strip(clone);
  clone.querySelectorAll('*').forEach(strip);
  pillOf(clone)?.remove();
  clone.querySelectorAll('svg, img, i').forEach((e) => e.remove());

  const texts = textNodes(clone);
  const meta = texts.find((t) => TIME_RE.test(t.textContent ?? ''));
  const nr = texts.find((t) => /^\s*\d{1,2}\s*$/.test(t.textContent ?? '') && t !== meta);
  const title = texts.find((t) => t !== meta && t !== nr && !/^\s*[•·|-]\s*$/.test(t.textContent ?? ''));
  const metaText = [withDay ? relDay(l.date) : '', `${l.start.replace(/^0/, '')} - ${l.end.replace(/^0/, '')}`, l.lokaal].filter(Boolean).join(' • ');
  const metaEl = meta?.parentElement ?? null;
  if (meta) {
    if (metaEl && (metaEl.textContent ?? '').length < 80) metaEl.textContent = metaText;
    else meta.textContent = metaText;
  }
  if (nr) nr.textContent = l.uur ? String(l.uur) : '';
  if (title) title.textContent = `${l.vak}${l.groep ? ` · ${l.groep}` : ''}`;
  textNodes(clone).forEach((t) => {
    if (t !== meta && t !== nr && t !== title && t.parentElement && !metaEl?.contains(t)) {
      if (!t.parentElement.contains(title ?? null)) t.textContent = '';
    }
  });

  const status = l.verantwoord ? 'Verantwoord' : isOpen(l) ? 'Te verantwoorden' : '';
  if (status) {
    let pill: HTMLElement;
    if (pillTemplate) {
      pill = pillTemplate.cloneNode(true) as HTMLElement;
      pill.querySelectorAll('svg, img, i').forEach((e) => e.remove());
      const t = textNodes(pill)[0];
      if (t) t.textContent = status;
      else pill.textContent = status;
    } else {
      pill = document.createElement('span');
      pill.textContent = status;
      pill.style.cssText = 'display:inline-flex;align-items:center;padding:2px 9px;border-radius:999px;color:#fff;font-size:12px;font-weight:600;white-space:nowrap;margin-left:auto;';
    }
    pill.style.background = l.verantwoord ? '#0a6cbf' : '#f97839';
    pill.style.borderColor = 'transparent';
    pill.style.color = '#fff';
    const holder = (metaEl?.parentElement ?? clone) as HTMLElement;
    holder.appendChild(pill);
  }

  clone.setAttribute(MARK, 'row');
  clone.dataset.id = l.id;
  clone.title = l.verantwoord ? 'Eigen lesuur · verantwoording bekijken' : 'Eigen lesuur · klik om te verantwoorden';
  clone.style.cursor = 'pointer';
  clone.addEventListener(
    'click',
    (e) => {
      e.preventDefault();
      e.stopPropagation();
      onOpen(l.id);
    },
    true,
  );
  return clone;
}

export function injectRows(lessen: EigenLes[], showOpen: boolean, onOpen: (id: string) => void): boolean {
  const groups = findGroups();
  if (!groups.length) return false;
  const t = todayIso();
  const sig = (l: EigenLes, day: boolean) => `${l.id}|${l.date}|${l.start}|${l.end}|${l.vak}|${l.groep}|${l.lokaal}|${l.uur ?? ''}|${l.verantwoord ? 1 : isOpen(l) ? 2 : 0}|${day ? 1 : 0}`;
  let firstWithDate = true;
  for (const g of groups) {
    const template = [...g.rows].sort((a, b) => a.querySelectorAll('*').length - b.querySelectorAll('*').length)[0];
    const pillTemplate = g.rows.map(pillOf).find(Boolean) ?? null;
    const want: { l: EigenLes; day: boolean }[] = [];
    if (g.date) {
      const isFirst = firstWithDate;
      firstWithDate = false;
      if (showOpen && isFirst) sortLessen(lessen.filter((l) => isOpen(l) && l.date < g.date! && l.date >= addDays(t, -60))).forEach((l) => want.push({ l, day: true }));
      sortLessen(lessen.filter((l) => l.date === g.date)).forEach((l) => want.push({ l, day: false }));
    }
    const present = [...g.container.querySelectorAll<HTMLElement>(`:scope > [${MARK}="row"]`)];
    const wantSig = want.map((w) => sig(w.l, w.day)).join(';');
    const haveSig = present.map((p) => p.dataset.sig ?? '').join(';');
    if (wantSig === haveSig) continue;
    present.forEach((p) => p.remove());
    for (const w of want) {
      const row = makeRow(template, pillTemplate, w.l, w.day, onOpen);
      row.dataset.sig = sig(w.l, w.day);
      if (w.day) {
        const firstReal = g.rows.find((r) => r.parentElement === g.container) ?? null;
        const lastOpen = [...g.container.querySelectorAll<HTMLElement>(`:scope > [${MARK}="row"]`)].pop();
        if (lastOpen) lastOpen.insertAdjacentElement('afterend', row);
        else g.container.insertBefore(row, firstReal);
      } else {
        const start = minutes(...(w.l.start.split(':') as [string, string]));
        const after = g.rows.find((r) => r.parentElement === g.container && startOf(r) > start);
        g.container.insertBefore(row, after ?? null);
      }
    }
  }
  return groups.some((g) => g.date);
}

export function injectFootLink(date: string | null, onAdd: (date?: string) => void): void {
  if (document.querySelector(`[${MARK}="footlink"]`)) return;
  const link = [...document.querySelectorAll<HTMLAnchorElement>('a')].find((a) => (a.textContent ?? '').trim().toLowerCase() === 'agenda openen' && !ours(a));
  if (!link) return;
  const add = link.cloneNode(true) as HTMLAnchorElement;
  add.removeAttribute('id');
  add.setAttribute(MARK, 'footlink');
  add.href = '#';
  add.textContent = 'lesuur toevoegen';
  add.style.marginRight = '16px';
  add.addEventListener(
    'click',
    (e) => {
      e.preventDefault();
      e.stopPropagation();
      onAdd(date ?? undefined);
    },
    true,
  );
  link.insertAdjacentElement('beforebegin', add);
}

export interface MenuPage {
  id: string;
  label: string;
  icon: string;
}

const svg = (w: number, body: string) => `<svg width="${w}" height="${w}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="flex:none">${body}</svg>`;

let menuState: { activeTokens: string[]; magisterActive: HTMLElement | null } = { activeTokens: [], magisterActive: null };

function findMenuList(): { item: HTMLElement; list: HTMLElement; siblings: HTMLElement[] } | null {
  const labels: HTMLElement[] = [];
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  for (let n = walker.nextNode(); n; n = walker.nextNode()) {
    if ((n.textContent ?? '').trim() !== 'Vandaag') continue;
    const el = n.parentElement;
    if (!el || ours(el)) continue;
    const r = el.getBoundingClientRect();
    if (r.width && r.left < 450 && r.right < 600) labels.push(el);
  }
  for (const label of labels) {
    const item = (label.closest('li') ?? label.closest('a, button, [role="menuitem"]')) as HTMLElement | null;
    const list = item?.parentElement;
    if (!item || !list) continue;
    const siblings = [...list.children].filter((c): c is HTMLElement => c instanceof HTMLElement && !ours(c) && (c.textContent ?? '').trim().length > 1 && c.getBoundingClientRect().height > 0);
    if (siblings.length >= 2) return { item, list, siblings };
  }
  return null;
}

export function sidebarRight(): number {
  const found = findMenuList();
  if (!found) return 0;
  let el: HTMLElement | null = found.list;
  let right = found.list.getBoundingClientRect().right;
  while (el && el !== document.body) {
    const r = el.getBoundingClientRect();
    if (r.width > 520) break;
    right = Math.max(right, r.right);
    el = el.parentElement;
  }
  return right;
}

export function injectMenu(pages: MenuPage[], onClick: (id: string) => void): boolean {
  const found = findMenuList();
  if (!found) return false;
  const { list, siblings } = found;
  const present = [...list.querySelectorAll<HTMLElement>(`:scope > [${MARK}="menu"]`)];
  if (present.length === pages.length) return true;
  present.forEach((p) => p.remove());
  const isActive = (s: HTMLElement) => /\b(active|selected|is-active|current)\b/.test(s.className) || !!s.querySelector('.active, .selected, [aria-current="page"]');
  const plain = siblings.filter((s) => !isActive(s) && !s.querySelector('ul, ol') && !/[›>]/.test((s.textContent ?? '').trim().slice(-1)));
  const template = plain[plain.length - 1] ?? siblings[siblings.length - 1];
  const activeOne = siblings.find(isActive) ?? null;
  if (activeOne) {
    const base = new Set(template.className.split(/\s+/));
    menuState.activeTokens = activeOne.className.split(/\s+/).filter((c) => c && !base.has(c));
  }
  const tmplLabel = (template.textContent ?? '').trim();
  const iconEl = template.querySelector('svg, i, img, [class*="icon"]');
  const iconSize = Math.round(iconEl?.getBoundingClientRect().height || 22);
  let last: HTMLElement = siblings[siblings.length - 1];
  for (const p of pages) {
    const clone = template.cloneNode(true) as HTMLElement;
    clone.removeAttribute('id');
    clone.querySelectorAll('[id]').forEach((e) => e.removeAttribute('id'));
    const strip = (e: Element) => e.classList.remove('active', 'selected', 'open', 'expanded', 'is-active', 'current');
    strip(clone);
    clone.querySelectorAll('*').forEach(strip);
    const texts = textNodes(clone);
    const main = texts.find((t) => (t.textContent ?? '').trim() === tmplLabel) ?? texts[0];
    texts.forEach((t) => {
      if (t !== main) t.textContent = '';
    });
    if (main) main.textContent = p.label;
    const icon = clone.querySelector('svg, i, img, [class*="icon"]');
    clone.querySelectorAll('svg, i, img, [class*="icon"]').forEach((e) => {
      if (e !== icon) e.remove();
    });
    if (icon) {
      const span = document.createElement('span');
      span.style.cssText = `display:inline-grid;place-items:center;width:${iconSize}px;height:${iconSize}px;flex:none;`;
      span.innerHTML = svg(iconSize, p.icon);
      icon.replaceWith(span);
    }
    clone.querySelectorAll('a').forEach((a) => a.setAttribute('href', `#/intranet/${p.id}`));
    if (clone instanceof HTMLAnchorElement) clone.href = `#/intranet/${p.id}`;
    clone.setAttribute(MARK, 'menu');
    clone.dataset.page = p.id;
    clone.addEventListener(
      'click',
      (e) => {
        e.preventDefault();
        e.stopPropagation();
        onClick(p.id);
      },
      true,
    );
    last.insertAdjacentElement('afterend', clone);
    last = clone;
  }
  return true;
}

export function setMenuActive(id: string | null): void {
  const found = findMenuList();
  const ourItems = [...document.querySelectorAll<HTMLElement>(`[${MARK}="menu"]`)];
  ourItems.forEach((el) => {
    const on = el.dataset.page === id;
    menuState.activeTokens.forEach((t) => el.classList.toggle(t, on));
  });
  if (!found) return;
  if (id) {
    const act = found.siblings.find((s) => menuState.activeTokens.some((t) => s.classList.contains(t)));
    if (act) {
      menuState.magisterActive = act;
      menuState.activeTokens.forEach((t) => act.classList.remove(t));
    }
  } else if (menuState.magisterActive) {
    const act = menuState.magisterActive;
    menuState.magisterActive = null;
    if (act.isConnected) menuState.activeTokens.forEach((t) => act.classList.add(t));
  }
}
