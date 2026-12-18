import { config } from './config.js';
import { DICT } from './words.js';
import { sound } from './sound.js';
import { score } from './rules.js';
import { $, $$, wait, haptic, reducedMotion, sparkle, toast, esc, pad, replay } from './util.js';

const ROWS = 6;
const LEN = 5;
const KEY = 'ten-little-words';
const WORDS = config.words
  .map((w) => ({ ...w, word: String(w.word || '').toLowerCase().trim() }))
  .filter((w) => {
    const ok = /^[a-z]{5}$/.test(w.word);
    if (!ok) console.warn(`skipping "${w.word}": every word needs exactly 5 letters`);
    return ok;
  });
const N = WORDS.length;
const SIG = WORDS.map((w) => w.word).join(',');
const OURS = new Set(WORDS.map((w) => w.word));
const TILT = [-3, 2.5, -1.5, 3.5, -2.5, 1.5, -3.5];
const LABEL = { correct: 'right spot', present: 'in the word, wrong spot', absent: 'not in the word' };
const RANK = { absent: 1, present: 2, correct: 3 };

const html = document.documentElement;
const app = $('#app');
const board = $('#board');
const keysEl = $('#keys');
const progressEl = $('#progress');
const clueEl = $('#clue');
const resultEl = $('#result');
const helpEl = $('#help');
const finalEl = $('#final');
const soundBtn = $('#btn-sound');

/* ---------- saved progress (per device) ---------- */
const fresh = () => ({
  sig: SIG,
  cur: 0,
  levels: WORDS.map(() => ({ g: [], s: 'play', c: 0 })),
  help: 0,
  sound: 1,
  final: 0,
});

function load() {
  try {
    const s = JSON.parse(localStorage.getItem(KEY));
    if (s && s.sig === SIG && Array.isArray(s.levels) && s.levels.length === N) return s;
  } catch { /* start fresh */ }
  return fresh();
}

let state = load();
const save = () => {
  try { localStorage.setItem(KEY, JSON.stringify(state)); } catch { /* private browsing */ }
};

/* ---------- beads ---------- */
const tilt = (row, col) => TILT[(col + row * 2) % TILT.length] * (row % 2 ? -1 : 1);

function beadHTML({ ch = '', status = '', r = 0, i = 0, cls = '', style = '' } = {}) {
  const st = status ? `is-${status}` : ch ? 'is-filled' : '';
  return `<span class="bead ${st} ${cls}" style="--r:${r}deg;--i:${i};${style}"><span class="bead__body"></span><span class="bead__ltr">${esc(ch.toUpperCase())}</span></span>`;
}

function paint(el, ch, status) {
  el.querySelector('.bead__ltr').textContent = ch ? ch.toUpperCase() : '';
  el.classList.remove('is-filled', 'is-correct', 'is-present', 'is-absent', 'is-next');
  if (status) el.classList.add(`is-${status}`);
  else if (ch) el.classList.add('is-filled');
  el.setAttribute('aria-label', ch ? `${ch}${status ? `, ${LABEL[status]}` : ''}` : 'empty');
}

/* ---------- what is on screen ---------- */
let view = 0; // the word on the board (only differs from state.cur while peeking at an old one)
let buf = ''; // letters typed but not entered yet
let busy = false; // while beads are being revealed or the board is changing
let override = ''; // a guess the dictionary didn't know, allowed on a second enter
let peeking = false;

function buildBoard() {
  board.innerHTML = Array.from({ length: ROWS }, (_, r) =>
    `<div class="row" style="--row:${r}">${Array.from({ length: LEN }, (_, c) => beadHTML({ r: tilt(r, c), i: c })).join('')}</div>`,
  ).join('');
  $$('.bead', board).forEach((b) => b.setAttribute('role', 'img'));
}
const rowEl = (r) => board.children[r];
const beadAt = (r, c) => rowEl(r).children[c];

function renderBoard() {
  const L = state.levels[view];
  const answer = WORDS[view].word;
  for (let r = 0; r < ROWS; r++) {
    const g = L.g[r];
    const res = g && score(g, answer);
    const typing = view === state.cur && L.s === 'play' && r === L.g.length;
    for (let c = 0; c < LEN; c++) paint(beadAt(r, c), g ? g[c] : typing ? buf[c] || '' : '', res ? res[c] : '');
    const row = rowEl(r);
    row.classList.toggle('is-active', typing);
    row.classList.toggle('is-won', L.s === 'won' && r === L.g.length - 1);
  }
  board.setAttribute('aria-label', `word ${view + 1} of ${N}`);
  markNext();
}

