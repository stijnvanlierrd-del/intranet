import {
  addDays, EigenLes, fmtDate, isOpen, isoWeek, loadLessen, loadSlots, normTime, onLessenChange, relDay, saveLessen, Slot,
  nowHm, sortLessen, startOfWeek, todayIso, uid,
} from './lesuren';

const MARK = 'data-intranet';

const CSS = `
[hidden] { display: none !important; }
:host { all: initial; display: block; font-family: 'open-sans', 'Open Sans', system-ui, sans-serif; color: #25292f; font-size: 14px; line-height: 1.45; }
* { box-sizing: border-box; }
.card { background: #fff; border: 1px solid #e3e7ec; border-left: 4px solid #3d8be8; margin: 0 0 16px; }
.head { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; padding: 10px 14px; border-bottom: 1px solid #e3e7ec; }
.head h3 { flex: 1 1 200px; margin: 0; font-size: 16px; font-weight: 700; display: flex; align-items: center; gap: 8px; }
.count { min-width: 20px; padding: 1px 6px; background: #eceff3; color: #3a414b; font-size: 11px; font-weight: 700; text-align: center; }
.count.open { background: #c63d3a; color: #fff; }
.btn { display: inline-flex; align-items: center; gap: 6px; height: 30px; padding: 0 12px; border: 1px solid #3d8be8; background: #3d8be8; color: #fff; font: 600 13px inherit; font-family: inherit; cursor: pointer; white-space: nowrap; }
.btn:hover { background: #2a63b8; border-color: #2a63b8; }
.btn.ghost { background: #fff; color: #2a63b8; border-color: #e3e7ec; }
.btn.ghost:hover { border-color: #3d8be8; background: #fff; }
.btn.sm { height: 26px; padding: 0 9px; font-size: 12px; }
.btn.danger { background: #fff; color: #b3332f; border-color: #e3e7ec; }
.sec { padding: 6px 14px 2px; font-size: 11px; font-weight: 700; letter-spacing: .06em; text-transform: uppercase; color: #6b7480; }
ul { list-style: none; margin: 0; padding: 0 0 6px; }
li { display: flex; align-items: center; gap: 10px; padding: 7px 14px; border-top: 1px solid #f0f2f5; }
li:first-child { border-top: 0; }
.time { min-width: 84px; font-size: 12px; font-weight: 700; font-variant-numeric: tabular-nums; color: #2a63b8; }
.nr { display: grid; place-items: center; width: 22px; height: 22px; border: 2px solid #e3e7ec; font-size: 11px; font-weight: 700; }
.grow { flex: 1; min-width: 120px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.grow small { display: block; font-size: 12px; color: #6b7480; text-transform: none; overflow: hidden; text-overflow: ellipsis; }
li { flex-wrap: wrap; }
.grow b { margin-right: 4px; }
.muted { color: #6b7480; font-size: 12px; }
.tag { padding: 1px 7px; font-size: 11px; font-weight: 600; background: #eceff3; color: #3a414b; white-space: nowrap; }
.tag.red { background: #fbeaea; color: #b3332f; }
.tag.ok { background: #e3eefc; color: #2a63b8; }
.empty { padding: 12px 14px; color: #6b7480; }
.empty button { margin-left: 6px; }
.daytitle { padding: 8px 14px 2px; font-weight: 700; font-size: 13px; }
.daytitle.today { color: #2a63b8; }
.weeknav { display: flex; align-items: center; gap: 4px; }
.iconbtn { width: 28px; height: 28px; border: 1px solid #e3e7ec; background: #fff; cursor: pointer; font-size: 14px; color: #25292f; }
.iconbtn:hover { border-color: #3d8be8; }
.overlay { position: fixed; inset: 0; background: rgba(37,41,47,.45); display: grid; place-items: center; z-index: 2147483000; }
.modal { width: min(520px, calc(100vw - 32px)); max-height: calc(100vh - 48px); overflow: auto; background: #fff; border-top: 4px solid #3d8be8; box-shadow: 0 12px 40px rgba(0,0,0,.2); }
.modal .head h3 { font-size: 17px; }
.body { padding: 14px; display: grid; gap: 12px; }
label { display: grid; gap: 4px; font-size: 12px; font-weight: 600; color: #3a414b; }
input, textarea, select { width: 100%; height: 34px; padding: 0 10px; border: 1px solid #cfd5dc; font: 14px inherit; font-family: inherit; color: #25292f; background: #fff; }
textarea { height: auto; min-height: 64px; padding: 8px 10px; resize: vertical; }
input:focus, textarea:focus, select:focus { outline: 2px solid #3d8be8; outline-offset: -1px; border-color: #3d8be8; }
.row2 { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; }
.row3 { display: grid; grid-template-columns: 1fr 1fr 1fr; gap: 10px; }
.foot { display: flex; justify-content: flex-end; gap: 8px; padding: 12px 14px; border-top: 1px solid #e3e7ec; }
.foot .left { margin-right: auto; }
.err { color: #b3332f; font-size: 13px; }
.check { display: flex; align-items: center; gap: 8px; font-weight: 400; font-size: 13px; }
.check input { width: 16px; height: 16px; }
.dock { position: fixed; right: 18px; bottom: 18px; display: flex; gap: 8px; z-index: 2147482000; }
.dock .btn { height: 36px; box-shadow: 0 4px 14px rgba(0,0,0,.15); }
.badge { display: inline-grid; place-items: center; min-width: 18px; height: 18px; padding: 0 5px; background: #c63d3a; color: #fff; font-size: 11px; font-weight: 700; }
`;

