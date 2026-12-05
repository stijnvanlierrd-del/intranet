import { useRef, useState } from 'react';
import { Copy, Fingerprint, ListChecks, Plus, Sparkles, Trash2, UserPlus, Users } from 'lucide-react';
import { AiBox, Card, Empty, Field, Modal, PageHead } from '../components/ui';
import { councilSummary } from '../lib/ai';
import { random } from '../lib/crypto';
import { fmtDM, today, uid } from '../lib/dates';
import { toast, update, useData } from '../lib/store';
import { Council } from '../lib/types';

const COMMANDS: [string, string][] = [
  ['/besluit ', 'Besluit'],
  ['/actie @', 'Actie voor iemand'],
  ['/vraag ', 'Open vraag'],
  ['/risico ', 'Risico'],
  ['/volgende ', 'Voor de volgende keer'],
];

function inviteCode(): string {
  const a = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  return Array.from(random(8), (b) => a[b % a.length]).join('').replace(/(.{4})/, '$1-');
}

async function memberPasskey(name: string): Promise<boolean> {
  if (!window.PublicKeyCredential || !window.isSecureContext) return false;
  try {
    const cred = await navigator.credentials.create({
      publicKey: {
        rp: { name: 'Leerlingenraad', id: location.hostname },
        user: { id: random(16), name, displayName: name },
        challenge: random(32),
        pubKeyCredParams: [{ type: 'public-key', alg: -7 }, { type: 'public-key', alg: -257 }],
        authenticatorSelection: { residentKey: 'preferred', userVerification: 'required' },
        timeout: 60000,
      },
    });
    return !!cred;
  } catch {
    return false;
  }
}