function markNext() {
  $$('.bead.is-next', board).forEach((b) => b.classList.remove('is-next'));
  const L = state.levels[view];
  if (busy || view !== state.cur || L.s !== 'play' || buf.length >= LEN) return;
  beadAt(L.g.length, buf.length).classList.add('is-next');
}

const KEYROWS = ['qwertyuiop', 'asdfghjkl', '>zxcvbnm<'];
const BACK_ICON = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9.3 5.5h9.2a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H9.3a2 2 0 0 1-1.6-.8L3.6 12l4.1-5.7a2 2 0 0 1 1.6-.8Z" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/><path d="m11.6 9.6 4.8 4.8m0-4.8-4.8 4.8" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg>';

function buildKeys() {
  keysEl.innerHTML = KEYROWS.map((row, i) => {
    const half = i === 1 ? '<span class="keys__half"></span>' : '';
    const keys = [...row].map((k) => {
      if (k === '>') return '<button class="key key--wide" type="button" tabindex="-1" data-k="enter">enter</button>';
      if (k === '<') return `<button class="key key--wide" type="button" tabindex="-1" data-k="back" aria-label="delete">${BACK_ICON}</button>`;
      return `<button class="key" type="button" tabindex="-1" data-k="${k}">${k}</button>`;
    }).join('');
    return `<div class="keys__row">${half}${keys}${half}</div>`;
  }).join('');
}

function renderKeys() {
  const L = state.levels[view];
  const answer = WORDS[view].word;
  const best = {};
  L.g.forEach((g) => score(g, answer).forEach((s, i) => {
    if (!best[g[i]] || RANK[s] > RANK[best[g[i]]]) best[g[i]] = s;
  }));
  $$('.key', keysEl).forEach((k) => {
    const s = best[k.dataset.k];
    k.classList.remove('is-correct', 'is-present', 'is-absent');
    if (s) k.classList.add(`is-${s}`);
  });
}

function renderProgress(pop = -1) {
  const beads = WORDS.map((w, i) => {
    const L = state.levels[i];
    const st = L.s === 'won' ? 'is-won' : L.s === 'lost' ? 'is-lost' : i === state.cur ? 'is-cur' : 'is-locked';
    const label = L.s === 'won' ? `word ${i + 1}, found` : L.s === 'lost' ? `word ${i + 1}, missed` : i === state.cur ? `word ${i + 1}, playing` : `word ${i + 1}, locked`;
    const extra = (i === view && peeking ? ' is-viewing' : '') + (i === pop ? ' is-pop' : '');
    return `<button class="pbead ${st}${extra}" type="button" data-i="${i}" aria-label="${label}"><span></span></button>`;
  }).join('');
  const shown = peeking ? view : state.cur;
  progressEl.innerHTML = `<p class="progress__label">word <b>${pad(shown + 1)}</b>/${pad(N)}</p><div class="pstrand">${beads}</div>`;
}

function renderClue() {
  const w = WORDS[view];
  const L = state.levels[view];
  if (!w.clue || L.s !== 'play' || view !== state.cur) {
    clueEl.innerHTML = '';
    return;
  }
  clueEl.innerHTML = L.c
    ? `<p class="clue__text">“${esc(w.clue)}”</p>`
    : '<button class="clue__btn" type="button">need a clue?</button>';
}

function renderAll(pop) {
  renderBoard();
  renderKeys();
  renderProgress(pop);
  renderClue();
}

/* ---------- typing ---------- */
function canType() {
  return !busy && !peeking && view === state.cur && !state.final
    && state.levels[state.cur].s === 'play' && helpEl.hidden && resultEl.hidden;
}

function press(k) {
  if (!canType()) return;
  sound.unlock();
  if (k === 'enter') submit();
  else if (k === 'back') erase();
  else if (/^[a-z]$/.test(k)) type(k);
}

function type(ch) {
  if (buf.length >= LEN) return;
  const el = beadAt(state.levels[state.cur].g.length, buf.length);
  buf += ch;
  override = '';
  paint(el, ch, '');
  replay(el, 'is-threading', 420);
  sound.tap(buf.length);
  haptic(5);
  markNext();
}

function erase() {
  if (!buf.length) return;
  buf = buf.slice(0, -1);
  override = '';
  paint(beadAt(state.levels[state.cur].g.length, buf.length), '', '');
  sound.del();
  haptic(4);
  markNext();
}

