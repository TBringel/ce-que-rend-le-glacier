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
    Relais.envoyer(m);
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

// Relais par internet, pour les réseaux qui refusent la liaison directe (4G, 5G, wifi d'invités).
// Les messages passent par des serveurs MQTT publics, chiffrés avec une clé tirée du mot de passe du MJ.
const Relais = {
  serveurs: window.GLACIER_RELAIS || ['wss://broker.emqx.io:8084/mqtt', 'wss://broker.hivemq.com:8884/mqtt', 'wss://test.mosquitto.org:8081/mqtt', 'wss://mqtt.eclipseprojects.io:443/mqtt'],
  moi: crypto.getRandomValues(new Uint32Array(2)).join('-'), cle: null, code: '', sujet: null, lignes: [], vu: 0, ecouteur: null, file: Promise.resolve(),
  actif() { return Date.now() - this.vu < 25000; },
  // Cinquième chemin : le serveur d'annuaire de PeerJS, que les deux appareils joignent déjà pour se trouver.
  annuaire: null, voisins: new Map(),
  annuaireOuvert() { const p = this.annuaire; return !!(p && p.open && !p.disconnected && !p.destroyed); },
  parAnnuaire(pair, cible) {
    this.annuaire = pair; this.voisins.clear(); if (cible) this.voisins.set(cible, Infinity);
    pair.on('open', () => { if (this.annuaire !== pair) return; this.envoyer({ glacier: 1, bonjour: 1 }); this.battre(); this.ecouteur?.(); });
    pair.socket?.on('message', m => { const t = m?.payload?.relais; if (typeof t !== 'string' || !m.src) return; let o; try { o = Uint8Array.from(atob(t), c => c.charCodeAt(0)); } catch { return; } this.lire(o, m.src); });
  },
  ouvertes() { return this.lignes.filter(l => l.pret).length + (this.annuaireOuvert() ? 1 : 0); },
  bilan() { return `${this.ouvertes()} serveur${this.ouvertes() > 1 ? 's' : ''} joint${this.ouvertes() > 1 ? 's' : ''} sur ${this.serveurs.length + 1}, version 4`; },
  armer(cle) { this.cle = cle; this.demarrer(); },
  suivre(code, f) { if (f) this.ecouteur = f; if (code === this.code) return; this.code = code; this.vu = 0; this.lignes.forEach(l => { l.fin = true; clearTimeout(l.reprise); l.ws?.close(); }); this.lignes = []; this.demarrer(); },
  async demarrer() {
    const code = this.code; if (!this.cle || !code || this.lignes.length) return;
    const e = new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode('combe-noire-' + code.toLowerCase())));
    if (code !== this.code || this.lignes.length) return;
    this.sujet = 'combe-noire/' + [...e.slice(0, 16)].map(v => v.toString(16).padStart(2, '0')).join('');
    this.lignes = this.serveurs.map(url => ({ url, attente: 1500 })); this.lignes.forEach(l => this.ligne(l));
  },
  // Client MQTT 3.1.1 réduit au nécessaire : connexion, abonnement, publication sans accusé, battement.
  paquet(type, ...bouts) {
    const n = bouts.reduce((a, b) => a + b.length, 0), t = [type]; let r = n; do { let o = r % 128; r = r >> 7; if (r) o |= 128; t.push(o); } while (r);
    const p = new Uint8Array(t.length + n); p.set(t); let i = t.length; for (const b of bouts) { p.set(b, i); i += b.length; } return p;
  },
  texte(t) { const b = new TextEncoder().encode(t); return [b.length >> 8, b.length & 255, ...b]; },
  ligne(l) {
    if (l.fin) return; clearTimeout(l.reprise); let tampon = new Uint8Array(0), ws, ping;
    const reprendre = () => { clearInterval(ping); if (l.ws !== ws) return; l.ws = null; l.pret = false; this.ecouteur?.(); if (!l.fin) { l.reprise = setTimeout(() => this.ligne(l), l.attente); l.attente = Math.min(l.attente * 1.7, 20000); } };
    try { ws = l.ws = new WebSocket(l.url, 'mqtt'); } catch { l.ws = ws = undefined; l.reprise = setTimeout(() => this.ligne(l), 20000); return; }
    ws.binaryType = 'arraybuffer'; l.signe = Date.now(); const garde = setTimeout(() => { if (!l.pret && l.ws === ws) { ws.close(); reprendre(); } }, 10000);
    ws.onopen = () => ws.send(this.paquet(0x10, this.texte('MQTT'), [4, 2, 0, 40], this.texte('cn' + Math.random().toString(36).slice(2, 14))));
    ws.onclose = () => { clearTimeout(garde); reprendre(); };
    ws.onmessage = e => {
      l.signe = Date.now(); const a = new Uint8Array(e.data), t = new Uint8Array(tampon.length + a.length); t.set(tampon); t.set(a, tampon.length); tampon = t;
      for (;;) {
        let i = 1, n = 0, d = 0, o; do { if (i >= tampon.length) return; o = tampon[i++]; n += (o & 127) << d; d += 7; } while (o & 128 && d < 28);
        if (tampon.length < i + n) return; const type = tampon[0] >> 4, qos = tampon[0] & 6, corps = tampon.slice(i, i + n); tampon = tampon.slice(i + n);
        if (type === 2) { if (corps[1]) { ws.close(); return; } ws.send(this.paquet(0x82, [0, 1], this.texte(this.sujet), [0])); }
        else if (type === 9) { if (corps[2] === 128) { ws.close(); return; } l.pret = true; l.attente = 1500; clearTimeout(garde); this.ecouteur?.(); this.envoyer({ glacier: 1, bonjour: 1 }); this.battre();
          ping = setInterval(() => { if (Date.now() - l.signe > 45000) { ws.close(); reprendre(); } else if (ws.readyState === 1) ws.send(this.paquet(0xC0)); }, 15000); }
        else if (type === 3) { const k = 2 + (corps[0] << 8 | corps[1]) + (qos ? 2 : 0); this.lire(corps.slice(k)); }
      }
    };
  },
  envoyer(m) {
    if (!this.cle || !this.ouvertes()) return; const clair = new TextEncoder().encode(JSON.stringify({ ...m, de: this.moi })), cle = this.cle, sujet = this.sujet;
    this.file = this.file.then(async () => {
      const iv = crypto.getRandomValues(new Uint8Array(12)), c = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, cle, clair)), p = this.paquet(0x30, this.texte(sujet), iv, c);
      if (sujet !== this.sujet) return;
      if (this.annuaireOuvert()) { const t = btoa(Array.from(new Uint8Array([...iv, ...c]), v => String.fromCharCode(v)).join('')); for (const [dst, vu] of this.voisins) if (Date.now() - vu > 60000) this.voisins.delete(dst); else this.annuaire.socket.send({ type: 'CANDIDATE', dst, payload: { relais: t } }); }
      for (const l of this.lignes) if (l.pret && l.ws?.readyState === 1) l.ws.send(p);
    }).catch(() => {});
  },
  async lire(p, src) {
    let m; try { m = JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: p.slice(0, 12) }, this.cle, p.slice(12)))); } catch { return; }
    if (!m || m.de === this.moi) return; if (src && this.voisins.get(src) !== Infinity) { this.voisins.set(src, Date.now()); if (this.voisins.size > 4) this.voisins.delete([...this.voisins].sort((a, b) => a[1] - b[1])[0][0]); } const avant = this.actif(); this.vu = Date.now(); if (!avant) this.ecouteur?.();
    if (m.battement) { const d = m.cree - etat.cree || m.rev - etat.rev; if (d < 0) this.envoyer(Sync.message()); else if (d > 0) this.envoyer({ glacier: 1, bonjour: 1 }); } else Sync.recevoir(m);
  },
  battre() { this.envoyer({ glacier: 1, battement: 1, cree: etat.cree, rev: etat.rev }); },
};
setInterval(() => { if (!Relais.code) return; Relais.battre(); Relais.ecouteur?.(); }, 6000);
const reveil = () => { if (document.visibilityState !== 'visible') return; for (const l of Relais.lignes) { if (l.ws && Date.now() - l.signe > 25000) l.ws.close(); l.attente = 1500; if (!l.ws) Relais.ligne(l); } Relais.battre(); };
document.addEventListener('visibilitychange', reveil); addEventListener('online', reveil);