export default function Raden() {
  const d = useData();
  const [sel, setSel] = useState(d.councils[0]?.id ?? '');
  const c = d.councils.find((x) => x.id === sel);
  const [meetingId, setMeetingId] = useState<string | null>(c?.meetings[0]?.id ?? null);
  const [invite, setInvite] = useState(false);
  const [accept, setAccept] = useState(false);
  const [newName, setNewName] = useState('');
  const [summary, setSummary] = useState<string | null>(null);
  const ta = useRef<HTMLTextAreaElement>(null);
  const meeting = c?.meetings.find((m) => m.id === meetingId);

  const mod = (fn: (x: Council) => void) =>
    update((dd) => {
      const x = dd.councils.find((y) => y.id === sel);
      if (x) fn(x);
    });

  const setRaw = (raw: string) =>
    mod((x) => {
      const m = x.meetings.find((y) => y.id === meetingId);
      if (m) m.raw = raw;
    });

  const insert = (cmd: string) => {
    if (!meeting || !ta.current) return;
    const el = ta.current;
    const pos = el.selectionStart;
    const before = meeting.raw.slice(0, pos);
    const prefix = before && !before.endsWith('\n') ? '\n' : '';
    const raw = `${before}${prefix}${cmd}${meeting.raw.slice(pos)}`;
    setRaw(raw);
    requestAnimationFrame(() => {
      el.focus();
      const p = pos + prefix.length + cmd.length;
      el.setSelectionRange(p, p);
    });
  };

  const parsed = meeting ? councilSummary(meeting.raw) : null;
  const lastLine = meeting ? meeting.raw.slice(0, ta.current?.selectionStart ?? meeting.raw.length).split('\n').pop() ?? '' : '';
  const mentioning = /\/actie @[\wÀ-ÿ-]*$/.test(lastLine);

  return (
    <>
      <PageHead
        title="Leerlingenraden"
        crumb="Leerlingenraden"
        actions={
          <>
            <button className="btn" onClick={() => setAccept(true)}>
              <Fingerprint size={16} /> Uitnodiging gebruiken
            </button>
            <button className="btn primary" onClick={() => setInvite(true)} disabled={!c}>
              <UserPlus size={16} /> Lid uitnodigen
            </button>
          </>
        }
      />
      <div className="split">
        <div className="stack">
          <Card bodyClass="card-body side-list">
            {d.councils.map((x) => (
              <button key={x.id} className={x.id === sel ? 'on' : ''} onClick={() => { setSel(x.id); setMeetingId(x.meetings[0]?.id ?? null); setSummary(null); }}>
                <Users size={18} /> {x.name} <span className="n">{x.members.length}</span>
              </button>
            ))}
            <input
              className="input"
              style={{ marginTop: 10 }}
              placeholder="Nieuwe raad"
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && newName.trim()) {
                  const id = uid();
                  update((dd) => {
                    dd.councils.push({ id, name: newName.trim(), members: [{ id: uid(), name: dd.settings.name || 'Ik', role: 'voorzitter', hasPasskey: true, joinedAt: today() }], invites: [], meetings: [] });
                  });
                  setSel(id);
                  setNewName('');
                }
              }}
            />
          </Card>
          {c && (
            <Card title="Leden">
              <ul className="list">
                {c.members.map((m) => (
                  <li key={m.id}>
                    <span className="avatar" style={{ width: 30, height: 30, fontSize: 12, background: 'rgba(31,151,249,.12)' }}>{m.name.slice(0, 2).toUpperCase()}</span>
                    <span style={{ flex: 1 }}>
                      {m.name}
                      <div className="small muted">{m.role}</div>
                    </span>
                    {m.hasPasskey ? <Fingerprint size={15} color="var(--green)" /> : <span className="pill gray">geen passkey</span>}
                  </li>
                ))}
              </ul>
              {c.invites.filter((i) => !i.used).length > 0 && (
                <>
                  <div className="small muted" style={{ marginTop: 10 }}>Openstaande uitnodigingen</div>
                  <ul className="list">
                    {c.invites.filter((i) => !i.used).map((i) => (
                      <li key={i.code}>
                        <span style={{ flex: 1 }}>{i.name}</span>
                        <code>{i.code}</code>
                      </li>
                    ))}
                  </ul>
                </>
              )}
            </Card>
          )}
        </div>
        {c ? (
          <div className="stack">
            <Card
              title="Vergaderingen"
              actions={
                <button
                  className="btn sm primary"
                  onClick={() => {
                    const id = uid();
                    mod((x) => {
                      x.meetings.unshift({ id, title: `Vergadering ${fmtDM(today())}`, date: today(), raw: '' });
                    });
                    setMeetingId(id);
                    setSummary(null);
                  }}
                >
                  <Plus size={14} /> Nieuwe vergadering
                </button>
              }
            >
              <div className="row">
                {c.meetings.map((m) => (
                  <button key={m.id} className={`pill ${m.id === meetingId ? 'solid' : 'gray'}`} style={{ border: 0, cursor: 'pointer', height: 28 }} onClick={() => { setMeetingId(m.id); setSummary(null); }}>
                    {m.title}
                  </button>
                ))}
                {!c.meetings.length && <span className="muted">Nog geen vergaderingen.</span>}
              </div>
            </Card>
            {meeting ? (
              <div className="split right">
                <Card
                  title={
                    <input
                      className="input"
                      style={{ fontWeight: 600, fontSize: 16, height: 34 }}
                      value={meeting.title}
                      onChange={(e) => mod((x) => {
                        const m = x.meetings.find((y) => y.id === meetingId);
                        if (m) m.title = e.target.value;
                      })}
                    />
                  }
                  actions={
                    <button
                      className="btn sm icon ghost danger"
                      aria-label="Vergadering verwijderen"
                      onClick={() => {
                        mod((x) => {
                          x.meetings = x.meetings.filter((y) => y.id !== meetingId);
                        });
                        setMeetingId(null);
                      }}
                    >
                      <Trash2 size={14} />
                    </button>
                  }
                >
                  <div className="row" style={{ gap: 6, marginBottom: 8 }}>
                    {COMMANDS.map(([cmd, label]) => (
                      <button key={cmd} className="pill" style={{ border: 0, cursor: 'pointer' }} onClick={() => insert(cmd)} title={label}>
                        {cmd.trim()}
                      </button>
                    ))}
                  </div>
                  <textarea
                    ref={ta}
                    className="textarea"
                    style={{ minHeight: 320, fontFamily: 'ui-monospace, Menlo, monospace', fontSize: 13 }}
                    value={meeting.raw}
                    onChange={(e) => setRaw(e.target.value)}
                    placeholder={'Typ je notulen. Snelle opdrachten aan het begin van een regel:\n/besluit We organiseren een kerstactie\n/actie @Sam vraagt de conciërge om de aula\n/vraag Mag het tijdens de lunch?\n/risico Te weinig vrijwilligers\n/volgende Begroting bespreken'}
                  />
                  {mentioning && (
                    <div className="row" style={{ gap: 6, marginTop: 6 }}>
                      {c.members.map((m) => (
                        <button key={m.id} className="pill gray" style={{ border: 0, cursor: 'pointer' }} onClick={() => insert(`${m.name.split(' ')[0].replace(/^@/, '')} `)}>
                          @{m.name.split(' ')[0]}
                        </button>
                      ))}
                    </div>
                  )}
                </Card>
                <Card
                  title="Overzicht"
                  actions={
                    <button className="btn sm primary" onClick={() => setSummary(parsed?.samenvatting ?? '')}>
                      <Sparkles size={14} /> Samenvatten
                    </button>
                  }
                >
                  {summary !== null && (
                    <div style={{ marginBottom: 12 }}>
                      <AiBox label="Samenvatting (lokaal gemaakt)">{summary}</AiBox>
                    </div>
                  )}
                  {parsed && (
                    <div className="stack" style={{ gap: 12 }}>
                      {([
                        ['Besluiten', parsed.besluiten],
                        ['Vragen', parsed.vragen],
                        ["Risico's", parsed.risicos],
                        ['Volgende keer', parsed.volgende],
                      ] as [string, string[]][]).map(([label, items]) => (
                        <div key={label}>
                          <b>{label}</b>
                          {items.length ? (
                            <ul style={{ margin: '4px 0 0', paddingLeft: 18 }}>
                              {items.map((x, i) => (
                                <li key={i}>{x}</li>
                              ))}
                            </ul>
                          ) : (
                            <div className="small muted">—</div>
                          )}
                        </div>
                      ))}
                      <div>
                        <b>Acties</b>
                        {parsed.acties.length ? (
                          <ul className="list">
                            {parsed.acties.map((a, i) => (
                              <li key={i}>
                                <span className="pill">@{a.wie}</span>
                                <span>{a.wat}</span>
                              </li>
                            ))}
                          </ul>
                        ) : (
                          <div className="small muted">—</div>
                        )}
                        {parsed.acties.length > 0 && (
                          <button
                            className="btn sm"
                            style={{ marginTop: 6 }}
                            onClick={() => {
                              update((dd) => {
                                for (const a of parsed.acties) dd.tasks.push({ id: uid(), listId: dd.taskLists[0]?.id ?? 'taken', title: `${c.name}: ${a.wat} (@${a.wie})`, done: false, star: false, createdAt: today() });
                              });
                              toast(`${parsed.acties.length} acties naar je to-do's`);
                            }}
                          >
                            <ListChecks size={14} /> Acties naar to-do's
                          </button>
                        )}
                      </div>
                    </div>
                  )}
                </Card>
              </div>
            ) : (
              <Card>
                <Empty text="Kies of maak een vergadering om te notuleren." />
              </Card>
            )}
          </div>
        ) : (
          <Card>
            <Empty text="Maak eerst een raad aan." />
          </Card>
        )}
      </div>
      {invite && c && <InviteModal c={c} onClose={() => setInvite(false)} />}
      {accept && <AcceptModal onClose={() => setAccept(false)} />}
    </>
  );
}

