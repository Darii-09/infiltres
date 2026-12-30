'use strict';

/* ───────── Données et constantes ───────── */
const DATA = JSON.parse(document.getElementById('data-paires').textContent);
const CATS = DATA.cats;
const LIST = DATA.pairs; // [catIndex, motA, motB, difficile]
const LIEUX = JSON.parse(document.getElementById('data-lieux').textContent);
// Dans Tavlo (voir tavlo.js), la partie et les réglages sont rangés à part : ils ne se mélangent pas à ceux de La Table
const DANS_TAVLO = window.parent !== window && /[?&]tavlo\b/.test(location.search), RANGE = DANS_TAVLO ? 'infiltres2.tavlo.' : 'infiltres2.';
const KEY = RANGE + 'local';        // soirée « un seul téléphone »
const KEY_HOTE = RANGE + 'hote';    // soirée en ligne, sur le téléphone de l'hôte
const KEY_VUES = 'infiltres2.vues';    // paires et lieux déjà joués
const KEY_AMB = 'infiltres2.ambiance';
const MINJ = 3, MAXJ = 20;
const PTS = { civil: 2, undercover: 5, mrwhite: 5, espion: 5 };
const ROLE = { civil: 'Civil', undercover: 'Undercover', mrwhite: 'Mr. White', espion: 'Espion' };

const $app = document.getElementById('app');
const $layer = document.getElementById('layer');
const $toast = document.getElementById('toast');

const uid = () => Math.random().toString(36).slice(2, 9);
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const norm = s => String(s).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/œ/g, 'oe').replace(/æ/g, 'ae').replace(/[^a-z0-9]+/g, ' ').trim();
const shuffle = arr => { const a = arr.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const pick = a => a[Math.floor(Math.random() * a.length)];
const pairKey = (a, b) => [norm(a), norm(b)].sort().join('|');
const keyOf = i => pairKey(LIST[i][1], LIST[i][2]);
const pad2 = n => String(n).padStart(2, '0');
const fmt = s => Math.floor(s / 60) + ':' + pad2(s % 60);
const plural = (n, one, many) => n + ' ' + (n > 1 ? many : one);
const nbsp = n => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ' ');

const SVG = p => `<svg class="i" viewBox="0 0 24 24" aria-hidden="true">${p}</svg>`;
const I = {
  trophy: SVG('<path d="M8 21h8M12 17v4M7 4h10v5a5 5 0 0 1-10 0V4zM7 6H4v2a3 3 0 0 0 3 3M17 6h3v2a3 3 0 0 1-3 3"/>'),
  help: SVG('<circle cx="12" cy="12" r="9"/><path d="M9.6 9.4a2.5 2.5 0 1 1 3.4 2.4c-.6.3-1 .9-1 1.6v.6M12 17.4v.1"/>'),
  sun: SVG('<circle cx="12" cy="12" r="4"/><path d="M12 2.5v2M12 19.5v2M4.6 4.6 6 6M18 18l1.4 1.4M2.5 12h2M19.5 12h2M4.6 19.4 6 18M18 6l1.4-1.4"/>'),
  moon: SVG('<path d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z"/>'),
  up: SVG('<path d="m6 15 6-6 6 6"/>'),
  down: SVG('<path d="m6 9 6 6 6-6"/>'),
  x: SVG('<path d="M6 6l12 12M18 6 6 18"/>'),
  plus: SVG('<path d="M12 5v14M5 12h14"/>'),
  left: SVG('<path d="m15 6-6 6 6 6"/>'),
  eye: SVG('<path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>'),
  users: SVG('<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20a6.5 6.5 0 0 1 13 0M16 4.5a3.5 3.5 0 0 1 0 7M18 14.5a6.5 6.5 0 0 1 3.5 5.5"/>'),
  timer: SVG('<circle cx="12" cy="13" r="8"/><path d="M12 9v4l2.5 2.5M9 2h6"/>'),
  refresh: SVG('<path d="M20 11a8 8 0 0 0-14.6-4.5L4 8M4 4v4h4M4 13a8 8 0 0 0 14.6 4.5L20 16M20 20v-4h-4"/>'),
  flag: SVG('<path d="M5 21V4M5 4h11l-2 4 2 4H5"/>'),
  pin: SVG('<path d="M12 21s7-6.2 7-11.5A7 7 0 0 0 5 9.5C5 14.8 12 21 12 21z"/><circle cx="12" cy="9.5" r="2.5"/>'),
  right: SVG('<path d="m9 6 6 6-6 6"/>'),
  phone: SVG('<rect x="7" y="2.5" width="10" height="19" rx="2"/><path d="M11 18.5h2"/>'),
  phones: SVG('<rect x="2.5" y="5" width="8" height="15" rx="1.6"/><rect x="13.5" y="5" width="8" height="15" rx="1.6"/><path d="M6 17h1M17 17h1"/>'),
  regl: SVG('<path d="M4 7h9M19 7h1M4 17h1M11 17h9"/><circle cx="16" cy="7" r="2.6"/><circle cx="8" cy="17" r="2.6"/>'),
  bulle: SVG('<path d="M4 5h16v11H10l-4.5 4V16H4z"/>'),
  share: SVG('<path d="M12 15V3M8 6.5 12 3l4 3.5M5 11v8a1.5 1.5 0 0 0 1.5 1.5h11A1.5 1.5 0 0 0 19 19v-8"/>')
};

/* ───────── État ───────── */
function defaultSettings() {
  return { jeu: 'mots', mode: 'normal', vote: 'oral', mwOn: true, auto: true, nbU: 1, nbMW: 0, autoE: true, nbE: 1, chrono: 120, chronoE: 480, cats: [], diff: 'mix', ecrit: 'oui' };
}
function defaultState() {
  return { v: 2, players: [], attente: [], scores: {}, missions: 0, settings: defaultSettings(), screen: 'accueil', view: null, game: null };
}
let S = defaultState();
let vues = new Set();
let modal = null;
let busy = null;
let focusNext = null;
let lastSig = '';
let HOLD = null;              // contenu montré quand on maintient le dossier
let lastHtml = '', lastLayer = '';
let OL = { role: null };     // partie en ligne de cet appareil : null, 'hote' ou 'invite' (voir online.js)
const enLigne = () => OL.role === 'hote';

function save() {
  if (OL.role === 'invite') return;
  try {
    localStorage.setItem(enLigne() ? KEY_HOTE : KEY, JSON.stringify(S));
    localStorage.setItem(KEY_VUES, JSON.stringify([...vues]));
  } catch (e) { /* stockage indisponible : la partie continue en mémoire */ }
}
function loadLocal(cle) { try { return JSON.parse(localStorage.getItem(cle || KEY) || 'null'); } catch (e) { return null; } }
function loadVues() { try { return new Set(JSON.parse(localStorage.getItem(KEY_VUES) || '[]')); } catch (e) { return new Set(); } }

/* ───────── Outils de partie ───────── */
const G = () => S.game;
function byId(g, id) { return g.players.find(p => p.id === id) || g.left.find(p => p.id === id); }
const alive = g => g.players.filter(p => p.alive);
const maxIntrus = n => Math.max(1, Math.floor((n - 1) / 2));

function suggestRoles(n, mwOn) {
  const max = maxIntrus(n);
  let total = Math.min(max, Math.max(1, Math.round(n * 0.3)));
  if (!mwOn) return { u: total, mw: 0 };
  let mw = n >= 16 ? 2 : 1;
  if (total < mw + 1 && max >= mw + 1) total = mw + 1;
  mw = Math.min(mw, total);
  return { u: total - mw, mw };
}
/* Dans Tavlo, on règle avant que tout le monde soit entré : on compte les gens du salon */
const effectif = () => Tavlo.actif && enLigne() ? Tavlo.combien() : S.players.length;
function fixRoles(n = effectif()) {
  const st = S.settings, max = maxIntrus(n);
  st.nbE = st.autoE ? Math.min(max, n >= 8 ? 2 : 1) : Math.max(1, Math.min(st.nbE, max));
  if (st.auto) { const r = suggestRoles(n, st.mwOn); st.nbU = r.u; st.nbMW = r.mw; return; }
  st.nbMW = st.mwOn ? Math.max(1, Math.min(st.nbMW, max)) : 0;
  st.nbU = Math.max(st.mwOn ? 0 : 1, Math.min(st.nbU, max - st.nbMW));
}

function pickStarter(g) {
  const c = alive(g).filter(p => p.role !== 'mrwhite');
  if (!c.length) { g.starter = null; return; }
  const c2 = c.length > 1 ? c.filter(p => p.id !== g.starter) : c;
  g.starter = pick(c2).id;
}
function checkWin(g) {
  const a = alive(g);
  const civ = a.filter(p => p.role === 'civil').length;
  const intr = a.length - civ;
  if (intr === 0) return 'civils';
  if (intr >= civ) return 'intrus';
  return null;
}
function giveWords(g) {
  g.wid = uid();               // change à chaque nouveau mot : évite de montrer un ancien dossier
  g.players.forEach(p => {
    if (!p.alive) return;
    p.word = p.role === 'civil' ? g.pair.civ : p.role === 'undercover' ? g.pair.und : null;
  });
}
function syncRoster(g) { S.players = g.players.map(p => ({ id: p.id, name: p.name })); }

function lev(a, b) {
  const m = a.length, n = b.length; if (!m) return n; if (!n) return m;
  let prev = Array.from({ length: n + 1 }, (_, j) => j);
  for (let i = 1; i <= m; i++) {
    const cur = [i];
    for (let j = 1; j <= n; j++) cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    prev = cur;
  }
  return prev[n];
}
function matchGuess(guess, word) {
  const clean = s => norm(s).replace(/^(le|la|les|l|un|une|des|du|de la|d)\s+/, '').replace(/\s+/g, '').replace(/[sx]$/, '');
  const a = clean(guess), b = clean(word);
  if (!a) return false;
  if (a === b) return true;
  const tol = b.length >= 9 ? 2 : b.length >= 5 ? 1 : 0;
  return lev(a, b) <= tol;
}

