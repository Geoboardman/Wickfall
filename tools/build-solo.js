// Bundles the bots-only game into one HTML file: dist/index.html
import { build } from 'esbuild'; import fs from 'node:fs'; import path from 'node:path';
const r = await build({ entryPoints: ['public/client.js'], bundle: true, minify: true, format: 'iife', write: false, plugins: [{ name: 'shared', setup(b) { b.onResolve({ filter: /^\/shared\// }, a => ({ path: path.resolve('.' + a.path) })); } }] });
const html = fs.readFileSync('public/index.html', 'utf8').replace('<script type="module" src="./client.js"></script>', () => '<script>globalThis.WICK_SOLO=1;\n' + r.outputFiles[0].text.replace(/<\/script/g, '<\\/script') + '</script>');
fs.mkdirSync('dist', { recursive: true }); fs.writeFileSync('dist/index.html', html); console.log('dist/index.html', (html.length / 1024).toFixed(0) + ' KB');
