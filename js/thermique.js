// Caméras thermiques. Chaque image est un champ de températures dessiné en gris, puis coloré.
// La sonde lit donc de vraies valeurs. Aucune donnée de l'histoire n'est écrite ici.
const L = 480, H = 270, SOL = 232;
const G = T => { const v = Math.max(0, Math.min(255, Math.round((T + 25) / 115 * 255))); return `rgb(${v},${v},${v})`; };
const deG = g => g / 255 * 115 - 25;
const PALETTE = (() => {
  const a = [[0, 10, 6, 38], [.14, 28, 14, 92], [.32, 92, 20, 140], [.48, 176, 28, 120], [.62, 232, 66, 52], [.77, 255, 150, 24], [.9, 255, 222, 92], [1, 255, 252, 236]], o = new Uint8Array(768);
  for (let i = 0; i < 256; i++) { const p = i / 255; let k = 0; while (p > a[k + 1][0]) k++; const [u, v] = [a[k], a[k + 1]], q = (p - u[0]) / (v[0] - u[0]); for (let c = 0; c < 3; c++) o[i * 3 + c] = u[c + 1] + (v[c + 1] - u[c + 1]) * q; }
  return o;
})();
const PLAGE = { S: [10, 42], C: [13, 44], K: [4, 42], V: [-6, 48], A: [-8, 42], profil: [8, 42] };
const AMB = { S: 18, C: 21, K: 12, V: 6, A: 3 };
const NOM_CAM = { A: 'Le sas', S: 'La salle', C: 'La cuisine', K: 'Le couloir', V: 'La vigie' };
const CAMS = ['A', 'S', 'C', 'K', 'V'];