/* ───────── Tirage des paires ───────── */
function pool() {
  const st = S.settings;
  let idx = LIST.map((_, i) => i);
  if (st.cats.length) idx = idx.filter(i => st.cats.includes(LIST[i][0]));
  if (st.diff !== 'mix') {
    const want = st.diff === 'difficile' ? 1 : 0;
    const f = idx.filter(i => LIST[i][3] === want);
    if (f.length) idx = f;
  }
  return idx;
}
function classicPair(avoidKey) {
  const idx = pool();
  let free = idx.filter(i => !vues.has(keyOf(i)) && keyOf(i) !== avoidKey);
  if (!free.length) {
    idx.forEach(i => vues.delete(keyOf(i)));
    free = idx.filter(i => keyOf(i) !== avoidKey);
    if (!free.length) free = idx;
  }
  const i = pick(free);
  const [, a, b] = LIST[i];
  vues.add(keyOf(i));
  const swap = Math.random() < 0.5;
  return { civ: swap ? b : a, und: swap ? a : b, key: keyOf(i) };
}
const cleLieu = l => 'lieu:' + norm(l);
function drawLieu(avoidKey) {
  let free = LIEUX.filter(l => !vues.has(cleLieu(l)) && cleLieu(l) !== avoidKey);
  if (!free.length) {
    LIEUX.forEach(l => vues.delete(cleLieu(l)));
    free = LIEUX.filter(l => cleLieu(l) !== avoidKey);
  }
  const l = pick(free);
  vues.add(cleLieu(l));
  return { civ: l, und: null, key: cleLieu(l) };
}
const tirer = (jeu, avoidKey) => jeu === 'espion' ? drawLieu(avoidKey) : classicPair(avoidKey);
function remettre(quoi) {
  if (quoi === 'tout') { vues.clear(); return; }
  [...vues].forEach(k => { if (k.startsWith('lieu:') === (quoi === 'lieux')) vues.delete(k); });
}

/* ───────── Déroulement ───────── */
function startGame() {
  if (S.players.length < MINJ) return;
  fixRoles(S.players.length);
  const st = S.settings, espion = st.jeu === 'espion';
  const pair = tirer(st.jeu);
  const role = {};
  shuffle(S.players.map(p => p.id)).forEach((id, i) => {
    role[id] = espion ? (i < st.nbE ? 'espion' : 'civil')
      : i < st.nbU ? 'undercover' : i < st.nbU + st.nbMW ? 'mrwhite' : 'civil';
  });
  S.missions++;
  const g = {
    key: uid(), jeu: st.jeu, mode: st.mode, voteKind: st.vote, chrono: espion ? st.chronoE : st.chrono, round: 1, mission: S.missions,
    players: S.players.map(p => ({ id: p.id, name: p.name, role: role[p.id], word: null, alive: true })),
    ecrit: enLigne() && st.ecrit === 'oui', indices: [],
    left: [], toLeave: [], needRound: false, pair, history: [pair], fresh: true, starter: null,
    phase: 'dist', dist: null, sub: null, revoirId: null, claimId: null, vote: null, timer: null, lastElim: null, mw: null, result: null
  };
  S.game = g; S.screen = 'partie'; S.view = null;
  giveWords(g);
  beginDist(g.players.map(p => p.id), 'Distribution', 'round');
  render();
}
/* Une distribution : en local le téléphone passe de main en main (queue + i),
   en ligne chacun ouvre son dossier en même temps (seen). */
function beginDist(ids, label, kind) {
  const g = G();
  g.dist = { id: uid(), queue: ids, i: 0, revealed: false, seen: {}, label, kind };
  g.phase = 'dist'; g.timer = null; g.vote = null;
}
function distFinie(g) {
  return enLigne() ? g.dist.queue.every(id => g.dist.seen[id]) : g.dist.i >= g.dist.queue.length;
}
function endDist() {
  const g = G(), kind = g.dist.kind, st = byId(g, g.starter);
  if (kind === 'round') g.fresh = true;
  if (kind === 'round' || !st || !st.alive) pickStarter(g);
  g.dist = null; g.phase = 'table';
}
function redeal() {
  const g = G();
  vues.delete(g.pair.key);
  S.missions--; S.game = null;
  startGame();
  toast('Les mots sont redistribués à ' + S.players.length + ' joueurs.');
}
function newPair() {
  const g = G(), old = g.pair;
  const p = tirer(g.jeu, old.key);
  vues.delete(old.key);
  g.pair = p; g.history[g.history.length - 1] = p;
  g.indices = (g.indices || []).filter(x => x.r !== g.round);
  giveWords(g);
  beginDist(alive(g).map(x => x.id), g.jeu === 'espion' ? 'Nouveau lieu' : 'Nouvelle paire', 'round');
  render();
}
function nextRound() {
  const g = G();
  g.round++; g.vote = null; g.mw = null; g.lastElim = null; g.timer = null; g.needRound = false; g.claimId = null; g.dist = null;
  if (g.mode === 'changeants') {
    const p = tirer(g.jeu, g.pair.key);
    g.pair = p; g.history.push(p); giveWords(g);
    beginDist(alive(g).map(x => x.id), g.jeu === 'espion' ? 'Nouveau lieu' : 'Nouveaux mots', 'round');
  } else {
    pickStarter(g); g.phase = 'table';
  }
  render();
}
/* how : 'vote', 'rate' (l'espion s'est trompé de lieu) ou 'faux' (un innocent s'est dévoilé) */
function eliminate(id, how, extra) {
  const g = G(), p = byId(g, id);
  p.alive = false; g.fresh = false; g.vote = null; g.timer = null; g.sub = null; g.claimId = null; g.needRound = true;
  g.lastElim = Object.assign({ id, how: how || 'vote' }, extra || {});
  g.phase = 'elim';
  render();
}
function leaveGame(id) {
  const g = G(); if (!g) return;
  const p = g.players.find(x => x.id === id); if (!p) return;
  const sansLui = () => { S.players = S.players.filter(x => x.id !== id); };
  if (g.phase === 'fin') { sansLui(); return render(); }
  if (g.phase === 'elim' || g.phase === 'mw') {        // on finit d'abord la révélation en cours
    if (!g.toLeave.includes(id)) g.toLeave.push(id);
    return render();
  }
  if (g.phase === 'dist' && g.round === 1 && g.dist.kind === 'round') {   // personne n'a encore parlé : on redistribue
    sansLui();
    if (S.players.length >= MINJ) return redeal();
    vues.delete(g.pair.key); S.missions--; S.game = null; S.screen = enLigne() ? 'salon' : 'joueurs';
    toast('Il faut au moins 3 joueurs pour continuer.');
    return render();
  }
  const vivant = p.alive;
  sortir(g, p);
  if (!vivant) return render();
  if (g.dist) {
    const k = g.dist.queue.indexOf(id);
    if (k >= 0) { g.dist.queue.splice(k, 1); if (k < g.dist.i) g.dist.i--; }
    g.dist.revealed = false;
  }
  g.vote = null; g.timer = null; g.sub = null; g.claimId = null;
  g.lastElim = { id, how: 'parti' }; g.phase = 'elim';
  render();
}
function sortir(g, p) {
  g.players.splice(g.players.indexOf(p), 1);
  p.alive = false; p.out = 'parti';
  g.left.push(p);
  syncRoster(g);
}
function afterElim() {
  const g = G(), w = checkWin(g);
  if (w) return finish(w);
  while (g.toLeave.length) {
    const p = g.players.find(x => x.id === g.toLeave[0]);
    g.toLeave.shift();
    if (!p) continue;
    if (p.alive) { g.mw = null; g.phase = 'table'; return leaveGame(p.id); }
    sortir(g, p);
  }
  if (g.needRound) return nextRound();
  g.lastElim = null; g.mw = null;
  if (g.dist) { if (distFinie(g)) endDist(); else g.phase = 'dist'; return render(); }
  const st = byId(g, g.starter);
  if (!st || !st.alive) pickStarter(g);
  g.phase = 'table';
  render();
}
/* L'espion s'est dévoilé et donne son lieu */
function spyGuess(id, lieu) {
  const g = G();
  if (norm(lieu) === norm(g.pair.civ)) { g.guess = lieu; return finish('espion', id); }
  eliminate(id, 'rate', { guess: lieu });
}
function tenterMot(guess) {
  const g = G();
  g.mw.guess = guess;
  if (matchGuess(guess, g.pair.civ)) return finish('mrwhite', g.mw.id);
  g.mw.stage = 'miss'; render();
}
function finish(kind, qui) {
  const g = G();
  const winners = kind === 'civils' ? g.players.filter(p => p.role === 'civil')
    : kind === 'intrus' ? g.players.filter(p => p.role !== 'civil')
    : kind === 'espion' ? g.players.filter(p => p.role === 'espion')
    : g.players.filter(p => p.id === qui);
  const pts = {};
  winners.forEach(p => { pts[p.id] = PTS[p.role]; });
  g.players.forEach(p => {
    const k = norm(p.name) || p.name;
    const s = S.scores[k] || (S.scores[k] = { name: p.name, pts: 0, wins: 0, games: 0 });
    s.name = p.name; s.games++;
    if (pts[p.id]) { s.pts += pts[p.id]; s.wins++; }
  });
  g.result = { kind, mwId: qui || null, pts };
  g.phase = 'fin'; g.timer = null; g.vote = null; g.sub = null; g.dist = null; g.claimId = null;
  S.players = S.players.filter(p => !g.toLeave.includes(p.id));
  while (S.attente.length && S.players.length < MAXJ) S.players.push(S.attente.shift());
  render();
}

/* Chrono et alarme */
let actx = null, tick = null;
function unlockAudio() {
  try {
    actx = actx || new (window.AudioContext || window.webkitAudioContext)();
    if (actx.state === 'suspended') actx.resume();
  } catch (e) { actx = null; }
}
function alarm() {
  if (!actx) return;
  try {
    const t0 = actx.currentTime + 0.05;
    for (let r = 0; r < 3; r++) for (let k = 0; k < 3; k++) {
      const o = actx.createOscillator(), gn = actx.createGain();
      o.type = 'square'; o.frequency.value = k === 2 ? 1320 : 880;
      const st = t0 + r * 0.85 + k * 0.17;
      gn.gain.setValueAtTime(0.0001, st);
      gn.gain.exponentialRampToValueAtTime(0.22, st + 0.012);
      gn.gain.exponentialRampToValueAtTime(0.0001, st + 0.14);
      o.connect(gn); gn.connect(actx.destination);
      o.start(st); o.stop(st + 0.15);
    }
  } catch (e) { /* pas de son possible */ }
}
const remaining = t => t.endAt ? Math.max(0, t.endAt - Date.now()) : t.remaining;
function stopTick() { if (tick) { clearInterval(tick); tick = null; } }
function chronoEnCours() {
  if (OL.role === 'invite') return chronoInvite();
  const g = G();
  return g && S.screen === 'partie' && g.phase === 'debat' && !g.sub ? g.timer : null;
}
function updateClock() {
  const t = chronoEnCours();
  if (!t) { stopTick(); return; }
  const rem = remaining(t);
  const el = document.getElementById('clock');
  if (el) el.textContent = fmt(Math.ceil(rem / 1000));
  const petit = document.getElementById('chat-clock');
  if (petit) petit.textContent = fmt(Math.ceil(rem / 1000));
  const ring = document.getElementById('ring');
  if (ring) ring.style.strokeDashoffset = String(100 * (1 - rem / t.total));
  if (rem > 0 || t.rang) return;
  t.rang = true; t.endAt = null; t.remaining = 0;
  if (OL.role !== 'invite') alarm();
  render();
}

