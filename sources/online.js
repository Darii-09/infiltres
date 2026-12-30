/* ═════════ Chacun son téléphone ═════════
   Le téléphone de l'hôte fait tourner la partie (le même moteur que sur un seul téléphone).
   Il publie deux choses : « pub », ce que tout le monde peut voir, et « priv », le dossier de chacun,
   que seul son propriétaire peut lire. Les autres téléphones affichent pub + priv et renvoient
   leurs choix (vu, vote, mot, lieu) à l'hôte. */
const CFG = window.INFILTRES_FIREBASE || null;
const KEY_OL = RANGE + 'enligne', KEY_NOM = 'infiltres2.nom';
const enLigneDispo = () => !!CFG;
const lireJson = k => { try { return JSON.parse(localStorage.getItem(k) || 'null'); } catch (e) { return null; } };
const ecrire = (k, v) => { try { if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, typeof v === 'string' ? v : JSON.stringify(v)); } catch (e) {} };
const lireNom = () => { try { return localStorage.getItem(KEY_NOM) || ''; } catch (e) { return ''; } };
const codeDuLien = () => { const m = /^#([A-Za-z]{4})$/.exec(location.hash); return m ? m[1].toUpperCase() : ''; };
const vide = role => ({ role: role || null, code: '', nom: '', uid: '', pub: null, priv: null, joueurs: {}, envoi: {}, dejaPub: null, dejaPriv: {}, connecte: true, perdu: false, hoteId: '', mission: -1, sub: null, ouvert: null, sel: null, chrono: null, stop: null, verrou: null });
OL = vide();

/* ───────── Connexion ───────── */
let chargement = null;
function chargerNet() {
  if (window.Net) return Promise.resolve();
  if (!chargement) chargement = new Promise((oui, non) => {
    const s = document.createElement('script'); s.src = 'net.js';
    s.onload = oui; s.onerror = () => { chargement = null; non({ code: 'delai' }); };
    document.head.appendChild(s);
  });
  return chargement;
}
function msgErreur(e) {
  const c = String((e && e.code) || (e && e.message) || '').toLowerCase();
  if (/configuration-not-found|admin-restricted|operation-not-allowed/.test(c)) return "La connexion anonyme n'est pas encore activée dans Firebase.";
  if (/permission/.test(c)) return "La base en ligne a refusé l'accès. Vérifie les règles dans Firebase.";
  if (/too-many/.test(c)) return 'Trop de connexions d\'un coup. Attends une minute et réessaie.';
  if (/api-key/.test(c)) return 'La configuration Firebase est incorrecte.';
  return 'Pas de réponse du serveur. Vérifie ta connexion internet et réessaie.';
}
const erreurOL = m => { const el = document.getElementById('ol-err'); if (el) el.textContent = m; else toast(m); };

function saisie() {
  const nom = (document.getElementById('ol-nom') || {}).value || '';
  const code = ((document.getElementById('ol-code') || {}).value || '').toUpperCase().replace(/[^A-Z]/g, '');
  return { nom: nom.replace(/\s+/g, ' ').trim().slice(0, 16), code };
}
async function creerPartie() {
  const { nom } = saisie();
  if (!nom) return erreurOL('Écris ton prénom.');
  ecrire(KEY_NOM, nom); unlockAudio();
  setBusy('Ouverture du salon…');
  try {
    await chargerNet();
    const moi = await Net.connecter(CFG);
    const code = await Net.creer(nom, JSON.stringify({ v: 2, phase: 'salon', roster: [{ id: moi, name: nom }] }));
    const reg = Object.assign(defaultSettings(), S.settings, { vote: 'secret' });
    save();
    S = Object.assign(defaultState(), { settings: reg, players: [{ id: moi, name: nom }], screen: 'salon', code });
    entrer('hote', code, nom, moi);
  } catch (e) { setBusy(null); erreurOL(msgErreur(e)); }
}
async function rejoindrePartie() {
  const { nom, code } = saisie();
  if (!nom) return erreurOL('Écris ton prénom.');
  if (code.length !== 4) return erreurOL('Le code a 4 lettres.');
  ecrire(KEY_NOM, nom);
  setBusy('Entrée dans la partie…');
  try {
    await chargerNet();
    const moi = await Net.connecter(CFG);
    const info = await Net.lire(code);
    const autres = Object.entries(info.joueurs).filter(([id]) => id !== moi);
    const meme = autres.find(([, j]) => norm(j.nom) === norm(nom)); // même prénom : c'est sans doute moi, sur un autre appareil
    let non = '';
    if (!info.hote) non = `Aucune partie avec le code ${code}.`;
    else if (info.hote === moi) non = "C'est ta propre partie : reprends-la avec le bouton ci-dessous.";
    else if (autres.length >= MAXJ && !meme) non = 'La partie est complète (20 joueurs).';
    else if (meme && (meme[0] === info.hote || meme[1].en !== false)) non = `${nom} est déjà connecté dans cette partie. Si c'est toi, ferme l'autre page et réessaie. Sinon, ajoute une initiale.`;
    if (non) { setBusy(null); return erreurOL(non); }
    if (!info.joueurs[moi]) await Net.rejoindre(code, nom);
    save();
    entrer('invite', code, nom, moi);
  } catch (e) { setBusy(null); erreurOL(msgErreur(e)); }
}
async function reprendre(sess) {
  setBusy('Reconnexion…');
  try {
    await chargerNet();
    const moi = await Net.connecter(CFG), info = await Net.lire(sess.code);
    if (sess.role === 'hote' && info.hote === moi) {
      const base = loadLocal(KEY_HOTE);
      if (base && base.code === sess.code) { save(); S = hydrate(base); sanitize(); return entrer('hote', sess.code, sess.nom, moi); }
    } else if (sess.role === 'invite' && info.hote && info.joueurs[moi]) {
      save();
      return entrer('invite', sess.code, sess.nom, moi);
    }
    ecrire(KEY_OL, null); setBusy(null); render();
    toast(`La partie ${sess.code} est terminée.`);
  } catch (e) { setBusy(null); S.screen = 'enligne'; render(); erreurOL(msgErreur(e)); }
}
function entrer(role, code, nom, moi) {
  OL = Object.assign(vide(role), { code, nom, uid: moi });
  ecrire(KEY_OL, { role, code, nom });
  if (location.hash !== '#' + code) try { history.replaceState(null, '', '#' + code); } catch (e) {}
  const ici = OL, garde = fn => v => { if (OL === ici) fn(v); };
  OL.stop = Net.ecouter(code, role === 'hote', {
    etat: garde(on => {
      OL.connecte = on;
      clearTimeout(OL.attente);
      if (on) { if (OL.perdu) { OL.perdu = false; render(); } } else OL.attente = setTimeout(() => { if (OL === ici && !OL.connecte) { OL.perdu = true; render(); } }, 3000);
    }),
    fermee: garde(() => sortirEnLigne("L'hôte a fermé la partie.")),
    chat: garde(surChat),
    hote: garde(v => { OL.hoteId = v; render(); }),
    joueurs: garde(surJoueurs),
    envois: garde(surEnvois),
    pub: garde(surPub),
    priv: garde(v => { OL.priv = v ? lireSur(v) : null; render(); }),
    erreur: () => {}
  });
  setBusy(null);
  if (role === 'hote') { veiller(); Net.rafraichir(code).catch(() => {}); }
  render();
}
const lireSur = t => { try { return JSON.parse(t); } catch (e) { return null; } };
function sortirEnLigne(message) {
  if (OL.stop) OL.stop();
  if (OL.verrou) OL.verrou.release().catch(() => {});
  OL = vide(); videChat();
  ecrire(KEY_OL, null); ecrire(KEY_HOTE, null);
  try { history.replaceState(null, '', location.pathname + location.search); } catch (e) {}
  S = hydrate(loadLocal()); sanitize(); S.screen = 'accueil'; modal = null;
  render();
  if (message && !Tavlo.actif) toast(message);
}
/* Garde l'écran de l'hôte allumé : c'est lui qui fait avancer la partie */
async function veiller() {
  if (!enLigne() || !navigator.wakeLock || document.hidden) return;
  try { OL.verrou = await navigator.wakeLock.request('screen'); } catch (e) { /* refusé : tant pis */ }
}
document.addEventListener('visibilitychange', () => { if (!document.hidden) veiller(); });

/* ───────── Côté hôte ───────── */
const enCours = () => !!(S.game && S.screen === 'partie' && S.game.phase !== 'fin');
const joueurConnecte = id => id === OL.uid || !!(OL.joueurs[id] && OL.joueurs[id].en !== false);
function nomLibre(nom, pris) {
  const base = String(nom || 'Agent').replace(/\s+/g, ' ').trim().slice(0, 16) || 'Agent';
  let n = base, k = 2;
  while (pris.some(x => norm(x) === norm(n))) n = base.slice(0, 13) + ' ' + k++;
  return n;
}
function surJoueurs(brut) {
  const map = {};
  Object.keys(brut).forEach(id => { if (brut[id] && typeof brut[id].nom === 'string') map[id] = brut[id]; });
  OL.joueurs = map;
  if (OL.role === 'invite') {
    if (!map[OL.uid]) return sortirEnLigne("Tu n'es plus dans la partie.");
    return render();
  }
  if (!map[OL.uid]) return;                               // liste incomplète : on attend la suivante
  const g = enCours() ? S.game : null;
  const connus = [...(g ? g.players : S.players), ...S.attente];
  Object.keys(map).sort((a, b) => (map[a].t || 0) - (map[b].t || 0)).forEach(id => {
    if (connus.some(p => p.id === id)) return;
    const ancien = connus.find(p => p.id !== OL.uid && norm(p.name) === norm(map[id].nom) && !joueurConnecte(p.id));
    if (ancien) return rendrePlace(ancien, id);
    const p = { id, name: nomLibre(map[id].nom, connus.map(x => x.name)) };
    connus.push(p);
    if (g || S.players.length >= MAXJ) { S.attente.push(p); toast(`${p.name} attend d'entrer.`); }
    else { S.players.push(p); if (!Tavlo.actif) toast(`${p.name} est arrivé.`); }
  });
  connus.filter(p => !map[p.id]).forEach(p => {
    if (S.attente.some(x => x.id === p.id)) S.attente = S.attente.filter(x => x.id !== p.id);
    else if (enCours()) { if (S.game.players.some(x => x.id === p.id) && !S.game.toLeave.includes(p.id)) { S.game.sub = null; leaveGame(p.id); toast(`${p.name} a quitté la partie.`); } }
    else S.players = S.players.filter(x => x.id !== p.id);
  });
  fixRoles();
  render();
}
/* Un joueur hors ligne revient d'un autre navigateur avec le même prénom : il reprend sa place, son mot et ses points.
   Les identifiants Firebase sont longs et uniques : on peut les remplacer partout d'un coup. */
function rendrePlace(p, id) {
  const vieux = p.id, changer = o => {
    if (Array.isArray(o)) { o.forEach((x, i) => { if (x === vieux) o[i] = id; else if (x && typeof x === 'object') changer(x); }); return; }
    Object.keys(o).forEach(k => { const x = o[k]; if (x === vieux) o[k] = id; else if (x && typeof x === 'object') changer(x); if (k === vieux) { o[id] = o[k]; delete o[k]; } });
  };
  p.id = id; changer(S);
  delete OL.joueurs[vieux];
  Net.retirer(OL.code, vieux).catch(() => {});
  toast(`${p.name} est de retour.`);
}
function surEnvois(map) {
  let bouge = false;
  Object.keys(map).forEach(id => { if (recevoir(id, lireSur(map[id]))) bouge = true; });
  if (bouge) render();
}
/* Le choix d'un joueur. Chaque envoi porte l'identifiant du moment concerné : un vieux choix est ignoré. */
function recevoir(id, m) {
  const g = S.game;
  if (!enCours() || !m || typeof m !== 'object') return false;
  if (g.phase === 'dist') {
    if (m.vu !== g.dist.id || !g.dist.queue.includes(id) || g.dist.seen[id]) return false;
    g.dist.seen[id] = true;
    if (distFinie(g)) endDist();
    return true;
  }
  if (g.phase === 'vote') {
    const v = g.vote, x = m.vote;
    if (v.kind !== 'secret' || v.stage !== 'open' || !x || x.id !== v.id || v.by[id] || !v.voters.includes(id) || !v.candidates.includes(x.t) || x.t === id) return false;
    v.by[id] = x.t;
    if (v.voters.every(u => v.by[u])) clore();
    return true;
  }
  if (g.phase === 'mw') {
    if (g.mw.stage !== 'ask' || g.mw.id !== id || !m.mot || m.mot.id !== g.mw.key) return false;
    tenterMot(String(m.mot.t).slice(0, 40));
    return true;
  }
  if (g.phase === 'table' && recevoirIndice(g, id, m.indice)) return true;
  if (g.phase === 'table' || g.phase === 'debat') {
    const p = g.players.find(x => x.id === id);
    if (!m.espion || m.espion.id !== g.key + ':' + g.round || !p || !p.alive || p.role !== 'espion' || !LIEUX.includes(m.espion.l)) return false;
    spyGuess(id, m.espion.l);
    return true;
  }
  return false;
}
function clore() {
  const v = S.game.vote;
  v.ballots = {};
  Object.values(v.by).forEach(t => { v.ballots[t] = (v.ballots[t] || 0) + 1; });
  v.stage = 'result';
}
/* Ce que tout le monde peut voir : jamais un mot, un lieu ou un rôle encore secret */
function makePub() {
  const g = S.screen === 'partie' ? S.game : null, st = S.settings;
  const pub = { v: 2, missions: S.missions, scores: classement(), phase: g ? g.phase : 'salon', roster: S.players.map(p => ({ id: p.id, name: p.name })) };
  if (!g) {
    if (Tavlo.actif && !Tavlo.attend) pub.arret = 1;
    pub.reg = { ecrit: st.ecrit === 'oui', jeu: st.jeu, mode: st.mode, vote: st.vote, chrono: st.jeu === 'espion' ? st.chronoE : st.chrono, roles: st.jeu === 'espion' ? { espion: st.nbE } : { undercover: st.nbU, mrwhite: st.nbMW } };
    return pub;
  }
  const fin = g.phase === 'fin';
  const vue = p => Object.assign({ id: p.id, name: p.name, alive: p.alive }, !p.alive || fin ? { role: p.role } : {});
  Object.assign(pub, { key: g.key, wid: g.wid, jeu: g.jeu, mode: g.mode, mission: g.mission, round: g.round, starter: g.starter, fresh: g.fresh, players: g.players.map(vue), left: g.left.map(vue) });
  if (g.ecrit) pub.ecrit = true;
  if (avecIndices(g)) { pub.indices = indicesVisibles(g); pub.tour = tourDe(g); }
  if (g.dist) pub.dist = { id: g.dist.id, label: g.dist.label, queue: g.dist.queue, seen: g.dist.queue.filter(id => g.dist.seen[id]) };
  if (g.timer) pub.timer = { total: g.timer.total, fin: g.timer.endAt ? g.timer.endAt + Net.decalage() : null, reste: g.timer.endAt ? null : g.timer.remaining };
  if (g.vote) {
    const v = g.vote;
    pub.vote = { id: v.id || '', kind: v.kind, stage: v.stage || 'open', cand: v.candidates, tie: v.tie };
    if (v.kind === 'secret') { pub.vote.voters = v.voters; pub.vote.fait = v.voters.filter(id => v.by[id]); if (v.stage === 'result') pub.vote.voix = v.ballots; }
  }
  if (g.lastElim) pub.elim = g.lastElim;
  if (g.mw) pub.mw = g.mw;
  if (fin) pub.fin = { kind: g.result.kind, qui: g.result.mwId ? byId(g, g.result.mwId).name : '', pts: g.result.pts, history: g.history.map(h => ({ civ: h.civ, und: h.und })) };
  return pub;
}
/* Le dossier d'un joueur. Un Undercover reçoit exactement la même chose qu'un Civil : un mot. */
function makePriv(id) {
  const g = S.screen === 'partie' ? S.game : null;
  const p = g && g.phase !== 'fin' && g.players.find(x => x.id === id);
  if (!p || !p.alive) return null;
  return p.role === 'mrwhite' || p.role === 'espion' ? { w: g.wid, r: p.role } : { w: g.wid, m: p.word };
}
function publier(pub) {
  const maj = {}, texte = JSON.stringify(pub);
  if (texte !== OL.dejaPub) maj.pub = texte;
  const ids = new Set([...Object.keys(OL.joueurs), ...Object.keys(OL.dejaPriv)]);
  ids.forEach(id => {
    if (id === OL.uid) return;
    const d = OL.joueurs[id] ? makePriv(id) : null, t = d ? JSON.stringify(d) : null;
    if ((OL.dejaPriv[id] === undefined ? '' : OL.dejaPriv[id]) !== t) { maj['priv/' + id] = t; OL.dejaPriv[id] = t; }
  });
  if (!Object.keys(maj).length) return;
  OL.dejaPub = texte;
  if (OL.mission !== S.missions) { OL.mission = S.missions; Net.rafraichir(OL.code).catch(() => {}); }
  const ici = OL;
  Net.publier(OL.code, maj).catch(() => { if (OL === ici) { OL.dejaPub = null; OL.dejaPriv = {}; } });
}

/* ───────── Côté joueur ───────── */
function surPub(t) {
  const pub = t ? lireSur(t) : null;
  if (!pub) return;
  if (Tavlo.actif && OL.pub && pub.phase === 'dist' && ['salon', 'fin'].includes(OL.pub.phase)) Tavlo.dire({ type: 'tavlo-partie' });
  OL.pub = pub;
  const c = pub.timer;
  OL.chrono = c ? { total: c.total, endAt: c.fin ? c.fin - Net.decalage() : null, remaining: c.reste || 0, rang: !c.fin } : null;
  if (pub.phase !== 'table' && pub.phase !== 'debat') OL.sub = null;
  render();
}
const chronoInvite = () => OL.pub && OL.pub.phase === 'debat' && !OL.sub ? OL.chrono : null;
function envoyer(m) {
  OL.envoi = Object.assign({}, OL.envoi, m);
  if (enLigne()) { recevoir(OL.uid, OL.envoi); return render(); }
  Net.envoyer(OL.code, JSON.stringify(OL.envoi)).catch(() => toast("Ton choix n'est pas parti. Réessaie."));
  render();
}
const monDossier = () => enLigne() ? makePriv(OL.uid) : OL.priv;
function devinerEnLigne() {
  const d = monDossier();
  if (!d || d.r !== 'espion') return toast(d ? "Réservé à l'espion : toi, tu connais le lieu." : 'Tu ne joues plus cette mission.');
  OL.sub = 'lieu'; render();
}
function envoyerLieu(l) {
  const pub = enLigne() ? makePub() : OL.pub;
  OL.sub = null;
  envoyer({ espion: { id: pub.key + ':' + pub.round, l } });
}

/* ───────── Écrans ───────── */
const hAppli = () => (/FBAN|FBAV|FB_IAB|Instagram|Messenger/i.test(navigator.userAgent) ? '<p class="note">Tu es dans le navigateur de Messenger ou d\'Instagram. Pour ne pas perdre ta place, ouvre ce lien dans Safari ou Chrome : menu ⋯, puis « Ouvrir dans le navigateur ».</p>' : '');
function vEnLigne() {
  const sess = lireJson(KEY_OL), code = codeDuLien();
  if (!enLigneDispo()) return `<section class="screen">
      <button class="back" data-act="goto" data-s="accueil">${I.left} Accueil</button>
      <h1 class="title sm">Chacun son téléphone</h1>
      <p class="note">La connexion en ligne n'est pas encore branchée ici. En attendant, vous pouvez jouer sur un seul téléphone.</p>
    </section>${actions('<button class="btn btn-primary" data-act="goto" data-s="joueurs">Jouer sur un seul téléphone</button>')}`;
  return `<section class="screen">
    <button class="back" data-act="goto" data-s="accueil">${I.left} Accueil</button>
    <div class="hero">
      <p class="eyebrow">Chacun son téléphone</p>
      <h1 class="title sm">Ton nom d'agent</h1>
    </div>
    <form class="ol-form" data-form="ol-rejoindre" autocomplete="off">
      <label class="sr" for="ol-nom">Ton prénom</label>
      <input class="field" id="ol-nom" name="nom" maxlength="16" placeholder="Ton prénom" value="${esc(lireNom())}" enterkeyhint="next">
      <h2 class="label">Rejoindre une partie</h2>
      <div class="add">
        <label class="sr" for="ol-code">Code de la partie</label>
        <input class="field code-in" id="ol-code" name="code" maxlength="4" placeholder="CODE" value="${esc(code)}" autocapitalize="characters" autocorrect="off" spellcheck="false" enterkeyhint="go">
        <button class="btn btn-primary btn-add">Rejoindre</button>
      </div>
      <p class="err" id="ol-err" role="alert"></p>
    </form>
    <div class="ou"><span>ou</span></div>
    <button class="btn" data-act="ol-creer">${I.plus} Créer une partie</button>
    <p class="hint">Celui qui crée la partie est l'hôte : il lance les missions et les votes. Son écran doit rester allumé.</p>
    ${hAppli()}
    ${sess ? `<button class="link" data-act="ol-reprendre">Reprendre la partie ${esc(sess.code)}</button>` : ''}
  </section>`;
}
function vEnPartie() {
  const hote = enLigne(), g = S.game;
  const pub = hote ? makePub() : OL.pub, priv = monDossier();
  if (hote) publier(pub);
  if (!pub) return topbar() + attente('Connexion', 'On rejoint la partie…');
  const ch = chatActif(pub);
  if (hote && (S.screen === 'reglages' || Tavlo.regl)) return topbar(false, ch) + vReglages();
  if (hote && S.screen === 'partie' && g.sub === 'gestion') return topbar(false, ch) + vGestion(g);
  const f = { salon: voSalon, dist: voDist, table: voTable, debat: voDebat, vote: voVote, elim: voElim, mw: voMW, fin: voFin }[pub.phase];
  const corps = OL.sub === 'lieu' ? hChoixLieu('Tu te dévoiles', `<button class="back" data-act="ol-retour">${I.left} Retour</button>`) : f ? f(pub, priv, hote) : '';
  return topbar(hote && S.screen === 'partie' && gestionPossible(g), ch) + bandeau(pub, hote) + corps;
}
function bandeau(pub, hote) {
  const dedans = pub.phase === 'salon' || pub.players.some(p => p.id === OL.uid);
  const chef = Object.keys(OL.joueurs).length && !hote && OL.hoteId && OL.joueurs[OL.hoteId] && OL.joueurs[OL.hoteId].en === false;
  const t = OL.perdu ? 'Connexion perdue. On réessaie…'
    : chef ? "L'hôte est hors ligne. La partie reprend dès qu'il revient."
    : !dedans && pub.phase !== 'fin' ? "Partie en cours. Tu joues à la prochaine mission, ou dès que l'hôte te fait entrer."
    : hote && S.attente.length && S.screen === 'partie' && pub.phase !== 'fin' ? `${S.attente.map(p => esc(p.name)).join(', ')} : en attente. Ouvre « Joueurs » pour faire entrer.` : '';
  return t ? `<p class="bandeau ${OL.perdu ? 'alerte' : ''}" role="status">${t}</p>` : '';
}
const sortie = hote => Tavlo.actif ? '' : hote ? '<button class="link center danger" data-act="ol-fermer">Fermer la partie</button>' : '<button class="link center" data-act="ol-quitter">Quitter la partie</button>';
function attente(haut, texte, plus, bas) {
  return `<section class="screen center pass">
    <p class="eyebrow">${haut}</p>
    <h1 class="title sm">${texte}</h1>
    ${plus || ''}
  </section>${bas || ''}`;
}
const nomDe = (pub, id) => { const p = [...(pub.players || []), ...(pub.left || [])].find(x => x.id === id); return p ? p.name : '?'; };
const joueurDe = (pub, id) => [...pub.players, ...pub.left].find(x => x.id === id);
function hEtat(pub, ids, faits, ok, pas) {
  return `<ol class="circle">${ids.map((id, i) => `<li class="crow"><span class="pnum">${pad2(i + 1)}</span><span class="pname">${esc(nomDe(pub, id))}</span>${faits.includes(id) ? `<span class="tag first">${ok}</span>` : `<span class="tag wait">${joueurConnecte(id) ? pas : 'Hors ligne'}</span>`}</li>`).join('')}</ol>`;
}
const lienPartie = () => location.origin + location.pathname + '#' + OL.code;

function voSalon(pub, priv, hote) {
  if (Tavlo.actif) return Tavlo.vueSalon(pub, hote);
  const n = pub.roster.length, r = pub.reg, esp = r && r.jeu === 'espion';
  const rows = pub.roster.map((p, i) => `<li class="prow">
      <span class="pnum">${pad2(i + 1)}</span>
      <span class="pname">${esc(p.name)}${p.id === OL.uid ? '<small>Toi</small>' : joueurConnecte(p.id) ? '' : '<small>Hors ligne</small>'}</span>
      <span class="pctl">${hote ? `
        <button class="icon sm" data-act="move" data-id="${esc(p.id)}" data-d="-1" aria-label="Monter ${esc(p.name)}" ${i === 0 ? 'disabled' : ''}>${I.up}</button>
        <button class="icon sm" data-act="move" data-id="${esc(p.id)}" data-d="1" aria-label="Descendre ${esc(p.name)}" ${i === n - 1 ? 'disabled' : ''}>${I.down}</button>
        ${p.id === OL.uid ? '<span class="icon sm"></span>' : `<button class="icon sm danger" data-act="ol-renvoyer" data-id="${esc(p.id)}" aria-label="Retirer ${esc(p.name)}">${I.x}</button>`}` : ''}
      </span></li>`).join('');
  const resume = r ? [esp ? "L'Espion" : 'Infiltrés', nomMode(r.jeu, r.mode), r.ecrit ? 'à distance, avec chat' : 'tous ensemble', r.vote === 'secret' ? 'vote secret' : 'vote à voix haute', r.chrono ? `chrono ${fmt(r.chrono)}` : 'sans chrono'].join(' · ') : '';
  return `<section class="screen">
    <div class="acces">
      <div><p class="eyebrow">Code de la partie</p><p class="code">${esc(OL.code)}</p></div>
      ${hote ? `<div class="qr">${qrPartie()}</div>` : ''}
    </div>
    ${hote ? `<button class="btn" data-act="ol-partager">${I.share} Envoyer le lien</button>` : ''}
    <h2 class="label">Le cercle · ${plural(n, 'agent', 'agents')}</h2>
    <ol class="players">${rows}</ol>
    ${hote ? `<p class="hint">Si vous êtes ensemble, mettez la liste dans l'ordre où vous êtes assis.</p>` : ''}
    ${resume ? `<p class="note">${resume}</p>` : ''}
    ${hDiscussion(pub)}
    ${sortie(hote)}
  </section>
  ${actions(hote ? `<button class="btn btn-ghost" data-act="goto" data-s="reglages">Réglages</button><button class="btn btn-primary" data-act="start" ${n < MINJ ? 'disabled' : ''}>${n < MINJ ? `Encore ${plural(MINJ - n, 'joueur', 'joueurs')}` : 'Lancer'}</button>`
    : '<button class="btn" disabled>L\'hôte prépare la mission</button>')}`;
}
let qrCache = {};
function qrPartie() { const l = lienPartie(); return qrCache[l] || (qrCache[l] = Net.qr(l)); }

const monNom = pub => nomDe(pub, OL.uid);
const dossierOL = (pub, d) => ({ nom: monNom(pub), role: d.r || null, mot: d.m, jeu: pub.jeu });
function voDist(pub, priv, hote) {
  const d = pub.dist, moi = d.queue.includes(OL.uid) && !d.seen.includes(OL.uid) && OL.envoi.vu !== d.id;
  if (moi && priv && priv.w === pub.wid) {
    if (OL.ouvert !== d.id) return `<section class="screen center pass">
        <p class="eyebrow">${esc(d.label)} · Mission ${pub.mission}</p>
        <p class="pass-k">Dossier de</p>
        <h1 class="pass-name">${esc(monNom(pub))}</h1>
        <p class="hint">Vérifie que personne ne regarde ton écran.</p>
      </section>${actions('<button class="btn btn-primary" data-act="ol-ouvrir">Voir mon dossier</button>')}`;
    const seul = priv.r;
    return `<section class="screen">
      <p class="eyebrow">${esc(d.label)} · Mission ${pub.mission}</p>
      ${dossier(dossierOL(pub, priv), 'anim')}
      <p class="hint center">${seul ? `Personne ne doit savoir que tu es ${seul === 'espion' ? "l'espion" : 'Mr. White'}.` : 'Mémorise-le. Tu pourras le revoir pendant la partie.'}</p>
    </section>${actions(`<button class="btn btn-primary" data-act="ol-vu">C'est mémorisé</button>`)}`;
  }
  const faits = OL.envoi.vu === d.id && d.queue.includes(OL.uid) && !d.seen.includes(OL.uid) ? [...d.seen, OL.uid] : d.seen;
  return `<section class="screen">
    <p class="eyebrow">${esc(d.label)} · Mission ${pub.mission}</p>
    <h1 class="title sm">${faits.length}/${d.queue.length} prêts</h1>
    <p class="lede">La mission commence quand tout le monde a lu son dossier.</p>
    ${hEtat(pub, d.queue, faits, 'Prêt', 'Lit son dossier')}
    ${hote ? '' : sortie(false)}
  </section>${hote ? actions('<button class="btn btn-ghost" data-act="ol-commencer">Commencer sans attendre</button>') : ''}`;
}
function monBloc(pub, priv) {
  if (!priv || priv.w !== pub.wid) return '';
  return `${dossier(dossierOL(pub, priv), 'hold', true)}<p class="hold-tip">Maintenir pour lire</p>`;
}
function voTable(pub, priv, hote) {
  const esp = pub.jeu === 'espion', g = S.game;
  return `<section class="screen">
    <p class="eyebrow">Mission ${pub.mission} · Tour ${pub.round} · ${nomMode(pub.jeu, pub.mode)}</p>
    ${pub.indices ? hTour(pub, hote) : hPremier(pub.jeu, pub.starter && nomDe(pub, pub.starter), pub.ecrit)}
    <div>${monBloc(pub, priv)}</div>
    ${hote && pub.fresh ? hFrais(pub.jeu) : ''}
    ${esp ? hEspion() : ''}
    <h2 class="label">${pub.indices ? 'Les indices' : 'Le cercle'} · ${pub.players.filter(p => p.alive).length} en jeu</h2>
    ${hCercle(pub.players, pub.starter, id => !joueurConnecte(id), pub.indices, pub.indices ? pub.tour : undefined)}
    ${hDiscussion(pub)}
    ${hote ? `<div class="tools ${esp ? '' : 'deux'}">${esp ? tLieux() : ''}
      <button class="tool" data-act="sub" data-sub="gestion">${I.users}<span>Joueurs</span></button>
      <button class="tool" data-act="stop">${I.flag}<span>Arrêter</span></button></div>`
      : `${esp ? `<div class="tools un">${tLieux()}</div>` : ''}${sortie(false)}`}
  </section>
  ${hote ? actions(`${g.chrono ? `<button class="btn btn-ghost" data-act="debat">${I.timer} ${esp ? 'Chrono' : 'Débat'} ${fmt(g.chrono)}</button>` : ''}<button class="btn btn-primary" data-act="vote">Passer au vote</button>`) : ''}`;
}
function voDebat(pub, priv, hote) {
  const t = hote ? S.game.timer : OL.chrono, esp = pub.jeu === 'espion';
  return `<section class="screen center">
    ${hote ? `<button class="back" data-act="debat-back">${I.left} Retour</button>` : ''}
    <p class="eyebrow">${esp ? 'Questions' : 'Débat'} · Tour ${pub.round}</p>
    ${hHorloge(t, !pub.indices && pub.starter && nomDe(pub, pub.starter))}
    ${hote ? hChronoBtns(t) : ''}
    ${pub.ecrit ? `<div class="large gauche">${hDiscussion(pub)}</div>` : ''}
    ${esp ? `<div class="large">${hEspion()}</div>` : ''}
    ${pub.indices ? `<div class="large gauche"><h2 class="label">Les indices</h2>${hCercle(pub.players, null, id => !joueurConnecte(id), pub.indices, null)}</div>` : ''}
    <div class="large">${monBloc(pub, priv)}</div>
    ${esp ? `<div class="tools un large">${tLieux()}</div>` : ''}
  </section>
  ${hote ? actions('<button class="btn btn-primary" data-act="vote">Passer au vote</button>') : ''}`;
}
function voVote(pub, priv, hote) {
  const v = pub.vote;
  if (v.kind === 'oral') return hote ? vVoteOral(S.game)
    : attente(`Vote · Tour ${pub.round}`, v.tie ? 'Revotez à voix haute' : 'Votez à voix haute', `<p class="lede">${v.tie ? `Seulement entre ${v.cand.map(id => esc(nomDe(pub, id))).join(' et ')}.` : "L'hôte note le résultat."}</p>`);
  if (v.stage === 'result') return hResultat(v.cand.map(id => ({ id, name: nomDe(pub, id), n: (v.voix && v.voix[id]) || 0 })), v.tie, hote);
  const retour = hote ? `<button class="back" data-act="vote-cancel">${I.left} Annuler le vote</button>` : '';
  const aVote = v.fait.includes(OL.uid) || (OL.envoi.vote && OL.envoi.vote.id === v.id);
  const choix = v.cand.filter(id => id !== OL.uid);
  if (v.voters.includes(OL.uid) && !aVote && choix.length) {
    const sel = choix.includes(OL.sel) ? OL.sel : null;
    return `<section class="screen">
      ${retour}
      <p class="eyebrow">Vote secret · Tour ${pub.round}${v.tie ? ` · Revote ${v.tie}` : ''}</p>
      <h1 class="title sm">Qui élimines&#8209;tu ?</h1>
      <div class="vote-list">${choix.map(id => `<button class="vote-btn" data-act="ol-sel" data-id="${esc(id)}" ${pressed(sel === id)}><span>${esc(nomDe(pub, id))}${hIndices(pub.indices, id)}</span><span class="x"></span></button>`).join('')}</div>
    </section>
    ${actions(`<button class="btn btn-primary" data-act="ol-voter" ${sel ? '' : 'disabled'}>${sel ? 'Voter contre ' + esc(nomDe(pub, sel)) : 'Choisis un joueur'}</button>`)}`;
  }
  const faits = aVote && !v.fait.includes(OL.uid) ? [...v.fait, OL.uid] : v.fait;
  return `<section class="screen">
    ${retour}
    <p class="eyebrow">Vote secret · Tour ${pub.round}</p>
    <h1 class="title sm">${faits.length}/${v.voters.length} ont voté</h1>
    ${hEtat(pub, v.voters, faits, 'A voté', 'Réfléchit')}
    ${hDiscussion(pub)}
  </section>${hote ? actions(`<button class="btn btn-ghost" data-act="ol-clore" ${v.fait.length ? '' : 'disabled'}>Clore le vote maintenant</button>`) : ''}`;
}
function voElim(pub, priv, hote) {
  const e = pub.elim, p = joueurDe(pub, e.id);
  return `<section class="screen center">${hVerdict(e, p, pub.round)}</section>${hote ? hApresElim(e, p) : ''}`;
}
function voMW(pub, priv, hote) {
  const m = pub.mw, moi = m.id === OL.uid, nom = esc(nomDe(pub, m.id)), haut = 'Dernière chance · Mr. White';
  const arbitre = actions('<button class="btn btn-ghost" data-act="after-elim">Raté</button><button class="btn btn-primary" data-act="mw-found">Il a trouvé</button>');
  if (m.stage === 'miss') return attente(haut, 'Raté', `<p class="lede">${nom} a répondu « ${esc(m.guess)} ».</p>${hote ? '<button class="link center" data-act="mw-found">Le groupe accepte cette réponse</button>' : ''}`,
    hote ? actions('<button class="btn btn-primary" data-act="after-elim">Continuer</button>') : '');
  if (moi && m.stage === 'ask') return `<section class="screen">
      <p class="eyebrow">${haut}</p>
      <h1 class="title sm">Quel est le mot des Civils ?</h1>
      <form class="mw-form" data-form="mw" autocomplete="off">
        <label class="sr" for="guess">Ta réponse</label>
        <input class="field" id="guess" name="guess" maxlength="40" placeholder="Ta réponse" autocapitalize="none" enterkeyhint="done">
        <button class="btn btn-primary">Valider ma réponse</button>
      </form>
      <p class="hint">Accents et petites fautes de frappe sont tolérés.</p>
      ${hote ? '<button class="link" data-act="mw-oral">Répondre à voix haute plutôt</button>' : ''}
    </section>`;
  return attente(haut, `${nom} cherche le mot des Civils`, `<p class="lede">${hote ? "S'il répond à voix haute, note ici le résultat." : 'Ne lui donnez aucun indice.'}</p>`, hote ? arbitre : '');
}
function voFin(pub, priv, hote) {
  const f = pub.fin;
  return `<section class="screen">
    ${hFin({ kind: f.kind, qui: f.qui, jeu: pub.jeu, mission: pub.mission, history: f.history, players: pub.players, pts: f.pts })}
    ${Tavlo.actif ? Tavlo.finMission(pub) : `    <div class="tools ${hote ? '' : 'un'}">
      <button class="tool" data-act="view" data-v="scores">${I.trophy}<span>Scores</span></button>
      ${hote ? `<button class="tool" data-act="to-joueurs">${I.users}<span>Salon</span></button>
      <button class="tool" data-act="to-reglages">${I.refresh}<span>Réglages</span></button>` : ''}
    </div>
    ${hDiscussion(pub)}
    ${hote ? '' : sortie(false)}
  </section>
  ${actions(hote ? `<button class="btn btn-primary" data-act="start" ${S.players.length < MINJ ? 'disabled' : ''}>Rejouer</button>` : '<button class="btn" disabled>En attente de l\'hôte</button>')}`}`;
}
function sigEnLigne() {
  const pub = enLigne() ? makePub() : OL.pub || {}, v = pub.vote || {}, g = S.game;
  return ['ol', OL.role, Tavlo.regl, enLigne() ? S.screen : '', enLigne() && g ? g.sub : '', pub.phase, pub.mission, pub.round, pub.tour === OL.uid, OL.sub, pub.dist && pub.dist.id, OL.ouvert, OL.envoi.vu, v.id, v.stage, v.tie, OL.envoi.vote && OL.envoi.vote.id, pub.mw && pub.mw.stage].join('/');
}

/* ───────── Actions ───────── */
Object.assign(A, {
  'ol-creer'() { creerPartie(); },
  'ol-reprendre'() { const s = lireJson(KEY_OL); if (s) reprendre(s); },
  'ol-retour'() { OL.sub = null; render(); },
  'ol-ouvrir'() { OL.ouvert = (enLigne() ? S.game : OL.pub).dist.id; render(); },
  'ol-vu'() { envoyer({ vu: (enLigne() ? S.game : OL.pub).dist.id }); },
  'ol-commencer'() { endDist(); render(); },
  'ol-sel'(d) { OL.sel = d.id; render(); },
  'ol-voter'() { const v = (enLigne() ? S.game : OL.pub).vote, t = OL.sel; OL.sel = null; if (t) envoyer({ vote: { id: v.id, t } }); },
  'ol-clore'() { clore(); render(); },
  'ol-entrer'(d) {
    const g = G(), p = S.attente.find(x => x.id === d.id);
    if (!p) return;
    S.attente = S.attente.filter(x => x.id !== d.id);
    ajouterCivil(g, p); render(); toast(`${p.name} rejoint les Civils.`);
  },
  'ol-renvoyer'(d) {
    const p = S.players.find(x => x.id === d.id);
    if (p) ask({ title: `Retirer ${esc(p.name)} ?`, text: 'Il pourra revenir avec le code.', ok: 'Retirer', danger: true, onOk: () => { S.players = S.players.filter(x => x.id !== p.id); renvoyer(p.id); render(); } });
  },
  'ol-quitter'() {
    const dedans = OL.pub && OL.pub.phase !== 'salon' && OL.pub.phase !== 'fin' && OL.pub.players.some(p => p.id === OL.uid && p.alive);
    ask({ title: 'Quitter la partie ?', text: dedans ? 'La mission continue sans toi.' : 'Tu pourras revenir avec le code.', ok: 'Quitter', danger: true, onOk: () => { Net.quitter(OL.code).catch(() => {}); sortirEnLigne(); } });
  },
  'ol-fermer'() {
    ask({ title: 'Fermer la partie ?', text: 'Tout le monde sort du salon et les scores de la soirée sont effacés.', ok: 'Fermer', danger: true, onOk: () => { Net.fermer(OL.code).catch(() => {}); sortirEnLigne('Partie fermée.'); } });
  },
  async 'ol-partager'() {
    const url = lienPartie(), text = `Rejoins ma partie d'Infiltrés avec le code ${OL.code}`;
    try { if (navigator.share) { await navigator.share({ title: 'Infiltrés', text, url }); return; } } catch (e) { if (e && e.name === 'AbortError') return; }
    try { await navigator.clipboard.writeText(url); toast('Lien copié.'); } catch (e) { toast('Donne le code ' + OL.code + ' à tes amis.'); }
  }
});
function renvoyer(id) { Net.retirer(OL.code, id).catch(() => toast('Retrait non envoyé. Vérifie ta connexion.')); }
F['ol-rejoindre'] = () => { rejoindrePartie(); };
window.addEventListener('hashchange', () => { if (!OL.role && codeDuLien() && enLigneDispo()) { S.screen = 'enligne'; lastHtml = ''; render(); } });

/* ───────── Démarrage ───────── */
vues = loadVues();
S = hydrate(loadLocal());
sanitize();
fixRoles();
if (Tavlo.actif) { S = defaultState(); render(); Tavlo.demarrer(); } else {
  const sess = lireJson(KEY_OL), lien = codeDuLien();
  if (S.screen === 'enligne' || (S.screen === 'partie' && !S.game)) S.screen = 'accueil';
  if (lien && enLigneDispo()) S.screen = 'enligne';
  render();
  if (sess && enLigneDispo() && (!lien || lien === sess.code)) reprendre(sess);
}
