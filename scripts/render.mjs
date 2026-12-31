// 動画・静止画の書き出し。
//   npm run render -- new-year                         → dist/new-year.mp4(1920×1080)
//   npm run render -- new-year --size 1080x1920        → 縦長
//   npm run render -- new-year --stills 1,5.5,12       → 静止画だけ
//   npm run render -- new-year --reuse                 → 描画済みのコマを使い回す(音だけ直したとき・中断の再開)
import fs from 'node:fs';
import { createRequire } from 'node:module';
import { spawn, execSync } from 'node:child_process';
import os from 'node:os';
import path from 'node:path';
import { bundle } from './build.mjs';

const argv = process.argv.slice(2), opt = (k, d) => { const i = argv.indexOf('--' + k); return i < 0 ? d : argv[i + 1]; };
const scene = argv[0]?.startsWith('--') || !argv[0] ? 'new-year' : argv[0];
const [W, H] = opt('size', '1920x1080').split('x').map(Number), blur = Number(opt('blur', 4)), quality = Number(opt('quality', 2));
const workers = Number(opt('workers', Math.min(4, os.availableParallelism()))), stills = opt('stills'), out = opt('out', stills ? 'dist/stills' : `dist/${scene}${H > W ? '-vertical' : ''}.mp4`);

const require = createRequire(import.meta.url);
let pw; try { pw = require('playwright'); } catch { pw = require(path.join(execSync('npm root -g').toString().trim(), 'playwright')); }
const js = await bundle('src/render-entry.js', scene, false);
// 描画はプロセスごとに 1 コアで頭打ちになるので、ワーカーごとにブラウザを分ける
const browsers = [], launch = () => pw.chromium.launch({ args: ['--use-angle=' + opt('gl', 'swiftshader'), '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const open = async () => {
  const b = await launch(); browsers.push(b);
  const p = await b.newPage({ viewport: { width: 400, height: 300 } });
  p.on('console', (m) => { if (['error', 'warning'].includes(m.type()) && !/GPU stall|swiftshader/i.test(m.text())) console.log('[page]', m.text().slice(0, 1500)); });
  p.on('pageerror', (e) => console.log('[page error]', e.message));
  await p.setContent('<canvas id="c"></canvas>'); await p.addScriptTag({ content: js, type: 'module' });
  await p.waitForFunction(() => window.init); await p.evaluate(([w, h, q]) => window.init(w, h, q), [W, H, quality]);
  p.setDefaultTimeout(0); return p;
};
const grab = async (p, t, sub, dt, type) => Buffer.from((await p.evaluate((a) => window.frame(...a), [t, sub, dt, type])).split(',')[1], 'base64');

if (stills) {
  fs.mkdirSync(out, { recursive: true }); const p = await open();
  for (const t of stills.split(',').map(Number)) { const s = Date.now(); fs.writeFileSync(`${out}/${t.toFixed(2).padStart(5, '0')}.jpg`, await grab(p, t, 1, 0, 'image/jpeg')); console.log(t, Date.now() - s, 'ms'); }
} else {
  const dir = `.cache/${scene}-${W}x${H}`; if (!argv.includes('--reuse')) fs.rmSync(dir, { recursive: true, force: true }); fs.mkdirSync(dir, { recursive: true }); fs.mkdirSync(path.dirname(out), { recursive: true });
  const pcm = `${dir}/a.pcm`, pages = await Promise.all(Array.from({ length: workers }, open)), meta = await pages[0].evaluate(() => window.meta);
  fs.writeFileSync(pcm, Buffer.from(await pages[0].evaluate(() => window.pcm()), 'base64'));
  const inBlur = (t) => meta.blur && t >= meta.blur[0] && t <= meta.blur[1];
  const N = Math.round(meta.duration * meta.fps); let next = 0, done = 0; const t0 = Date.now();
  await Promise.all(pages.map(async (p) => { while (next < N) { const i = next++, f = `${dir}/${String(i).padStart(5, '0')}.jpg`; if (fs.existsSync(f)) { done++; continue; } fs.writeFileSync(f, await grab(p, i / meta.fps, inBlur(i / meta.fps) ? blur : 1, 0.5 / meta.fps, 'image/jpeg')); if (++done % 30 === 0) console.log(`${done}/${N}`, ((Date.now() - t0) / 1000).toFixed(0) + 's'); } }));
  await new Promise((ok, ng) => spawn('ffmpeg', ['-y', '-loglevel', 'error', '-framerate', meta.fps, '-i', `${dir}/%05d.jpg`, '-f', 's16le', '-ar', 44100, '-ac', 2, '-i', pcm, '-c:v', 'libx264', '-crf', '18', '-preset', 'slow', '-pix_fmt', 'yuv420p', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-vf', 'scale=out_color_matrix=bt709:out_range=tv', '-c:a', 'aac', '-b:a', '192k', '-shortest', '-movflags', '+faststart', out].map(String), { stdio: 'inherit' }).on('close', (c) => (c ? ng(new Error('ffmpeg ' + c)) : ok())));
  console.log(out);
}
await Promise.all(browsers.map((b) => b.close()));