/* ───────── Rendu ───────── */
const MENU = /^\/infiltres\//.test(location.pathname) ? '../' : '';   // le menu « La Table », quand le site est à sa place
function topbar(gestion, chat) {
  const nuit = document.documentElement.getAttribute('data-ambiance') === 'nuit';
  return `<header class="top ${Tavlo.actif ? 'tavlo' : ''}">
    <p class="logo">INFILTRÉ<b>S</b></p>
    <nav class="top-actions" aria-label="Menu">
      ${gestion ? `<button class="icon" data-act="sub" data-sub="gestion" aria-label="Ajouter ou retirer un joueur">${I.users}</button>` : ''}
      ${Tavlo.actif && enLigne() && !Tavlo.regl && S.screen === 'partie' ? `<button class="icon" data-act="tavlo-reglages" aria-label="Réglages">${I.regl}</button>` : ''}
      ${chat ? `<button class="icon chat-b" data-act="chat-ouvrir" aria-label="Ouvrir la discussion">${I.bulle}<span class="bulle" data-chat-n hidden></span></button>` : ''}
      <button class="icon" data-act="view" data-v="scores" aria-label="Scores de la soirée">${I.trophy}</button>
      <button class="icon" data-act="view" data-v="regles" aria-label="Règles du jeu">${I.help}</button>
      <button class="icon" data-act="ambiance" aria-label="${nuit ? 'Passer en ambiance jour' : 'Passer en ambiance nuit'}">${nuit ? I.sun : I.moon}</button>
    </nav>
  </header>`;
}
/* On peut retirer quelqu'un à tout moment, sauf quand un secret ou une révélation est à l'écran */
function gestionPossible(g) {
  if (!g || g.sub || !['dist', 'table', 'debat', 'vote'].includes(g.phase)) return false;
  if (enLigne()) return true;
  if (g.phase === 'dist') return !g.dist.revealed;
  return !(g.vote && g.vote.stage === 'ballot');
}
function vAccueil() {
  const n = S.players.length;
  const carte = (act, extra, icone, titre, desc) => `<button class="opt carte" data-act="${act}" ${extra}><span class="ico">${icone}</span><span><strong>${titre}</strong><span class="d">${desc}</span></span>${I.right}</button>`;
  return `<section class="screen">
    ${MENU ? `<a class="back" href="${MENU}">${I.left} La Table</a>` : ''}
    <div class="hero">
      <p class="eyebrow">De 3 à 20 agents</p>
      <h1 class="title">Qui ment<br>ce soir ?</h1>
      <p class="lede">Un secret partagé, et des infiltrés parmi vous. Comment jouez-vous ?</p>
    </div>
    <div class="options">
      ${carte('goto', 'data-s="joueurs"', I.phone, 'Un seul téléphone', n ? `On se le passe. ${plural(n, 'joueur déjà inscrit', 'joueurs déjà inscrits')}.` : 'Vous êtes ensemble et vous vous le passez.')}
      ${carte('goto', 'data-s="enligne"', I.phones, 'Chacun son téléphone', enLigneDispo() ? 'Ensemble ou à distance, avec un code de partie.' : 'Bientôt : la connexion en ligne reste à brancher.')}
    </div>
  </section>`;
}
function actions(html, cls = '') { return `<div class="actions ${cls}">${html}</div>`; }
function pressed(b) { return `aria-pressed="${b ? 'true' : 'false'}"`; }

function vJoueurs() {
  const n = S.players.length;
  const rows = S.players.map((p, i) => `<li class="prow">
      <span class="pnum">${pad2(i + 1)}</span>
      <span class="pname">${esc(p.name)}</span>
      <span class="pctl">
        <button class="icon sm" data-act="move" data-id="${p.id}" data-d="-1" aria-label="Monter ${esc(p.name)}" ${i === 0 ? 'disabled' : ''}>${I.up}</button>
        <button class="icon sm" data-act="move" data-id="${p.id}" data-d="1" aria-label="Descendre ${esc(p.name)}" ${i === n - 1 ? 'disabled' : ''}>${I.down}</button>
        <button class="icon sm danger" data-act="del" data-id="${p.id}" aria-label="Retirer ${esc(p.name)}">${I.x}</button>
      </span></li>`).join('');
  const missing = MINJ - n;
  return `<section class="screen">
    <button class="back" data-act="goto" data-s="accueil">${I.left} Accueil</button>
    <div class="hero">
      <p class="eyebrow">Soirée · ${plural(n, 'agent', 'agents')} · ${plural(S.missions, 'mission', 'missions')}</p>
      <h1 class="title sm">Qui joue ?</h1>
      <p class="lede">Inscrivez-vous dans l'ordre où vous êtes assis.</p>
    </div>
    <form class="add" data-form="add" autocomplete="off">
      <label class="sr" for="nom">Nom du joueur</label>
      <input class="field" id="nom" name="nom" maxlength="16" placeholder="${n >= MAXJ ? '20 joueurs maximum' : 'Nom du joueur'}" ${n >= MAXJ ? 'disabled' : ''} enterkeyhint="done">
      <button class="btn btn-primary btn-add" ${n >= MAXJ ? 'disabled' : ''} aria-label="Ajouter le joueur">${I.plus}<span>Ajouter</span></button>
    </form>
    <p class="err" id="add-err" role="alert"></p>
    ${n ? `<ol class="players">${rows}</ol>
      <p class="hint">L'ordre de la liste suit le cercle : le 1 est assis à côté du 2, et ainsi de suite. Les flèches changent l'ordre.</p>`
      : `<p class="empty">Aucun agent pour l'instant. Il en faut au moins 3, et jusqu'à 20.</p>`}
    ${n || S.missions ? `<button class="link danger" data-act="nouvelle-soiree">Nouvelle soirée</button>` : ''}
  </section>
  ${actions(`<button class="btn btn-primary" data-act="goto" data-s="reglages" ${n < MINJ ? 'disabled' : ''}>${n < MINJ ? `Encore ${plural(missing, 'joueur', 'joueurs')}` : 'Préparer la mission'}</button>`)}`;
}

function seg(key, opts) {
  const cur = S.settings[key];
  return `<div class="seg" role="group">${opts.map(([v, l, dis]) => `<button data-act="set" data-k="${key}" data-v="${v}" ${pressed(String(cur) === String(v))} ${dis ? 'disabled' : ''}>${l}</button>`).join('')}</div>`;
}
function opt(key, v, title, desc) {
  return `<button class="opt" data-act="set" data-k="${key}" data-v="${v}" ${pressed(S.settings[key] === v)}><span class="dot"></span><span><strong>${title}</strong><span class="d">${desc}</span></span></button>`;
}
function stepper(key, val, min, max, label) {
  return `<span class="stepper"><button data-act="step" data-k="${key}" data-d="-1" ${val <= min ? 'disabled' : ''} aria-label="Moins de ${label}">−</button><output aria-label="${label}">${val}</output><button data-act="step" data-k="${key}" data-d="1" ${val >= max ? 'disabled' : ''} aria-label="Plus de ${label}">+</button></span>`;
}
function vReglages() {
  fixRoles();
  const st = S.settings, n = effectif(), max = maxIntrus(n), espion = st.jeu === 'espion', ol = enLigne(), T = Tavlo.actif, enMission = T && enCours();
  const civ = espion ? n - st.nbE : n - st.nbU - st.nbMW;
  const auto = espion ? st.autoE : st.auto;
  const roles = espion
    ? `<div class="row"><span>Espion</span>${stepper('nbE', st.nbE, 1, max, 'Espion')}</div>`
    : `<div class="row"><span>Undercover</span>${stepper('nbU', st.nbU, st.mwOn ? 0 : 1, max - st.nbMW, 'Undercover')}</div>
      <div class="row"><span>Mr. White</span><span class="row-r">${st.mwOn ? stepper('nbMW', st.nbMW, 1, max - st.nbU, 'Mr. White') : ''}<button class="switch" role="switch" aria-checked="${st.mwOn}" aria-label="Mr. White activé" data-act="toggle-mw"></button></span></div>`;
  let mots;
  if (espion) {
    const libres = LIEUX.filter(l => !vues.has(cleLieu(l))).length;
    mots = `<h2 class="label">Lieux</h2>
      <p class="hint">${LIEUX.length} lieux connus partout, ${libres} pas encore joués sur ce téléphone.</p>
      <div class="liens"><button class="link" data-act="view" data-v="lieux">Voir la liste des lieux</button>
      <button class="link" data-act="remettre" data-q="lieux" ${libres === LIEUX.length ? 'disabled' : ''}>Remettre tous les lieux en jeu</button></div>`;
  } else {
    const p = pool(), libres = p.filter(i => !vues.has(keyOf(i))).length;
    const jouees = LIST.some((_, i) => vues.has(keyOf(i)));
    mots = `<h2 class="label">Mots</h2>
      <div class="chips">
        <button class="chip" data-act="cat-all" ${pressed(!st.cats.length)}>Toutes <small>${nbsp(LIST.length)}</small></button>
        ${CATS.map((c, i) => `<button class="chip" data-act="cat" data-i="${i}" ${pressed(st.cats.includes(i))}>${esc(c)} <small>${LIST.filter(x => x[0] === i).length}</small></button>`).join('')}
      </div>
      <p class="hint">${nbsp(p.length)} paires dans cette sélection, ${nbsp(libres)} pas encore jouées sur ce téléphone.</p>
      <button class="link" data-act="remettre" data-q="paires" ${jouees ? '' : 'disabled'}>Remettre toutes les paires en jeu</button>
      <h3 class="label sub">Difficulté</h3>
      ${seg('diff', [['mix', 'Mélange'], ['facile', 'Facile'], ['difficile', 'Difficile']])}
      <p class="hint">Difficile : les deux mots sont très proches, les infiltrés se cachent mieux.</p>`;
  }
  const chrono = espion ? st.chronoE : st.chrono;
  return `<section class="screen">
    ${T ? `<button class="back" data-act="tavlo-fermer">${I.left} Retour</button>` : `<button class="back" data-act="goto" data-s="${ol ? 'salon' : 'joueurs'}">${I.left} ${ol ? 'Salon' : 'Joueurs'}</button>`}
    <p class="eyebrow">Mission ${S.missions + 1} · ${plural(n, 'agent', 'agents')}</p>
    <h1 class="title sm">Réglages</h1>
    ${enMission ? '<p class="note">La mission continue. Ces réglages serviront à la suivante.</p>' : ''}

    <div class="group">
      <h2 class="label">Jeu</h2>
      <div class="options">
        ${opt('jeu', 'mots', 'Infiltrés', 'Un mot proche pour les Undercover, aucun mot pour Mr. White.')}
        ${opt('jeu', 'espion', "L'Espion", "Tout le monde connaît le lieu, sauf l'espion. On le démasque avec des questions.")}
      </div>
    </div>

    <div class="group">
      <h2 class="label">Après une élimination</h2>
      <div class="options">
        ${opt('mode', 'normal', 'Normal', espion ? 'Le même lieu toute la partie.' : 'Les mêmes mots toute la partie.')}
        ${opt('mode', 'changeants', espion ? 'Lieu changeant' : 'Mots changeants', espion ? 'Un nouveau lieu à chaque tour. Les rôles ne changent pas.' : 'Nouveaux mots à chaque tour. Les rôles ne changent pas.')}
      </div>
    </div>

    <div class="group">
      <h2 class="label">Rôles</h2>
      <div class="roles-sum">
        <span class="rs civil">${plural(civ, 'Civil', 'Civils')}</span>
        ${espion ? `<span class="rs espion">${plural(st.nbE, 'Espion', 'Espions')}</span>` : `${st.nbU ? `<span class="rs undercover">${st.nbU} Undercover</span>` : ''}${st.mwOn ? `<span class="rs mrwhite">${st.nbMW} Mr. White</span>` : ''}`}
      </div>
      ${roles}
      ${auto ? `<p class="hint">Répartition conseillée pour ${n} joueurs. Au maximum ${plural(max, 'intrus', 'intrus')}, pour garder plus de Civils.</p>` : `<button class="link" data-act="auto">Revenir à la répartition conseillée</button>`}
    </div>

    ${ol ? `<div class="group">
      <h2 class="label">${T ? 'Les indices' : 'Où êtes-vous ?'}</h2>
      ${seg('ecrit', T ? [['oui', 'Écrits'], ['non', 'À voix haute']] : [['oui', 'À distance'], ['non', 'Ensemble']])}
      <p class="hint">${T && st.ecrit === 'non' ? 'Tout se dit à voix haute : dans la même pièce, ou avec la voix de Tavlo.' : st.ecrit === 'non' ? 'Vous êtes dans la même pièce : tout se dit à voix haute, sans chat.' : espion ? 'Vous posez vos questions et répondez dans le chat.' : 'Chacun écrit son indice à son tour, puis vous discutez dans le chat.'}</p>
    </div>` : ''}

    <div class="group">
      <h2 class="label">Vote</h2>
      ${seg('vote', [['oral', 'À voix haute'], ['secret', 'Secret']])}
      <p class="hint">${st.vote === 'oral' ? (ol ? "Vous votez ensemble, puis l'hôte touche le joueur éliminé." : 'Vous votez ensemble, puis on touche le joueur éliminé.') : (ol ? 'Chacun vote sur son téléphone.' : 'Le téléphone fait le tour et chacun vote sans être vu.')}</p>
    </div>

    <div class="group">
      <h2 class="label">${espion ? 'Chrono des questions' : 'Chrono du débat'}</h2>
      ${espion ? seg('chronoE', [[0, 'Sans'], [300, '5 min'], [480, '8 min'], [600, '10 min']]) : seg('chrono', [[0, 'Sans'], [60, '1 min'], [120, '2 min'], [180, '3 min'], [300, '5 min']])}
      <p class="hint">${chrono ? (ol ? "L'alarme sonne sur le téléphone de l'hôte. Vous pouvez voter avant." : 'Une alarme sonne à la fin. Vous pouvez passer au vote avant.') : 'Le maître du jeu passe au vote quand il veut.'}</p>
    </div>

    <div class="group">${mots}</div>
  </section>
  ${T ? actions(enMission ? '<button class="btn btn-primary" data-act="tavlo-fermer">Revenir à la mission</button>' : '<button class="btn btn-primary" data-act="tavlo-rejouer">Rejouer avec ces réglages</button>') : actions(`<button class="btn btn-primary" data-act="start" ${n < MINJ ? 'disabled' : ''}>${n < MINJ ? `Encore ${plural(MINJ - n, 'joueur', 'joueurs')}` : espion ? 'Distribuer le lieu' : 'Distribuer les mots'}</button>`)}`;
}

