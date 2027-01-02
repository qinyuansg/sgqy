// For the website copy: connect the two phones, then look after the family link.
import { html, useState } from '../lib/h.js';
import { useApp, Icon, Btn, LinkBtn, Row, Seg, copyText } from '../ui.js';
import { longEnough } from '../lock.js';
import { suggest } from '../data/words.js';

/** GitHub's own form for a new key, with the right boxes already chosen. */
const keyPage = (app) => 'https://github.com/settings/personal-access-tokens/new?' + Object.entries({
  name: `Padauk ${app.today} ${app.time.replace(':', '')}`, description: 'Lets the Padauk planner keep our locked family records in one secret gist.', expires_in: '366', gists: 'write',
}).map(([k, v]) => `${k}=${encodeURIComponent(v)}`).join('&');
const isKey = (t) => /^(github_pat_|ghp_)\w{20,}$/.test(t.trim());

const why = (e) => (e.status === 401 ? 'GitHub does not know this key. Please copy it once more, from “github_pat_” to the last letter.'
  : e.wait ? 'GitHub asks us to wait. Please try again in a few minutes.'
  : e.status === 403 || e.status === 404 ? 'This key may not save your records. Please make it with the button above: the right box is chosen there already.'
  : e.status ? `GitHub answered with ${e.status}. Please try again in a few minutes.` : 'No answer from GitHub. Please check the internet and try again.');

const MakeKey = ({ app }) => html`<p>GitHub keeps your records, locked. The key lets this app save them in a gist, a small note on GitHub. It can open your gists, but not your private projects.</p>
  <${LinkBtn} k="soft wide" ic="github-logo" href=${keyPage(app)}>Open GitHub<//>
  <p class="hint">Sign in, go to the end of the page and press <b>Generate token</b>. If GitHub asks again, press it once more. Then copy the key. GitHub shows it only once.</p>`;
const KeyField = ({ id, v, set }) => html`<label class="fld" for=${id}><input id=${id} type="text" aria-label="Key from GitHub" autocomplete="off" autocapitalize="none" autocorrect="off" spellcheck=${false} placeholder="github_pat_" value=${v} onInput=${(e) => set(e.target.value)} /></label>
  ${v.trim() && !isKey(v) && html`<p class="hint">The key starts with “github_pat_” and is quite long.</p>`}`;
const NewWord = ({ id, v, set }) => html`<label class="fld" for=${id}><input id=${id} type="text" aria-label="New family password" autocomplete="off" autocapitalize="none" autocorrect="off" spellcheck=${false} value=${v} onInput=${(e) => set(e.target.value)} /></label>
  <p class="hint">${longEnough(v) ? 'Easy to say, hard to guess. You can also type your own. Please write it down.' : 'A little longer, please: 10 letters or more.'}</p>
  <${Btn} k="text" ic="sparkle" onClick=${() => set(suggest())}>Show me another one<//>`;

export function Connect() {
  const app = useApp();
  const [token, setToken] = useState('');
  const [own, setOwn] = useState('keep');
  const [word, setWord] = useState(suggest);
  const [step, setStep] = useState('');
  const [note, setNote] = useState('');
  if (app.link.on) return html`<${FamilyLink} first word=${own === 'new' ? word : ''} />`;
  const ready = isKey(token) && (own === 'keep' || longEnough(word));
  const go = async () => {
    setNote('');
    try { await app.link.connect(token.trim(), own === 'keep' ? '' : word, setStep); app.scroller.current?.scrollTo(0, 0); app.bloom(true); } catch (e) { setNote(why(e)); }
    setStep('');
  };
  return html`<div class="body"><p class="lead">You do this once, in about 3 minutes. Then her ticks show on your phone, and your plan shows on hers.</p>
    <section class="key-s"><i>1</i><h3>Make a key on GitHub</h3><${MakeKey} app=${app} /></section>
    <section class="key-s"><i>2</i><h3>Put the key here</h3><${KeyField} id="ln-t" v=${token} set=${setToken} /></section>
    <section class="key-s"><i>3</i><h3>Family password</h3><${Seg} label="Family password" value=${own} items=${[['keep', 'Keep it'], ['new', 'Choose a new one']]} onChange=${setOwn} />
      ${own === 'new' ? html`<${NewWord} id="ln-w" v=${word} set=${setWord} />` : html`<p class="hint">It stays the one you have now.</p>`}</section>
    ${note && html`<p class="door-n" role="alert">${note}</p>`}
    <${Btn} k="main wide" disabled=${!ready || Boolean(step)} onClick=${go}>${step || 'Connect both phones'}<//></div>`;
}