function reject(row, msg) {
  toast(msg);
  replay(row, 'is-nope', 520);
  sound.nope();
  haptic([8, 40, 8]);
}

async function submit() {
  const L = state.levels[state.cur];
  const row = rowEl(L.g.length);
  if (buf.length < LEN) return reject(row, config.lines.short);
  if (L.g.includes(buf)) return reject(row, config.lines.repeat);
  if (!DICT.has(buf) && !OURS.has(buf) && override !== buf) {
    override = buf;
    return reject(row, config.lines.unknown);
  }

  const guess = buf;
  const answer = WORDS[state.cur].word;
  const res = score(guess, answer);
  buf = '';
  override = '';
  busy = true;
  L.g.push(guess);
  if (guess === answer) L.s = 'won';
  else if (L.g.length >= ROWS) L.s = 'lost';
  save();

  row.classList.remove('is-active');
  markNext();
  await reveal(row, guess, res);
  renderKeys();

  if (L.s === 'won') await celebrate(row);
  else if (L.s === 'lost') {
    sound.lose();
    await wait(500);
  } else rowEl(L.g.length).classList.add('is-active');

  busy = false;
  markNext();
  if (L.s !== 'play') {
    renderProgress(state.cur);
    renderClue();
    showResult(state.cur);
  }
}

async function reveal(row, guess, res) {
  const beads = [...row.children];
  if (reducedMotion()) {
    beads.forEach((el, i) => paint(el, guess[i], res[i]));
    sound.bead(res[0], 0);
    await wait(150);
    return;
  }
  for (let i = 0; i < LEN; i++) {
    const el = beads[i];
    el.classList.add('is-popping');
    setTimeout(() => {
      paint(el, guess[i], res[i]);
      sound.bead(res[i], i);
    }, 170);
    setTimeout(() => el.classList.remove('is-popping'), 480);
    await wait(210);
  }
  await wait(380);
}

async function celebrate(row) {
  row.classList.add('is-won');
  sound.win();
  haptic([10, 50, 16]);
  await wait(320);
  const r = row.getBoundingClientRect();
  sparkle(r.left + r.width / 2, r.top + r.height / 2, { count: 16, spread: 120, hearts: true });
  await wait(780);
}

/* ---------- the card after each word ---------- */
const strandHTML = (word, won) =>
  [...word].map((ch, i) => beadHTML({ ch, status: won ? 'correct' : '', r: TILT[i] * 0.8, i })).join('');

let focusTimer = 0;
let hideTimer = 0;
let hideDone = null;
function showResult(i, peek = false) {
  const w = WORDS[i];
  const L = state.levels[i];
  const won = L.s === 'won';
  const n = L.g.length;
  const last = i === N - 1;
  const title = won ? config.lines.solved[n - 1] || config.lines.solved[config.lines.solved.length - 1] : config.lines.missed;
  const label = peek ? 'back to the game' : last ? 'see all ten' : 'next word';
  resultEl.innerHTML = `
    ${w.photo ? `<figure class="result__photo"><img src="${esc(w.photo)}" alt="" decoding="async"></figure>` : ''}
    <p class="kicker">word ${pad(i + 1)} · ${won ? `${n} ${n === 1 ? 'try' : 'tries'}` : 'missed'}${L.c ? ' · clue' : ''}</p>
    <h2 class="result__title">${esc(title)}</h2>
    <div class="strand${won ? ' is-won' : ''}" role="img" aria-label="${esc(w.word)}">${strandHTML(w.word, won)}</div>
    ${w.note ? `<p class="result__note">${esc(w.note)}</p>` : ''}
    <button class="btn" type="button" data-act="${peek ? 'close' : 'next'}">${label}<span class="btn__arrow" aria-hidden="true">→</span></button>`;
  resultEl.classList.toggle('is-peek', peek);
  clearTimeout(hideTimer);
  if (hideDone) {
    hideDone();
    hideDone = null;
  }
  resultEl.hidden = false;
  app.classList.add('has-result');
  void resultEl.offsetWidth;
  resultEl.classList.add('is-in');
  clearTimeout(focusTimer);
  focusTimer = setTimeout(() => resultEl.querySelector('.btn')?.focus({ preventScroll: true }), 380);
}

function hideResult() {
  if (resultEl.hidden) return Promise.resolve();
  clearTimeout(focusTimer);
  clearTimeout(hideTimer);
  resultEl.classList.remove('is-in');
  app.classList.remove('has-result');
  return new Promise((done) => {
    hideDone = done;
    hideTimer = setTimeout(() => {
      resultEl.hidden = true;
      hideDone = null;
      done();
    }, 380);
  });
}