/* d : { nom, role, mot, jeu }. mode : 'anim' (se déclassifie) ou 'hold' (maintenir pour lire) */
function contenuDossier(d) {
  return d.role === 'mrwhite' ? 'Tu es<br>Mr. White' : d.role === 'espion' ? "Tu es<br>l'espion" : esc(d.mot || '');
}
function dossier(d, mode, mini) {
  const sans = d.role === 'mrwhite' || d.role === 'espion', hold = mode === 'hold';
  const quoi = d.jeu === 'espion' ? 'Lieu secret' : 'Mot secret';
  const aide = d.role === 'espion' ? 'Tu ne connais pas le lieu. Écoute les réponses et devine-le.' : "Tu n'as pas de mot. Écoute, bluffe, et devine celui des Civils.";
  if (hold) HOLD = contenuDossier(d);
  const bars = mode ? '<span class="bar b1"></span><span class="bar b2"></span><span class="bar b3"></span>' : '';
  return `<div class="dossier ${mode || ''} ${mini ? 'mini' : ''}" ${hold ? `id="hold" role="button" tabindex="0" aria-label="Maintenir pour lire : ${quoi.toLowerCase()}"` : ''}>
    <div class="d-head"><span>Dossier ${esc(d.nom)}</span><span>${quoi}</span></div>
    <div class="d-body"><div><p class="d-word ${sans && !hold ? 'mw' : ''}" id="dword" lang="fr">${hold ? '' : contenuDossier(d)}</p>${sans && !hold ? `<span class="d-sub">${aide}</span>` : ''}</div>${bars}</div>
    <div class="stamp">Top secret</div>
  </div>`;
}
const dossierDe = (g, p) => ({ nom: p.name, role: p.role === 'mrwhite' || p.role === 'espion' ? p.role : null, mot: p.word, jeu: g.jeu });
const motOuLieu = g => g.jeu === 'espion' ? 'lieu' : 'mot';
function passScreen(eyebrow, name, btn, act, back) {
  return `<section class="screen pass">
    ${back || ''}
    <p class="eyebrow">${eyebrow}</p>
    <p class="pass-k">Passe le téléphone à</p>
    <h1 class="pass-name">${esc(name)}</h1>
    <p class="hint">Les autres, regardez ailleurs.</p>
  </section>
  ${actions(`<button class="btn btn-primary" data-act="${act}">${btn}</button>`)}`;
}
function vDist(g) {
  const d = g.dist, p = byId(g, d.queue[d.i]), k = d.i + 1, tot = d.queue.length, seul = p.role === 'mrwhite' || p.role === 'espion';
  if (!d.revealed) return passScreen(`${d.label} · ${k}/${tot}`, p.name, "C'est moi, voir mon dossier", 'reveal');
  return `<section class="screen">
    <p class="eyebrow">${d.label} · Agent ${pad2(k)}/${pad2(tot)}</p>
    ${dossier(dossierDe(g, p), 'anim')}
    <p class="hint center">${seul ? `Personne ne doit savoir que tu es ${p.role === 'espion' ? "l'espion" : 'Mr. White'}.` : 'Mémorise-le. Tu pourras le revoir pendant la partie.'}</p>
  </section>
  ${actions(`<button class="btn btn-primary" data-act="hide-next">${k < tot ? 'Cacher et passer' : 'Cacher et commencer'}</button>`)}`;
}
/* Morceaux partagés entre le jeu sur un téléphone et le jeu en ligne */
function hCercle(players, starter, horsLigne, indices, tour) {
  return `<ol class="circle">${players.map((p, i) => {
    const tag = !p.alive ? `<span class="tag ${p.role}">${ROLE[p.role] || ''}</span>`
      : horsLigne && horsLigne(p.id) ? '<span class="tag wait">Hors ligne</span>'
      : tour ? (p.id === tour ? '<span class="tag first">Écrit</span>' : '')
      : p.id === starter && tour === undefined ? '<span class="tag first">Commence</span>' : '';
    return `<li class="crow ${p.alive ? '' : 'out'}"><span class="pnum">${pad2(i + 1)}</span><span class="pname">${esc(p.name)}${indices ? hIndices(indices, p.id) : ''}</span>${tag}</li>`;
  }).join('')}</ol>`;
}
function hPremier(jeu, nom, ecrit) {
  return `<div class="starter">
      <p class="label">${jeu === 'espion' ? 'Premier à questionner' : 'Premier à parler'}</p>
      <p class="starter-name">${nom ? esc(nom) : '—'}</p>
      <p class="hint">${jeu === 'espion' ? `Pose une question sur le lieu à la personne de ton choix${ecrit ? ', dans le chat' : ''}. Celui qui répond pose la question suivante.` : "Puis on suit l'ordre du cercle. Chacun dit un mot ou une courte phrase sur son mot secret."}</p>
    </div>`;
}
const hEspion = () => `<div class="fresh"><p>L'espion peut se dévoiler et deviner le lieu à tout moment.</p><button class="btn btn-ghost sm" data-act="spy-claim">${I.pin} Deviner</button></div>`;
const hFrais = jeu => `<div class="fresh"><p>${jeu === 'espion' ? 'Un lieu que quelqu\'un ne connaît pas ?' : 'Un mot que personne ne connaît ?'}</p><button class="btn btn-ghost sm" data-act="new-pair">${I.refresh} ${jeu === 'espion' ? 'Autre lieu' : 'Nouvelle paire'}</button></div>`;
const nomMode = (jeu, mode) => mode !== 'changeants' ? 'Normal' : jeu === 'espion' ? 'Lieu changeant' : 'Mots changeants';
const tLieux = () => `<button class="tool" data-act="view" data-v="lieux">${I.pin}<span>Lieux possibles</span></button>`;

function vTable(g) {
  const st = byId(g, g.starter), esp = g.jeu === 'espion';
  return `<section class="screen">
    <p class="eyebrow">Mission ${g.mission} · Tour ${g.round} · ${nomMode(g.jeu, g.mode)}</p>
    ${hPremier(g.jeu, st && st.name)}
    ${g.fresh ? hFrais(g.jeu) : ''}
    ${esp ? hEspion() : ''}
    <h2 class="label">Le cercle · ${alive(g).length} en jeu</h2>
    ${hCercle(g.players, g.starter)}
    <div class="tools ${esp ? 'quatre' : ''}">
      <button class="tool" data-act="sub" data-sub="revoir">${I.eye}<span>Revoir mon ${motOuLieu(g)}</span></button>
      ${esp ? tLieux() : ''}
      <button class="tool" data-act="sub" data-sub="gestion">${I.users}<span>Joueurs</span></button>
      <button class="tool" data-act="stop">${I.flag}<span>Arrêter</span></button>
    </div>
  </section>
  ${actions(`${g.chrono ? `<button class="btn btn-ghost" data-act="debat">${I.timer} ${esp ? 'Chrono' : 'Débat'} ${fmt(g.chrono)}</button>` : ''}<button class="btn btn-primary" data-act="vote">Passer au vote</button>`)}`;
}
function hHorloge(t, nom) {
  const rem = remaining(t), done = rem <= 0;
  return `<div class="clock ${done ? 'done' : ''}">
      <svg class="ring" viewBox="0 0 120 120" aria-hidden="true"><circle class="ring-bg" cx="60" cy="60" r="54"/><circle class="ring-fg" id="ring" cx="60" cy="60" r="54" pathLength="100" stroke-dasharray="100" stroke-dashoffset="${100 * (1 - rem / t.total)}"/></svg>
      <p class="clock-t" id="clock" role="timer">${fmt(Math.ceil(rem / 1000))}</p>
    </div>
    <p class="clock-msg ${done ? 'alert' : ''}">${done ? "C'est l'heure du vote !" : nom ? esc(nom) + ' commence' : 'Débattez'}</p>`;
}
const hChronoBtns = t => `<div class="row-btns large">
      <button class="btn btn-ghost" data-act="t-pause" ${remaining(t) <= 0 ? 'disabled' : ''}>${t.endAt ? 'Pause' : 'Reprendre'}</button>
      <button class="btn btn-ghost" data-act="t-add">+30 s</button>
    </div>`;
