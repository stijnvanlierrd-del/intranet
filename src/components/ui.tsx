import { CSSProperties, ReactNode, useEffect, useState, useSyncExternalStore } from 'react';
import { ChevronRight, Home, Sparkles, X } from 'lucide-react';
import { grade } from '../lib/dates';

export function useRoute(): string[] {
  const hash = useSyncExternalStore(
    (l) => {
      window.addEventListener('hashchange', l);
      return () => window.removeEventListener('hashchange', l);
    },
    () => location.hash,
  );
  return hash.replace(/^#\/?/, '').split('/').filter(Boolean);
}

export function go(path: string) {
  location.hash = `#/${path}`;
}

export function useTitel(title: string) {
  useEffect(() => {
    document.title = `${title} - Intranet`;
  }, [title]);
}

export function PageHead({ title, crumb, actions, band, parent }: { title: string; crumb?: string; actions?: ReactNode; band?: boolean; parent?: { label: string; href: string } }) {
  useTitel(title);
  return (
    <div className={`page-head ${band ? 'band' : ''}`}>
      <div>
        {crumb !== undefined && (
          <div className="crumbs">
            <a href="#/vandaag" aria-label="Vandaag">
              <Home size={18} />
            </a>
            <ChevronRight size={16} />
            {parent && (
              <>
                <a href={parent.href}>{parent.label}</a>
                <ChevronRight size={16} />
              </>
            )}
            <span>{crumb || title}</span>
          </div>
        )}
        <h1 className="page-title">
          {title}
          <span className="dot">.</span>
        </h1>
      </div>
      {actions && <div className="page-actions">{actions}</div>}
    </div>
  );
}

export function Card({ title, sub, actions, children, foot, className, bodyClass }: {
  title?: ReactNode;
  sub?: ReactNode;
  actions?: ReactNode;
  children?: ReactNode;
  foot?: ReactNode;
  className?: string;
  bodyClass?: string;
}) {
  return (
    <section className={`card ${className ?? ''}`}>
      {(title || actions) && (
        <div className="card-head">
          <div>
            {title && <h3>{title}</h3>}
            {sub && <div className="sub">{sub}</div>}
          </div>
          {actions && <div className="row">{actions}</div>}
        </div>
      )}
      {children !== undefined && <div className={bodyClass ?? 'card-body'}>{children}</div>}
      {foot && <div className="card-foot">{foot}</div>}
    </section>
  );
}

export function Modal({ title, onClose, children, foot, wide }: { title: string; onClose: () => void; children: ReactNode; foot?: ReactNode; wide?: boolean }) {
  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  }, [onClose]);
  return (
    <div className="overlay" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className={`modal ${wide ? 'wide' : ''}`} role="dialog" aria-label={title}>
        <div className="modal-head">
          <h3>{title}</h3>
          <button className="btn ghost icon" onClick={onClose} aria-label="Sluiten">
            <X size={18} />
          </button>
        </div>
        <div className="modal-body">{children}</div>
        {foot && <div className="modal-foot">{foot}</div>}
      </div>
    </div>
  );
}

export function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="field">
      <span>{label}</span>
      {children}
    </label>
  );
}

export function WriteArea({ value, onChange, placeholder, rows = 4 }: { value: string; onChange: (v: string) => void; placeholder?: string; rows?: number }) {
  return (
    <div>
      <textarea className="textarea" rows={rows} value={value} placeholder={placeholder} onChange={(e) => onChange(e.target.value)} />
    </div>
  );
}


export function GradeCell({ value }: { value: number | null | undefined }) {
  const cls = value === null || value === undefined ? 'none' : value < 5.5 ? 'low' : value < 6.6 ? 'mid' : 'high';
  return <span className={`gcell ${cls}`}>{grade(value)}</span>;
}

export function Empty({ text, action, onAction }: { text: string; action?: string; onAction?: () => void }) {
  return (
    <div className="empty">
      <div>{text}</div>
      {action && onAction && (
        <button className="btn" onClick={onAction}>
          {action}
        </button>
      )}
    </div>
  );
}

export function AiBox({ children, label = 'Lokale AI' }: { children: ReactNode; label?: string }) {
  return (
    <div className="ai-box">
      <div className="ai-label">
        <Sparkles size={13} /> {label}
      </div>
      <div>{children}</div>
    </div>
  );
}

export function Stars({ value, onChange }: { value: number; onChange: (n: number) => void }) {
  return (
    <span className="stars5">
      {[1, 2, 3, 4, 5].map((n) => (
        <button key={n} type="button" className={n <= value ? 'on' : ''} onClick={() => onChange(n)} aria-label={`${n} sterren`}>
          ★
        </button>
      ))}
    </span>
  );
}

export function download(name: string, content: string | Blob, type = 'text/plain') {
  const blob = content instanceof Blob ? content : new Blob([content], { type });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function normTime(raw: string): string | null {
  const s = raw.trim().replace(/[.,h]/g, ':');
  const m = s.match(/^(\d{1,2})(?::?(\d{2}))?$/);
  if (!m) return null;
  const h = Number(m[1]);
  const min = Number(m[2] ?? 0);
  if (h > 23 || min > 59) return null;
  return `${String(h).padStart(2, '0')}:${String(min).padStart(2, '0')}`;
}

export function TimeInput({ value, onChange, className, style }: { value: string; onChange: (e: { target: { value: string } }) => void; className?: string; style?: CSSProperties }) {
  const [text, setText] = useState(value);
  useEffect(() => setText(value), [value]);
  return (
    <input
      className={className}
      style={style}
      type="text"
      inputMode="numeric"
      placeholder="uu:mm"
      maxLength={5}
      value={text}
      onChange={(e) => {
        const v = e.target.value.replace(/[^\d:.]/g, '');
        setText(v);
        if (/^\d{2}:\d{2}$/.test(v)) {
          const n = normTime(v);
          if (n) onChange({ target: { value: n } });
        }
      }}
      onBlur={() => {
        const n = normTime(text);
        if (n) {
          setText(n);
          if (n !== value) onChange({ target: { value: n } });
        } else setText(value);
      }}
    />
  );
}