async function next() {
  if (busy) return;
  busy = true;
  sound.swish();
  await hideResult();
  if (state.cur >= N - 1) {
    state.final = 1;
    save();
    busy = false;
    showFinal();
    return;
  }
  if (!reducedMotion()) {
    board.classList.add('is-clearing');
    await wait(560);
  }
  state.cur += 1;
  view = state.cur;
  buf = '';
  override = '';
  save();
  board.classList.remove('is-clearing');
  buildBoard();
  board.classList.add('is-arriving');
  busy = false;
  renderAll(state.cur);
  setTimeout(() => board.classList.remove('is-arriving'), 700);
}

/* ---------- looking back at a finished word ---------- */
function peekAt(i) {
  view = i;
  renderAll();
  showResult(i, true);
}

function openPeek(i) {
  if (busy) return;
  if (!peeking) history.pushState({ o: 'peek' }, '');
  peeking = true;
  sound.soft();
  peekAt(i);
}

async function closePeek(fromPop = false) {
  if (!peeking) return;
  peeking = false;
  busy = true;
  await hideResult();
  busy = false;
  view = state.cur;
  renderAll();
  if (state.levels[state.cur].s !== 'play') showResult(state.cur);
  if (!fromPop && history.state?.o === 'peek') history.back();
}

/* ---------- the last screen ---------- */
function braceletHTML(w, L, k) {
  const won = L.s === 'won';
  // a round spacer bead at each end, the word's letter cubes in between
  const items = ['', ...w.word, ''];
  const last = items.length - 1;
  const half = last / 2;
  const beads = items.map((it, j) => {
    const x = (j - half) / half; // -1 … 1 along the strand
    const y = 0.16 * (1 - x * x); // it hangs a little in the middle
    const a = (Math.atan((-2 * 0.16 * x) / 3.2) * 180) / Math.PI;
    const style = `transform:translateY(calc(var(--s) * ${y.toFixed(3)})) rotate(${a.toFixed(2)}deg)`;
    if (j === 0 || j === last) {
      const look = won ? (j === 0 ? 'correct' : 'present') : 'absent';
      return `<span class="spacer spacer--${look}" style="${style}"></span>`;
    }
    return beadHTML({ ch: it, i: j, style, cls: 'bead--flat' });
  }).join('');
  return `<div class="bracelet${won ? ' is-won' : ''}" style="--k:${k}" role="img" aria-label="${esc(w.word)}${won ? '' : ', missed'}">${beads}</div>`;
}

function showFinal() {
  const found = state.levels.filter((l) => l.s === 'won').length;
  const tries = state.levels.reduce((a, l) => a + l.g.length, 0);
  const clues = state.levels.filter((l) => l.c).length;
  finalEl.innerHTML = `
    <div class="final__inner">
      <p class="kicker">all ${N} · for ${esc(config.name)}</p>
      <h2 class="final__title">ten little <i>words</i></h2>
      <div class="final__stack">${WORDS.map((w, k) => braceletHTML(w, state.levels[k], k)).join('')}</div>
      <p class="final__stats">${found}/${N} found · ${tries} tries${clues ? ` · ${clues} clue${clues === 1 ? '' : 's'}` : ''}</p>
      <div class="final__note">
        <img class="final__sticker" src="assets/bubu-dudu-back.png" alt="" decoding="async">
        <p>${config.finale.map(esc).join('<br>')}<span class="final__sig">— ${esc(config.signedBy)}</span></p>
      </div>
      <div class="final__actions">
        <button class="btn" type="button" data-act="share">send it to me<span class="btn__arrow" aria-hidden="true">→</span></button>
        <button class="link" type="button" data-act="again">play again</button>
      </div>
    </div>`;
  finalEl.hidden = false;
  app.inert = true;
  void finalEl.offsetWidth;
  finalEl.classList.add('is-in');
  setTimeout(() => {
    const t = $('.final__title', finalEl)?.getBoundingClientRect();
    if (t) sparkle(t.left + t.width / 2, t.top + t.height / 2, { count: 14, spread: 130, hearts: true });
    sound.win();
  }, 700);
}