const Therm = {
  D: null,
  toile() { const c = document.createElement('canvas'); c.width = L; c.height = H; return c; },
  rect(x, X, Y, W, HH, T) { x.fillStyle = G(T); x.fillRect(X, Y, W, HH); },
  trait(x, pts, w, T) { x.strokeStyle = G(T); x.lineWidth = w; x.lineCap = x.lineJoin = 'round'; x.beginPath(); pts.forEach(([a, b], i) => i ? x.lineTo(a, b) : x.moveTo(a, b)); x.stroke(); },
  rond(x, a, b, r, T, ry) { x.fillStyle = G(T); x.beginPath(); x.ellipse(a, b, r, ry || r, 0, 0, 7); x.fill(); },
  grad(x, X, Y, W, HH, T1, T2, vert) { const g = vert ? x.createLinearGradient(0, Y, 0, Y + HH) : x.createLinearGradient(X, 0, X + W, 0); g.addColorStop(0, G(T1)); g.addColorStop(1, G(T2)); x.fillStyle = g; x.fillRect(X, Y, W, HH); },

  // Une silhouette. o : x, y, dir, pose, phase, et la description thermique o.c
  fig(x, o) {
    const { dir = 1, pose = 'debout', ph = 0, c = {} } = o, k = o.k || 1.12, R = this;
    const P = (a, b) => [o.x + a * dir * k, (o.y ?? SOL) + b * k], w = n => n * k;
    const corps = c.corps ?? 25, peau = c.peau ?? 33, mains = c.mains ?? 31.5, jambe = c.jambe ?? 24.5, froid = c.manteau;
    x.globalAlpha = o.alpha ?? 1;
    const T = froid ?? corps;
    const jambes = (hx, hy, an, loin) => {
      let kn, ft;
      if (pose === 'assis') { kn = [hx + 21, hy + (loin ? 1 : 0)]; ft = [hx + 20 + (loin ? 5 : -1), 0]; }
      else { const f = pose === 'marche' ? 1 : .06; const a = Math.sin(an) * .5 * f, b = pose === 'marche' ? Math.max(0, Math.cos(an)) * .7 : 0; kn = [hx + Math.sin(a) * 23, hy + Math.cos(a) * 23]; ft = [kn[0] + Math.sin(a - b) * 23, kn[1] + Math.cos(a - b) * 22]; }
      const tj = !loin && c.prothese ? 9 : jambe - (loin ? .8 : 0);
      R.trait(x, [P(hx, hy), P(...kn)], w(10), jambe - (loin ? .8 : 0));
      R.trait(x, [P(...kn), P(...ft), P(ft[0] + 7, ft[1] - 1)], w(!loin && c.prothese ? 5.5 : 7.5), tj);
      if (!loin && !c.prothese) R.trait(x, [P(hx, hy), P(...kn)], w(3.5), jambe + 2);
    };
    const assis = pose === 'assis', hy = assis ? -27 : -46 + (pose === 'marche' ? Math.abs(Math.sin(ph)) * 1.6 : 0), pen = assis ? (c.affaisse ? 3 + (c.glisse || 0) + Math.sin(ph * .35) * 1.3 : 1) : pose === 'marche' ? 3 : 0, sy = hy - 31;
    const bras = (loin) => {
      const s = [pen, sy + 3]; let co, ma;
      if (c.porte) { co = [pen + 6, sy + 17]; ma = [pen + 17, sy + 17]; }
      else if (o.tend) { co = [pen + 10, sy + 8]; ma = [pen + 24, sy + 6]; }
      else if (c.canne && !loin) { co = [pen + 6, sy + 16]; ma = [pen + 17, sy + 22]; }
      else if (assis) { co = [pen + 3, sy + 17]; ma = [pen + 17, sy + 21 - (c.affaisse ? (c.tombe === 2 ? 9 : c.tombe ? 9 * (1 - Math.min(1, Math.max(0, (o.t ?? 14) - 6.2) / .8)) : (c.glisse || 0) * .8) : Math.max(0, Math.sin(ph * .6 + (loin ? 2 : 0))) * 7)]; }
      else { const a = pose === 'marche' ? Math.sin(ph + (loin ? 0 : Math.PI)) * .6 : .08 + Math.sin(ph * .5) * .07; co = [s[0] + Math.sin(a) * 16, s[1] + Math.cos(a) * 16]; ma = [co[0] + Math.sin(a + .35) * 16, co[1] + Math.cos(a + .35) * 16]; }
      R.trait(x, [P(...s), P(...co), P(...ma)], w(froid != null ? 9 : 7), T - (loin ? 1 : 0));
      const gauche = loin; // la main du fond est la main gauche quand la personne va vers la droite
      R.rond(x, ...P(...ma), w(4.6), c.gants ?? ((c.mainG != null && gauche === (dir > 0)) ? c.mainG : mains));
      return ma;
    };
    const canne = c.canne && !assis;
    bras(true); jambes(pen * 0, hy, ph + Math.PI, true);
    // buste
    R.trait(x, [P(0, hy), P(pen, sy + 3)], w(froid != null ? 21 : 17), T); if (froid == null) R.trait(x, [P(1, hy - 4), P(pen + 1, sy + 7)], w(7), T + 2.2);
    if (c.gilet) R.trait(x, [P(0, hy - 5), P(pen, sy + 6)], w(14), c.gilet);
    // tête
    const tx = pen + (c.affaisse ? 6 : 2), ty = sy - 13 + (c.affaisse ? 4 : 0);
    R.trait(x, [P(pen, sy + 1), P(tx - 1, ty + 4)], w(6), froid ?? peau - 1);
    if (froid != null) { R.rond(x, ...P(tx - 1, ty), w(11.5), froid); R.rond(x, ...P(tx + 7, ty + 1), w(3), c.visage ?? 21, w(5)); }
    else {
      R.rond(x, ...P(tx, ty), w(8.4), peau - (c.affaisse ? 1 : 5), w(10)); R.rond(x, ...P(tx + 2, ty + 1.5), w(6.4), peau, w(7.8));
      if (c.lunettes) { x.lineCap = 'butt'; R.trait(x, [P(tx - 4, ty - 1.5), P(tx + 9.5, ty - 1.5)], w(4.6), 12); }
      if (c.barbe) R.rond(x, ...P(tx + 3, ty + 7), w(4.5), peau - 7);
    }
    jambes(0, hy, ph, false);
    if (c.couverture) { R.trait(x, [P(-4, -22), P(16, -27), P(23, -8)], w(17), c.couverture); R.trait(x, [P(2, -44), P(4, -30)], w(18), c.couverture); }
    if (c.chaud) { R.trait(x, [P(3, -41), P(5, -32)], w(12), c.chaud); R.trait(x, [P(10, -29), P(17, -28)], w(8), c.chaud - 3); }
    const ma = bras(false);
    if (c.ventre != null) R.trait(x, [P(pen - 3, hy - 15), P(pen + 4, hy - 15)], w(8), c.ventre);
    if (canne) R.trait(x, [P(...ma), P(ma[0] + 4 + (pose === 'marche' ? Math.sin(ph) * 5 : 0), 0)], w(2.6), -4);
    if (assis && c.canne) R.trait(x, [P(30, -34), P(36, 0)], w(2.6), -4);
    if (c.porte) for (const d of [0, 7, 14]) R.trait(x, [P(pen + 12, sy + 9 + d), P(pen + 21, sy + 9 + d)], w(6), 76);
    if (c.sac) R.trait(x, [P(-9, sy + 12), P(-9, sy + 24)], w(12), 8);
    x.globalAlpha = 1;
  },

  piece(x, cam, t) {
    const R = this, a = AMB[cam] ?? 15;
    R.grad(x, 0, 0, L, SOL, a + 1.5, a, true); R.grad(x, 0, SOL, L, H - SOL, a - 2, a - 4, true);
    for (let i = 0; i < 9; i++) R.rect(x, 0, 22 + i * 25, L, 1.2, a - .9); // rondins
    const porte = (X, T, T2) => { R.rect(x, X - 19, 112, 38, SOL - 112, T); R.rect(x, X - 16, 116, 32, SOL - 116, T2); };
    const poele = (X, y0) => { R.rect(x, X - 5, 0, 10, y0, 40); R.rect(x, X - 22, y0, 44, SOL - y0 - 8, 62); R.rect(x, X - 15, y0 + 14, 30, 22, 88); R.rond(x, X, y0 + 25, 40 + Math.sin(t * 3) * 1.5, 88, 0.01); };
    if (cam === 'S') {
      R.rect(x, 170, 58, 62, 42, 6); R.rect(x, 172, 60, 27, 38, -4); R.rect(x, 203, 60, 27, 38, -4);
      porte(14, 13, 9); porte(466, 20, 23); poele(56, 170);
      for (let i = 0; i < 9; i++) R.rect(x, 328 + i * 10, SOL - 10 - i * 11, 12, 4, 13);
      R.rect(x, 128, 196, 184, 6, 21); R.rect(x, 142, 202, 5, 30, 15); R.rect(x, 292, 202, 5, 30, 15);
      [[140, 50], [205, 44], [250, 38]].forEach(([X, T]) => R.rect(x, X, 188, 6, 8, T));
    } else if (cam === 'C') {
      porte(14, 18, 17); R.rect(x, 330, 172, 120, 60, 40); R.rect(x, 345, 186, 40, 22, 86); R.rect(x, 384, 150, 40, 22, 80); R.rect(x, 395, 0, 10, 150, 38);
      R.rect(x, 130, 186, 130, 46, 17); R.rect(x, 128, 182, 134, 5, 19); R.rect(x, 170, 176, 34, 7, 34); R.rect(x, 90, 84, 190, 4, 17); for (let i = 0; i < 8; i++) R.rect(x, 98 + i * 22, 66, 10, 18, 18.5 + (i % 3));
    } else if (cam === 'K') {
      for (let i = 0; i < 4; i++) R.rect(x, i * 9, SOL + 2 + i * 9, 12, 4, 9);
      porte(230, 15, 18);
      for (let i = 0; i < 8; i++) R.rect(x, 398 + i * 11, SOL - 12 - i * 12, 13, 4, 7); R.rect(x, 96, 60, 40, 44, 1);
    } else if (cam === 'V') {
      R.rect(x, 120, 34, 344, 118, 2); for (let i = 0; i < 4; i++) R.grad(x, 126 + i * 85, 40, 78, 106, -14, -9, true);
      porte(14, 8, 9); R.rect(x, 244, 184, 9, 42, 9); R.rect(x, 244, 206, 48, 9, 9); R.rect(x, 340, 196, 44, 4, 7); R.rect(x, 360, 200, 4, 32, 6);
    } else if (cam === 'A') {
      porte(14, -10, -13); R.grad(x, 32, 40, 70, SOL - 40, -4, 3); porte(210, 6, 8); porte(466, 10, 14); R.rect(x, 270, 92, 150, 4, 1);
      for (let i = 0; i < 6; i++) R.rect(x, 278 + i * 23, 96, 16, 52 + (i % 3) * 7, -1 + (i % 2)); R.rect(x, 270, 206, 150, 6, 2);
    }
  },

  // Déplacements : chemin entre deux lieux, par voisins.
  VOIS: { S: 'ACKP', A: 'STX', C: 'S', K: 'SDVP', V: 'K', T: 'A', X: 'A', D: 'K', P: 'SK' },
  chemin(a, b) { const f = [[a]], vu = new Set([a]); while (f.length) { const c = f.shift(), d = c.at(-1); if (d === b) return c; for (const n of this.VOIS[d]) if (!vu.has(n) && (n === b || n !== 'P')) { vu.add(n); f.push([...c, n]); } } },
  // Points de passage dans chaque pièce filmée : x, hauteur gagnée en sortant.
  SORTIE: { S: { A: [14, 0], C: [466, 0], K: [330, 90], P: [330, 90] }, C: { S: [14, 0] }, K: { S: [8, -30], P: [8, -30], D: [230, 0], V: [398, 80] }, V: { K: [14, 0] }, A: { X: [14, 0], S: [466, 0], T: [210, 0] } },
  PLACE: { S: { ambroise: [112, 'assis'], robin: [146, 'assis'], swann: [180, 'assis'], yael: [214, 'assis'], charlie: [248, 'assis'], lou: [282, 'assis'], ange: [84, 'debout'] }, C: { lou: [208, 'debout'], robin: [268, 'debout'], ange: [320, 'debout'] }, K: { ambroise: [262, 'debout'], ange: [308, 'debout', -1] }, V: { ambroise: [262, 'assis'] }, A: {} },
  presents(cam, s) {
    const D = this.D, out = []; let rang = 0;
    if (!this.force && this.nul(cam, s)) return null;
    for (const id of Object.keys(D.lieux)) {
      const l = D.lieux[id], ici = l[s], av = s ? l[s - 1] : ici, c = this.desc(id, s);
      if (av === ici) { if (ici === cam) out.push({ id, c, type: 'reste' }); continue; }
      const p = this.chemin(av, ici), i = p.indexOf(cam); if (i < 0) continue;
      out.push({ id, c: { ...c, ventre: c.remplit ? undefined : c.ventre }, remplit: c.remplit && ici === cam, ventre: c.ventre, type: i === 0 ? 'part' : i === p.length - 1 ? 'arrive' : 'passe', de: p[i - 1], vers: p[i + 1], rang: rang++ });
    }
    return out;
  },
  nul(cam, s) { return this.D.coupe.includes(s) || !!this.D.givre?.[cam]?.includes(s); },
  desc(id, s) { return { ...this.D.sig[id], ...this.D.desc[id]?.[s] }; },
  DUREE: 14,
  acteurs(x, cam, s, t) {
    const V = 82, pr = this.presents(cam, s) || [];
    for (const p of pr) {
      const pl = this.PLACE[cam][p.id] || [240, 'debout'], ph = t * 1.5 + p.id.length * 2;
      if (p.type === 'reste') { this.fig(x, { t, x: pl[0], dir: pl[2] || (p.id === 'yael' || p.id === 'lou' ? -1 : 1), pose: pl[1], ph, c: p.c }); continue; }
      const bord = v => this.SORTIE[cam][v] || [240, 0];
      const A = p.type === 'part' ? [pl[0], 0] : bord(p.de), B = p.type === 'arrive' ? [pl[0], 0] : bord(p.vers), monte = (a) => a[1] ? 62 : 0;
      const t0 = 1.2 + p.rang * 1.7 + (p.c.retard?.[cam] || 0), dA = monte(A), dB = monte(B), long = Math.abs(B[0] - A[0]), tot = dA + long + dB, d = (t - t0) * V;
      if (d < 0) { if (p.type === 'part') this.fig(x, { x: A[0], dir: pl[2] || 1, pose: pl[1], ph, c: p.c }); continue; }
      if (d > tot) { if (p.type === 'arrive') { const c = { ...p.c }, o = {}; if (p.remplit) { c.ventre = d > tot + 160 ? p.ventre : undefined; c.canne = 0; o.tend = d < tot + 160; if (!o.tend) c.canne = 1; } this.fig(x, { x: B[0], dir: pl[2] || 1, pose: pl[1], ph, c, ...o }); } continue; }
      let X, y = SOL, dir = Math.sign(B[0] - A[0]) || 1, al = 1;
      if (d < dA) { const q = 1 - d / dA; X = A[0] + q * dA * (A[1] > 0 ? 1 : -.3); y -= q * A[1]; al = Math.min(1, (1 - q) * 3); dir = A[1] > 0 ? -1 : 1; }
      else if (d > tot - dB) { const q = 1 - (tot - d) / dB; X = B[0] + q * dB * (B[1] > 0 ? 1 : -.3); y -= q * B[1]; al = Math.min(1, (1 - q) * 3); dir = B[1] > 0 ? 1 : -1; }
      else { X = A[0] + dir * (d - dA); if (!dA) al = Math.min(1, (d + 12) / 30); if (!dB && p.type !== 'arrive') al = Math.min(al, (tot - d + 4) / 30); }
      this.fig(x, { x: X, y, dir, pose: 'marche', ph: d / 13, c: p.c, alpha: Math.max(0, al) });
    }
  },
  gris: null, tampon: null, bruit: null,
  // peindre : fonction qui dessine le champ gris. Rend l'image colorée dans la toile de sortie.
  rendre(sortie, plage, peindre, t) {
    this.gris ||= this.toile(); this.tampon ||= this.toile();
    const a = this.gris.getContext('2d', { willReadFrequently: true }), b = this.tampon.getContext('2d', { willReadFrequently: true });
    a.setTransform(1, 0, 0, 1, 0, 0); peindre(a); b.filter = 'blur(1.5px)'; b.drawImage(this.gris, 0, 0); b.filter = 'none';
    const im = b.getImageData(0, 0, L, H), d = im.data, [m, M] = plage, champ = this.champ ||= new Uint8Array(L * H);
    if (!this.bruit) { this.bruit = new Float32Array(L * H + 9973); for (let i = 0; i < this.bruit.length; i++) this.bruit[i] = (Math.random() + Math.random() - 1) * .028; }
    const dec = Math.floor(t * 12) * 1777 % 9973;
    for (let i = 0, j = 0; i < champ.length; i++, j += 4) { champ[i] = d[j]; let p = (deG(d[j]) - m) / (M - m) + this.bruit[i + dec]; p = p < 0 ? 0 : p > 1 ? 1 : p; const q = (p * 255 | 0) * 3; d[j] = PALETTE[q]; d[j + 1] = PALETTE[q + 1]; d[j + 2] = PALETTE[q + 2]; d[j + 3] = 255; }
    const o = sortie.getContext('2d'); o.putImageData(im, 0, 0);
  },
  camera(sortie, cam, s, t) { this.rendre(sortie, PLAGE[cam], x => { this.piece(x, cam, t); this.acteurs(x, cam, s, t % this.DUREE); }, t); },
  // Température au point visé : la plus éloignée de l'ambiance dans un petit rayon, comme une vraie sonde.
  sonde(px, py) { let s = 0, n = 0; for (let y = -1; y <= 1; y++) for (let x = -1; x <= 1; x++) { const X = Math.round(px) + x, Y = Math.round(py) + y; if (X >= 0 && Y >= 0 && X < L && Y < H) { s += this.champ[Y * L + X]; n++; } } return deG(s / n); },
  profil(sortie, sig, t = 0, X = 240) { this.rendre(sortie, PLAGE.profil, x => { this.grad(x, 0, 0, L, H, 13, 10, true); this.fig(x, { x: X, y: 256, k: 2.35, pose: 'debout', ph: t * 1.5, c: sig }); }, t); },
  mini(sig) { const c = this.toile(); this.profil(c, sig, 1); const o = document.createElement('canvas'); o.width = 120; o.height = 240; o.getContext('2d').drawImage(c, 172, 0, 135, 270, 0, 0, 120, 240); return o.toDataURL('image/jpeg', .85); },
};