// Le coffre contient tout le jeu, chiffré. Il s'ouvre avec le mot de passe du MJ.
const net = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim().replace(/[\s_-]+/g, '-');
async function ouvrirCoffre(mdp) {
  const b = s => Uint8Array.from(atob(s), c => c.charCodeAt(0)), C = crypto.subtle;
  const base = await C.importKey('raw', new TextEncoder().encode(net(mdp)), 'PBKDF2', false, ['deriveKey']);
  const relais = C.deriveKey({ name: 'PBKDF2', hash: 'SHA-256', salt: new TextEncoder().encode('combe-noire-relais'), iterations: 100000 }, base, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
  const cle = await C.deriveKey({ name: 'PBKDF2', hash: 'SHA-256', salt: b(COFFRE.sel), iterations: COFFRE.tours }, base, { name: 'AES-GCM', length: 256 }, false, ['decrypt']);
  const jeu = JSON.parse(new TextDecoder().decode(await C.decrypt({ name: 'AES-GCM', iv: b(COFFRE.iv) }, cle, b(COFFRE.texte))));
  Relais.armer(await relais); return jeu;
}
async function veille() { try { if (document.visibilityState === 'visible') await navigator.wakeLock?.request('screen'); } catch { /* non pris en charge */ } }
document.addEventListener('visibilitychange', veille);
const ID_PAIR = c => 'combe-noire-2840-' + c.toLowerCase();