async function share() {
  const found = state.levels.filter((l) => l.s === 'won').length;
  const lines = WORDS.map((w, k) => {
    const L = state.levels[k];
    const mark = L.s === 'won' ? `💗 ${L.g.length}/6` : '🤍 missed';
    return `${pad(k + 1)} ${w.word}  ${mark}${L.c ? ' (clue)' : ''}`;
  });
  const text = `ten little words: ${found}/${N}\n\n${lines.join('\n')}`;
  const num = String(config.whatsappNumber || '').replace(/\D/g, '');
  if (num) {
    window.open(`https://wa.me/${num}?text=${encodeURIComponent(text)}`, '_blank') || (location.href = `https://wa.me/${num}?text=${encodeURIComponent(text)}`);
    return;
  }
  if (navigator.share) {
    try {
      await navigator.share({ text });
      return;
    } catch (e) {
      if (e && e.name === 'AbortError') return;
    }
  }
  try {
    await navigator.clipboard.writeText(text);
    toast('copied. now paste it to me.');
  } catch {
    window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, '_blank');
  }
}

/* ---------- start over (asks twice) ---------- */
function confirmTwice(btn, run) {
  if (btn.dataset.sure) {
    run();
    return;
  }
  btn.dataset.sure = '1';
  const was = btn.textContent;
  btn.textContent = 'sure? tap again';
  setTimeout(() => {
    if (!btn.isConnected) return;
    delete btn.dataset.sure;
    btn.textContent = was;
  }, 3000);
}

function resetAll() {
  state = { ...fresh(), help: 1, sound: state.sound };
  save();
  buf = '';
  override = '';
  view = 0;
  peeking = false;
  busy = false;
  clearTimeout(focusTimer);
  clearTimeout(hideTimer);
  hideDone = null;
  resultEl.classList.remove('is-in');
  resultEl.hidden = true;
  app.classList.remove('has-result');
  finalEl.classList.remove('is-in');
  finalEl.hidden = true;
  app.inert = false;
  buildBoard();
  renderAll();
  sound.swish();
}

/* ---------- how to play ---------- */
function demoHTML(word, at, status) {
  return `<div class="strand strand--demo" aria-hidden="true">${[...word].map((ch, i) => beadHTML({ ch, status: i === at ? status : '', r: TILT[(i + at) % TILT.length] * 0.7, i })).join('')}</div>`;
}

function helpHTML() {
  return `<div class="help__card">
    <p class="kicker">how to play</p>
    <h2 class="help__title" id="help-title">ten little <i>words</i></h2>
    <p class="help__lede">ten words, all of them ours. five letters each, and six tries to find each one.</p>
    <div class="help__ex">${demoHTML('sweet', 0, 'correct')}<p><b>a heart</b>: S is in the word, in exactly that spot.</p></div>
    <div class="help__ex">${demoHTML('honey', 2, 'present')}<p><b>a honey bead</b>: N is in there, just somewhere else.</p></div>
    <div class="help__ex">${demoHTML('mango', 3, 'absent')}<p><b>a clear bead</b>: G isn’t in the word at all.</p></div>
    <p class="help__fine">if a word is ours but the dictionary hasn’t heard of it, press enter twice. stuck? every word has a clue.</p>
    <button class="btn" type="button" data-act="start">${state.help ? 'back to it' : 'okay, let’s play'}</button>
    ${state.help ? '<button class="link" type="button" data-act="reset">start over</button>' : ''}
  </div>`;
}

function openHelp() {
  if (!helpEl.hidden) return;
  helpEl.innerHTML = helpHTML();
  helpEl.hidden = false;
  app.inert = true;
  void helpEl.offsetWidth;
  helpEl.classList.add('is-in');
  history.pushState({ o: 'help' }, '');
  setTimeout(() => helpEl.querySelector('[data-act="start"]')?.focus({ preventScroll: true }), 300);
}

function closeHelp(fromPop = false) {
  if (helpEl.hidden || !helpEl.classList.contains('is-in')) return;
  helpEl.classList.remove('is-in');
  state.help = 1;
  save();
  setTimeout(() => {
    helpEl.hidden = true;
    app.inert = !finalEl.hidden;
  }, 320);
  if (!fromPop && history.state?.o === 'help') history.back();
}

/* ---------- sound toggle ---------- */
const SOUND_ON = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4.5 9.5h3l4.5-4v13l-4.5-4h-3z" fill="currentColor"/><path d="M15.5 9a4.2 4.2 0 0 1 0 6M18 6.5a7.8 7.8 0 0 1 0 11" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg>';
const SOUND_OFF = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4.5 9.5h3l4.5-4v13l-4.5-4h-3z" fill="currentColor"/><path d="m16 9.5 5 5m0-5-5 5" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg>';
function renderSound() {
  soundBtn.innerHTML = state.sound ? SOUND_ON : SOUND_OFF;
  soundBtn.setAttribute('aria-pressed', state.sound ? 'true' : 'false');
  soundBtn.setAttribute('aria-label', state.sound ? 'sound on' : 'sound off');
}

