import { useEffect } from 'react';
import { createPortal } from 'react-dom';
import { Check, TriangleAlert } from 'lucide-react';
import { Modal } from './ui';

export async function pasfoto(file: File): Promise<string> {
  const img = await createImageBitmap(file);
  const w = Math.min(img.width, img.height * 0.9);
  const h = w / 0.9;
  const canvas = document.createElement('canvas');
  canvas.width = 180;
  canvas.height = 200;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Geen canvas');
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, 180, 200);
  ctx.drawImage(img, (img.width - w) / 2, (img.height - h) / 2, w, h, 0, 0, 180, 200);
  return canvas.toDataURL('image/jpeg', 0.8);
}

export function Foto({ name, photo }: { name: string; photo?: string }) {
  const initials = name.trim().split(/\s+/).filter(Boolean).map((x) => x[0]);
  return (
    <span className="pres-foto">
      {photo ? <img src={photo} alt={`Foto van ${name}`} /> : <span aria-hidden="true">{`${initials[0] ?? '?'}${initials.length > 1 ? initials[initials.length - 1] : ''}`.toUpperCase()}</span>}
    </span>
  );
}

export function BevestigVerantwoorden({ wat, onConfirm, onClose }: { wat: string; onConfirm: () => void; onClose: () => void }) {
  useEffect(() => {
    // Capture, zodat Escape niet ook het venster eronder sluit.
    const k = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      e.stopImmediatePropagation();
      onClose();
    };
    window.addEventListener('keydown', k, true);
    return () => window.removeEventListener('keydown', k, true);
  }, [onClose]);
  return createPortal(
    <Modal
      title="Verantwoorden"
      onClose={onClose}
      foot={
        <>
          <button type="button" className="btn" autoFocus onClick={onClose}>Annuleren</button>
          <button type="button" className="btn primary" onClick={() => { onClose(); onConfirm(); }}>
            <Check size={16} /> Ja, verantwoorden
          </button>
        </>
      }
    >
      <div className="pres-bevestig">
        <TriangleAlert size={24} />
        <div>
          <p>Je staat op het punt {wat} te verantwoorden.</p>
          <p><b>Weet je het zeker?</b></p>
        </div>
      </div>
    </Modal>,
    document.body,
  );
}
