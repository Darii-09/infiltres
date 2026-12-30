/* ═════════ Dans Tavlo ═════════
   Tavlo ouvre ce jeu dans un cadre, à l'adresse « ?tavlo ». C'est lui qui connaît les joueurs, le chef et les
   réglages : ici, plus de prénom à taper, de code à recopier ni de salon à remplir. Même langage que le Loup-Garou.
   Tavlo → jeu  { type: 'tavlo', nom, chef, chefNom, hote, hoteNom, lancer, code, mode, options, joueurs }, puis 'tavlo-fin' quand le chef arrête tout
                hote : cet appareil fait tourner la partie. lancer : numéro du dernier « Commencer » touché au salon.
   jeu → Tavlo  'tavlo-pret', 'tavlo-code' (la partie est ouverte), 'tavlo-reglages' (changés en jeu),
                'tavlo-partie' (une mission commence)
   Hors de Tavlo, rien de tout ça ne sert. */
const ORIGINES_TAVLO = /^(https:\/\/([a-z0-9-]+\.)*jouonsca\.workers\.dev|http:\/\/(localhost|127\.0\.0\.1)(:\d+)?)$/;
const ATTENTE_MAX = 15000; // au-delà, on part sans ceux qui n'arrivent pas
const Tavlo = {
  actif: DANS_TAVLO, ici: null, origine: '', attend: 0, blocage: '', recu: '', local: 0, enCours: false, minuterie: null, regl: false, main: null, essais: 0, erreur: '',

  demarrer() {
    addEventListener('message', e => {
      if (e.source !== window.parent || !ORIGINES_TAVLO.test(e.origin) || !e.data) return;
      if (e.data.type === 'tavlo-fin') { this.ici = null; if (enLigne()) this.fermer(); return; } // arrêtée au salon : on efface la partie du serveur
      if (e.data.type !== 'tavlo') return;
      this.origine = e.origin; this.ici = e.data;
      this.regler(); this.suivre(); render();
    });
    const bonjour = () => { if (this.ici) return; try { window.parent.postMessage({ type: 'tavlo-pret', v: 1 }, '*'); } catch (e) {} setTimeout(bonjour, 1500); }; // « * » : ce message ne contient rien
    bonjour(); setInterval(() => this.suivre(), 4000); // réessaie tout seul après une coupure
  },
  dire(o) { if (this.origine) window.parent.postMessage(o, this.origine); },
  nom() { return String((this.ici && this.ici.nom) || '').replace(/\s+/g, ' ').trim().slice(0, 16) || 'Agent'; },
  chef() { return !!(this.ici && (this.ici.chef || (enLigne() && !this.ici.chefNom))); },
  nomChef() { return (this.ici && (this.ici.chefNom || this.ici.hoteNom)) || "l'hôte"; },

  /* ───────── Être au bon endroit : ouvrir la partie ou la rejoindre ───────── */
  async suivre() {
    if (!this.ici || this.enCours) return;
    this.enCours = true;
    try { await this.pas(this.ici); this.erreur = ''; } catch (e) { this.erreur = msgErreur(e); render(); }
    this.enCours = false;
  },
  async pas(d) {
    if (enLigne() && !d.hote) {
      if (d.chef) return this.dire({ type: 'tavlo-code', code: OL.code });        // on vient de prendre la main
      if (!d.code || d.code === OL.code) return;
      this.fermer();                                                              // la partie a repris chez le nouveau chef
    }
    if (OL.role && !this.main && !d.hote && (!d.code || OL.code === d.code)) return;
    await chargerNet();
    const moi = await Net.connecter(CFG), nom = this.nom(), sess = !OL.role && lireJson(KEY_OL);
    if (this.main && d.chef) return this.prendre(d, nom, moi);
    if (d.hote) {
      const base = sess && sess.role === 'hote' && loadLocal(KEY_HOTE);
      if (base && base.code === sess.code && (d.code === sess.code || (!d.code && base.lance === d.lancer)) && (await Net.lire(sess.code)).hote === moi) {
        S = hydrate(base); sanitize(); entrer('hote', sess.code, nom, moi);
      }
      if (enLigne() && !d.code && S.lance && d.lancer > S.lance) this.fermer();    // arrêtée puis relancée : autre partie
      const garde = OL.role === 'invite' ? this.heritage() : {};                   // l'ancien appareil a lâché : les scores de la soirée continuent ici
      if (OL.role === 'invite') this.partirDIci();
      if (!enLigne()) await this.ouvrir(nom, moi, 0, garde);
      if (d.code !== OL.code) this.dire({ type: 'tavlo-code', code: OL.code });
      if (d.lancer > (S.lance || 0)) { S.lance = d.lancer; this.rassembler(); }
      return;
    }
    if (!d.code || (OL.role && OL.code === d.code)) return;
    if (OL.role) this.partirDIci();
    const info = await Net.lire(d.code);
    if (!info.hote || info.hote === moi) return;                                  // pas encore ouverte : on réessaie dans un instant
    if (!info.joueurs[moi]) {
      const double = Object.values(info.joueurs).some(j => norm(j.nom) === norm(nom) && j.en !== false);
      if (double && ++this.essais < 3) return;                                    // mon ancienne page n'est pas encore partie
      await Net.rejoindre(d.code, nom);
    }
    this.essais = 0; entrer('invite', d.code, nom, moi);
  },
  async ouvrir(nom, moi, lance, garde) {
    const code = await Net.creer(nom, JSON.stringify({ v: 2, phase: 'salon', roster: [{ id: moi, name: nom }] }));
    S = Object.assign(defaultState(), { settings: Object.assign(defaultSettings(), { vote: 'secret' }), players: [{ id: moi, name: nom }], screen: 'salon', code, lance }, garde || {});
    this.regler(true); entrer('hote', code, nom, moi);
  },
  heritage() {
    const pub = OL.pub || {}, scores = {};
    (pub.scores || []).forEach(r => { scores[norm(r.name) || r.name] = { name: r.name, pts: r.pts, wins: r.wins, games: r.games }; });
    return { scores, missions: pub.missions || 0 };
  },
  partirDIci() { const c = OL.code; sortirEnLigne(); Net.quitter(c).catch(() => {}); },
  fermer() { const c = OL.code; this.attend = 0; this.regl = false; clearInterval(this.minuterie); sortirEnLigne(); Net.fermer(c).catch(() => {}); },
  /* Le chef de Tavlo a changé : entre deux missions, son appareil reprend la partie avec les scores. Pendant une mission, rien ne bouge. */
  async prendre(d, nom, moi) {
    const quoi = this.main, garde = this.heritage();
    this.main = null;
    if (OL.role) this.partirDIci();
    await this.ouvrir(nom, moi, d.lancer, garde);
    this.dire({ type: 'tavlo-code', code: OL.code });
    if (quoi === 'jouer') this.rassembler(); else { this.regl = true; render(); }
  },

  /* ───────── Lancer : on attend que tout le monde soit là, puis la mission commence ───────── */
  attendus() { return ((this.ici && this.ici.joueurs) || []).filter(n => norm(n) !== norm(this.nom())); },
  present(n) { return S.players.some(p => norm(p.name) === norm(n) && joueurConnecte(p.id)); },
  combien() { return Math.max(S.players.length + S.attente.length, this.attendus().length + 1); },
  rassembler() {
    clearInterval(this.minuterie); this.attend = Date.now(); this.blocage = ''; this.regl = false; modal = null;
    while (S.attente.length && S.players.length < MAXJ) S.players.push(S.attente.shift());
    S.game = null; S.screen = 'salon'; S.view = null; render();
    this.minuterie = setInterval(() => this.verifier(), 300); this.verifier();
  },
  verifier() {
    if (!enLigne() || !this.attend) return clearInterval(this.minuterie);
    if (this.attendus().every(n => this.present(n)) || Date.now() - this.attend > ATTENTE_MAX) this.partir(); else render();
  },
  partir() {
    clearInterval(this.minuterie); this.attend = 0;
    S.players.filter(p => !joueurConnecte(p.id)).forEach(p => { delete OL.joueurs[p.id]; Net.retirer(OL.code, p.id).catch(() => {}); }); // s'ils reviennent, ils jouent la mission suivante
    S.players = S.players.filter(p => joueurConnecte(p.id));
    if (!S.assis) { const L = ((this.ici || {}).joueurs || []).map(norm), place = p => { const i = L.indexOf(norm(p.name)); return i < 0 ? 99 : i; }; S.players.sort((a, b) => place(a) - place(b)); S.assis = 1; } // l'ordre du salon
    this.blocage = S.players.length < MINJ ? `Il manque ${plural(MINJ - S.players.length, 'joueur', 'joueurs')} : il faut être au moins ${MINJ}.` : '';
    if (this.blocage) return render();
    startGame();
  },

  /* ───────── Les réglages : les mêmes au salon et dans le jeu ───────── */
  regler(force) {
    const d = this.ici, o = d && d.options;
    if (!o || typeof o !== 'object' || !(force || enLigne())) return;
    const t = JSON.stringify([d.mode, o]);
    if (!force && t === this.recu) return;
    if (!force && Date.now() - this.local < 1200) { clearTimeout(this.plusTard); this.plusTard = setTimeout(() => this.regler(), 1300); return; } // on vient d'y toucher ici
    this.recu = t;
    const st = S.settings, un = (v, L, x) => L.includes(v) ? v : x, nb = (v, min) => Math.max(min, Math.min(9, parseInt(v, 10) || 0));
    st.jeu = d.mode === 'espion' ? 'espion' : 'mots';
    st.mode = un(o.suite, ['normal', 'changeants'], 'normal'); st.vote = un(o.vote, ['oral', 'secret'], 'secret'); st.ecrit = un(o.ecrit, ['oui', 'non'], 'oui');
    st.chrono = un(o.chrono, [0, 60, 120, 180, 300], 120); st.chronoE = un(o.chronoE, [0, 300, 480, 600], 480); st.diff = un(o.diff, ['mix', 'facile', 'difficile'], 'mix');
    st.mwOn = o.mw !== false; st.auto = o.u === 'auto' || o.u === undefined; if (!st.auto) { st.nbU = nb(o.u, st.mwOn ? 0 : 1); st.nbMW = nb(o.w, 1); }
    st.autoE = o.e === 'auto' || o.e === undefined; if (!st.autoE) st.nbE = nb(o.e, 1);
    const c = Array.isArray(o.cats) ? CATS.map((_, i) => i).filter(i => o.cats.includes(CATS[i])) : [];
    st.cats = c.length === CATS.length ? [] : c;
    fixRoles();
  },
  options() {
    const st = S.settings;
    return { suite: st.mode, vote: st.vote, ecrit: st.ecrit, chrono: st.chrono, chronoE: st.chronoE, diff: st.diff, mw: !!st.mwOn, u: st.auto ? 'auto' : String(st.nbU), w: String(Math.max(1, st.nbMW)), e: st.autoE ? 'auto' : String(st.nbE), cats: CATS.filter((_, i) => !st.cats.length || st.cats.includes(i)) };
  },
  // Appelé après chaque réglage changé dans le jeu : le salon de Tavlo suit
  partager() {
    if (!this.actif || !enLigne()) return;
    this.local = Date.now(); clearTimeout(this.envoi);
    this.envoi = setTimeout(() => { if (enLigne()) this.dire({ type: 'tavlo-reglages', mode: S.settings.jeu, options: this.options() }); }, 250);
  },

  /* ───────── Écrans ───────── */
  vueAttente() {
    const d = this.ici;
    return topbar() + attente('Infiltrés', !d || d.hote || this.main ? 'La mission se prépare…' : `${esc(this.nomChef())} prépare la mission…`, this.erreur ? `<p class="lede">${this.erreur} On réessaie tout seul.</p>` : '');
  },
  // Entre deux missions : qui est là, puis « Rejouer » et « Réglages » pour le chef
  vueSalon(pub, hote) {
    const ids = pub.roster.map(p => p.id), L = hote ? this.attendus() : [], la = L.filter(n => this.present(n)).length;
    const [t, s] = hote ? (this.attend ? ['On se réunit', L.length ? `${la} sur ${L.length} ${la > 1 ? 'sont là' : 'est là'}. La mission commence toute seule.` : 'La mission commence.'] : this.blocage ? ['Pas encore prêt', this.blocage] : ['Mission arrêtée', 'Relance quand tu veux, tout le monde est encore là.'])
      : pub.arret ? ['Mission arrêtée', `En attente de ${esc(this.nomChef())}.`] : ['On se réunit', 'La mission commence dans un instant.'];
    return `<section class="screen">
      <p class="eyebrow">${plural(ids.length, 'agent', 'agents')}</p>
      <h1 class="title sm">${t}</h1>
      <p class="lede">${s}</p>
      <ol class="circle">${pub.roster.map((p, i) => `<li class="crow"><span class="pnum">${pad2(i + 1)}</span><span class="pname">${esc(p.name)}</span><span class="tag ${joueurConnecte(p.id) ? 'first' : 'wait'}">${joueurConnecte(p.id) ? 'Là' : 'Hors ligne'}</span></li>`).join('')}</ol>
      ${hDiscussion(pub)}
    </section>${hote && this.attend ? actions('<button class="btn btn-ghost" data-act="tavlo-sans-attendre">Commencer sans attendre</button>') : this.chef() && (hote || pub.arret) ? this.basChef() : ''}`;
  },
  basChef: () => actions(`<button class="btn btn-ghost" data-act="tavlo-reglages">Réglages</button><button class="btn btn-primary" data-act="tavlo-rejouer">Rejouer</button>`),
  finMission(pub) {
    return `<div class="tools un"><button class="tool" data-act="view" data-v="scores">${I.trophy}<span>Scores</span></button></div>${hDiscussion(pub)}</section>${this.chef() ? this.basChef() : actions(`<button class="btn" disabled>En attente de ${esc(this.nomChef())}</button>`)}`;
  }
};
Object.assign(A, {
  'tavlo-reglages'() { if (!enLigne()) { Tavlo.main = 'regler'; return Tavlo.suivre(); } Tavlo.regl = true; render(); },
  'tavlo-fermer'() { Tavlo.regl = false; render(); },
  'tavlo-rejouer'() { if (!enLigne()) { Tavlo.main = 'jouer'; return Tavlo.suivre(); } Tavlo.rassembler(); },
  'tavlo-sans-attendre'() { if (enLigne() && Tavlo.attend) Tavlo.partir(); }
});
if (Tavlo.actif) ['set', 'step', 'toggle-mw', 'auto', 'cat-all', 'cat'].forEach(nom => { const base = A[nom]; A[nom] = d => { base(d); Tavlo.partager(); }; });
