import { useRef, useState } from 'react';
import { Cloud, Download, File as FileIcon, FileImage, FileText, Folder, FolderPlus, Lock, Trash2, Upload } from 'lucide-react';
import { Card, download, Empty, PageHead } from '../components/ui';
import { Bytes, openBytes, sealBytes } from '../lib/crypto';
import { bytes, fmtShort, uid } from '../lib/dates';
import { idb } from '../lib/idb';
import { getSession, toast, update, useData, useSync } from '../lib/store';
import { readBlobFromDir, removeBlobFromDir, writeBlobToDir } from '../lib/vault';
import { FileMeta } from '../lib/types';

const MAX = 200 * 1024 * 1024;

interface StoredBlob {
  iv: Bytes;
  ct: ArrayBuffer;
}

function iconFor(f: FileMeta) {
  if (f.type.startsWith('image/')) return <FileImage size={34} color="var(--blue)" />;
  if (f.type.includes('pdf') || f.type.startsWith('text/')) return <FileText size={34} color="var(--blue)" />;
  return <FileIcon size={34} color="var(--blue)" />;
}

export default function Bestanden() {
  const d = useData();
  const sync = useSync();
  const [folder, setFolder] = useState<string | undefined>(d.folders[0]?.id);
  const [busy, setBusy] = useState<string | null>(null);
  const [newFolder, setNewFolder] = useState('');
  const [drag, setDrag] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const cur = d.folders.find((f) => f.id === folder);
  const files = d.files.filter((f) => f.folderId === folder).sort((a, b) => a.name.localeCompare(b.name));
  const used = d.files.reduce((s, f) => s + f.size, 0);

  const upload = async (list: FileList | null) => {
    const s = getSession();
    if (!list || !s) return;
    for (const f of Array.from(list)) {
      if (f.size > MAX) {
        toast(`${f.name} is groter dan 200 MB.`, 'fout');
        continue;
      }
      setBusy(`Versleutelen: ${f.name}`);
      try {
        const { iv, ct } = await sealBytes(s.unlocked.key, await f.arrayBuffer());
        const id = uid();
        await idb.set('files', id, { iv, ct } satisfies StoredBlob);
        const packed = new Uint8Array(12 + ct.byteLength);
        packed.set(iv, 0);
        packed.set(new Uint8Array(ct), 12);
        const inCloud = await writeBlobToDir('icloudDir', `${id}.enc`, packed.buffer);
        if (!inCloud) toast('iCloud Drive is niet gekoppeld: het bestand staat alleen in deze browser.', 'info');
        update((dd) => {
          dd.files.push({ id, folderId: folder, name: f.name, size: f.size, type: f.type || 'application/octet-stream', createdAt: new Date().toISOString() });
        });
        toast(`${f.name} versleuteld opgeslagen`);
      } catch {
        toast(`${f.name} kon niet worden opgeslagen.`, 'fout');
      }
    }
    setBusy(null);
  };

  const open = async (f: FileMeta) => {
    const s = getSession();
    if (!s) return;
    let blob = await idb.get<StoredBlob>('files', f.id);
    if (!blob) {
      const packed = await readBlobFromDir('icloudDir', `${f.id}.enc`);
      if (!packed) return toast('Dit bestand staat niet in deze browser en iCloud Drive is niet gekoppeld.', 'fout');
      blob = { iv: new Uint8Array(packed.slice(0, 12)), ct: packed.slice(12) };
      await idb.set('files', f.id, blob);
    }
    setBusy(`Ontsleutelen: ${f.name}`);
    try {
      const plain = await openBytes(s.unlocked.key, blob.iv, blob.ct);
      download(f.name, new Blob([plain], { type: f.type }));
    } catch {
      toast('Ontsleutelen mislukt.', 'fout');
    }
    setBusy(null);
  };

  const remove = async (f: FileMeta) => {
    await idb.del('files', f.id);
    await removeBlobFromDir('icloudDir', `${f.id}.enc`);
    await removeBlobFromDir('stickDir', `${f.id}.enc`);
    update((dd) => {
      dd.files = dd.files.filter((x) => x.id !== f.id);
    });
    toast(`${f.name} verwijderd`, 'info');
  };

  return (
    <>
      <PageHead
        title="Bestanden"
        crumb="Bestanden"
        actions={
          <button className="btn primary" onClick={() => input.current?.click()} disabled={!folder}>
            <Upload size={16} /> Uploaden
          </button>
        }
      />
      <div className="split">
        <Card bodyClass="card-body side-list">
          {d.folders.map((f) => (
            <button key={f.id} className={folder === f.id ? 'on' : ''} onClick={() => setFolder(f.id)}>
              <Folder size={18} /> {f.name}
              <span className="n">{d.files.filter((x) => x.folderId === f.id).length}</span>
            </button>
          ))}
          <div className="row" style={{ flexWrap: 'nowrap', marginTop: 10 }}>
            <input className="input" placeholder="Nieuwe map" value={newFolder} onChange={(e) => setNewFolder(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && document.getElementById('mk-folder')?.click()} />
            <button
              id="mk-folder"
              className="btn icon"
              aria-label="Map maken"
              onClick={() => {
                if (!newFolder.trim()) return;
                const id = uid();
                update((dd) => {
                  dd.folders.push({ id, name: newFolder.trim(), icloudOnly: false });
                });
                setNewFolder('');
                setFolder(id);
              }}
            >
              <FolderPlus size={16} />
            </button>
          </div>
          <p className="small muted" style={{ marginTop: 14 }}>
            <Lock size={12} /> {d.files.length} bestanden · {bytes(used)} · AES-256-GCM
          </p>
          <p className="small muted">
            <Cloud size={12} /> iCloud Drive: {sync.icloud ? 'verbonden' : 'niet gekoppeld (kies de map bij Instellingen)'}
          </p>
        </Card>
        <Card
          title={cur?.name ?? 'Geen map'}
          sub="Versleuteld opgeslagen in iCloud Drive"
          actions={
            cur && (
              <>
                {!files.length && d.folders.length > 1 && (
                  <button
                    className="btn sm danger"
                    onClick={() => {
                      update((dd) => {
                        dd.folders = dd.folders.filter((x) => x.id !== cur.id);
                      });
                      setFolder(d.folders.find((x) => x.id !== cur.id)?.id);
                    }}
                  >
                    <Trash2 size={14} /> Map verwijderen
                  </button>
                )}
              </>
            )
          }
        >
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setDrag(true);
            }}
            onDragLeave={() => setDrag(false)}
            onDrop={(e) => {
              e.preventDefault();
              setDrag(false);
              void upload(e.dataTransfer.files);
            }}
            style={{ minHeight: 260, borderRadius: 14, outline: drag ? '2px dashed var(--blue)' : 'none', padding: 4 }}
          >
            {busy && <div className="pill" style={{ marginBottom: 10 }}>{busy}</div>}
            <div className="files-grid">
              {files.map((f) => (
                <div key={f.id} className="file-tile" onClick={() => void open(f)} title="Openen">
                  {iconFor(f)}
                  <div style={{ fontWeight: 600, marginTop: 8, fontSize: 13 }}>{f.name}</div>
                  <div className="small muted">
                    {bytes(f.size)} · {fmtShort(f.createdAt.slice(0, 10))}
                  </div>
                  <div className="row" style={{ justifyContent: 'center', marginTop: 6 }}>
                    <button className="btn sm icon ghost" aria-label="Downloaden" onClick={(e) => { e.stopPropagation(); void open(f); }}>
                      <Download size={14} />
                    </button>
                    <button className="btn sm icon ghost danger" aria-label="Verwijderen" onClick={(e) => { e.stopPropagation(); void remove(f); }}>
                      <Trash2 size={14} />
                    </button>
                  </div>
                </div>
              ))}
            </div>
            {!files.length && <Empty text="Sleep bestanden hierheen of upload ze. Ze worden versleuteld opgeslagen (maximaal 200 MB per bestand)." action="Uploaden" onAction={() => input.current?.click()} />}
          </div>
          <input ref={input} type="file" multiple hidden onChange={(e) => { void upload(e.target.files); e.target.value = ''; }} />
        </Card>
      </div>
    </>
  );
}
