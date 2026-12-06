import { build } from 'esbuild';
import { execSync } from 'node:child_process';
import { cpSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { deflateSync } from 'node:zlib';

const out = 'extension';
rmSync(out, { recursive: true, force: true });
execSync(`npx vite build --mode extension --outDir ${out}/app --emptyOutDir`, { stdio: 'inherit' });
await build({
  entryPoints: { content: 'ext/content.ts', background: 'ext/background.ts' },
  bundle: true,
  format: 'iife',
  target: 'chrome120',
  outdir: out,
  minify: true,
  legalComments: 'none',
});
cpSync('ext/manifest.json', `${out}/manifest.json`);
mkdirSync(`${out}/icons`, { recursive: true });

function crc32(buf) {
  let c, crc = 0xffffffff;
  for (let n = 0; n < buf.length; n++) {
    c = (crc ^ buf[n]) & 0xff;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    crc = (crc >>> 8) ^ c;
  }
  return (crc ^ 0xffffffff) >>> 0;
}
function chunk(type, data) {
  const len = Buffer.alloc(4); len.writeUInt32BE(data.length);
  const td = Buffer.concat([Buffer.from(type), data]);
  const crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(td));
  return Buffer.concat([len, td, crc]);
}
function icon(size) {
  const raw = Buffer.alloc((size * 4 + 1) * size);
  for (let y = 0; y < size; y++) {
    raw[y * (size * 4 + 1)] = 0;
    for (let x = 0; x < size; x++) {
      const u = x / size, v = y / size;
      const bar = u > 0.4 && u < 0.6 && v > 0.22 && v < 0.78;
      const dot = u > 0.66 && u < 0.8 && v > 0.64 && v < 0.78;
      const [r, g, b] = bar ? [255, 255, 255] : dot ? [255, 255, 255] : [61, 139, 232];
      const i = y * (size * 4 + 1) + 1 + x * 4;
      raw[i] = r; raw[i + 1] = g; raw[i + 2] = b; raw[i + 3] = 255;
    }
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0); ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8; ihdr[9] = 6; ihdr[10] = 0; ihdr[11] = 0; ihdr[12] = 0;
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('IDAT', deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]);
}
for (const s of [16, 32, 48, 128]) writeFileSync(`${out}/icons/${s}.png`, icon(s));
console.log(`Extensie klaar in ${out}/`);