function vDebat(g) {
  const st = byId(g, g.starter), esp = g.jeu === 'espion';
  return `<section class="screen center">
    <button class="back" data-act="debat-back">${I.left} Retour</button>
    <p class="eyebrow">${esp ? 'Questions' : 'Débat'} · Tour ${g.round}</p>
    ${hHorloge(g.timer, st && st.name)}
    ${hChronoBtns(g.timer)}
    ${esp ? `${hEspion()}<div class="tools deux">${tLieux()}<button class="tool" data-act="sub" data-sub="revoir">${I.eye}<span>Revoir mon lieu</span></button></div>` : ''}
  </section>
  ${actions(`<button class="btn btn-primary" data-act="vote">Passer au vote</button>`)}`;
}
function vVoteOral(g) {
  const v = g.vote, cands = v.candidates.map(id => byId(g, id));
  if (v.tieSel) {
    const sel = v.tieSel;
    return `<section class="screen">
      <p class="eyebrow">Vote · Tour ${g.round} · Égalité</p>
      <h1 class="title sm">Qui est à égalité ?</h1>
      <p class="lede">Touche les joueurs qui ont le même nombre de voix. Vous revoterez seulement entre eux.</p>
      <div class="vote-list">${cands.map(p => `<button class="vote-btn" data-act="tie-toggle" data-id="${p.id}" ${pressed(sel.includes(p.id))}><span>${esc(p.name)}</span><span class="x"></span></button>`).join('')}</div>
    </section>
    ${actions(`<button class="btn btn-ghost" data-act="tie-cancel">Annuler</button><button class="btn btn-primary" data-act="tie-confirm" ${sel.length < 2 ? 'disabled' : ''}>Revoter (${sel.length})</button>`)}`;
  }
  return `<section class="screen">
    <button class="back" data-act="vote-cancel">${I.left} Retour</button>
    <p class="eyebrow">Vote à voix haute · Tour ${g.round}${v.tie ? ` · Revote ${v.tie}` : ''}</p>
    <h1 class="title sm">${v.tie ? 'Revote' : 'Qui est éliminé ?'}</h1>
    <p class="lede">${v.tie ? 'Votez à nouveau, seulement entre ces joueurs, puis touchez celui qui a le plus de voix.' : 'Votez à voix haute, puis touchez le joueur qui a le plus de voix.'}</p>
    <div class="vote-list">${cands.map(p => `<button class="vote-btn" data-act="vote-pick" data-id="${p.id}"><span>${esc(p.name)}${g.ecrit ? hIndices(indicesVisibles(g), p.id) : ''}</span><span class="x"></span></button>`).join('')}</div>
  </section>
  ${actions(`<button class="btn btn-ghost" data-act="tie-open">Égalité</button>${v.tie ? `<button class="btn btn-ghost" data-act="tie-random">Tirage au sort</button>` : ''}`)}`;
}
function vVoteSecret(g) {
  const v = g.vote;
  if (v.stage === 'pass') {
    const p = byId(g, v.voters[v.i]);
    const back = v.i === 0 ? `<button class="back" data-act="vote-cancel">${I.left} Retour</button>` : '';
    return passScreen(`Vote secret${v.tie ? ' · Revote' : ''} · ${v.i + 1}/${v.voters.length}`, p.name, "C'est moi, voter", 'ballot-open', back);
  }
  if (v.stage === 'ballot') {
    const me = byId(g, v.voters[v.i]);
    const opts = v.candidates.filter(id => id !== me.id).map(id => byId(g, id));
    const sel = v.sel ? byId(g, v.sel) : null;
    return `<section class="screen">
      <p class="eyebrow">Vote secret · ${esc(me.name)}</p>
      <h1 class="title sm">Qui élimines&#8209;tu ?</h1>
      <div class="vote-list">${opts.map(p => `<button class="vote-btn" data-act="ballot-sel" data-id="${p.id}" ${pressed(v.sel === p.id)}><span>${esc(p.name)}</span><span class="x"></span></button>`).join('')}</div>
    </section>
    ${actions(`<button class="btn btn-primary" data-act="ballot-confirm" ${sel ? '' : 'disabled'}>${sel ? 'Voter contre ' + esc(sel.name) : 'Choisis un joueur'}</button>`)}`;
  }
  return hResultat(v.candidates.map(id => ({ id, name: byId(g, id).name, n: v.ballots[id] || 0 })), v.tie, true);
}
function hResultat(counts, tie, commande) {
  counts.sort((a, b) => b.n - a.n);
  const top = counts[0].n, tied = counts.filter(c => c.n === top), single = tied.length === 1;
  const voix = counts.reduce((s, c) => s + c.n, 0);
  const rows = counts.map(c => `<div class="trow ${top && c.n === top ? 'max' : ''}"><span class="n">${esc(c.name)}</span><span class="c">${c.n}</span><span class="track"><span class="fill" style="width:${top ? (100 * c.n / top) : 0}%"></span></span></div>`).join('');
  return `<section class="screen">
    <p class="eyebrow">Résultat du vote · ${voix} voix</p>
    <h1 class="title sm">${single ? esc(tied[0].name) + ' est désigné' : 'Égalité'}</h1>
    ${single ? '' : `<p class="lede">${tied.map(c => esc(c.name)).join(', ')} ont chacun ${top} voix. On revote seulement entre eux.</p>`}
    <div class="tally">${rows}</div>
  </section>
  ${!commande ? '' : actions(single
    ? `<button class="btn btn-primary" data-act="secret-elim" data-id="${tied[0].id}">Révéler son rôle</button>`
    : `${tie ? `<button class="btn btn-ghost" data-act="tie-random-secret">Tirage au sort</button>` : ''}<button class="btn btn-primary" data-act="secret-revote">Revoter entre eux</button>`)}`;
}
function hVerdict(e, p, round) {
  const msg = {
    civil: 'Un innocent de moins.',
    undercover: 'Un infiltré démasqué.',
    espion: e.how === 'rate' ? "Ce n'était pas le bon lieu." : 'Un espion démasqué.',
    mrwhite: e.how === 'vote' ? 'Démasqué, mais il peut encore gagner.' : 'Il quitte la partie sans deviner.'
  }[p.role];
  const haut = { vote: `Éliminé · Tour ${round}`, parti: 'Départ en cours de partie', rate: 'Mauvais lieu', faux: 'Fausse alerte' }[e.how];
  const lien = { vote: 'était', parti: 'quitte la partie. Il était', rate: `a répondu « ${esc(e.guess || '')} ». Il était`, faux: "s'est dévoilé sans être l'espion. Il était" }[e.how];
  return `<p class="eyebrow">${haut}</p>
    <h1 class="pass-name">${esc(p.name)}</h1>
    <p class="lede">${lien}</p>
    <div class="verdict ${p.role}">${ROLE[p.role]}</div>
    <p class="hint">${msg}</p>`;
}
const hApresElim = (e, p) => actions(p.role === 'mrwhite' && e.how === 'vote'
  ? `<button class="btn btn-primary" data-act="mw-start">Mr. White tente sa chance</button>`
  : `<button class="btn btn-primary" data-act="after-elim">Continuer</button>`);