/* ---------- wiring ---------- */
keysEl.addEventListener('pointerdown', (e) => {
  if (e.target.closest('.key')) e.preventDefault(); // keep focus where it is
});
keysEl.addEventListener('click', (e) => {
  const k = e.target.closest('.key');
  if (k) press(k.dataset.k);
});

function flashKey(k) {
  const el = keysEl.querySelector(`[data-k="${k}"]`);
  if (el) replay(el, 'is-pressed', 130);
}

document.addEventListener('keydown', (e) => {
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  if (!helpEl.hidden) {
    if (e.key === 'Escape') {
      e.preventDefault();
      closeHelp();
    }
    return;
  }
  if (!finalEl.hidden) return;
  if (!resultEl.hidden) {
    if (e.key === 'Escape' && peeking) {
      e.preventDefault();
      closePeek();
    } else if (e.key === 'Enter' && !e.repeat) {
      e.preventDefault();
      resultEl.querySelector('.btn')?.click();
    }
    return;
  }
  let k = '';
  if (e.key === 'Enter') k = e.repeat ? '' : 'enter';
  else if (e.key === 'Backspace') k = 'back';
  else if (/^[a-z]$/i.test(e.key)) k = e.key.toLowerCase();
  if (!k) return;
  e.preventDefault();
  flashKey(k);
  press(k);
});

clueEl.addEventListener('click', (e) => {
  if (!e.target.closest('.clue__btn') || !canType()) return;
  state.levels[state.cur].c = 1;
  save();
  renderClue();
  sound.unlock();
  sound.soft();
});

progressEl.addEventListener('click', (e) => {
  const b = e.target.closest('.pbead');
  if (!b || busy) return;
  const i = Number(b.dataset.i);
  const L = state.levels[i];
  if (i === state.cur) {
    if (peeking) closePeek();
    return;
  }
  if (L.s === 'play') {
    toast(config.lines.locked);
    sound.nope();
    return;
  }
  if (peeking) {
    if (i !== view) peekAt(i);
    return;
  }
  openPeek(i);
});

resultEl.addEventListener('click', (e) => {
  const b = e.target.closest('[data-act]');
  if (!b) return;
  if (b.dataset.act === 'next') next();
  if (b.dataset.act === 'close') closePeek();
});

helpEl.addEventListener('click', (e) => {
  const b = e.target.closest('[data-act]');
  if (b?.dataset.act === 'start') closeHelp();
  else if (b?.dataset.act === 'reset') confirmTwice(b, () => {
    closeHelp();
    resetAll();
  });
  else if (e.target === helpEl) closeHelp();
});

finalEl.addEventListener('click', (e) => {
  const b = e.target.closest('[data-act]');
  if (b?.dataset.act === 'share') share();
  if (b?.dataset.act === 'again') confirmTwice(b, resetAll);
});

$('#btn-help').addEventListener('click', () => {
  sound.unlock();
  openHelp();
});

soundBtn.addEventListener('click', () => {
  state.sound = state.sound ? 0 : 1;
  sound.on = !!state.sound;
  save();
  renderSound();
  if (state.sound) {
    sound.unlock();
    sound.soft();
  }
});

addEventListener('popstate', () => {
  if (!helpEl.hidden) closeHelp(true);
  else if (peeking) closePeek(true);
});

// lets :active styles show on iOS
document.addEventListener('touchstart', () => {}, { passive: true });

/* ---------- start ---------- */
function boot() {
  const q = new URLSearchParams(location.search);
  if (q.has('reset')) {
    try { localStorage.removeItem(KEY); } catch { /* fine */ }
    state = fresh();
    history.replaceState(null, '', location.pathname);
  }
  sound.on = !!state.sound;
  view = state.cur;
  buildBoard();
  buildKeys();
  renderAll();
  renderSound();
  if (state.final) showFinal();
  else if (state.levels[state.cur].s !== 'play') showResult(state.cur);
  if (!state.help) openHelp();
  Promise.race([document.fonts ? document.fonts.ready : Promise.resolve(), wait(2500)])
    .then(() => html.classList.add('is-ready'));
}

boot();
