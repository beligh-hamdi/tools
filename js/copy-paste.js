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

$('share').onclick = async () => {
  if (!text.value) return say('Nothing to share.');
  const url = location.origin + location.pathname + '#' + await pack(encodePayload());
  link.value = url; linkRow.style.display = 'flex';
  history.replaceState(null, '', url);
  if (url.length > 8000) say('Warning: link is long (' + url.length + ' chars); some apps may truncate it.');
  else copy(url, 'Link created and copied.');
};
$('copyText').onclick = () => text.value ? copy(text.value, 'Text copied.') : say('Nothing to copy.');
$('copyLink').onclick = () => copy(link.value, 'Link copied.');
$('clear').onclick = () => { setShow(false); text.value = ''; link.value = ''; linkRow.style.display = 'none'; history.replaceState(null, '', location.pathname); text.focus(); };

// --- open a code (or a full link) and show it ---
const codeOf = s => s.trim().split('#').pop().trim();   // accepts "https://…/#CODE" or just "CODE"

async function openCode(raw) {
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
$('copyCode').onclick = () => copy(codeOf(link.value), 'Code copied.');

if (location.hash.length > 1) openCode(location.hash);
