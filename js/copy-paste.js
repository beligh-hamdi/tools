const $ = id => document.getElementById(id);
const view = $('view'), lang = $('lang');
const text = $('text'), link = $('link'), linkRow = $('linkRow'), statusEl = $('status');

const say = msg => { statusEl.textContent = msg; setTimeout(() => statusEl.textContent === msg && (statusEl.textContent = ''), 2500); };

// --- base64url helpers (work on raw bytes) ---
const toB64 = bytes => btoa(String.fromCharCode(...bytes)).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
const fromB64 = s => Uint8Array.from(atob(s.replace(/-/g,'+').replace(/_/g,'/')), c => c.charCodeAt(0));

// --- compression via built-in CompressionStream ---
async function pipe(bytes, stream) {
  const out = new Blob([bytes]).stream().pipeThrough(stream);
  return new Uint8Array(await new Response(out).arrayBuffer());
}
const pack   = async str => toB64(await pipe(new TextEncoder().encode(str), new CompressionStream('deflate-raw')));
const unpack = async b64 => new TextDecoder().decode(await pipe(fromB64(b64), new DecompressionStream('deflate-raw')));

async function copy(value, okMsg) {
  try { await navigator.clipboard.writeText(value); }
  catch { const t = document.createElement('textarea'); t.value = value; document.body.append(t); t.select(); document.execCommand('copy'); t.remove(); }
  say(okMsg);
}

// --- tiny syntax highlighter (no libraries) ---
const KW = {
  js:   'async await break case catch class const continue default delete do else export extends finally for from function if import in instanceof let new null of return static super switch this throw true false try typeof undefined var void while yield',
  java: 'abstract boolean break byte case catch char class const continue default do double else enum extends final finally float for if implements import instanceof int interface long new null package private protected public return short static super switch this throw throws true false try void volatile while var record',
  py:   'and as assert async await break class continue def del elif else except False finally for from global if import in is lambda None nonlocal not or pass raise return True try while with yield self',
  html: '', css: '', json: 'true false null',
  sql:  'select from where insert into values update set delete create table drop alter join left right inner outer on group by order having limit as and or not null is in like distinct union primary key foreign references index',
  sh:   'if then else elif fi for while do done case esac function in echo export cd ls grep sed awk cat exit return local'
};
const COMMENT = { js:'\\/\\/.*|\\/\\*[\\s\\S]*?\\*\\/', java:'\\/\\/.*|\\/\\*[\\s\\S]*?\\*\\/', css:'\\/\\*[\\s\\S]*?\\*\\/',
  py:'#.*', sh:'#.*', sql:'--.*|\\/\\*[\\s\\S]*?\\*\\/', html:'&lt;!--[\\s\\S]*?--&gt;', json:'' };
const esc = s => s.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');

function highlight(code, lang) {
  const html = esc(code);
  if (lang === 'text') return html;
  const kw = (KW[lang] || '').split(' ').filter(Boolean);
  const parts = [
    COMMENT[lang] && `(?<c>${COMMENT[lang]})`,
    `(?<s>"(?:\\\\.|[^"\\\\])*"|'(?:\\\\.|[^'\\\\])*'|\`(?:\\\\.|[^\`\\\\])*\`)`,
    `(?<n>\\b\\d+(?:\\.\\d+)?\\b)`,
    kw.length && `(?<k>\\b(?:${kw.join('|')})\\b)`
  ].filter(Boolean);
  const flags = lang === 'sql' ? 'gmi' : 'gm';
  return html.replace(new RegExp(parts.join('|'), flags), (...a) => {
    const g = a[a.length - 1], cls = Object.keys(g).find(k => g[k] !== undefined);
    // wrap each line separately so multi-line tokens stay coloured after the line split
    return a[0].split('\n').map(p => p && `<span class="tk-${cls}">${p}</span>`).join('\n');
  });
}

function renderView() {
  const lines = highlight(text.value, lang.value).split('\n');
  view.innerHTML = lines.map((l, i) => `<div class="ln"><span class="no">${i + 1}</span><span class="src">${l || ' '}</span></div>`).join('');
}

let showing = false;
function setShow(on) {
  showing = on;
  if (on) renderView();
  view.style.display = on ? 'block' : 'none';
  text.style.display = on ? 'none' : 'block';
  $('toggleLabel').textContent = on ? 'Edit' : 'Show';
  setIcon($('toggleIcon'), on ? 'pencil-square' : 'eye');
}
$('toggle').onclick = () => text.value ? setShow(!showing) : say('Nothing to show.');
lang.onchange = () => showing && renderView();

// payload: plain text stays as-is; with a language it is "\u0001<lang>\n<text>"
const encodePayload = () => lang.value === 'text' ? text.value : '\u0001' + lang.value + '\n' + text.value;
function decodePayload(s) {
  if (s[0] !== '\u0001') return { l: 'text', t: s };
  const i = s.indexOf('\n');
  return { l: s.slice(1, i), t: s.slice(i + 1) };
}

