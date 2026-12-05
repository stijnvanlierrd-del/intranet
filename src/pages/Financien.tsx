import { useState } from 'react';
import { ChevronLeft, ChevronRight, Plus, Sparkles, Tags, Trash2 } from 'lucide-react';
import { AiBox, Card, Empty, Field, PageHead } from '../components/ui';
import { categorize, CATEGORIES, financeInsight, monthsBack } from '../lib/ai';
import { euro, fmtDM, monthKey, monthLabel, MONTHS_SHORT, parseIso, today, uid } from '../lib/dates';
import { toast, update, useData } from '../lib/store';
import { TxKind } from '../lib/types';

function shiftMonth(key: string, n: number): string {
  const d = parseIso(`${key}-01`);
  d.setMonth(d.getMonth() + n);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}

export default function Financien() {
  const d = useData();
  const [month, setMonth] = useState(monthKey(today()));
  const [form, setForm] = useState({ kind: 'uitgave' as TxKind, amount: '', description: '', category: '', date: today() });
  const [insight, setInsight] = useState<string[] | null>(null);

  const tx = d.transactions.filter((t) => monthKey(t.date) === month).sort((a, b) => (a.date < b.date ? 1 : -1));
  const inc = tx.filter((t) => t.kind === 'inkomst').reduce((s, t) => s + t.amount, 0);
  const out = tx.filter((t) => t.kind === 'uitgave').reduce((s, t) => s + t.amount, 0);
  const months = monthsBack(6);
  const series = months.map((m) => ({
    m,
    in: d.transactions.filter((t) => t.kind === 'inkomst' && monthKey(t.date) === m).reduce((s, t) => s + t.amount, 0),
    out: d.transactions.filter((t) => t.kind === 'uitgave' && monthKey(t.date) === m).reduce((s, t) => s + t.amount, 0),
  }));
  const max = Math.max(1, ...series.map((s) => Math.max(s.in, s.out)));
  const cats = new Map<string, number>();
  for (const t of tx.filter((x) => x.kind === 'uitgave')) cats.set(t.category, (cats.get(t.category) ?? 0) + t.amount);
  const catRows = [...cats.entries()].sort((a, b) => b[1] - a[1]);
  const allCats = Array.from(new Set([...CATEGORIES.map((c) => c[0]), 'Overig', 'Overige inkomsten', ...d.transactions.map((t) => t.category)]));

  const add = () => {
    const amount = Number(form.amount.replace(',', '.'));
    if (!amount || amount < 0) return toast('Vul een bedrag in.', 'fout');
    if (!form.description.trim()) return toast('Vul een omschrijving in.', 'fout');
    update((dd) => {
      dd.transactions.push({ id: uid(), kind: form.kind, amount, description: form.description.trim(), category: form.category || categorize(form.description, form.kind), date: form.date });
    });
    setForm({ ...form, amount: '', description: '', category: '' });
    toast(form.kind === 'inkomst' ? 'Inkomst toegevoegd' : 'Uitgave toegevoegd');
  };

  const recategorize = () => {
    let n = 0;
    update((dd) => {
      for (const t of dd.transactions) {
        const c = categorize(t.description, t.kind);
        if (c !== t.category && (t.category === 'Overig' || t.category === 'Overige inkomsten' || !t.category)) {
          t.category = c;
          n++;
        }
      }
    });
    toast(n ? `${n} transacties ingedeeld` : 'Alles was al ingedeeld', 'info');
  };

  return (
    <>
      <PageHead
        title="Financiën"
        crumb="Financiën"
        actions={
          <>
            <button className="btn" onClick={recategorize}>
              <Tags size={16} /> Categorieën indelen
            </button>
            <button className="btn primary" onClick={() => setInsight(financeInsight(d))}>
              <Sparkles size={16} /> Inzicht
            </button>
          </>
        }
      />
      {insight && (
        <div style={{ marginBottom: 16 }}>
          <AiBox label="Inzicht in je geld (op je Mac)">{insight.join('\n')}</AiBox>
        </div>
      )}
      <div className="cal-toolbar">
        <button className="btn ghost icon" aria-label="Vorige maand" onClick={() => setMonth(shiftMonth(month, -1))}>
          <ChevronLeft size={20} />
        </button>
        <span className="month" style={{ textTransform: 'capitalize' }}>{monthLabel(month)}</span>
        <button className="btn ghost icon" aria-label="Volgende maand" onClick={() => setMonth(shiftMonth(month, 1))}>
          <ChevronRight size={20} />
        </button>
      </div>
      <div className="kpis">
        <div className="card kpi">
          <div className="v" style={{ color: 'var(--green)' }}>{euro(inc)}</div>
          <div className="l">inkomsten</div>
        </div>
        <div className="card kpi">
          <div className="v" style={{ color: 'var(--g-ink)' }}>{euro(out)}</div>
          <div className="l">uitgaven</div>
        </div>
        <div className="card kpi">
          <div className="v">{euro(inc - out)}</div>
          <div className="l">saldo deze maand</div>
        </div>
        <div className="card kpi">
          <div className="v">{tx.length}</div>
          <div className="l">transacties</div>
        </div>
      </div>
      <div className="dash">
        <Card title="Laatste 6 maanden" className="span2">
          <div className="bars">
            {series.map((s) => (
              <div key={s.m} className="bar-group">
                <div className="pair">
                  <div className="bar" style={{ height: `${(s.in / max) * 100}%`, background: 'linear-gradient(180deg,#6aaef8,#2f78e0)' }} title={`Inkomsten ${euro(s.in)}`} />
                  <div className="bar" style={{ height: `${(s.out / max) * 100}%`, background: 'linear-gradient(180deg,#d4e4f8,#9dbde6)' }} title={`Uitgaven ${euro(s.out)}`} />
                </div>
                <span className="lbl">{MONTHS_SHORT[Number(s.m.slice(5)) - 1]}</span>
              </div>
            ))}
          </div>
          <div className="row small muted" style={{ marginTop: 10 }}>
            <span><span style={{ display: 'inline-block', width: 10, height: 10, borderRadius: 3, background: '#3a86ee' }} /> Inkomsten</span>
            <span><span style={{ display: 'inline-block', width: 10, height: 10, borderRadius: 3, background: '#9dbde6' }} /> Uitgaven</span>
          </div>
        </Card>
        <Card title="Toevoegen">
          <div className="stack" style={{ gap: 10 }}>
            <div className="seg" style={{ alignSelf: 'flex-start' }}>
              <button className={form.kind === 'uitgave' ? 'on' : ''} onClick={() => setForm({ ...form, kind: 'uitgave' })}>Uitgave</button>
              <button className={form.kind === 'inkomst' ? 'on' : ''} onClick={() => setForm({ ...form, kind: 'inkomst' })}>Inkomst</button>
            </div>
            <div className="grid2">
              <Field label="Bedrag (€)">
                <input className="input" inputMode="decimal" value={form.amount} onChange={(e) => setForm({ ...form, amount: e.target.value })} placeholder="12,50" />
              </Field>
              <Field label="Datum">
                <input className="input" type="date" value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} />
              </Field>
            </div>
            <Field label="Omschrijving">
              <input
                className="input"
                value={form.description}
                onChange={(e) => setForm({ ...form, description: e.target.value, category: '' })}
                onKeyDown={(e) => e.key === 'Enter' && add()}
                placeholder="Bijv. lunch kantine"
              />
            </Field>
            <Field label="Categorie">
              <select className="select" value={form.category || categorize(form.description, form.kind)} onChange={(e) => setForm({ ...form, category: e.target.value })}>
                {allCats.map((c) => (
                  <option key={c}>{c}</option>
                ))}
              </select>
            </Field>
            <button className="btn primary" onClick={add}>
              <Plus size={16} /> Toevoegen
            </button>
          </div>
        </Card>
        <Card title="Transacties" className="span2" bodyClass="">
          <div className="table-wrap">
            <table className="t">
              <thead>
                <tr>
                  <th>Datum</th>
                  <th>Omschrijving</th>
                  <th>Categorie</th>
                  <th className="r">Bedrag</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {tx.map((t) => (
                  <tr key={t.id}>
                    <td>{fmtDM(t.date)}</td>
                    <td>{t.description}</td>
                    <td>
                      <select
                        className="select"
                        style={{ height: 30, width: 170 }}
                        value={t.category}
                        onChange={(e) => update((dd) => {
                          const x = dd.transactions.find((y) => y.id === t.id);
                          if (x) x.category = e.target.value;
                        })}
                        aria-label="Categorie"
                      >
                        {allCats.map((c) => (
                          <option key={c}>{c}</option>
                        ))}
                      </select>
                    </td>
                    <td className="r" style={{ color: t.kind === 'inkomst' ? 'var(--g-blue-deep)' : 'var(--g-ink)', fontWeight: 600 }}>
                      {t.kind === 'inkomst' ? '+' : '−'} {euro(t.amount)}
                    </td>
                    <td>
                      <button
                        className="btn sm icon ghost danger"
                        aria-label="Verwijderen"
                        onClick={() => update((dd) => {
                          dd.transactions = dd.transactions.filter((x) => x.id !== t.id);
                        })}
                      >
                        <Trash2 size={14} />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {!tx.length && <Empty text="Geen transacties deze maand." />}
          </div>
        </Card>
        <Card title="Uitgaven per categorie">
          <ul className="list">
            {catRows.map(([c, v]) => (
              <li key={c} style={{ flexDirection: 'column', alignItems: 'stretch', gap: 6 }}>
                <div className="row" style={{ justifyContent: 'space-between' }}>
                  <span>{c}</span>
                  <b>{euro(v)}</b>
                </div>
                <div className="progress">
                  <div style={{ width: `${(v / Math.max(1, out)) * 100}%` }} />
                </div>
              </li>
            ))}
          </ul>
          {!catRows.length && <Empty text="Nog geen uitgaven deze maand." />}
        </Card>
      </div>
    </>
  );
}