function vElim(g) {
  const e = g.lastElim, p = byId(g, e.id);
  return `<section class="screen center">${hVerdict(e, p, g.round)}</section>${hApresElim(e, p)}`;
}
/* L'espion se dévoile */
function vClaim(g) {
  if (!g.claimId) return `<section class="screen">
      <button class="back" data-act="sub-close">${I.left} Retour à la partie</button>
      <p class="eyebrow">Deviner le lieu</p>
      <h1 class="title sm">Qui se dévoile ?</h1>
      <p class="lede">Réservé à l'espion. Un innocent qui se dévoile est éliminé.</p>
      <div class="vote-list">${alive(g).map(p => `<button class="vote-btn" data-act="spy-who" data-id="${p.id}"><span>${esc(p.name)}</span>${I.right}</button>`).join('')}</div>
    </section>`;
  return hChoixLieu(`${esc(byId(g, g.claimId).name)} est l'espion`);
}
function hChoixLieu(haut, retour) {
  return `<section class="screen">
      ${retour || ''}
      <p class="eyebrow">${haut}</p>
      <h1 class="title sm">Où êtes-vous ?</h1>
      <p class="lede">Une seule réponse. Si c'est le bon lieu, l'espion gagne.</p>
      <div class="chips lieux">${LIEUX.map((l, i) => `<button class="chip" data-act="spy-lieu" data-i="${i}">${esc(l)}</button>`).join('')}</div>
    </section>`;
}
function vMW(g) {
  const m = g.mw, p = byId(g, m.id);
  if (m.stage === 'ask') return `<section class="screen">
      <p class="eyebrow">Dernière chance · Mr. White</p>
      <h1 class="title sm">${esc(p.name)}, quel est le mot des Civils ?</h1>
      <form class="mw-form" data-form="mw" autocomplete="off">
        <label class="sr" for="guess">Ta réponse</label>
        <input class="field" id="guess" name="guess" maxlength="40" placeholder="Ta réponse" autocapitalize="none" enterkeyhint="done">
        <button class="btn btn-primary">Valider ma réponse</button>
      </form>
      <p class="hint">Accents et petites fautes de frappe sont tolérés.</p>
      <button class="link" data-act="mw-oral">Répondre à voix haute plutôt</button>
    </section>`;
  if (m.stage === 'oral') return `<section class="screen center">
      <p class="eyebrow">Dernière chance · Mr. White</p>
      <h1 class="title sm">${esc(p.name)}, dis ta réponse au groupe</h1>
      <p class="lede">Les joueurs qui connaissent le mot des Civils décident.</p>
    </section>
    ${actions(`<button class="btn btn-ghost" data-act="after-elim">Raté</button><button class="btn btn-primary" data-act="mw-found">Il a trouvé</button>`)}`;
  return `<section class="screen center">
      <p class="eyebrow">Dernière chance · Mr. White</p>
      <h1 class="title sm">Raté</h1>
      <p class="lede">${esc(p.name)} a répondu « ${esc(m.guess)} ».</p>
      <button class="link center" data-act="mw-found">Le groupe accepte cette réponse</button>
    </section>
    ${actions(`<button class="btn btn-primary" data-act="after-elim">Continuer</button>`)}`;
}
function hFin(r) {   // r : { kind, qui, jeu, mission, history, players, pts }
  const esp = r.jeu === 'espion';
  const title = { civils: 'Victoire des Civils', intrus: esp ? "L'espion gagne" : 'Victoire des infiltrés', mrwhite: 'Mr. White a trouvé le mot', espion: "L'espion a trouvé le lieu" }[r.kind];
  const sub = { civils: esp ? 'Plus aucun espion parmi vous.' : 'Tous les infiltrés sont démasqués.', intrus: esp ? 'Il reste autant d\'espions que de Civils.' : 'Les infiltrés sont aussi nombreux que les Civils.', mrwhite: `${esc(r.qui)} gagne seul.`, espion: `${esc(r.qui)} s'est dévoilé au bon moment.` }[r.kind];
  const words = r.history.map((h, i) => `${r.history.length > 1 ? `<span class="rl">Tour ${i + 1}</span>` : ''}
    <div class="words ${esp ? 'un' : ''}"><div class="wcell civil"><span class="k">${esp ? 'Lieu' : 'Civils'}</span><p class="w">${esc(h.civ)}</p></div>${esp ? '' : `<div class="wcell undercover"><span class="k">Undercover</span><p class="w">${esc(h.und)}</p></div>`}</div>`).join('');
  const rows = r.players.map((p, i) => {
    const pts = r.pts[p.id] || 0;
    return `<li class="crow ${p.alive ? '' : 'out'}"><span class="pnum">${pad2(i + 1)}</span><span class="pname">${esc(p.name)} <small>${ROLE[p.role]}</small></span><span class="pts ${pts ? '' : 'zero'}">${pts ? '+' + pts : '0'}</span></li>`;
  }).join('');
  return `<p class="eyebrow">Fin de la mission ${r.mission}</p>
    <div class="win ${r.kind}">
      <h1 class="title sm">${title}</h1>
      <p class="hint">${sub}</p>
    </div>
    <h2 class="label">${esp ? (r.history.length > 1 ? 'Les lieux' : 'Le lieu') : 'Les mots'}</h2>
    <div class="rounds">${words}</div>
    <h2 class="label">Les agents</h2>
    <ol class="circle">${rows}</ol>`;
}
function vFin(g) {
  const r = g.result, qui = r.mwId ? byId(g, r.mwId).name : '';
  return `<section class="screen">
    ${hFin({ kind: r.kind, qui, jeu: g.jeu, mission: g.mission, history: g.history, players: g.players, pts: r.pts })}
    <div class="tools">
      <button class="tool" data-act="view" data-v="scores">${I.trophy}<span>Scores</span></button>
      <button class="tool" data-act="to-joueurs">${I.users}<span>Joueurs</span></button>
      <button class="tool" data-act="to-reglages">${I.refresh}<span>Réglages</span></button>
    </div>
  </section>
  ${actions(`<button class="btn btn-primary" data-act="start">Rejouer</button>`)}`;
}
function vRevoir(g) {
  const quoi = motOuLieu(g);
  if (!g.revoirId) {
    return `<section class="screen">
      <button class="back" data-act="sub-close">${I.left} Retour à la partie</button>
      <p class="eyebrow">Revoir mon ${quoi}</p>
      <h1 class="title sm">Qui es-tu ?</h1>
      <div class="vote-list">${alive(g).map(p => `<button class="vote-btn" data-act="revoir-pick" data-id="${p.id}"><span>${esc(p.name)}</span>${I.eye}</button>`).join('')}</div>
    </section>`;
  }
  const p = byId(g, g.revoirId);
  return `<section class="screen">
    <p class="eyebrow">Revoir mon ${quoi} · ${esc(p.name)}</p>
    <p class="lede">Garde le doigt appuyé sur le dossier. Tout se cache dès que tu lâches.</p>
    ${dossier(dossierDe(g, p), 'hold')}
    <p class="hold-tip">Maintenir pour lire</p>
  </section>
  ${actions(`<button class="btn btn-primary" data-act="sub-close">Terminé</button>`)}`;
}
function vGestion(g) {
  const n = g.players.length, ol = enLigne(), ajout = g.phase === 'dist' || g.phase === 'table';
  const debut = g.phase === 'dist' && g.round === 1 && g.dist.kind === 'round';
  const rows = g.players.map((p, i) => {
    const status = !p.alive ? `<small>Éliminé · ${ROLE[p.role]}</small>` : p.pending ? '<small>Doit voir son dossier</small>' : ol && !joueurConnecte(p.id) ? '<small>Hors ligne</small>' : '';
    return `<li class="prow"><span class="pnum">${pad2(i + 1)}</span><span class="pname">${esc(p.name)}${status}</span>
      <span class="pctl">
        <button class="icon sm" data-act="gmove" data-id="${p.id}" data-d="-1" aria-label="Monter ${esc(p.name)}" ${i === 0 ? 'disabled' : ''}>${I.up}</button>
        <button class="icon sm" data-act="gmove" data-id="${p.id}" data-d="1" aria-label="Descendre ${esc(p.name)}" ${i === n - 1 ? 'disabled' : ''}>${I.down}</button>
        ${ol && p.id === OL.uid ? '' : `<button class="icon sm danger" data-act="gdel" data-id="${p.id}" aria-label="Retirer ${esc(p.name)}">${I.x}</button>`}
      </span></li>`;
  }).join('');
  const pending = g.players.some(p => p.pending);
  const entree = ol
    ? (S.attente.length ? `<h2 class="label">Ils attendent d'entrer</h2><div class="vote-list">${S.attente.map(p => `<button class="vote-btn" data-act="ol-entrer" data-id="${p.id}" ${ajout && n < MAXJ ? '' : 'disabled'}><span>${esc(p.name)}</span>${I.plus}</button>`).join('')}</div>${ajout ? '' : '<p class="hint">Ils pourront entrer après le vote.</p>'}` : '')
    : ajout ? `<form class="add" data-form="add-mid" autocomplete="off">
      <label class="sr" for="nom2">Nom du nouveau joueur</label>
      <input class="field" id="nom2" name="nom" maxlength="16" placeholder="${n >= MAXJ ? '20 joueurs maximum' : 'Nouveau joueur'}" ${n >= MAXJ ? 'disabled' : ''} enterkeyhint="done">
      <button class="btn btn-primary btn-add" ${n >= MAXJ ? 'disabled' : ''} aria-label="Ajouter le joueur">${I.plus}<span>Ajouter</span></button>
    </form>
    <p class="err" id="add-err" role="alert"></p>` : '<p class="hint">Pour ajouter quelqu\'un, termine d\'abord le débat ou le vote.</p>';
  return `<section class="screen">
    <button class="back" data-act="sub-close">${I.left} Retour à la partie</button>
    <p class="eyebrow">Mission ${g.mission} · ${plural(n, 'joueur', 'joueurs')}</p>
    <h1 class="title sm">Joueurs</h1>
    <p class="lede">${debut ? 'Personne n\'a encore parlé : si quelqu\'un part, tout est redistribué sans révéler son rôle.' : 'Un joueur qui part révèle son rôle.'} Un nouveau joueur rejoint les Civils.</p>
    ${entree}
    <ol class="players">${rows}</ol>
    <p class="hint">Les flèches changent l'ordre du cercle.</p>
  </section>
  ${actions(`<button class="btn btn-primary" data-act="sub-close">${pending ? 'Distribuer aux nouveaux' : 'Terminé'}</button>`)}`;
}
function vPartie(g) {
  if (g.sub === 'revoir') return vRevoir(g);
  if (g.sub === 'gestion') return vGestion(g);
  if (g.sub === 'claim') return vClaim(g);
  switch (g.phase) {
    case 'dist': return vDist(g);
    case 'table': return vTable(g);
    case 'debat': return vDebat(g);
    case 'vote': return g.vote.kind === 'secret' ? vVoteSecret(g) : vVoteOral(g);
    case 'elim': return vElim(g);
    case 'mw': return vMW(g);
    case 'fin': return vFin(g);
  }
  return '';
}

function hScores(rows, missions) {
  return `<p class="eyebrow">Soirée · ${plural(missions, 'mission', 'missions')}</p>
    ${rows.length ? `<ol class="scores">${rows.map((r, i) => `<li><span class="rank">${pad2(i + 1)}</span><span class="sname">${esc(r.name)}</span><span class="sw">${esc(r.wins)}/${esc(r.games)} gagnée${r.wins > 1 ? 's' : ''}</span><span class="sp">${esc(r.pts)}</span></li>`).join('')}</ol>`
      : `<p class="empty">Aucune partie terminée ce soir.</p>`}
    <p class="hint">Chaque membre de l'équipe gagnante marque : Civil +2, Undercover, Mr. White et Espion +5. Si Mr. White trouve le mot, il est seul à marquer.</p>`;
}
const classement = () => Object.values(S.scores).sort((a, b) => b.pts - a.pts || b.wins - a.wins || a.name.localeCompare(b.name, 'fr'));
function vScores() {
  if (OL.role === 'invite') return hScores((OL.pub && OL.pub.scores) || [], (OL.pub && OL.pub.missions) || 0);
  return `${hScores(classement(), S.missions)}
    <button class="btn btn-ghost danger" data-act="nouvelle-soiree">Nouvelle soirée</button>`;
}
function vLieux() {
  return `<p class="hint">Le lieu secret est toujours dans cette liste.</p><div class="chips lieux">${LIEUX.map(l => `<span class="chip">${esc(l)}</span>`).join('')}</div>`;
}
function vRegles() {
  return `<div class="rules">
    <p class="eyebrow">Jeu 1 · Infiltrés</p>
    <section><h3>Les rôles</h3>
      <ul><li><strong>Civils</strong> : ils ont tous le même mot secret.</li>
      <li><strong>Undercover</strong> : un mot proche mais différent. Ils ne savent pas qu'ils sont Undercover.</li>
      <li><strong>Mr. White</strong> : aucun mot, et il le sait. Il bluffe.</li></ul></section>
    <section><h3>Un tour</h3>
      <p>Chacun découvre son mot en secret. Le site tire au sort qui commence à parler, jamais Mr. White. Dans l'ordre du cercle, chacun dit un mot ou une courte phrase sur son mot secret, sans le dire.</p></section>
    <section><h3>Mr. White éliminé</h3>
      <p>Il a une dernière chance : s'il devine le mot des Civils, il gagne seul et la partie s'arrête.</p></section>
    <p class="eyebrow">Jeu 2 · L'Espion</p>
    <section><h3>Le principe</h3>
      <p>Tout le monde voit le même lieu secret, sauf l'espion. On se pose des questions sur ce lieu, assez précises pour se reconnaître, assez vagues pour ne pas aider l'espion. Celui qui répond pose la question suivante.</p></section>
    <section><h3>L'espion devine</h3>
      <p>À tout moment avant le vote, l'espion peut se dévoiler et choisir un lieu dans la liste. S'il a raison, les espions gagnent. S'il se trompe, il est éliminé. Éliminé par un vote, il ne peut plus deviner.</p></section>
    <p class="eyebrow">Pour les deux jeux</p>
    <section><h3>Le vote</h3>
      <p>On élimine un joueur et son rôle est révélé. En cas d'égalité, on revote seulement entre les ex æquo.</p></section>
    <section><h3>Victoire</h3>
      <ul><li>Les Civils gagnent quand tous les intrus sont éliminés.</li>
      <li>Les intrus gagnent dès qu'ils sont aussi nombreux que les Civils, ou plus.</li></ul></section>
    <section><h3>Après une élimination</h3>
      <ul><li><strong>Normal</strong> : les mêmes mots, ou le même lieu, toute la partie.</li>
      <li><strong>Changeant</strong> : de nouveaux mots ou un nouveau lieu pour tout le monde, mais les rôles restent les mêmes.</li></ul></section>
    <section><h3>À distance</h3>
      <p>En ligne, chacun écrit son indice à son tour et les indices restent affichés à côté des noms. Le chat sert à débattre. Impossible d'y écrire son mot secret, et les éliminés lisent sans écrire jusqu'à la fin de la mission.</p></section>
    <section><h3>Points</h3>
      <p>Chaque membre de l'équipe gagnante marque : Civil +2, Undercover, Mr. White et Espion +5.</p></section>
  </div>`;
}

