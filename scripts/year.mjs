// 二十四節気の一年を 1 本の映画にする。
//   npm run year                → 24 本を描画して(描画済みのコマは使い回す)、dist/sekki-2027.mp4 にまとめる
//   npm run year -- --crf 24    → 画質(小さいほど高画質)
// 各節気の最後のコマと次の節気の最初のコマが続くので、映像はそのままつなぎ、音は一年を通して作り直す
import fs from 'node:fs';
import { spawnSync } from 'node:child_process';
import esbuild from 'esbuild';

const argv = process.argv.slice(2), opt = (k, d) => { const i = argv.indexOf('--' + k); return i < 0 ? d : argv[i + 1]; };
const run = (c, a) => { const r = spawnSync(c, a.map(String), { stdio: 'inherit' }); if (r.status) throw new Error(`${c} ${r.status}`); };
const size = opt('size', '1920x1080'), out = opt('out', 'dist/sekki-2027.mp4'), FPS = 30, N = 300;

const js = await esbuild.build({ stdin: { contents: "export { yearScore } from './src/stages/lakeside/audio.js'; export { TERMS } from './src/stages/lakeside/terms.js';", resolveDir: process.cwd() }, bundle: true, write: false, format: 'esm' });
const { yearScore, TERMS } = await import('data:text/javascript;base64,' + Buffer.from(js.outputFiles[0].contents).toString('base64'));

const dir = '.cache/year'; fs.rmSync(dir, { recursive: true, force: true }); fs.mkdirSync(dir, { recursive: true });
let n = 0;
for (const { id } of TERMS) {
  const from = `.cache/${id}-${size}`, f = (i) => `${from}/${String(i).padStart(5, '0')}.jpg`;
  if (!Array.from({ length: N }, (_, i) => fs.existsSync(f(i))).every(Boolean)) run('node', ['scripts/render.mjs', id, '--size', size, '--reuse']);
  for (let i = 0; i < N; i++) fs.symlinkSync(`../../${f(i)}`, `${dir}/${String(n++).padStart(5, '0')}.jpg`);
}
const [L, R] = yearScore(N / FPS), pcm = new Int16Array(L.length * 2);
for (let i = 0; i < L.length; i++) { pcm[2 * i] = Math.max(-1, Math.min(1, L[i])) * 32767; pcm[2 * i + 1] = Math.max(-1, Math.min(1, R[i])) * 32767; }
fs.writeFileSync(`${dir}/a.pcm`, Buffer.from(pcm.buffer));
run('ffmpeg', ['-y', '-loglevel', 'error', '-framerate', FPS, '-i', `${dir}/%05d.jpg`, '-f', 's16le', '-ar', 44100, '-ac', 2, '-i', `${dir}/a.pcm`, '-c:v', 'libx264', '-crf', opt('crf', 21), '-preset', 'slow', '-pix_fmt', 'yuv420p', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-vf', 'scale=out_color_matrix=bt709:out_range=tv', '-c:a', 'aac', '-b:a', '192k', '-shortest', '-movflags', '+faststart', out]);
console.log(out);