export function FamilyLink({ first, word: fresh }) {
  const app = useApp();
  const L = app.link;
  const [part, setPart] = useState('');
  const [word, setWord] = useState('');
  const [told, setTold] = useState(fresh || ''); // the new password, shown until this page is closed
  const [token, setToken] = useState('');
  const [own, setOwn] = useState('keep');
  const [busy, setBusy] = useState('');
  const [note, setNote] = useState('');
  const [left, setLeft] = useState(false); // the old gist could not be deleted
  const [sure, setSure] = useState(false);
  const out = async () => { try { await L.out(sure); } catch { setSure(true); app.say('Some changes are only on this phone. Tap once more to sign out anyway.'); } };
  const open = (p) => { setPart(part === p ? '' : p); setNote(''); setWord(suggest()); };
  const copy = async () => app.say((await copyText(L.url)) ? 'Copied. Now send it to her.' : 'Please press and hold the link to copy it.');
  const send = async () => { try { await navigator.share({ text: `Mingalaba ${app.name}. This is your planner.`, url: L.url }); } catch { /* she closed the list */ } };
  const run = async (f, msg) => {
    setBusy('One moment'); setNote('');
    try { await f(); setPart(''); setWord(''); setToken(''); app.say(msg); app.scroller.current?.scrollTo({ top: 0, behavior: 'smooth' }); } catch (e) { setNote(why(e)); }
    setBusy('');
  };
  return html`<div class="body">
    <div class="linkc"><h3>${first ? 'Both phones can open your home now' : 'The link for your home'}</h3><p>Send it to ${app.name}. You can also open it on your other phones.</p>
      <a href=${L.url} onClick=${(e) => { e.preventDefault(); copy(); }}>${L.url}</a>
      <div class="btn-row"><${Btn} k="gold" ic="copy" onClick=${copy}>Copy link<//>${navigator.share && html`<${Btn} k="soft" ic="paper-plane-tilt" onClick=${send}>Send<//>`}</div></div>
    <div class="soft-note"><${Icon} n="lock-simple" s=${26} /><p>${told ? html`The password is now <b class="pw">${told}</b> Please write it down. ` : ''}Tell her the password yourself, when you are together. Please do not send it with the link.</p></div>
    ${left && html`<div class="soft-note"><${Icon} n="github-logo" s=${26} /><p>The old records are still on GitHub, locked. Please open your gists there and delete the older “Padauk family records”.</p></div>`}
    <h3 class="sec">How she starts</h3><ol class="do"><li>She taps the link and types the password.</li><li>She taps her name.</li><li>She adds it to her home screen. Android: the three dots, then Add to Home screen. iPhone: Share, then Add to Home Screen. An iPhone asks for the password there once more.</li></ol>
    ${first ? html`<${Btn} k="main wide" onClick=${app.pop}>Done<//>` : html`<h3 class="sec">Look after it</h3><div class="rows">
      <${Row} ic="lock-simple" tint="rest" t="Change the password" d="If you forgot it. Open phones stay open." chev=${false} onClick=${() => open('word')} />
      ${part === 'word' && html`<div class="row-x"><${NewWord} id="fl-w" v=${word} set=${setWord} /><${Btn} k="main wide" disabled=${Boolean(busy) || !longEnough(word)} onClick=${() => run(async () => { await L.password(word); setTold(word); }, 'Done. New phones need the new link above.')}>${busy || 'Save the new password'}<//><p class="hint">The old link still opens with the old password. To close it, put in a new key.</p></div>`}
      <${Row} ic="key" tint="ask" t="Put in a new key" d="If a phone is lost, somebody else knows the password, or the key has ended" chev=${false} onClick=${() => open('key')} />
      ${part === 'key' && html`<div class="row-x"><p>Old links stop working. First delete the old key on GitHub.</p><${LinkBtn} k="soft wide" ic="github-logo" href="https://github.com/settings/personal-access-tokens">See my keys<//><${MakeKey} app=${app} /><${KeyField} id="fl-k" v=${token} set=${setToken} />
        <${Seg} label="Family password" value=${own} items=${[['keep', 'Same password'], ['new', 'New password']]} onChange=${setOwn} />${own === 'new' && html`<${NewWord} id="fl-n" v=${word} set=${setWord} />`}
        ${note && html`<p class="door-n" role="alert">${note}</p>`}<${Btn} k="main wide" disabled=${Boolean(busy) || !isKey(token) || (own === 'new' && !longEnough(word))} onClick=${() => run(async () => { const gone = await L.renew(token.trim(), own === 'new' ? word : '', setBusy); setTold(own === 'new' ? word : ''); setLeft(!gone); }, 'Done. Every phone needs the new link above.')}>${busy || 'Use the new key'}<//></div>`}
      <${Row} ic="sign-out" tint="home" t="Sign out on this phone" d="The records stay in your GitHub account" chev=${false} onClick=${out} /></div>`}</div>`;
}