function renderLayer() {
  let h = '';
  if (S.view) {
    const t = { scores: 'Scores', regles: 'Règles', lieux: 'Lieux possibles' }[S.view];
    h += `<div class="sheet" role="dialog" aria-modal="true" aria-label="${t}"><div class="sheet-in">
      <div class="sheet-head"><h2 class="title sm">${t}</h2><button class="icon" data-act="close-view" aria-label="Fermer">${I.x}</button></div>
      ${S.view === 'scores' ? vScores() : S.view === 'lieux' ? vLieux() : vRegles()}
    </div></div>`;
  }
  if (modal) {
    const boutons = modal.choix
      ? `<div class="modal-btns pile">${modal.choix.map((c, i) => `<button class="btn ${i ? '' : 'btn-primary'}" data-act="modal-choix" data-i="${i}">${c.label}</button>`).join('')}<button class="btn btn-ghost" data-act="modal-no">Annuler</button></div>`
      : `<div class="modal-btns"><button class="btn btn-ghost" data-act="modal-no">${modal.no || 'Annuler'}</button><button class="btn btn-primary ${modal.danger ? 'danger' : ''}" data-act="modal-ok">${modal.ok}</button></div>`;
    h += `<div class="modal" data-act="modal-bg"><div class="modal-box" role="alertdialog" aria-modal="true" aria-labelledby="mt">
      <h2 id="mt">${modal.title}</h2>${modal.text ? `<p>${modal.text}</p>` : ''}${boutons}
    </div></div>`;
  }
  if (busy) h += `<div class="busy" role="status"><div class="spin"></div><p>${busy}</p></div>`;
  if (h === lastLayer) return;
  const sheet = $layer.querySelector('.sheet'), haut = sheet ? sheet.scrollTop : 0;
  lastLayer = h;
  $layer.innerHTML = h;
  const s2 = $layer.querySelector('.sheet'); if (s2) s2.scrollTop = haut;
  if (modal) { const b = $layer.querySelector('.modal .btn-primary'); if (b) b.focus(); }
}
function setBusy(t) { busy = t; renderLayer(); }
function ask(o) { modal = o; renderLayer(); }
let toastT = null;
function toast(t) { $toast.textContent = t; $toast.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => $toast.classList.remove('on'), 2600); }

function screenSig() {
  if (OL.role) return sigEnLigne();
  const g = G();
  if (S.screen !== 'partie' || !g) return S.screen;
  const v = g.vote || {};
  return [g.phase, g.sub, g.revoirId, g.claimId, g.dist && g.dist.i, g.dist && g.dist.revealed, v.stage, v.i, v.tie, !!v.tieSel, g.mw && g.mw.stage, g.round].join('/');
}
function render() {
  HOLD = null;
  let html;
  if (OL.role) html = vEnPartie();
  else if (Tavlo.actif) html = Tavlo.vueAttente();
  else {
    const g = G();
    if (S.screen === 'partie' && !g) S.screen = 'joueurs';
    html = topbar(S.screen === 'partie' && gestionPossible(g)) + (
      S.screen === 'accueil' ? vAccueil() : S.screen === 'joueurs' ? vJoueurs() : S.screen === 'reglages' ? vReglages()
      : S.screen === 'enligne' ? vEnLigne() : vPartie(g));
  }
  if (html !== lastHtml) {                       // rien à redessiner : on garde l'animation et la saisie en cours
    const a = document.activeElement, garde = a && a.id && a.matches('input') ? { id: a.id, v: a.value, d: a.selectionStart } : null;
    $app.innerHTML = html; lastHtml = html;
    const el = garde && document.getElementById(garde.id);
    if (el && !focusNext && !el.disabled && screenSig() === lastSig) { el.value = garde.v; el.focus(); try { el.setSelectionRange(garde.d, garde.d); } catch (e) {} }
    bindHold();
  }
  renderLayer();
  const sig = screenSig();
  if (sig !== lastSig) { window.scrollTo(0, 0); lastSig = sig; }
  if (focusNext) { const el = document.getElementById(focusNext); if (el) el.focus(); focusNext = null; }
  majChat(OL.role ? (enLigne() ? makePub() : OL.pub) : null);
  const t = chronoEnCours();
  if (t && t.endAt) { if (!tick) tick = setInterval(updateClock, 250); } else stopTick();
  save();
}

/* Maintenir pour revoir son mot */
function bindHold() {
  const el = document.getElementById('hold');
  if (!el || HOLD === null) return;
  const w = document.getElementById('dword'), contenu = HOLD;
  const show = e => { if (e) e.preventDefault(); w.innerHTML = contenu; el.classList.add('show'); };
  const hide = () => { el.classList.remove('show'); w.textContent = ''; };
  el.addEventListener('pointerdown', e => { try { el.setPointerCapture(e.pointerId); } catch (x) {} show(e); });
  ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(t => el.addEventListener(t, hide));
  el.addEventListener('contextmenu', e => e.preventDefault());
  el.addEventListener('keydown', e => { if (e.key === ' ' || e.key === 'Enter') show(e); });
  el.addEventListener('keyup', hide);
  el.addEventListener('blur', hide);
}

/* ───────── Actions ───────── */
function addName(raw, list) {
  const name = raw.replace(/\s+/g, ' ').trim();
  const err = document.getElementById('add-err');
  const fail = m => { if (err) err.textContent = m; };
  if (!name) return fail('Écris un nom.'), null;
  if (list.length >= MAXJ) return fail('20 joueurs maximum.'), null;
  if (list.some(p => norm(p.name) === norm(name))) return fail(`${name} est déjà inscrit. Ajoute une initiale pour les distinguer.`), null;
  return name;
}
function moveIn(arr, id, d) {
  const i = arr.findIndex(p => p.id === id), j = i + d;
  if (i < 0 || j < 0 || j >= arr.length) return;
  [arr[i], arr[j]] = [arr[j], arr[i]];
}

const F = {
  add(form) {
    const name = addName(form.nom.value, S.players);
    if (!name) return;
    S.players.push({ id: uid(), name });
    fixRoles(); focusNext = 'nom'; lastHtml = ''; render();
  },
  'add-mid'(form) {
    const g = G();
    const name = addName(form.nom.value, g.players);
    if (!name) return;
    ajouterCivil(g, { id: uid(), name });
    focusNext = 'nom2'; lastHtml = ''; render();
    toast(`${name} rejoint les Civils.`);
  },
  mw(form) {
    const guess = form.guess.value.trim();
    if (!guess) return;
    if (OL.role === 'invite') return envoyer({ mot: { id: OL.pub.mw.key, t: guess } });
    tenterMot(guess);
  }
};
/* Arrivé en cours de partie : il joue comme Civil */
function ajouterCivil(g, p) {
  const j = { id: p.id, name: p.name, role: 'civil', word: g.pair.civ, alive: true };
  g.players.push(j);
  if (g.dist) g.dist.queue.push(j.id); else if (!enLigne()) j.pending = true;
  syncRoster(g);
}