function InviteModal({ c, onClose }: { c: Council; onClose: () => void }) {
  const [name, setName] = useState('');
  const [code, setCode] = useState<string | null>(null);
  const create = () => {
    if (!name.trim()) return toast('Vul een naam in.', 'fout');
    const k = inviteCode();
    update((d) => {
      const x = d.councils.find((y) => y.id === c.id);
      if (x) x.invites.push({ code: k, name: name.trim(), createdAt: today(), used: false });
    });
    setCode(k);
  };
  const link = code ? `${location.origin}${location.pathname}#/raden?uitnodiging=${code}` : '';
  return (
    <Modal title={`Uitnodigen voor ${c.name}`} onClose={onClose} foot={!code ? <button className="btn primary" onClick={create}>Uitnodiging maken</button> : <button className="btn primary" onClick={onClose}>Klaar</button>}>
      {!code ? (
        <Field label="Naam van het nieuwe lid">
          <input className="input" autoFocus value={name} onChange={(e) => setName(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && create()} />
        </Field>
      ) : (
        <>
          <p>Geef deze code aan {name}. Bij het gebruiken maakt het lid een eigen passkey aan.</p>
          <div className="row">
            <code style={{ fontSize: 22, fontWeight: 700, letterSpacing: 2 }}>{code}</code>
            <button className="btn sm" onClick={() => { void navigator.clipboard?.writeText(`${code}\n${link}`); toast('Gekopieerd'); }}>
              <Copy size={14} /> Kopiëren
            </button>
          </div>
          <p className="small muted">Let op: leden zien de raad pas op hun eigen apparaat als de gedeelde server draait. Tot die tijd bewaart je kluis de raad.</p>
        </>
      )}
    </Modal>
  );
}

function AcceptModal({ onClose }: { onClose: () => void }) {
  const d = useData();
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const use = async () => {
    const k = code.trim().toUpperCase();
    const c = d.councils.find((x) => x.invites.some((i) => i.code === k && !i.used));
    const inv = c?.invites.find((i) => i.code === k);
    if (!c || !inv) return toast('Deze uitnodiging bestaat niet of is al gebruikt.', 'fout');
    setBusy(true);
    const ok = await memberPasskey(inv.name);
    update((dd) => {
      const x = dd.councils.find((y) => y.id === c.id);
      if (!x) return;
      const i = x.invites.find((y) => y.code === k);
      if (i) i.used = true;
      x.members.push({ id: uid(), name: inv.name, role: 'lid', hasPasskey: ok, joinedAt: today() });
    });
    toast(ok ? `${inv.name} is lid met een eigen passkey` : `${inv.name} is lid (passkey niet gelukt, kan later)`);
    setBusy(false);
    onClose();
  };
  return (
    <Modal title="Uitnodiging gebruiken" onClose={onClose} foot={<button className="btn primary" disabled={busy} onClick={() => void use()}><Fingerprint size={16} /> Lid worden met passkey</button>}>
      <Field label="Uitnodigingscode">
        <input className="input" autoFocus value={code} onChange={(e) => setCode(e.target.value)} placeholder="ABCD-EFGH" />
      </Field>
    </Modal>
  );
}