// --- Short codes via is.gd: the code is the alias (is.gd/<code>), so is.gd stores the text, not us ---
// (TinyURL can't be used from a static page: its free endpoint is gone and its API needs a secret token.)
let shortCode = '';
const pref = { get: () => { try { return localStorage.getItem('shortener'); } catch { return null; } },
               set: v => { try { localStorage.setItem('shortener', v); } catch {} } };

// Short links only work for links other people can open, not localhost or a local file.
const isPublic = () => location.protocol.startsWith('http') && !/^(localhost|127\.|\[::1\]|0\.0\.0\.0)/.test(location.hostname);

async function shortCreate(full) {
  const res = await fetch('https://is.gd/create.php?format=json&url=' + encodeURIComponent(full));
  const data = await res.json();
  if (!data.shorturl) throw new Error(data.errormessage || 'is.gd error');
  return data.shorturl;
}
const aliasOf = short => short.split('/').pop();

// Ask once; the full link (which contains the text) is sent to is.gd.
function shortAllowed() {
  if (pref.get()) return pref.get() === 'yes';
  const ok = confirm('Short codes are made with is.gd.\n\nThis sends your link, including your text, to is.gd, so it is no longer private.\n\nUse short codes?');
  pref.set(ok ? 'yes' : 'no');
  return ok;
}

$('share').onclick = async () => {
  if (!text.value) return say('Nothing to share.');
  const url = location.origin + location.pathname + '#' + await pack(encodePayload());
  link.value = url; shortCode = ''; linkRow.style.display = 'flex';
  history.replaceState(null, '', url);
  if (!isPublic()) say('Short codes need the site to be online (not localhost). Using the long link.');
  else if (shortAllowed()) {
    try {
      const short = await shortCreate(url);
      link.value = short; shortCode = aliasOf(short);
      return copy(short, 'Code ' + shortCode + ': short link copied.');
    } catch (e) { say('Short code failed (' + e.message + '). Using the long link.'); }
  }
  if (url.length > 8000) say('Warning: link is long (' + url.length + ' chars); some apps may truncate it.');
  else copy(url, 'Link created and copied.');
};
$('copyText').onclick = () => text.value ? copy(text.value, 'Text copied.') : say('Nothing to copy.');
$('copyLink').onclick = () => copy(link.value, 'Link copied.');
$('clear').onclick = () => { setShow(false); text.value = ''; link.value = ''; shortCode = ''; linkRow.style.display = 'none'; history.replaceState(null, '', location.pathname); text.focus(); };

// --- open a code (or a full link) and show it ---
const codeOf = s => s.trim().split('#').pop().trim();   // accepts "https://…/#CODE" or just "CODE"

async function openCode(raw) {
  const s = raw.trim();
  // is.gd link or short alias (e.g. "5iOyZE"): is.gd redirects back here with the text in the link
  const gd = s.match(/is\.gd\/([\w-]+)/i);
  const alias = gd ? gd[1] : (!s.includes('#') && /^[A-Za-z0-9_-]{3,12}$/.test(s) ? s : '');
  if (alias) { say('Opening code ' + alias + '…'); location.href = 'https://is.gd/' + alias; return; }

  const code = codeOf(raw);
  if (!code) return say('Enter a code first.');
  try {
    const { l, t } = decodePayload(await unpack(code));
    text.value = t; lang.value = [...lang.options].some(o => o.value === l) ? l : 'text';
    link.value = location.origin + location.pathname + '#' + code;
    linkRow.style.display = 'flex';
    history.replaceState(null, '', '#' + code);
    setShow(true);                       // always display the opened text; "Edit" to change it
    say('Loaded.');
  } catch { say('Invalid or corrupted code.'); }
}

$('openCode').onclick = () => openCode($('codeIn').value);
$('codeIn').onkeydown = e => e.key === 'Enter' && openCode(e.target.value);
$('copyCode').onclick = () => shortCode ? copy(shortCode, 'Code copied.') : copy(codeOf(location.hash), 'Code copied.');

// manual button: (re)try making a short code for the current link
$('shorten').onclick = async () => {
  if (!isPublic()) return say('Short codes need the site to be online (not localhost).');
  const full = location.origin + location.pathname + location.hash;
  if (!confirm('This sends the full link, including your text, to is.gd.\n\nContinue?')) return;
  try {
    const short = await shortCreate(full);
    link.value = short; shortCode = aliasOf(short);
    copy(short, 'Code ' + shortCode + ': short link copied.');
  } catch (e) { say('Short code failed (' + e.message + ').'); }
};

if (location.hash.length > 1) openCode(location.hash);