const ICON_CLOCK = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><path d="M12 6v6l4 2"/></svg>';
const ICON_HOME = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="11" width="18" height="11" rx="1"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/></svg>';

let lessen: EigenLes[] = [];
let slots: Slot[] = [];
let agendaWeek = startOfWeek(todayIso());

function esc(s: string): string {
  return s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c] ?? c);
}

function host(id: string, tag = 'div'): { el: HTMLElement; root: ShadowRoot } {
  const el = document.createElement(tag);
  el.setAttribute(MARK, id);
  const root = el.attachShadow({ mode: 'open' });
  return { el, root };
}

function route(): string {
  return location.hash.replace(/^#\/?/, '').split(/[/?]/)[0] ?? '';
}

function openApp(path = 'vandaag') {
  void chrome.runtime.sendMessage({ type: 'openApp', path });
}

function openCount(): number {
  return lessen.filter(isOpen).length;
}

function lesRow(l: EigenLes, withDate: boolean): string {
  const open = isOpen(l);
  return `<li>
    <span class="time">${l.start}–${l.end}</span>
    ${l.uur ? `<span class="nr">${l.uur}</span>` : ''}
    <span class="grow"><b>${esc(l.vak)}</b>${esc(l.groep)}${withDate || l.lokaal ? `<small>${[withDate ? relDay(l.date) : '', l.lokaal].filter(Boolean).map(esc).join(' · ')}</small>` : ''}</span>
    ${l.verantwoord ? '<span class="tag ok">Verantwoord</span>' : open ? '<span class="tag red">Te verantwoorden</span>' : ''}
    <button class="btn sm ${l.verantwoord ? 'ghost' : open ? '' : 'ghost'}" data-act="verantwoord" data-id="${l.id}">${l.verantwoord ? 'Bekijken' : 'Verantwoorden'}</button>
  </li>`;
}

function wire(root: ShadowRoot) {
  root.querySelectorAll<HTMLElement>('[data-act]').forEach((b) => {
    b.addEventListener('click', (e) => {
      e.preventDefault();
      const act = b.dataset.act;
      const id = b.dataset.id;
      if (act === 'add') showAdd(b.dataset.date);
      else if (act === 'verantwoord' && id) showVerantwoord(id);
      else if (act === 'app') openApp(b.dataset.path);
      else if (act === 'prev') {
        agendaWeek = addDays(agendaWeek, -7);
        renderAll();
      } else if (act === 'next') {
        agendaWeek = addDays(agendaWeek, 7);
        renderAll();
      } else if (act === 'thisweek') {
        agendaWeek = startOfWeek(todayIso());
        renderAll();
      }
    });
  });
}

function vandaagHtml(): string {
  const t = todayIso();
  const open = sortLessen(lessen.filter(isOpen));
  const today = sortLessen(lessen.filter((l) => l.date === t && !isOpen(l)));
  const soon = sortLessen(lessen.filter((l) => l.date > t && l.date <= addDays(t, 7))).slice(0, 5);
  const n = open.length;
  return `<div class="card">
    <div class="head">
      <h3>Eigen lesuren <span class="count ${n ? 'open' : ''}" title="Te verantwoorden">${n}</span></h3>
      <button class="btn ghost sm" data-act="app">${ICON_HOME} Intranet</button>
      <button class="btn sm" data-act="add">+ Lesuur toevoegen</button>
    </div>
    ${n ? `<div class="sec">Te verantwoorden</div><ul>${open.map((l) => lesRow(l, true)).join('')}</ul>` : ''}
    <div class="sec">Vandaag</div>
    ${today.length ? `<ul>${today.map((l) => lesRow(l, false)).join('')}</ul>` : '<div class="empty">Geen eigen lesuren meer vandaag.</div>'}
    ${soon.length ? `<div class="sec">Komende week</div><ul>${soon.map((l) => lesRow(l, true)).join('')}</ul>` : ''}
  </div>`;
}

function agendaHtml(): string {
  const t = todayIso();
  const days = [0, 1, 2, 3, 4, 5, 6].map((i) => addDays(agendaWeek, i));
  const inWeek = sortLessen(lessen.filter((l) => l.date >= days[0] && l.date <= days[6]));
  const body = days
    .map((d) => {
      const ls = inWeek.filter((l) => l.date === d);
      if (!ls.length) return '';
      return `<div class="daytitle ${d === t ? 'today' : ''}">${esc(fmtDate(d).replace(/^./, (c) => c.toUpperCase()))}</div><ul>${ls.map((l) => lesRow(l, false)).join('')}</ul>`;
    })
    .join('');
  return `<div class="card">
    <div class="head">
      <h3>Eigen lesuren · week ${isoWeek(agendaWeek)} <span class="count ${openCount() ? 'open' : ''}" title="Te verantwoorden">${openCount()}</span></h3>
      <span class="weeknav">
        <button class="iconbtn" data-act="prev" aria-label="Vorige week">‹</button>
        <button class="btn ghost sm" data-act="thisweek">Deze week</button>
        <button class="iconbtn" data-act="next" aria-label="Volgende week">›</button>
      </span>
      <button class="btn sm" data-act="add" data-date="${agendaWeek < t && addDays(agendaWeek, 6) >= t ? t : agendaWeek}">+ Lesuur toevoegen</button>
    </div>
    ${body || '<div class="empty">Geen eigen lesuren deze week.</div>'}
  </div>`;
}

function modal(html: string, onMount: (root: ShadowRoot, close: () => void) => void) {
  document.querySelector(`[${MARK}="modal"]`)?.remove();
  const { el, root } = host('modal');
  root.innerHTML = `<style>${CSS}</style><div class="overlay"><div class="modal" role="dialog" aria-modal="true">${html}</div></div>`;
  document.body.appendChild(el);
  const close = () => {
    el.remove();
    document.removeEventListener('keydown', onKey, true);
  };
  const onKey = (e: KeyboardEvent) => {
    if (e.key === 'Escape') {
      e.stopPropagation();
      close();
    }
  };
  document.addEventListener('keydown', onKey, true);
  root.querySelector('.overlay')?.addEventListener('mousedown', (e) => {
    if (e.target === e.currentTarget) close();
  });
  root.querySelectorAll('[data-close]').forEach((b) => b.addEventListener('click', close));
  onMount(root, close);
  root.querySelector<HTMLElement>('input, textarea')?.focus();
}

function val(root: ShadowRoot, name: string): string {
  return root.querySelector<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>(`[name="${name}"]`)?.value.trim() ?? '';
}

function showAdd(date?: string) {
  const d = date ?? todayIso();
  const slotOpts = slots.map((s) => `<option value="${s.nr}">${s.nr}e uur · ${s.start}–${s.end}</option>`).join('');
  const vakken = [...new Set(lessen.map((l) => l.vak))].map((v) => `<option value="${esc(v)}"></option>`).join('');
  const groepen = [...new Set(lessen.map((l) => l.groep).filter(Boolean))].map((v) => `<option value="${esc(v)}"></option>`).join('');
  modal(
    `<div class="head"><h3>Lesuur toevoegen</h3></div>
    <form class="body" novalidate>
      <div class="row2">
        <label>Datum<input type="date" name="date" value="${d}" required></label>
        <label>Lesuur<select name="uur"><option value="">Eigen tijd</option>${slotOpts}</select></label>
      </div>
      <div class="row2">
        <label>Begin (24-uurs)<input name="start" inputmode="numeric" placeholder="uu:mm" maxlength="5"></label>
        <label>Einde (24-uurs)<input name="end" inputmode="numeric" placeholder="uu:mm" maxlength="5"></label>
      </div>
      <div class="row3">
        <label>Vak<input name="vak" list="ivak" placeholder="bijv. Wiskunde" required></label>
        <label>Klas of groep<input name="groep" list="igroep" placeholder="bijv. 3H2"></label>
        <label>Lokaal<input name="lokaal" placeholder="bijv. A.12"></label>
      </div>
      <datalist id="ivak">${vakken}</datalist><datalist id="igroep">${groepen}</datalist>
      <label class="check"><input type="checkbox" name="herhaal"> Elke week herhalen</label>
      <label class="tot" hidden>Herhalen tot en met<input type="date" name="tot" value="${addDays(d, 7 * 8)}"></label>
      <div class="err" hidden></div>
    </form>
    <div class="foot"><button class="btn ghost" data-close>Annuleren</button><button class="btn" data-save>Toevoegen</button></div>`,
    (root, close) => {
      const uur = root.querySelector<HTMLSelectElement>('[name="uur"]')!;
      const start = root.querySelector<HTMLInputElement>('[name="start"]')!;
      const end = root.querySelector<HTMLInputElement>('[name="end"]')!;
      const herhaal = root.querySelector<HTMLInputElement>('[name="herhaal"]')!;
      const tot = root.querySelector<HTMLElement>('.tot')!;
      const err = root.querySelector<HTMLElement>('.err')!;
      const fillSlot = () => {
        const s = slots.find((x) => String(x.nr) === uur.value);
        if (s) {
          start.value = s.start;
          end.value = s.end;
        }
      };
      uur.addEventListener('change', fillSlot);
      [start, end].forEach((i) => i.addEventListener('blur', () => {
        const n = normTime(i.value);
        if (n) i.value = n;
      }));
      herhaal.addEventListener('change', () => (tot.hidden = !herhaal.checked));
      const save = async () => {
        const date = val(root, 'date');
        const s = normTime(start.value);
        const e = normTime(end.value);
        const vak = val(root, 'vak');
        const fail = (m: string) => {
          err.textContent = m;
          err.hidden = false;
        };
        if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return fail('Kies een datum.');
        if (!s || !e) return fail('Vul een begin- en eindtijd in, bijvoorbeeld 08:30.');
        if (e <= s) return fail('De eindtijd moet na de begintijd liggen.');
        if (!vak) return fail('Vul het vak in.');
        const base = { uur: uur.value ? Number(uur.value) : undefined, start: s, end: e, vak, groep: val(root, 'groep'), lokaal: val(root, 'lokaal') };
        const nieuw: EigenLes[] = [];
        if (herhaal.checked) {
          const until = val(root, 'tot');
          if (!until || until < date) return fail('Kies tot wanneer de les herhaalt.');
          const serie = uid();
          for (let d2 = date; d2 <= until && nieuw.length < 60; d2 = addDays(d2, 7)) nieuw.push({ id: uid(), date: d2, serie, ...base });
        } else {
          nieuw.push({ id: uid(), date, ...base });
        }
        lessen = [...lessen, ...nieuw];
        await saveLessen(lessen);
        close();
        renderAll();
      };
      root.querySelector('[data-save]')?.addEventListener('click', () => void save());
      root.querySelector('form')?.addEventListener('submit', (ev) => {
        ev.preventDefault();
        void save();
      });
    },
  );
}

function showVerantwoord(id: string) {
  const l = lessen.find((x) => x.id === id);
  if (!l) return;
  const v = l.verantwoord;
  const serie = l.serie ? lessen.filter((x) => x.serie === l.serie && x.date >= l.date && !x.verantwoord).length : 0;
  modal(
    `<div class="head"><h3>${esc(l.vak)}${l.groep ? ` · ${esc(l.groep)}` : ''}</h3>${v ? '<span class="tag ok">Verantwoord</span>' : isOpen(l) ? '<span class="tag red">Te verantwoorden</span>' : ''}</div>
    <div class="body">
      <div class="muted" style="font-size:13px">${esc(fmtDate(l.date))} · ${l.uur ? `${l.uur}e uur · ` : ''}${l.start}–${l.end}${l.lokaal ? ` · ${esc(l.lokaal)}` : ''}</div>
      <label>Behandelde stof<textarea name="stof" placeholder="Wat is er in deze les gedaan?">${esc(v?.stof ?? '')}</textarea></label>
      <label>Huiswerk opgegeven<textarea name="huiswerk" rows="2" placeholder="Optioneel">${esc(v?.huiswerk ?? '')}</textarea></label>
      <label>Afwezig of te laat<textarea name="absent" rows="2" placeholder="Namen van leerlingen, of leeg laten als iedereen er was">${esc(v?.absent ?? '')}</textarea></label>
      <label>Opmerkingen<textarea name="notitie" rows="2" placeholder="Optioneel">${esc(v?.notitie ?? '')}</textarea></label>
      ${v ? `<div class="muted">Verantwoord op ${esc(fmtDate(v.at.slice(0, 10)))} om ${v.at.slice(11, 16)}</div>` : ''}
      <div class="err" hidden></div>
    </div>
    <div class="foot">
      <button class="btn danger left" data-del>${serie > 1 ? 'Verwijderen…' : 'Verwijderen'}</button>
      ${v ? '<button class="btn ghost" data-undo>Terug naar open</button>' : ''}
      <button class="btn ghost" data-close>Sluiten</button>
      <button class="btn" data-save>${v ? 'Opslaan' : 'Verantwoorden'}</button>
    </div>`,
    (root, close) => {
      const err = root.querySelector<HTMLElement>('.err')!;
      root.querySelector('[data-save]')?.addEventListener('click', async () => {
        const stof = val(root, 'stof');
        if (!stof) {
          err.textContent = 'Vul in welke stof er is behandeld.';
          err.hidden = false;
          return;
        }
        const at = v?.at ?? `${todayIso()}T${nowHm()}`;
        lessen = lessen.map((x) => (x.id === id ? { ...x, verantwoord: { stof, huiswerk: val(root, 'huiswerk'), absent: val(root, 'absent'), notitie: val(root, 'notitie'), at } } : x));
        await saveLessen(lessen);
        close();
        renderAll();
      });
      root.querySelector('[data-undo]')?.addEventListener('click', async () => {
        lessen = lessen.map((x) => (x.id === id ? { ...x, verantwoord: undefined } : x));
        await saveLessen(lessen);
        close();
        renderAll();
      });
      root.querySelector('[data-del]')?.addEventListener('click', async () => {
        let ids = [id];
        if (serie > 1) {
          const all = window.confirm(`Deze les hoort bij een reeks. Ook de ${serie - 1} volgende lessen die nog niet verantwoord zijn verwijderen?\n\nOK = hele reeks vanaf deze les, Annuleren = alleen deze les.`);
          if (all) ids = lessen.filter((x) => x.serie === l.serie && x.date >= l.date && !x.verantwoord).map((x) => x.id);
        } else if (!window.confirm('Dit lesuur verwijderen?')) return;
        lessen = lessen.filter((x) => !ids.includes(x.id));
        await saveLessen(lessen);
        close();
        renderAll();
      });
    },
  );
}

function render(id: 'vandaag' | 'agenda' | 'menu' | 'dock') {
  const el = document.querySelector<HTMLElement>(`[${MARK}="${id}"]`);
  if (el && id === 'menu') {
    const b = el.querySelector<HTMLElement>('[data-intranet-badge]');
    if (b) {
      const n = openCount();
      b.textContent = String(n);
      b.style.display = n ? 'inline-grid' : 'none';
    }
    return;
  }
  if (!el?.shadowRoot) return;
  const root = el.shadowRoot;
  if (id === 'vandaag') root.innerHTML = `<style>${CSS}</style>${vandaagHtml()}`;
  else if (id === 'agenda') root.innerHTML = `<style>${CSS}</style>${agendaHtml()}`;
  else if (id === 'dock') {
    const n = openCount();
    root.innerHTML = `<style>${CSS}</style><div class="dock">
      <button class="btn ghost" data-act="add">${ICON_CLOCK} Lesuur</button>
      <button class="btn" data-act="app">${ICON_HOME} Intranet${n ? ` <span class="badge" title="Te verantwoorden">${n}</span>` : ''}</button>
    </div>`;
  }
  wire(root);
}

function renderAll() {
  (['vandaag', 'agenda', 'menu', 'dock'] as const).forEach(render);
}

function findMenuAnchor(): HTMLAnchorElement | null {
  const links = Array.from(document.querySelectorAll<HTMLAnchorElement>('a[href*="#/vandaag"], a[href$="/vandaag"]'));
  return links.find((a) => a.closest('nav, aside, ul, [role="navigation"], #menu, .menu') && !a.closest(`[${MARK}]`)) ?? null;
}

function ensureMenu(): boolean {
  if (document.querySelector(`[${MARK}="menu"]`)) return true;
  const a = findMenuAnchor();
  const li = a?.closest('li');
  const ul = li?.parentElement;
  if (!a || !li || !ul) return false;
  const item = document.createElement('li');
  item.setAttribute(MARK, 'menu');
  item.className = li.className.replace(/\b(active|selected|current|is-active)\b/g, '').trim();
  const link = document.createElement('a');
  link.href = '#';
  link.className = a.className.replace(/\b(active|selected|current|is-active)\b/g, '').trim();
  link.title = 'Intranet openen';
  link.style.cssText = 'display:flex;align-items:center;gap:8px;';
  link.innerHTML = `${ICON_HOME}<span style="flex:1">Intranet</span><span data-intranet-badge title="Eigen lesuren te verantwoorden" style="display:none;place-items:center;min-width:18px;height:18px;padding:0 5px;background:#c63d3a;color:#fff;font-size:11px;font-weight:700;"></span>`;
  link.addEventListener('click', (e) => {
    e.preventDefault();
    openApp();
  });
  item.appendChild(link);
  li.insertAdjacentElement('afterend', item);
  render('menu');
  return true;
}

function ensureDock(show: boolean) {
  const existing = document.querySelector(`[${MARK}="dock"]`);
  if (!show) {
    existing?.remove();
    return;
  }
  if (existing) return;
  const { el } = host('dock');
  document.body.appendChild(el);
  render('dock');
}

function contentRoot(): HTMLElement | null {
  const sel = ['[ui-view]', '[data-ui-view]', '[ng-view]', '[data-ng-view]', 'main', '[role="main"]', '#view', '.view', '#content', '.content'];
  for (const s of sel) {
    const all = Array.from(document.querySelectorAll<HTMLElement>(s)).filter((e) => !e.closest(`[${MARK}]`) && e.offsetParent !== null);
    const best = all.sort((a, b) => b.getBoundingClientRect().width * b.getBoundingClientRect().height - a.getBoundingClientRect().width * a.getBoundingClientRect().height)[0];
    if (best && best.getBoundingClientRect().width > 300) return best;
  }
  return null;
}

function ensurePanel(id: 'vandaag' | 'agenda') {
  const other = id === 'vandaag' ? 'agenda' : 'vandaag';
  document.querySelector(`[${MARK}="${other}"]`)?.remove();
  if (document.querySelector(`[${MARK}="${id}"]`)) return;
  let anchor: Element | null = null;
  let where: InsertPosition = 'afterbegin';
  if (id === 'vandaag') {
    const widget = document.querySelector('.widget, [class*="widget"]:not([class*="widgets"])');
    if (widget && !widget.closest(`[${MARK}]`)) {
      anchor = widget;
      where = 'beforebegin';
    }
  }
  if (!anchor) anchor = contentRoot();
  if (!anchor) return;
  const { el } = host(id, 'section');
  if (where === 'beforebegin' && anchor instanceof HTMLElement) {
    el.style.cssText = 'grid-column: 1 / -1; flex: 1 1 100%; width: 100%;';
  }
  anchor.insertAdjacentElement(where, el);
  render(id);
}

let busy = false;
function ensure() {
  if (busy) return;
  busy = true;
  try {
    const r = route();
    const menuOk = ensureMenu();
    if (r === 'vandaag' || r === '') ensurePanel('vandaag');
    else if (r === 'agenda') ensurePanel('agenda');
    else {
      document.querySelector(`[${MARK}="vandaag"]`)?.remove();
      document.querySelector(`[${MARK}="agenda"]`)?.remove();
    }
    ensureDock(!menuOk);
  } finally {
    busy = false;
  }
}

async function start() {
  if (!location.pathname.startsWith('/magister')) return;
  [lessen, slots] = await Promise.all([loadLessen(), loadSlots()]);
  onLessenChange(async () => {
    [lessen, slots] = await Promise.all([loadLessen(), loadSlots()]);
    renderAll();
  });
  ensure();
  let t: number | undefined;
  new MutationObserver(() => {
    window.clearTimeout(t);
    t = window.setTimeout(ensure, 250);
  }).observe(document.body, { childList: true, subtree: true });
  window.addEventListener('hashchange', () => window.setTimeout(ensure, 50));
  window.setInterval(renderAll, 60000);
}

void start();