const A = {
  view(d) { S.view = d.v; render(); },
  'close-view'() { S.view = null; render(); },
  ambiance() {
    const cur = document.documentElement.getAttribute('data-ambiance');
    const a = cur === 'nuit' ? 'jour' : 'nuit';
    document.documentElement.setAttribute('data-ambiance', a);
    try { localStorage.setItem(KEY_AMB, a); } catch (e) {}
    render();
  },
  goto(d) { S.screen = d.s; render(); },
  move(d) { moveIn(S.players, d.id, +d.d); render(); },
  del(d) { S.players = S.players.filter(p => p.id !== d.id); fixRoles(); render(); },
  set(d) {
    const st = S.settings;
    st[d.k] = d.k === 'chrono' || d.k === 'chronoE' ? Number(d.v) : d.v;
    render();
  },
  step(d) {
    const st = S.settings, max = maxIntrus(effectif());
    if (d.k === 'nbE') { st.autoE = false; st.nbE = Math.max(1, Math.min(max, st.nbE + +d.d)); return render(); }
    st.auto = false;
    if (d.k === 'nbU') st.nbU = Math.max(st.mwOn ? 0 : 1, Math.min(max - st.nbMW, st.nbU + +d.d));
    else st.nbMW = Math.max(1, Math.min(max - st.nbU, st.nbMW + +d.d));
    render();
  },
  'toggle-mw'() {
    const st = S.settings, max = maxIntrus(effectif());
    st.mwOn = !st.mwOn;
    if (!st.auto) {
      if (st.mwOn) { st.nbMW = 1; if (st.nbU + 1 > max) st.nbU = Math.max(0, max - 1); }
      else { st.nbMW = 0; if (st.nbU < 1) st.nbU = 1; }
    }
    render();
  },
  auto() { if (S.settings.jeu === 'espion') S.settings.autoE = true; else S.settings.auto = true; render(); },
  remettre(d) {
    const lieux = d.q === 'lieux';
    ask({ title: lieux ? 'Remettre tous les lieux en jeu ?' : 'Remettre toutes les paires en jeu ?', text: `${lieux ? 'Les lieux déjà joués' : 'Les paires déjà jouées'} pourront revenir dans les prochaines parties.`, ok: 'Tout remettre', onOk: () => { remettre(d.q); render(); toast(lieux ? 'Tous les lieux sont de nouveau en jeu.' : 'Toutes les paires sont de nouveau en jeu.'); } });
  },
  'cat-all'() { S.settings.cats = []; render(); },
  cat(d) {
    const i = +d.i, c = S.settings.cats;
    S.settings.cats = c.includes(i) ? c.filter(x => x !== i) : [...c, i];
    if (S.settings.cats.length === CATS.length) S.settings.cats = [];
    render();
  },
  start() { startGame(); },

  reveal() { G().dist.revealed = true; render(); },
  'hide-next'() {
    const g = G(), d = g.dist;
    const p = byId(g, d.queue[d.i]);
    if (p) p.pending = false;
    d.revealed = false; d.i++;
    if (distFinie(g)) endDist();
    render();
  },
  'new-pair'() {
    const esp = G().jeu === 'espion';
    ask({ title: esp ? 'Changer de lieu ?' : 'Nouvelle paire ?', text: `Tout le monde reçoit ${esp ? 'un nouveau lieu' : 'de nouveaux mots'}, les rôles ne changent pas.${enLigne() ? '' : ' On refait passer le téléphone.'}`, ok: esp ? 'Changer le lieu' : 'Changer les mots', onOk: newPair });
  },
  sub(d) { const g = G(); g.sub = d.sub; g.revoirId = null; g.claimId = null; render(); },
  'sub-close'() {
    const g = G();
    const pend = g.players.filter(p => p.pending && p.alive);
    g.sub = null; g.revoirId = null;
    if (pend.length && g.phase === 'table') {
      beginDist(pend.map(p => p.id), 'Nouvel agent', 'add');
    }
    render();
  },
  'revoir-pick'(d) { G().revoirId = d.id; render(); },
  gmove(d) { const g = G(); moveIn(g.players, d.id, +d.d); syncRoster(g); render(); },
  gdel(d) {
    const g = G(), p = byId(g, d.id);
    const debut = g.phase === 'dist' && g.round === 1 && g.dist.kind === 'round';
    const text = debut ? 'On redistribue tout sans lui. Son rôle reste secret.' : p.alive ? 'Son rôle sera révélé à tout le monde.' : 'Il est déjà éliminé. Il disparaît du cercle et de la liste des joueurs.';
    ask({ title: `${esc(p.name)} quitte la partie ?`, text, ok: 'Retirer', danger: true, onOk: () => { g.sub = null; if (enLigne()) renvoyer(p.id); leaveGame(p.id); } });
  },
  stop() {
    ask({ title: 'Arrêter la mission ?', text: 'La partie s\'arrête sans compter de points. Les joueurs restent inscrits.', ok: 'Arrêter', danger: true, onOk: () => { S.game = null; S.screen = enLigne() ? 'salon' : 'joueurs'; render(); } });
  },

  debat() {
    unlockAudio();
    const g = G(), ms = g.chrono * 1000;
    g.timer = { total: ms, remaining: ms, endAt: Date.now() + ms, rang: false };
    g.phase = 'debat'; render();
  },
  'debat-back'() { const g = G(); g.timer = null; g.phase = 'table'; render(); },
  't-pause'() {
    const t = G().timer;
    if (t.endAt) { t.remaining = remaining(t); t.endAt = null; } else { t.endAt = Date.now() + t.remaining; }
    render();
  },
  't-add'() {
    unlockAudio();
    const t = G().timer, rem = remaining(t);
    t.total = Math.max(t.total, rem + 30000);
    if (rem <= 0) { t.endAt = Date.now() + 30000; t.rang = false; }
    else if (t.endAt) t.endAt += 30000; else t.remaining += 30000;
    render();
  },

  vote() {
    const g = G();
    const ids = alive(g).map(p => p.id);
    if (g.voteKind === 'secret' && enLigne()) {
      g.vote = { id: uid(), kind: 'secret', candidates: ids, voters: ids.slice(), by: {}, ballots: {}, stage: 'open', tie: 0 };
    } else if (g.voteKind === 'secret') {
      const order = g.players.filter(p => p.alive).map(p => p.id);
      const s = order.indexOf(g.starter);
      const voters = s > 0 ? order.slice(s).concat(order.slice(0, s)) : order;
      g.vote = { kind: 'secret', candidates: ids, voters, i: 0, stage: 'pass', ballots: {}, sel: null, tie: 0 };
    } else {
      g.vote = { kind: 'oral', candidates: ids, tie: 0, tieSel: null };
    }
    g.timer = null; g.phase = 'vote'; render();
  },
  'vote-cancel'() { const g = G(); g.vote = null; g.phase = 'table'; render(); },
  'vote-pick'(d) {
    const p = byId(G(), d.id);
    ask({ title: `Éliminer ${esc(p.name)} ?`, text: 'Son rôle sera révélé.', ok: 'Éliminer', danger: true, onOk: () => eliminate(p.id) });
  },
  'tie-open'() { G().vote.tieSel = []; render(); },
  'tie-cancel'() { G().vote.tieSel = null; render(); },
  'tie-toggle'(d) { const v = G().vote; v.tieSel = v.tieSel.includes(d.id) ? v.tieSel.filter(x => x !== d.id) : [...v.tieSel, d.id]; render(); },
  'tie-confirm'() { const v = G().vote; v.candidates = v.tieSel; v.tieSel = null; v.tie++; render(); },
  'tie-random'() {
    const v = G().vote, p = byId(G(), pick(v.candidates));
    ask({ title: 'Tirage au sort', text: `Le sort désigne ${esc(p.name)}.`, ok: 'Révéler son rôle', onOk: () => eliminate(p.id) });
  },
  'ballot-open'() { G().vote.stage = 'ballot'; render(); },
  'ballot-sel'(d) { G().vote.sel = d.id; render(); },
  'ballot-confirm'() {
    const v = G().vote;
    if (!v.sel) return;
    v.ballots[v.sel] = (v.ballots[v.sel] || 0) + 1;
    v.sel = null; v.i++;
    v.stage = v.i >= v.voters.length ? 'result' : 'pass';
    render(); toast('Vote enregistré.');
  },
  'secret-elim'(d) { eliminate(d.id); },
  'secret-revote'() {
    const v = G().vote;
    const top = Math.max(...v.candidates.map(id => v.ballots[id] || 0));
    v.candidates = v.candidates.filter(id => (v.ballots[id] || 0) === top);
    v.ballots = {}; v.i = 0; v.stage = enLigne() ? 'open' : 'pass'; v.sel = null; v.tie++;
    if (enLigne()) { v.id = uid(); v.by = {}; }
    render();
  },
  'tie-random-secret'() {
    const v = G().vote;
    const top = Math.max(...v.candidates.map(id => v.ballots[id] || 0));
    const p = byId(G(), pick(v.candidates.filter(id => (v.ballots[id] || 0) === top)));
    ask({ title: 'Tirage au sort', text: `Le sort désigne ${esc(p.name)}.`, ok: 'Révéler son rôle', onOk: () => eliminate(p.id) });
  },

  'mw-start'() { const g = G(); g.mw = { key: uid(), id: g.lastElim.id, stage: 'ask', guess: '' }; g.phase = 'mw'; focusNext = 'guess'; render(); },
  'mw-oral'() { G().mw.stage = 'oral'; render(); },
  'mw-found'() { const g = G(); finish('mrwhite', g.mw.id); },
  'after-elim'() { afterElim(); },

  'spy-claim'() {
    if (OL.role) return devinerEnLigne();
    const g = G(); g.sub = 'claim'; g.claimId = null; render();
  },
  'spy-who'(d) {
    const p = byId(G(), d.id);
    ask({ title: `${esc(p.name)} se dévoile ?`, text: "Si tu n'es pas l'espion, tu es éliminé.", ok: 'Je me dévoile', danger: true, onOk: () => {
      const g = G();
      if (p.role !== 'espion') return eliminate(p.id, 'faux');
      g.timer = null; g.phase = 'table'; g.claimId = p.id; render();
    } });
  },
  'spy-lieu'(d) {
    const l = LIEUX[+d.i];
    ask({ title: esc(l) + ' ?', text: "C'est ta seule réponse.", ok: 'Je confirme', onOk: () => {
      if (OL.role) return envoyerLieu(l);
      spyGuess(G().claimId, l);
    } });
  },

  'to-joueurs'() { S.screen = enLigne() ? 'salon' : 'joueurs'; render(); },
  'to-reglages'() { S.screen = 'reglages'; render(); },
  'nouvelle-soiree'() {
    const ol = enLigne();
    const go = paires => {
      if (!ol) S.players = [];
      S.scores = {}; S.missions = 0; S.game = null; S.view = null; S.screen = ol ? 'salon' : 'joueurs';
      if (paires) remettre('tout');
      if (ol) Net.viderChat(OL.code).catch(() => {});
      fixRoles(); render();
      toast(paires ? 'Nouvelle soirée. Tous les mots et les lieux sont de nouveau en jeu.' : 'Nouvelle soirée.');
    };
    ask({
      title: 'Nouvelle soirée ?',
      text: `${ol ? 'Les scores et la partie en cours sont effacés, les joueurs restent dans le salon.' : 'Les joueurs, les scores et la partie en cours sont effacés.'} Que fait-on des mots et des lieux déjà joués ?`,
      choix: [{ label: 'Tout remettre en jeu', fn: () => go(true) }, { label: 'Garder en mémoire', fn: () => go(false) }]
    });
  },

  'modal-ok'() { const m = modal; modal = null; renderLayer(); if (m && m.onOk) m.onOk(); },
  'modal-choix'(d) { const m = modal; modal = null; renderLayer(); m.choix[+d.i].fn(); },
  'modal-no'() { modal = null; renderLayer(); },
  'modal-bg'(d, el, e) { if (e.target === el) { modal = null; renderLayer(); } }
};

document.addEventListener('click', e => {
  const el = e.target.closest('[data-act]');
  if (!el || el.disabled) return;
  const fn = A[el.dataset.act];
  if (!fn) return;
  if (el.dataset.act === 'modal-bg' && e.target !== el) return;
  e.preventDefault();
  fn(el.dataset, el, e);
});
document.addEventListener('submit', e => {
  const f = e.target.closest('form[data-form]');
  if (!f) return;
  e.preventDefault();
  const fn = F[f.dataset.form];
  if (fn) fn(f);
});
document.addEventListener('input', e => {
  const el = e.target;
  if (el.id === 'nom' || el.id === 'nom2') { const err = document.getElementById('add-err'); if (err) err.textContent = ''; }
});
document.addEventListener('keydown', e => {
  if (e.key !== 'Escape') return;
  if (modal) { modal = null; renderLayer(); } else if (S.view) { S.view = null; render(); }
});
document.addEventListener('visibilitychange', () => { if (!document.hidden) updateClock(); });

/* ───────── Démarrage ───────── */
function sanitize() {
  S.view = null;
  const g = S.game;
  if (!g) return;
  if (g.dist) g.dist.revealed = false;
  if (g.sub === 'revoir') g.revoirId = null;
  if (g.vote && g.vote.stage === 'ballot') { g.vote.stage = 'pass'; g.vote.sel = null; }
  if (g.timer && g.timer.endAt && g.timer.endAt <= Date.now()) { g.timer.endAt = null; g.timer.remaining = 0; g.timer.rang = true; }
}
function hydrate(base) {
  if (!base || base.v !== 2) return defaultState();
  return Object.assign(defaultState(), base, { settings: Object.assign(defaultSettings(), base.settings || {}) });
}
