/* ═════════ Indices écrits et discussion (parties en ligne, réglage « À distance ») ═════════
   Les indices passent par l'hôte, comme les votes : il vérifie que c'est le bon tour.
   Les messages vont directement dans la base (« chat »), pour rester vifs même si l'hôte est occupé.
   La fenêtre de discussion vit à part de l'écran de jeu : elle garde ce qu'on est en train d'écrire. */

/* ───────── Le mot secret ne doit jamais partir ───────── */
function contientSecret(texte, secret) {
  if (!secret) return false;
  const t = norm(texte).split(' '), s = norm(secret).split(' ').filter(Boolean);
  if (!s.length) return false;
  const pareil = (a, b) => a === b || a === b + 's' || a === b + 'x' || a + 's' === b || a + 'x' === b || (b.length > 4 && a.startsWith(b));
  for (let i = 0; i + s.length <= t.length; i++) if (s.every((m, k) => pareil(t[i + k], m))) return true;
  const colle = s.join('');
  return colle.length > 5 && t.some(m => m.includes(colle));
}

/* ───────── Tours d'indices (moteur, sur le téléphone de l'hôte) ───────── */
const avecIndices = g => !!g.ecrit && g.jeu === 'mots';
function tourDe(g) {
  if (!avecIndices(g) || g.phase !== 'table') return null;
  const v = alive(g), i = Math.max(0, v.findIndex(p => p.id === g.starter));
  const p = [...v.slice(i), ...v.slice(0, i)].find(x => !g.indices.some(y => y.r === g.round && y.id === x.id));
  return p ? p.id : null;
}
function recevoirIndice(g, id, x) {
  if (!x || x.id !== g.wid + ':' + g.round || tourDe(g) !== id) return false;
  const t = String(x.t || '').replace(/\s+/g, ' ').trim().slice(0, 40);
  if (!t || contientSecret(t, byId(g, id).word)) return false;
  g.indices.push({ r: g.round, id, t });
  return true;
}
/* Avec « Mots changeants », les anciens indices parlaient d'un autre mot : on ne montre que ceux du tour. */
const indicesVisibles = g => g.indices.filter(x => g.mode !== 'changeants' || x.r === g.round).map(x => [x.r, x.id, x.t]);
function hIndices(indices, id) {
  const l = (indices || []).filter(x => x[1] === id);
  return l.length ? `<small class="indice">${l.map(x => x[2] ? `« ${esc(x[2])} »` : '—').join(' · ')}</small>` : '';
}
function hTour(pub, hote) {
  const id = pub.tour;
  if (!id) return `<div class="starter"><p class="label">Tour ${pub.round}</p><p class="starter-name petit">Place au débat</p><p class="hint">${hote ? 'Tous les indices sont donnés. Discutez dans le chat, puis lance le débat ou le vote.' : "Tous les indices sont donnés. Discutez dans le chat, l'hôte lancera le vote."}</p></div>`;
  const cle = pub.wid + ':' + pub.round;
  if (id === OL.uid && !(OL.envoi.indice && OL.envoi.indice.id === cle)) return `<div class="starter moi">
      <p class="label">À toi de jouer · Tour ${pub.round}</p>
      <form class="add" data-form="ol-indice" autocomplete="off">
        <label class="sr" for="indice">Ton indice</label>
        <input class="field" id="indice" name="indice" maxlength="40" placeholder="Ton indice" enterkeyhint="send">
        <button class="btn btn-primary btn-add">Envoyer</button>
      </form>
      <p class="err" id="indice-err" role="alert"></p>
      <p class="hint">Un mot ou une courte phrase sur ton mot secret, sans l'écrire.</p>
    </div>`;
  return `<div class="starter">
      <p class="label">${id === pub.starter ? 'Premier indice' : 'Au tour de'}</p>
      <p class="starter-name">${esc(nomDe(pub, id))}</p>
      <p class="hint">${id === OL.uid ? 'Indice envoyé.' : 'Écrit son indice. Les autres suivent dans l\'ordre du cercle.'}</p>
      ${hote && id !== OL.uid ? '<button class="link" data-act="ol-passer">Passer son tour</button>' : ''}
    </div>`;
}
F['ol-indice'] = form => {
  const t = form.indice.value.replace(/\s+/g, ' ').trim(), err = document.getElementById('indice-err'), d = monDossier();
  if (!t) return;
  if (d && contientSecret(t, d.m)) { err.textContent = 'Ton indice contient ton mot secret.'; return; }
  const pub = enLigne() ? makePub() : OL.pub;
  envoyer({ indice: { id: pub.wid + ':' + pub.round, t } });
};
A['ol-passer'] = () => {
  const g = G(), id = tourDe(g);
  if (id) ask({ title: `Passer le tour de ${esc(byId(g, id).name)} ?`, text: 'Il ne donnera pas d\'indice à ce tour.', ok: 'Passer', onOk: () => { if (tourDe(g) === id) g.indices.push({ r: g.round, id, t: '' }); render(); } });
};
/* Voter ou débattre avant la fin des indices : on demande d'abord */
['vote', 'debat'].forEach(nom => {
  const base = A[nom];
  A[nom] = d => {
    const g = G();
    if (nom === 'debat') unlockAudio();
    if (!g || !tourDe(g)) return base(d);
    ask({ title: 'Il manque des indices', text: 'Tout le monde n\'a pas encore donné le sien à ce tour.', ok: nom === 'vote' ? 'Voter quand même' : 'Débattre quand même', onOk: () => base(d) });
  };
});

