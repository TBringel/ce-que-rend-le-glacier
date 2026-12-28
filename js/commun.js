// État partagé entre l'écran et la régie, liaison, chiffrement.
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const h = t => String(t ?? '').replace(/« /g, '«\u00a0').replace(/ ([»?!:;€])/g, '\u00a0$1').replace(/(\d) h (\d)/g, '$1\u00a0h\u00a0$2').replace(/(\d) h\b/g, '$1\u00a0h').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const lire = (c, d) => { try { return JSON.parse(localStorage.getItem(c)) ?? d; } catch { return d; } };
const ecrire = (c, v) => { try { localStorage.setItem(c, JSON.stringify(v)); } catch { /* stockage bloqué */ } };
const CLE = 'glacier-etat';
const NEUF = () => ({ cree: 0, rev: 0, etape: 0, chrono: { cumul: 0, depuis: 0 }, duree: 0, cellules: 0, corse: true, vues: [], lecture: null, maint: false, panne: null, profil: -1, film: 0, pieces: [], zoom: null, prives: [], fin: '', epi: -1, scores: null, noms: {}, message: null, reste: false, acteMax: 0 });
let etat = { ...NEUF(), ...lire(CLE, {}) };
const ecoule = c => c.cumul + (c.depuis ? Date.now() - c.depuis : 0);
const basculer = c => { c.cumul = ecoule(c); c.depuis = c.depuis ? 0 : Date.now(); };
const mmss = ms => { const s = Math.round(Math.abs(ms) / 1000); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };

const Sync = {
  ecouteurs: [], fenetres: new Set(), pairs: new Set(),
  canal: typeof BroadcastChannel === 'function' ? new BroadcastChannel('glacier') : null,
  message() { return { glacier: 1, t: Date.now(), etat }; },
  diffuser() {
    const m = this.message();
    try { this.canal?.postMessage(m); } catch { /* indisponible */ }
    for (const f of this.fenetres) { try { f.closed ? this.fenetres.delete(f) : f.postMessage(m, '*'); } catch { this.fenetres.delete(f); } }
    for (const c of this.pairs) if (c.open) c.send(m);
  },
  prevenir() { ecrire(CLE, etat); this.ecouteurs.forEach(f => f()); },
  recevoir(m) {
    if (!m || m.glacier !== 1) return;
    if (m.bonjour) return this.diffuser();
    const n = m.etat; if (!n || typeof n.rev !== 'number') return;
    if (n.cree < etat.cree || (n.cree === etat.cree && n.rev <= etat.rev)) return;
    if (n.chrono?.depuis) n.chrono.depuis += Date.now() - m.t;
    etat = { ...NEUF(), ...n }; this.prevenir(); this.diffuser();
  },
  maj(f) { f(etat); if (!etat.cree) etat.cree = Date.now(); etat.rev++; this.prevenir(); this.diffuser(); },
  ouvrir(f) { this.fenetres.add(f); try { f.postMessage({ glacier: 1, bonjour: 1 }, '*'); } catch { /* fermée */ } },
  brancher(c) { c.on('open', () => { this.pairs.add(c); c.send(this.message()); }); c.on('data', m => this.recevoir(m)); const fin = () => this.pairs.delete(c); c.on('close', fin); c.on('error', fin); },
};
if (Sync.canal) Sync.canal.onmessage = e => Sync.recevoir(e.data);
addEventListener('message', e => { if (e.data?.glacier === 1 && (e.source === window.opener || Sync.fenetres.has(e.source))) Sync.recevoir(e.data); });

// Le coffre contient tout le jeu, chiffré. Il s'ouvre avec le mot de passe du MJ.
const net = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim().replace(/[\s_-]+/g, '-');
async function ouvrirCoffre(mdp) {
  const b = s => Uint8Array.from(atob(s), c => c.charCodeAt(0)), C = crypto.subtle;
  const base = await C.importKey('raw', new TextEncoder().encode(net(mdp)), 'PBKDF2', false, ['deriveKey']);
  const cle = await C.deriveKey({ name: 'PBKDF2', hash: 'SHA-256', salt: b(COFFRE.sel), iterations: COFFRE.tours }, base, { name: 'AES-GCM', length: 256 }, false, ['decrypt']);
  return JSON.parse(new TextDecoder().decode(await C.decrypt({ name: 'AES-GCM', iv: b(COFFRE.iv) }, cle, b(COFFRE.texte))));
}
async function veille() { try { if (document.visibilityState === 'visible') await navigator.wakeLock?.request('screen'); } catch { /* non pris en charge */ } }
document.addEventListener('visibilitychange', veille);
const ID_PAIR = c => 'combe-noire-2840-' + c.toLowerCase();
