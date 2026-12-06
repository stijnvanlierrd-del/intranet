import { findGroups, injectFootLink, injectMenu, injectRows, MARK, MenuPage, setMenuActive, sidebarRight } from './inline';
import {
  addDays, EigenLes, fmtDate, isOpen, isoWeek, loadLessen, loadSlots, normTime, onLessenChange, relDay, saveLessen, Slot,
  nowHm, sortLessen, startOfWeek, todayIso, uid,
} from './lesuren';


const CSS = `
[hidden] { display: none !important; }
:host { all: initial; display: block; font-family: 'open-sans', 'Open Sans', system-ui, sans-serif; color: #212327; font-size: 14px; line-height: 1.4; -webkit-font-smoothing: antialiased; }
* { box-sizing: border-box; }
.tile { background: #fff; border: 1px solid #cdcdcd; margin: 0 0 16px; display: flex; flex-direction: column; }
.tile-head { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; min-height: 52px; padding: 8px 12px; border-bottom: 1px solid #cbcbcb; box-shadow: 0 2px 3px rgba(0,0,0,.07); position: relative; z-index: 1; }
.tile-head h3 { flex: 1 1 200px; margin: 0; font-size: 17px; font-weight: 400; color: #2a87c4; }
.tile-head h3.empty { color: #9aa3a8; font-style: italic; }
.tile-body { padding: 4px 16px 8px; }
.tile-foot { display: flex; justify-content: flex-end; gap: 18px; padding: 10px 12px; border-top: 1px solid #e7e7e7; }
.link { border: 0; background: none; padding: 0; font: inherit; font-size: 13px; color: #1a6488; text-decoration: underline; cursor: pointer; }
.link:hover { color: #0a6cbf; }
.day-head { margin: 14px 0 8px; font-size: 15px; font-weight: 700; color: #0e0e0e; }
.day-head.today { color: #0a6cbf; }
ul { list-style: none; margin: 0; padding: 0; }
li.lesson-row { display: flex; align-items: stretch; gap: 12px; padding: 8px 0; border-bottom: 1px solid #e7e7e7; }
li.lesson-row:last-child { border-bottom: 0; }
.lesson-num { flex: 0 0 52px; display: grid; place-items: center; min-height: 58px; background: #ddeffd; font-size: 18px; font-weight: 700; color: #050505; }
.lesson { flex: 1; min-width: 0; display: flex; align-items: center; gap: 10px; padding: 8px 10px 8px 16px; background: #ddeffd; border: 0; border-left: 5px solid #0a6cbf; border-radius: 3px; font: inherit; color: inherit; text-align: left; cursor: pointer; }
.lesson:hover { background: #cfe6fb; }
.lesson .txt { flex: 1; min-width: 0; }
.lesson .t { display: block; font-size: 16px; font-weight: 700; color: #212327; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.lesson .m { display: block; font-size: 15px; color: #33383d; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.lesson.done { background: #eef1f4; border-left-color: #9aa3a8; }
.lesson.done .t, .lesson.done .m { color: #59626a; }
.pill { display: inline-flex; align-items: center; gap: 4px; padding: 2px 9px; border-radius: 999px; background: #0a6cbf; color: #fff; font-size: 13px; font-weight: 600; white-space: nowrap; }
.pill.open { background: #f97839; }
.pill.grey { background: #9aa3a8; }
.empty-i { padding: 14px 0 10px; font-size: 13px; font-style: italic; color: #8a9399; }
.weeknav { display: flex; align-items: center; gap: 6px; }
.btn { display: inline-flex; align-items: center; justify-content: center; gap: 7px; height: 36px; padding: 0 16px; border: 2px solid #3097e6; border-radius: 6px; background: #fff; color: #1f7fd6; font-family: inherit; font-size: 14px; font-weight: 600; cursor: pointer; white-space: nowrap; }
.btn:hover { background: #f2f8fe; }
.btn.primary { background: #1f98fa; border-color: #1f98fa; color: #fff; }
.btn.primary:hover { background: #0983e9; border-color: #0983e9; }
.btn.sm { height: 30px; padding: 0 10px; font-size: 13px; border-width: 1px; border-radius: 5px; }
.btn.danger { border-color: #e7e7e7; color: #c0392b; }
.btn.danger:hover { border-color: #c0392b; background: #fff; }
.overlay { position: fixed; inset: 0; background: rgba(0,0,0,.4); display: grid; place-items: center; z-index: 2147483000; }
.modal { width: min(540px, calc(100vw - 32px)); max-height: calc(100vh - 48px); overflow: auto; background: #fff; border-radius: 6px; box-shadow: 0 10px 40px rgba(0,0,0,.25); }
.modal .tile-head { box-shadow: none; border-bottom-color: #e7e7e7; padding: 12px 18px; }
.modal .tile-head h3 { font-size: 20px; }
.body { padding: 16px 18px; display: grid; gap: 14px; }
.sub { font-size: 14px; color: #59626a; }
label { display: grid; gap: 5px; font-size: 13px; font-weight: 600; color: #33383d; }
input, textarea, select { width: 100%; height: 38px; padding: 0 10px; border: 1px solid #c4c9ce; border-radius: 4px; font-family: inherit; font-size: 14px; color: #212327; background: #fff; }
textarea { height: auto; min-height: 70px; padding: 8px 10px; resize: vertical; line-height: 1.45; }
input:focus, textarea:focus, select:focus { outline: none; border-color: #1f98fa; box-shadow: 0 0 0 3px rgba(31,152,250,.2); }
.row2 { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; }
.row3 { display: grid; grid-template-columns: 1fr 1fr 1fr; gap: 12px; }
.foot { display: flex; justify-content: flex-end; gap: 10px; padding: 12px 18px; border-top: 1px solid #e7e7e7; }
.foot .left { margin-right: auto; }
.err { color: #c0392b; font-size: 13px; }
.check { display: flex; align-items: center; gap: 8px; font-weight: 400; font-size: 14px; }
.check input { width: 16px; height: 16px; }
.dock { position: fixed; right: 18px; bottom: 18px; display: flex; gap: 8px; z-index: 2147482000; }
.dock .btn { box-shadow: 0 4px 14px rgba(0,0,0,.15); }
.badge { display: inline-grid; place-items: center; min-width: 20px; height: 20px; padding: 0 6px; border-radius: 999px; background: #f97839; color: #fff; font-size: 12px; font-weight: 700; }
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


function openCount(): number {
  return lessen.filter(isOpen).length;
}

function lesRow(l: EigenLes, withDate: boolean): string {
  const open = isOpen(l);
  const meta = [`${l.start} - ${l.end}`, l.lokaal, withDate ? relDay(l.date) : ''].filter(Boolean).map(esc).join(' • ');
  const status = l.verantwoord ? '<span class="pill">✓ Verantwoord</span>' : open ? '<span class="pill open">Te verantwoorden</span>' : '';
  return `<li class="lesson-row">
    <div class="lesson-num">${l.uur ?? ''}</div>
    <button class="lesson ${l.verantwoord ? 'done' : ''}" data-act="verantwoord" data-id="${l.id}" title="${l.verantwoord ? 'Verantwoording bekijken' : 'Verantwoorden'}">
      <span class="txt"><span class="t">${esc(l.vak)}${l.groep ? ` · ${esc(l.groep)}` : ''}</span><span class="m">${meta}</span></span>
      ${status}
    </button>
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
      else if (act === 'app') {
        if (currentPage) hidePage();
        else openApp(b.dataset.path);
      }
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
  return `<div class="tile">
    <div class="tile-head"><h3>Eigen lesuren (${n})</h3></div>
    <div class="tile-body">
      ${n ? `<div class="day-head">Te verantwoorden</div><ul>${open.map((l) => lesRow(l, true)).join('')}</ul>` : ''}
      <div class="day-head today">${esc(fmtDate(t).replace(/^./, (c) => c.toUpperCase()))} (vandaag)</div>
      ${today.length ? `<ul>${today.map((l) => lesRow(l, false)).join('')}</ul>` : '<div class="empty-i">geen eigen lesuren meer vandaag</div>'}
      ${soon.length ? `<div class="day-head">Komende week</div><ul>${soon.map((l) => lesRow(l, true)).join('')}</ul>` : ''}
    </div>
    <div class="tile-foot">
      <button class="link" data-act="app">intranet openen</button>
      <button class="link" data-act="add">lesuur toevoegen</button>
    </div>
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
      return `<div class="day-head ${d === t ? 'today' : ''}">${esc(fmtDate(d).replace(/^./, (c) => c.toUpperCase()))}${d === t ? ' (vandaag)' : ''}</div><ul>${ls.map((l) => lesRow(l, false)).join('')}</ul>`;
    })
    .join('');
  const n = openCount();
  return `<div class="tile">
    <div class="tile-head">
      <h3>Eigen lesuren · week ${isoWeek(agendaWeek)}${n ? ` (${n} te verantwoorden)` : ''}</h3>
      <span class="weeknav">
        <button class="btn sm" data-act="prev" aria-label="Vorige week">‹</button>
        <button class="btn sm" data-act="thisweek">Vandaag</button>
        <button class="btn sm" data-act="next" aria-label="Volgende week">›</button>
      </span>
    </div>
    <div class="tile-body">${body || '<div class="empty-i">geen eigen lesuren deze week</div>'}</div>
    <div class="tile-foot">
      <button class="link" data-act="app">intranet openen</button>
      <button class="link" data-act="add" data-date="${agendaWeek <= t && addDays(agendaWeek, 6) >= t ? t : agendaWeek}">lesuur toevoegen</button>
    </div>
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
    `<div class="tile-head"><h3>Lesuur toevoegen</h3></div>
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
    <div class="foot"><button class="btn" data-close>Annuleren</button><button class="btn primary" data-save>Toevoegen</button></div>`,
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
    `<div class="tile-head"><h3>${esc(l.vak)}${l.groep ? ` · ${esc(l.groep)}` : ''}</h3>${v ? '<span class="pill">✓ Verantwoord</span>' : isOpen(l) ? '<span class="pill open">Te verantwoorden</span>' : ''}</div>
    <div class="body">
      <div class="sub">${esc(fmtDate(l.date))} · ${l.uur ? `${l.uur}e uur · ` : ''}${l.start}–${l.end}${l.lokaal ? ` · ${esc(l.lokaal)}` : ''}</div>
      <label>Behandelde stof<textarea name="stof" placeholder="Wat is er in deze les gedaan?">${esc(v?.stof ?? '')}</textarea></label>
      <label>Huiswerk opgegeven<textarea name="huiswerk" rows="2" placeholder="Optioneel">${esc(v?.huiswerk ?? '')}</textarea></label>
      <label>Afwezig of te laat<textarea name="absent" rows="2" placeholder="Namen van leerlingen, of leeg laten als iedereen er was">${esc(v?.absent ?? '')}</textarea></label>
      <label>Opmerkingen<textarea name="notitie" rows="2" placeholder="Optioneel">${esc(v?.notitie ?? '')}</textarea></label>
      ${v ? `<div class="sub">Verantwoord op ${esc(fmtDate(v.at.slice(0, 10)))} om ${v.at.slice(11, 16)}</div>` : ''}
      <div class="err" hidden></div>
    </div>
    <div class="foot">
      <button class="btn danger left" data-del>${serie > 1 ? 'Verwijderen…' : 'Verwijderen'}</button>
      ${v ? '<button class="btn" data-undo>Terug naar open</button>' : ''}
      <button class="btn" data-close>Sluiten</button>
      <button class="btn primary" data-save>${v ? 'Opslaan' : 'Verantwoorden'}</button>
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

function render(id: 'vandaag' | 'agenda' | 'dock') {
  const el = document.querySelector<HTMLElement>(`[${MARK}="${id}"]`);
  if (!el?.shadowRoot) return;
  const root = el.shadowRoot;
  if (id === 'vandaag') root.innerHTML = `<style>${CSS}</style>${vandaagHtml()}`;
  else if (id === 'agenda') root.innerHTML = `<style>${CSS}</style>${agendaHtml()}`;
  else if (id === 'dock') {
    const n = openCount();
    root.innerHTML = `<style>${CSS}</style><div class="dock">
      <button class="btn" data-act="add">${ICON_CLOCK} Lesuur</button>
      <button class="btn primary" data-act="app">${ICON_HOME} Intranet${n ? ` <span class="badge" title="Te verantwoorden">${n}</span>` : ''}</button>
    </div>`;
  }
  wire(root);
}

function renderAll() {
  (['vandaag', 'agenda', 'dock'] as const).forEach(render);
  injectRows(lessen, route() !== 'agenda', showVerantwoord);
}

const PAGES: MenuPage[] = [
  { id: 'planner', label: 'Planner', icon: '<rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4M8 2v4M3 10h18M9 16l2 2 4-4"/>' },
  { id: 'todo', label: "To-do's", icon: '<rect x="3" y="5" width="6" height="6" rx="1"/><path d="m3 17 2 2 4-4M13 6h8M13 12h8M13 18h8"/>' },
  { id: 'school', label: 'School', icon: '<path d="M22 10 12 5 2 10l10 5 10-5Z"/><path d="M6 12v5c3 3 9 3 12 0v-5"/>' },
  { id: 'notities', label: 'Notities', icon: '<path d="M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7Z"/><path d="M14 2v5h6M16 13H8M16 17H8M10 9H8"/>' },
  { id: 'financien', label: 'Financiën', icon: '<path d="M19 7V4a1 1 0 0 0-1-1H5a2 2 0 0 0 0 4h15a1 1 0 0 1 1 1v4h-3a2 2 0 0 0 0 4h3a1 1 0 0 0 1-1v-2a1 1 0 0 0-1-1"/><path d="M3 5v14a2 2 0 0 0 2 2h15a1 1 0 0 0 1-1v-4"/>' },
  { id: 'webgen', label: 'WebGen', icon: '<rect x="2" y="7" width="20" height="14" rx="2"/><path d="M16 7V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v2"/>' },
  { id: 'bestanden', label: 'Bestanden', icon: '<path d="M20 20a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2h-7.9a2 2 0 0 1-1.69-.9L9.6 3.9A2 2 0 0 0 7.93 3H4a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2Z"/>' },
  { id: 'raden', label: 'Leerlingenraden', icon: '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75"/>' },
  { id: 'ai', label: 'AI', icon: '<path d="M12 8V4H8"/><rect x="4" y="8" width="16" height="12" rx="2"/><path d="M2 14h2M20 14h2M15 13v2M9 13v2"/>' },
  { id: 'instellingen', label: 'Instellingen', icon: '<path d="M20 7h-9M14 17H5"/><circle cx="17" cy="17" r="3"/><circle cx="7" cy="7" r="3"/>' },
];

let currentPage: string | null = null;
let frame: HTMLIFrameElement | null = null;

function placeFrame() {
  if (!frame) return;
  const left = Math.round(sidebarRight());
  frame.style.left = `${left}px`;
  frame.style.width = `calc(100vw - ${left}px)`;
}

function showPage(id: string) {
  currentPage = id;
  const url = chrome.runtime.getURL(`app/index.html#/${id}`);
  if (!frame || !frame.isConnected) {
    frame = document.createElement('iframe');
    frame.setAttribute(MARK, 'frame');
    frame.title = 'Intranet';
    frame.style.cssText = 'position:fixed;top:0;bottom:0;height:100vh;border:0;background:#fff;z-index:900;';
    frame.src = url;
    document.body.appendChild(frame);
  } else if (frame.src !== url) {
    frame.src = url;
  }
  frame.style.display = 'block';
  placeFrame();
  setMenuActive(id);
}

