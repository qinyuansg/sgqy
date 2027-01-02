// Makes a first private link and a password for the website copy:
//   node tools/link.mjs https://example.org/padauk/ "Mia" 2023-06-10
// Both are only printed here. Keep them out of the repository.
import { lock, unlock } from '../js/lock.js';
import { suggest } from '../js/data/words.js';

const [site, name, dob] = process.argv.slice(2);
if (!/^https:\/\/\S+\/$/.test(site || '') || !name || !/^\d{4}-\d\d-\d\d$/.test(dob || '')) { console.error('node tools/link.mjs <https address that ends with /> <name of the child> <birthday, yyyy-mm-dd>'); process.exit(1); }
const password = suggest();
const { code } = await lock({ c: { name, dob, she: '' } }, password);
if ((await unlock(code, password))?.data.c.name !== name) throw new Error('The link does not open. Please try again.');
console.log(`${site}#${code}\n${password}`);
