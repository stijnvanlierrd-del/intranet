import { useEffect, useRef, useState } from 'react';
import { Database, MessageSquarePlus, Send, ShieldCheck, Trash2 } from 'lucide-react';
import { Card, Empty, PageHead, WriteHelp } from '../components/ui';
import { answer } from '../lib/ai';
import { fmtShort, uid } from '../lib/dates';
import { update, useData } from '../lib/store';
import { Chat } from '../lib/types';

const EXAMPLES = ['Wat heb ik morgen?', 'Wanneer is mijn volgende toets?', 'Hoe sta ik ervoor met mijn cijfers?', 'Hoeveel heb ik deze maand uitgegeven?', 'Welke deadlines komen eraan?', 'Splits op: profielwerkstuk schrijven'];

export default function AiPage() {
  const d = useData();
  const chats = [...d.chats].sort((a, b) => (a.updatedAt < b.updatedAt ? 1 : -1));
  const [sel, setSel] = useState<string | null>(chats[0]?.id ?? null);
  const [q, setQ] = useState('');
  const end = useRef<HTMLDivElement>(null);
  const chat = d.chats.find((c) => c.id === sel);

  useEffect(() => {
    end.current?.scrollIntoView({ block: 'end' });
  }, [chat?.messages.length]);

  const newChat = (withData = true): string => {
    const id = uid();
    update((dd) => {
      dd.chats.push({ id, title: 'Nieuwe chat', useData: withData, messages: [], updatedAt: new Date().toISOString() });
    });
    setSel(id);
    return id;
  };

  const mod = (id: string, fn: (c: Chat) => void) =>
    update((dd) => {
      const c = dd.chats.find((x) => x.id === id);
      if (c) fn(c);
    });

  const send = (text = q) => {
    const t = text.trim();
    if (!t) return;
    const id = chat?.id ?? newChat(true);
    const use = chat?.useData ?? true;
    const reply = answer(t, d, use);
    const at = new Date().toISOString();
    mod(id, (c) => {
      if (!c.messages.length) c.title = t.length > 42 ? `${t.slice(0, 40)}…` : t;
      c.messages.push({ role: 'user', text: t, at }, { role: 'ai', text: reply, at });
      c.updatedAt = at;
    });
    setQ('');
  };

  return (
    <>
      <PageHead
        title="AI"
        crumb="AI"
        actions={
          <button className="btn primary" onClick={() => newChat(true)}>
            <MessageSquarePlus size={16} /> Nieuwe chat
          </button>
        }
      />
      <div className="split">
        <div className="stack">
          <Card bodyClass="card-body side-list">
            {chats.map((c) => (
              <button key={c.id} className={c.id === sel ? 'on' : ''} onClick={() => setSel(c.id)}>
                <span style={{ flex: 1, minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', textAlign: 'left' }}>{c.title}</span>
                {c.useData && <Database size={13} color="var(--muted)" />}
                <span className="n">{fmtShort(c.updatedAt.slice(0, 10))}</span>
              </button>
            ))}
            {!chats.length && <div className="small muted">Nog geen chats.</div>}
          </Card>
          <Card>
            <div className="row" style={{ flexWrap: 'nowrap', alignItems: 'flex-start' }}>
              <ShieldCheck size={20} color="var(--green)" style={{ flexShrink: 0 }} />
              <p className="small" style={{ margin: 0 }}>
                De AI draait volledig op dit apparaat. Je vragen en gegevens gaan niet naar internet. Per chat kies je of de AI je agenda, cijfers, taken en geld mag gebruiken.
              </p>
            </div>
          </Card>
        </div>
        <Card
          title={chat?.title ?? 'Vraag het de AI'}
          actions={
            chat && (
              <>
                <label className="check small">
                  <input type="checkbox" checked={chat.useData} onChange={(e) => mod(chat.id, (c) => { c.useData = e.target.checked; })} /> Mijn gegevens gebruiken
                </label>
                <button
                  className="btn sm icon ghost danger"
                  aria-label="Chat verwijderen"
                  onClick={() => {
                    update((dd) => {
                      dd.chats = dd.chats.filter((x) => x.id !== chat.id);
                    });
                    setSel(chats.find((x) => x.id !== chat.id)?.id ?? null);
                  }}
                >
                  <Trash2 size={14} />
                </button>
              </>
            )
          }
        >
          <div className="chat">
            <div className="chat-log">
              {chat?.messages.map((m, i) => (
                <div key={i} className={`bubble ${m.role}`}>
                  {m.text}
                </div>
              ))}
              {(!chat || !chat.messages.length) && (
                <div>
                  <Empty text="Stel een vraag over je eigen gegevens, of laat een tekst verbeteren of samenvatten." />
                  <div className="row" style={{ justifyContent: 'center' }}>
                    {EXAMPLES.map((e) => (
                      <button key={e} className="pill" style={{ border: 0, cursor: 'pointer', height: 28 }} onClick={() => send(e)}>
                        {e}
                      </button>
                    ))}
                  </div>
                </div>
              )}
              <div ref={end} />
            </div>
            <div className="chat-input">
              <textarea
                className="textarea"
                rows={2}
                value={q}
                placeholder="Typ je vraag… (Enter om te versturen, Shift+Enter voor een nieuwe regel)"
                onChange={(e) => setQ(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !e.shiftKey) {
                    e.preventDefault();
                    send();
                  }
                }}
              />
              <button className="btn primary icon" aria-label="Versturen" onClick={() => send()}>
                <Send size={16} />
              </button>
            </div>
            <WriteHelp value={q} onChange={setQ} />
          </div>
        </Card>
      </div>
    </>
  );
}
