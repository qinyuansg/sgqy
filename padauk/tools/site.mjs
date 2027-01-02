// Makes the website copy: node tools/site.mjs <folder>
// The copy stays shut until a private link and its password open it (js/door.js).
import { createHash } from 'node:crypto';
import { cp, mkdir, readFile, readdir, writeFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const from = resolve(fileURLToPath(import.meta.url), '../..');
const to = resolve(process.argv[2] || '');
if (!process.argv[2] || existsSync(to)) { console.error('Give the name of a new folder: node tools/site.mjs <folder>'); process.exit(1); }

await mkdir(to, { recursive: true });
for (const d of ['css', 'js', 'icons']) await cp(join(from, d), join(to, d), { recursive: true });
await writeFile(join(to, '.nojekyll'), '');
await writeFile(join(to, 'household.js'), `// The website copy. The real child comes out of the private link, never from this file.
export default { door: true, child: { name: 'Mia', dob: '2023-06-10', she: 'she' } };
`);
await writeFile(join(to, 'app.webmanifest'), JSON.stringify({
  name: 'Padauk', short_name: 'Padauk', description: 'A private day planner', id: './', start_url: './', scope: './', display: 'standalone', background_color: '#f1f3ec', theme_color: '#f1f3ec',
  icons: [{ src: 'icons/192.png', sizes: '192x192', type: 'image/png' }, { src: 'icons/512.png', sizes: '512x512', type: 'image/png', purpose: 'any maskable' }],
}, null, 1) + '\n');

const files = async () => (await readdir(to, { recursive: true, withFileTypes: true })).filter((f) => f.isFile() && !f.name.startsWith('.')).map((f) => relative(to, join(f.parentPath, f.name)).replaceAll('\\', '/')).sort();
const scripts = (await files()).filter((f) => f.endsWith('.js'));

// only this site's own files may run, and only GitHub and the fonts may be reached
const rules = ["default-src 'none'", "script-src 'self'", "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com", 'font-src https://fonts.gstatic.com', "img-src 'self' data:", 'connect-src https://api.github.com', "manifest-src 'self'", "worker-src 'self'", "base-uri 'none'", "form-action 'none'"];
let page = await readFile(join(from, 'index.html'), 'utf8');
const swap = (a, b) => { const n = page.split(a).length - 1; if (n !== 1) throw new Error(`index.html: found ${n} times: ${a}`); page = page.replace(a, () => b); };
swap('<meta charset="utf-8">\n', `<meta charset="utf-8">
<meta http-equiv="Content-Security-Policy" content="${rules.join('; ')}">
<meta name="referrer" content="no-referrer">
<meta name="robots" content="noindex, nofollow">
`);
swap('<title>Padauk helper planner</title>', `<title>Padauk</title>
<meta property="og:title" content="Padauk">
<meta property="og:description" content="A private day planner. It opens with your link and your password.">
<meta name="apple-mobile-web-app-capable" content="yes">
<meta name="mobile-web-app-capable" content="yes">
<meta name="apple-mobile-web-app-title" content="Padauk">
<link rel="icon" type="image/png" sizes="192x192" href="icons/192.png">
<link rel="apple-touch-icon" href="icons/180.png">`);
page = page.replace(/<meta name="claude:search"[^>]*>\n/, '');
swap('<link rel="stylesheet" href="css/app.css">\n', `<link rel="stylesheet" href="css/app.css">\n${scripts.map((f) => `<link rel="modulepreload" href="${f}">\n`).join('')}`);
await writeFile(join(to, 'index.html'), page);

const sha = (b, how) => createHash('sha256').update(b).digest(how);
const list = [];
for (const f of await files()) list.push([f === 'index.html' ? './' : f, sha(await readFile(join(to, f)), 'base64')]);
const sw = await readFile(join(from, 'tools/sw.js'), 'utf8');
await writeFile(join(to, 'sw.js'), sw.replace('%VERSION%', sha(JSON.stringify(list) + sw, 'hex').slice(0, 10)).replace('%FILES%', () => JSON.stringify(list, null, 1).replace(/\[\n\s+("[^"]+"),\n\s+("[^"]+")\n\s+\]/g, '[$1, $2]')));
console.log(`${list.length + 1} files in ${to}`);