/* ───────── Discussion ───────── */
const $chat = document.getElementById('chat'), $liste = document.getElementById('chat-liste'), $champ = document.getElementById('chat-m');
const CH = { msgs: [], vus: null, noms: {}, ouvert: false, pub: null, dernier: 0 };
const chatActif = pub => !!pub && (pub.phase === 'salon' ? !!(pub.reg && pub.reg.ecrit) : !!pub.ecrit);
const nonLus = () => CH.vus === null ? 0 : CH.msgs.filter(m => m.id > CH.vus && m.u !== OL.uid).length;
const moment = pub => pub.phase === 'salon' ? 's' : pub.mission + '.' + pub.round + (pub.phase === 'fin' ? '.f' : '');
function nomMoment(k) {
  if (!k || k === 's') return 'Salon';
  const [m, r, f] = k.split('.');
  return f ? `Fin de la mission ${m}` : `Mission ${m} · Tour ${r}`;
}
const nomChat = u => CH.noms[u] || 'Ancien joueur';
function peutEcrire(pub) {
  if (pub.phase === 'salon' || pub.phase === 'fin') return true;
  const moi = pub.players.find(p => p.id === OL.uid);
  return !moi || moi.alive;
}
function videChat() { CH.msgs = []; CH.vus = null; CH.noms = {}; CH.pub = null; fermerChat(); $liste.textContent = ''; $champ.value = ''; }
function surChat(map) {
  CH.msgs = Object.keys(map).sort().filter(id => map[id] && typeof map[id].m === 'string').map(id => ({ id, u: map[id].u, m: map[id].m, k: String(map[id].k || 's') }));
  if (CH.vus === null || CH.ouvert) CH.vus = CH.msgs.length ? CH.msgs[CH.msgs.length - 1].id : '';
  listeChat(); apercuChat();
}
function noeud(tag, cls, texte) { const e = document.createElement(tag); if (cls) e.className = cls; if (texte !== undefined) e.textContent = texte; return e; }
function listeChat() {
  const bas = $liste.scrollHeight - $liste.scrollTop - $liste.clientHeight < 80;
  const f = document.createDocumentFragment(); let k = null, u = null;
  CH.msgs.forEach(m => {
    if (m.k !== k) { k = m.k; u = null; f.append(noeud('li', 'sep', nomMoment(k))); }
    const li = noeud('li', 'msg' + (m.u === OL.uid ? ' moi' : ''));
    if (m.u !== u && m.u !== OL.uid) li.append(noeud('span', 'qui', nomChat(m.u)));
    li.append(noeud('p', '', m.m)); u = m.u;
    f.append(li);
  });
  if (!CH.msgs.length) f.append(noeud('li', 'sep', 'Aucun message pour l\'instant'));
  $liste.replaceChildren(f);
  if (bas || !CH.ouvert) $liste.scrollTop = $liste.scrollHeight;
}
/* Les trois derniers messages, sous le jeu. Rempli après coup pour ne pas redessiner l'écran à chaque message. */
function hDiscussion(pub) {
  return chatActif(pub) ? `<section class="disc"><h2 class="label">Discussion</h2><div class="apercu" id="chat-apercu"></div>
    <button class="btn" data-act="chat-ouvrir" data-f="1">${I.bulle} ${peutEcrire(pub) ? 'Écrire un message' : 'Lire la discussion'}</button></section>` : '';
}
function apercuChat() {
  const n = nonLus(), a = document.getElementById('chat-apercu');
  document.querySelectorAll('[data-chat-n]').forEach(b => { b.textContent = n > 9 ? '9+' : String(n); b.hidden = !n; });
  if (!a) return;
  a.replaceChildren(...(CH.msgs.length ? CH.msgs.slice(-3).map(m => { const p = noeud('p'); p.append(noeud('b', '', m.u === OL.uid ? 'Toi' : nomChat(m.u)), ' ' + m.m); return p; }) : [noeud('p', 'rien', 'Aucun message pour l\'instant.')]));
}
/* Ce qui attend le joueur pendant qu'il lit la discussion */
function etapeChat(pub) {
  const e = OL.envoi, moi = OL.uid;
  if (pub.phase === 'dist' && pub.dist.queue.includes(moi) && !pub.dist.seen.includes(moi) && e.vu !== pub.dist.id) return ['Ton dossier est prêt', 'Ouvrir'];
  if (pub.tour === moi && !(e.indice && e.indice.id === pub.wid + ':' + pub.round)) return ['À toi de donner ton indice', 'Y aller'];
  if (pub.phase === 'vote') {
    const v = pub.vote;
    if (v.stage === 'result') return ['Le résultat du vote est tombé', 'Voir'];
    if (v.kind === 'oral' || (v.voters.includes(moi) && !v.fait.includes(moi) && !(e.vote && e.vote.id === v.id))) return ['Le vote est ouvert', 'Voter'];
  }
  if (pub.phase === 'elim') return ['Quelqu\'un quitte le cercle', 'Voir'];
  if (pub.phase === 'mw') return ['Mr. White tente sa chance', 'Voir'];
  if (pub.phase === 'fin') return ['La mission est finie', 'Voir'];
  return null;
}
/* Appelé après chaque rendu de l'écran de jeu */
function majChat(pub) {
  if (!OL.role || !chatActif(pub)) { CH.pub = null; if (CH.ouvert) fermerChat(); return; }
  CH.pub = pub;
  const avant = JSON.stringify(CH.noms);
  Object.keys(OL.joueurs).forEach(id => { if (!CH.noms[id]) CH.noms[id] = OL.joueurs[id].nom; });
  [...(pub.left || []), ...(pub.roster || []), ...(pub.players || [])].forEach(p => { CH.noms[p.id] = p.name; });
  if (JSON.stringify(CH.noms) !== avant) listeChat();
  apercuChat();
  const ind = document.getElementById('chat-indices'), actifs = pub.indices && pub.indices.length && pub.phase !== 'fin';
  ind.hidden = !actifs;
  ind.replaceChildren(...(actifs ? pub.players.filter(p => pub.indices.some(x => x[1] === p.id)).map(p => {
    const s = noeud('span', p.alive ? '' : 'out'); s.append(noeud('b', '', p.name), ' ' + pub.indices.filter(x => x[1] === p.id).map(x => x[2] || '—').join(', ')); return s;
  }) : []));
  const et = etapeChat(pub), b = document.getElementById('chat-etape');
  b.hidden = !et;
  if (et) { b.firstElementChild.textContent = et[0]; b.lastElementChild.textContent = et[1]; }
  const ok = peutEcrire(pub);
  document.getElementById('chat-form').hidden = !ok;
  document.getElementById('chat-mort').hidden = ok;
  const t = chronoEnCours(), h = document.getElementById('chat-clock');
  h.hidden = !t; if (t) h.textContent = fmt(Math.ceil(remaining(t) / 1000));
}
function tailleChat() {
  const v = window.visualViewport;
  if (!CH.ouvert || !v) return;
  const bas = $liste.scrollHeight - $liste.scrollTop - $liste.clientHeight < 80;
  $chat.style.height = v.height + 'px'; $chat.style.transform = `translateY(${v.offsetTop}px)`;
  if (bas) $liste.scrollTop = $liste.scrollHeight;
}
function ouvrirChat(saisir) {
  if (!CH.pub) return;
  CH.ouvert = true; $chat.hidden = false; document.documentElement.classList.add('fige');
  CH.vus = CH.msgs.length ? CH.msgs[CH.msgs.length - 1].id : '';
  dire(''); tailleChat(); listeChat(); apercuChat();
  $liste.scrollTop = $liste.scrollHeight;
  if (saisir && peutEcrire(CH.pub)) $champ.focus();
}
function fermerChat() {
  CH.ouvert = false; $chat.hidden = true; document.documentElement.classList.remove('fige');
  $chat.style.height = ''; $chat.style.transform = '';
}
const dire = t => { document.getElementById('chat-err').textContent = t; };
F.chat = () => {
  const m = $champ.value.replace(/\s+/g, ' ').trim().slice(0, 300), pub = CH.pub, d = monDossier();
  if (!m || !pub || !peutEcrire(pub)) return;
  if (pub.phase !== 'salon' && pub.phase !== 'fin' && d && contientSecret(m, d.m)) return dire(pub.jeu === 'espion' ? 'Ton message contient le lieu secret. Reformule-le.' : 'Ton message contient ton mot secret. Reformule-le.');
  if (Date.now() - CH.dernier < 400) return;
  CH.dernier = Date.now(); $champ.value = ''; dire(''); $champ.focus();
  Net.message(OL.code, m, moment(pub)).catch(() => { if (!$champ.value) $champ.value = m; dire('Message non envoyé. Vérifie ta connexion et réessaie.'); });
};
A['chat-ouvrir'] = d => ouvrirChat(!!d.f);
A['chat-fermer'] = () => fermerChat();
document.addEventListener('keydown', e => { if (e.key === 'Escape' && CH.ouvert) fermerChat(); });
$champ.addEventListener('input', () => dire(''));
if (window.visualViewport) ['resize', 'scroll'].forEach(t => window.visualViewport.addEventListener(t, tailleChat));