function hidePage() {
  if (!currentPage) return;
  currentPage = null;
  if (frame) frame.style.display = 'none';
  setMenuActive(null);
}

function openApp(path = 'planner') {
  showPage(path);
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
    const menuOk = injectMenu(PAGES, showPage);
    let inline = false;
    if (r === 'vandaag' || r === '' || r === 'agenda') {
      inline = injectRows(lessen, r !== 'agenda', showVerantwoord);
      injectFootLink(findGroups().find((g) => g.date)?.date ?? null, showAdd);
    }
    if (!inline && (r === 'vandaag' || r === '')) ensurePanel('vandaag');
    else if (!inline && r === 'agenda') ensurePanel('agenda');
    if (inline || (r !== 'vandaag' && r !== '' && r !== 'agenda')) {
      document.querySelector(`[${MARK}="vandaag"]`)?.remove();
      document.querySelector(`[${MARK}="agenda"]`)?.remove();
    }
    ensureDock(!menuOk);
    if (currentPage) placeFrame();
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
  window.addEventListener('hashchange', () => {
    hidePage();
    window.setTimeout(ensure, 50);
  });
  window.addEventListener('resize', placeFrame);
  window.addEventListener('message', (e: MessageEvent<{ intranet?: string; path?: string }>) => {
    if (!frame || e.source !== frame.contentWindow || !e.data?.intranet) return;
    if (e.data.intranet === 'magister' && e.data.path) {
      hidePage();
      location.hash = `#/${e.data.path}`;
    } else if (e.data.intranet === 'page' && e.data.path) {
      currentPage = e.data.path;
      setMenuActive(e.data.path);
    }
  });
  document.addEventListener(
    'click',
    (e) => {
      if (!currentPage) return;
      const t = e.target as Element | null;
      const item = t?.closest('a, li, button');
      if (!item || item.closest(`[${MARK}]`)) return;
      if (item.getBoundingClientRect().right <= sidebarRight() + 1) hidePage();
    },
    true,
  );
  window.setInterval(renderAll, 60000);
}

void start();
