// dist/<シーン>.html を 1 ファイルで作る。使い方: npm run build [-- シーン名] / npm run dev
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import esbuild from 'esbuild';

export const sceneNames = () => fs.readdirSync('src/scenes');
export async function bundle(entry, scene, minify = true) {
  const r = await esbuild.build({
    entryPoints: [entry], bundle: true, write: false, format: 'esm', minify, charset: 'utf8', legalComments: 'none', logLevel: 'warning',
    alias: { '#scene': path.resolve('src/scenes', scene, 'index.js') },
  });
  return r.outputFiles[0].text.replaceAll('</script', '<\\/script');
}
export async function page(scene) {
  const src = fs.readFileSync(`src/scenes/${scene}/page.json`, 'utf8'), { title, search } = JSON.parse(src), js = await bundle('src/page.js', scene);
  return fs.readFileSync('src/page.html', 'utf8').replaceAll('__TITLE__', title).replace('__SEARCH__', search).replace('__JS__', () => js);
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const args = process.argv.slice(2), serve = args.includes('--serve'), names = args.filter((a) => !a.startsWith('-'));
  if (serve) {
    http.createServer(async (q, r) => {
      const n = decodeURIComponent(q.url.split('?')[0].slice(1)) || sceneNames()[0];
      if (!sceneNames().includes(n)) { r.writeHead(404).end(); return; }
      try { r.writeHead(200, { 'content-type': 'text/html; charset=utf-8' }).end(await page(n)); } catch (e) { r.end(String(e)); }
    }).listen(5173, () => console.log(sceneNames().map((n) => `http://localhost:5173/${n}`).join('\n')));
  } else {
    fs.mkdirSync('dist', { recursive: true });
    for (const n of names.length ? names : sceneNames()) { const h = await page(n); fs.writeFileSync(`dist/${n}.html`, h); console.log(`dist/${n}.html`, (h.length / 1024).toFixed(0) + ' KB'); }
  }
}
