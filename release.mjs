// Makes dist/Pahadi-Taxi.html: the whole game in one file, with three.js and the fonts inside, so it plays offline.
// npm install, then: npm run release
import { build } from 'esbuild';
import { mkdir, readFile, writeFile } from 'node:fs/promises';

let page = await readFile('index.html', 'utf8');
const cut = (re, what) => { const m = page.match(re); if (!m) throw new Error('not found in index.html: ' + what); return m; };

const script = cut(/<script type="module">([\s\S]*?)<\/script>/, 'game script');
const out = await build({ stdin: { contents: script[1], resolveDir: process.cwd(), loader: 'js' }, bundle: true, minify: true, format: 'esm', target: 'es2022', legalComments: 'inline', charset: 'utf8', write: false, alias: { 'three/addons': 'three/examples/jsm' } });
const code = out.outputFiles[0].text.replace(/<\/script/gi, '<\\/script');

const link = cut(/<link rel="stylesheet" href="(https:\/\/fonts\.googleapis\.com[^"]+)">/, 'font link');
const get = async u => { const r = await fetch(u, { headers: { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Safari/537.36' } }); if (!r.ok) throw new Error(r.status + ' ' + u); return r; };
const css = await (await get(link[1].replaceAll('&amp;', '&'))).text();
let fonts = '';
for (const m of css.matchAll(/\/\* ([\w-]+) \*\/\s*(@font-face \{[\s\S]*?\})/g)) {
  if (!m[1].startsWith('latin')) continue; // latin-ext holds the rupee sign
  const url = m[2].match(/url\((https:[^)]+)\)/)[1], b64 = Buffer.from(await (await get(url)).arrayBuffer()).toString('base64');
  fonts += m[2].replace(url, 'data:font/woff2;base64,' + b64) + '\n';
}
if (!fonts) throw new Error('no fonts found');

page = page.replace(script[0], () => '<script type="module">' + code + '</script>').replace(link[0], () => '<style>' + fonts + '</style>').replace(cut(/<script type="importmap">[\s\S]*?<\/script>\s*/, 'import map')[0], '');
await mkdir('dist', { recursive: true });
await writeFile('dist/Pahadi-Taxi.html', page);
console.log('dist/Pahadi-Taxi.html', (Buffer.byteLength(page)/1e6).toFixed(2), 'MB');
