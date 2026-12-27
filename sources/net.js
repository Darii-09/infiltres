// Liaison avec Firebase. Le reste du site ne connaît que ces fonctions (window.Net).
import { initializeApp } from 'firebase/app';
import { initializeAuth, indexedDBLocalPersistence, browserLocalPersistence, inMemoryPersistence, signInAnonymously, connectAuthEmulator } from 'firebase/auth';
import { getDatabase, connectDatabaseEmulator, ref, get, set, push, query, limitToLast, update, remove, onValue, onDisconnect, serverTimestamp } from 'firebase/database';
import qrcode from 'qrcode-generator';

const LETTRES = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
const PERIME = 12 * 3600 * 1000;
let auth = null, db = null, uid = null, offset = 0;

const p = (code, suite) => ref(db, 'parties/' + code + (suite ? '/' + suite : ''));
const delai = (promesse, ms = 12000) => Promise.race([promesse, new Promise((_, non) => setTimeout(() => non({ code: 'delai' }), ms))]);
const nouveauCode = () => { const t = crypto.getRandomValues(new Uint32Array(4)); return [...t].map(x => LETTRES[x % LETTRES.length]).join(''); };

export async function connecter(cfg) {
  if (!auth) {
    const app = initializeApp(cfg);
    auth = initializeAuth(app, { persistence: [indexedDBLocalPersistence, browserLocalPersistence, inMemoryPersistence] });
    db = getDatabase(app);
    if (cfg.essai) {                                   // serveur de test local seulement
      connectAuthEmulator(auth, cfg.essai.auth, { disableWarnings: true });
      connectDatabaseEmulator(db, cfg.essai.hote, cfg.essai.port);
    }
  }
  await delai(auth.authStateReady());
  if (!auth.currentUser) await delai(signInAnonymously(auth));
  uid = auth.currentUser.uid;
  return uid;
}

export async function creer(nom, pub) {
  for (let i = 0; i < 6; i++) {
    const code = nouveauCode();
    const vu = await delai(get(p(code, 'hote')));
    if (vu.exists() && i < 5) continue;                 // code déjà pris : on en tire un autre
    try {
      await delai(set(p(code), { hote: uid, cree: serverTimestamp(), pub, joueurs: { [uid]: { nom, en: true, t: serverTimestamp() } } }));
      return code;
    } catch (e) { if (i === 5) throw e; }
  }
  throw { code: 'code' };
}

export async function lire(code) {
  const [h, j] = await delai(Promise.all([get(p(code, 'hote')), get(p(code, 'joueurs'))]));
  return { hote: h.val(), joueurs: j.val() || {} };
}
export const rejoindre = (code, nom) => delai(set(p(code, 'joueurs/' + uid), { nom, en: true, t: serverTimestamp() }));

export function ecouter(code, hote, cb) {
  const stop = [];
  const suivre = (r, fn) => stop.push(onValue(r, s => fn(s.val()), e => cb.erreur && cb.erreur(e)));
  suivre(ref(db, '.info/serverTimeOffset'), v => { offset = v || 0; });
  suivre(ref(db, '.info/connected'), async on => {
    cb.etat(!!on);
    if (!on) return;
    const en = p(code, 'joueurs/' + uid + '/en');
    try { await onDisconnect(en).set(false); await set(en, true); } catch (e) { /* retiré de la partie entre-temps */ }
  });
  suivre(p(code, 'hote'), v => { if (v === null) cb.fermee(); else cb.hote(v); });
  suivre(p(code, 'joueurs'), v => cb.joueurs(v || {}));
  suivre(query(p(code, 'chat'), limitToLast(150)), v => cb.chat(v || {}));
  if (hote) suivre(p(code, 'envois'), v => cb.envois(v || {}));
  else {
    suivre(p(code, 'pub'), v => cb.pub(v));
    suivre(p(code, 'priv/' + uid), v => cb.priv(v));
  }
  return () => stop.forEach(f => f());
}

export const publier = (code, maj) => update(p(code), maj);
export const rafraichir = code => set(p(code, 'cree'), serverTimestamp());
export const envoyer = (code, texte) => set(p(code, 'envois/' + uid), texte);
export const message = (code, m, k) => push(p(code, 'chat'), { u: uid, m, k, t: serverTimestamp() });
export const viderChat = code => remove(p(code, 'chat'));
export const retirer = (code, id) => update(p(code), { ['joueurs/' + id]: null, ['priv/' + id]: null, ['envois/' + id]: null });
export async function quitter(code) {
  await onDisconnect(p(code, 'joueurs/' + uid + '/en')).cancel();
  await remove(p(code, 'envois/' + uid));
  await remove(p(code, 'joueurs/' + uid));
}
export async function fermer(code) {
  await onDisconnect(p(code, 'joueurs/' + uid + '/en')).cancel();
  await remove(p(code));
}
export const decalage = () => offset;

export function qr(texte) {
  const q = qrcode(0, 'M'); q.addData(texte); q.make();
  const n = q.getModuleCount(); let d = '';
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (q.isDark(y, x)) d += `M${x + 3} ${y + 3}h1v1h-1z`;
  return `<svg viewBox="0 0 ${n + 6} ${n + 6}" role="img" aria-label="QR code de la partie" shape-rendering="crispEdges"><rect width="100%" height="100%" fill="#fff"/><path d="${d}" fill="#000"/></svg>`;
}
