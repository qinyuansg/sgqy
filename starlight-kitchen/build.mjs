/* Build Starlight Kitchen: bundle src/main.js into app.js and write index.html with the stylesheet and font inlined.
   Usage: npm install && node build.mjs        (add --dev for an unminified bundle plus the model gallery in dev/) */
import { build } from 'esbuild';
import { readFileSync, writeFileSync, mkdirSync, readdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = dirname(fileURLToPath(import.meta.url));
const dev = process.argv.includes('--dev');
const common = { bundle: true, format: 'iife', target: 'es2020', legalComments: 'eof', logLevel: 'warning' };

await build({ ...common, entryPoints: [join(root, 'src/main.js')], outfile: join(root, 'app.js'), minify: !dev });

/* the display font travels inside the page, so that no font host is needed */
const font = readFileSync(join(root, 'assets/font/fredoka-latin.woff2')).toString('base64');
const face = `@font-face { font-family: 'Fredoka'; font-style: normal; font-weight: 300 700; font-display: swap; src: url(data:font/woff2;base64,${font}) format('woff2'); }`;
const css = readFileSync(join(root, 'src/style.css'), 'utf8').replace('/*FONT*/', () => face);
let html = readFileSync(join(root, 'src/index.html'), 'utf8');
if (!html.includes('/*STYLE*/')) throw new Error('src/index.html has no /*STYLE*/ slot');
html = html.replace('/*STYLE*/', () => css.trim());
writeFileSync(join(root, 'index.html'), html);

if (dev) {                                          // every src/gallery*.js becomes a page in dev/
  mkdirSync(join(root, 'dev'), { recursive: true });
  for (const f of readdirSync(join(root, 'src')).filter(f => /^gallery.*\.js$/.test(f))) {
    const name = f.replace(/\.js$/, '');
    await build({ ...common, entryPoints: [join(root, 'src', f)], outfile: join(root, 'dev', name + '.js'), minify: false });
    writeFileSync(join(root, 'dev', name + '.html'), `<!DOCTYPE html><meta charset="utf-8"><title>${name}</title><style>html,body{margin:0;height:100%;background:#111;overflow:hidden}canvas{display:block;width:100%;height:100%}</style><canvas id="c"></canvas><script src="${name}.js"></script>`);
  }
}
const kb = f => (readFileSync(join(root, f)).length / 1024).toFixed(0) + ' KB';
console.log(`built app.js ${kb('app.js')}, index.html ${kb('index.html')}${dev ? ' (dev)' : ''}`);
