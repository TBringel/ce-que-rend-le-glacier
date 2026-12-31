// L'écran des joueurs : poste des caméras, films, textes.
let D = null, prive = null, panneau = 'aide', sonde = null, t0 = performance.now();
const E = () => D.etapes[etat.etape] || D.etapes[0], perso = id => D.persos.find(p => p.id === id), cle = (c, s) => c + s;
const portrait = (id, c = '') => `<img class="${c}" src="img/p-${id}.webp" alt="">`;
const prenom = n => n.split(' ')[0];
const vignettes = {}, gris = document.createElement('canvas'); gris.width = 480; gris.height = 270;
const vues = ['accueil', 'texte', 'film', 'cameras', 'fin'];

async function entrer(mdp, discret) {
  if (!window.crypto?.subtle) { $('#erreur').textContent = 'Ouvre la page en https, ou depuis le fichier sur ton ordinateur.'; return; }
  if (!discret) $('#erreur').textContent = 'Ouverture…';
  try { D = await ouvrirCoffre(mdp); } catch { $('#erreur').textContent = discret ? '' : 'Mot de passe incorrect.'; return; }
  ecrire('glacier-mdp', mdp); $('#erreur').textContent = ''; Therm.D = D; $('#porte').hidden = true; $('#entrer').hidden = false;
  $('#acc-t').textContent = 'Le jeu est prêt. Allume le son, puis relie la régie.';
  $('#sil').innerHTML = D.persos.map(p => `<figure><img src="${Therm.mini(D.sig[p.id])}" alt="${h(p.trait)}"><figcaption>${h(prenom(p.nom))}</figcaption></figure>`).join('');
  afficher();
}
$('#porte').onsubmit = e => { e.preventDefault(); entrer($('#mdp').value); }; $('#porte button').disabled = false;
$('#entrer').onclick = () => { Sons.activer(true); Sons.jouer('cloche'); veille(); document.documentElement.requestFullscreen?.().catch(() => {}); $('#entrer').hidden = true; $('#acc-t').textContent = 'Refuge de la Combe Noire, 2 840 m. 31 décembre.'; };

// Vignettes des lectures déjà faites
function vignette(k) {
  if (vignettes[k]) return vignettes[k]; const cam = k[0], s = +k.slice(1); if (Therm.nul(cam, s)) return '';
  Therm.camera(gris, cam, s, 5.2); const o = document.createElement('canvas'); o.width = 96; o.height = 54; o.getContext('2d').drawImage(gris, 0, 0, 96, 54); return vignettes[k] = o.toDataURL('image/jpeg', .8);
}
function grille() {
  const g = $('#grille');
  if (!g.children.length) {
    g.innerHTML = '<span></span>' + D.heures.map(x => `<span>${x}</span>`).join('') + CAMS.map(c => `<b>${NOM_CAM[c].replace(/^L[ea] /, '').replace(/^./, m => m.toUpperCase())}</b>` + D.heures.map((x, s) => `<button data-k="${c}${s}" aria-label="${NOM_CAM[c]}, ${x}"></button>`).join('')).join('');
    g.onclick = e => { const b = e.target.closest('[data-k]'); if (b) choisir(b.dataset.k[0], +b.dataset.k.slice(1)); };
  }
  for (const b of $$('button', g)) {
    const k = b.dataset.k, c = k[0], s = +k.slice(1), vu = etat.vues.includes(k), nul = vu && Therm.nul(c, s);
    b.style.backgroundImage = vu && !nul ? `url(${vignette(k)})` : ''; b.classList.toggle('nul', nul); b.classList.toggle('pan', etat.panne === c);
    b.classList.toggle('ici', !!etat.lecture && etat.lecture.k === k);
  }
}
let attente = null;
function choisir(c, s) {
  const k = cle(c, s), vu = etat.vues.includes(k), coupee = Therm.nul(c, s);
  if (etat.panne === c) return refus('Cette caméra ne répond plus.', 'Elle reviendra peut-être.');
  if (prive) { if (coupee) return refus('Aucune image', 'Aucun enregistrement à cette heure. Ton regard privé reste disponible.'); return regardPrive(k); }
  if (vu || coupee) { Sync.maj(e => { if (!vu) e.vues.push(k); e.lecture = { k, id: Date.now() }; }); Sons.jouer(coupee ? 'refus' : 'lecture'); return; }
  if (etat.cellules < 1) return refus('Batterie vide', 'Il reste vos lectures passées, vos regards privés et vos mémoires.');
  attente = k; $('#sur').hidden = false;
  $('#sur').innerHTML = `<h1>${NOM_CAM[c]}, ${D.heures[s]}</h1><p>Cette lecture coûte une cellule. Il en reste ${etat.cellules}.</p><div class="rang"><button class="fort" data-s="oui">Lire</button><button data-s="non">Annuler</button></div>`;
  $('#sur .fort').focus();
}
function refus(t, p) { Sons.jouer('refus'); $('#sur').hidden = false; $('#sur').innerHTML = `<h1>${h(t)}</h1><p>${h(p)}</p><div class="rang"><button data-s="non">Fermer</button></div>`; }
const fermerSur = () => { $('#sur').hidden = true; attente = null; };
$('#sur').onclick = e => {
  const b = e.target.closest('[data-s]'); if (!b) return; const a = b.dataset.s;
  if (a === 'non') { prive = null; fermerSur(); if (etat.zoom) Sync.maj(x => { x.zoom = null; }); }
  if (a === 'oui') { const k = attente; fermerSur(); if (!k || etat.cellules < 1) return; Sync.maj(x => { x.cellules--; x.vues.push(k); x.lecture = { k, id: Date.now() }; }); Sons.jouer('lecture'); }
  if (a === 'qui') { prive = b.dataset.q; fermerSur(); commandes(); }
  if (a === 'code') { const v = $('#maint').value.trim(); if (v === D.code) { fermerSur(); Sync.maj(x => { x.maint = true; }); Sons.jouer('ouvert'); panneau = 'journal'; dessinerPanneau(); } else { $('#cm').textContent = 'Code refusé.'; Sons.jouer('refus'); } }
};
// Regard privé : une fois par personne, sans batterie, et rien ne reste à l'écran.
let cachette = false;
function regardPrive(k) {
  const qui = prive; prive = null; let n = 6; const s = $('#sur'); s.hidden = false; cachette = true;
  const tic = setInterval(() => {
    n--; if (n > 0) { $('#compte').textContent = n; return; }
    clearInterval(tic); s.hidden = true; Sync.maj(e => { e.prives.push(qui); }); local = { k, t: performance.now() }; Sons.jouer('lecture'); dessinerLecteur();
    setTimeout(() => { local = null; cachette = false; afficher(); if (!s.hidden) return; s.hidden = false; s.innerHTML = `<h1>C'est effacé</h1><p>${h(prenom(perso(qui).nom))} raconte ce qu'il y avait à voir. Ou pas.</p><div class="rang"><button data-s="non">Continuer</button></div>`; Sons.jouer('refus'); }, 15000);
  }, 1000);
  s.innerHTML = `<h1>Tournez le dos</h1><p>Seul le regard de ${h(prenom(perso(qui).nom))} est autorisé.</p><h1 id="compte">5</h1>`;
}
let local = null;
const courante = () => local ? local.k : !cachette && etat.lecture ? etat.lecture.k : null;

function commandes() {
  const c = $('#cmd'), a = E().acte || 0;
  c.innerHTML = prive ? `<button class="fort" data-c="annuler">${h(prenom(perso(prive).nom))}, choisis une case. Annuler</button>`
    : `<button data-c="prive"${etat.prives.length >= 6 ? ' disabled' : ''}>Regard privé (${6 - etat.prives.length})</button>` + (etat.maint ? `<button data-c="journal">Journal</button>` : a >= 2 ? '<button class="fort" data-c="maint">Maintenance</button>' : '') + `<button data-c="pieces">Pièces (${etat.pieces.length})</button>`;
}
$('#cmd').onclick = e => {
  const c = e.target.closest('[data-c]')?.dataset.c; if (!c) return;
  if (c === 'annuler') { prive = null; commandes(); }
  if (c === 'prive') { $('#sur').hidden = false; $('#sur').innerHTML = `<h1>Regard privé</h1><p>Une personne regarde un enregistrement, les autres tournent le dos. Une fois par personne, pour toute la partie. Qui regarde ?</p><div class="rang">${D.persos.slice(0, 6).map(p => `<button data-s="qui" data-q="${p.id}"${etat.prives.includes(p.id) ? ' disabled' : ''} class="tete">${portrait(p.id)}${h(prenom(p.nom))}</button>`).join('')}<button data-s="non">Annuler</button></div>`; }
  if (c === 'maint') { $('#sur').hidden = false; $('#sur').innerHTML = `<h1>Mode maintenance</h1><p>Code à quatre chiffres.</p><div class="rang"><input id="maint" inputmode="numeric" maxlength="4" size="6" autocomplete="off" aria-label="Code"><button class="fort" data-s="code">Valider</button><button data-s="non">Annuler</button></div><p id="cm"></p>`; $('#maint').focus(); $('#maint').onkeydown = v => { if (v.key === 'Enter') $('[data-s=code]').click(); }; }
  if (c === 'journal' || c === 'pieces') { panneau = c; dessinerPanneau(); }
};
function dessinerPanneau() {
  const p = $('#panneau');
  if (panneau === 'journal' && etat.maint) p.innerHTML = '<h2>Journal de Sentinelle</h2><p>Sonde active : visez l\'image. Visage vivant : 33 °C.</p><table class="j">' + D.journal.map(l => `<tr><td>${l[0]}</td><td><b>${h(l[1])}</b>${l[2] ? `. <small>${h(l[2])}</small>` : ''}</td></tr>`).join('') + '</table>';
  else if (panneau === 'pieces') p.innerHTML = '<h2>Pièces montrées à tous</h2>' + (etat.pieces.length ? '<div class="pc">' + etat.pieces.map(k => `<button data-p="${k}">${h(D.pieces[k].titre)}</button>`).join('') + '</div>' : '<p>Rien pour le moment. Quand vous montrez une pièce à tout le groupe, le MJ peut l\'afficher ici.</p>');
  else p.innerHTML = '<h2>Particularités</h2><table>' + D.persos.map(q => `<tr><td>${h(prenom(q.nom))}</td><td>${h(q.trait)}</td></tr>`).join('') + '</table>';
}
$('#panneau').onclick = e => { const b = e.target.closest('[data-p]'); if (b) Sync.maj(x => { x.zoom = b.dataset.p; }); };
$('#sil').onclick = () => { panneau = 'aide'; dessinerPanneau(); };

function texteLecteur() {
  if (etat.panne && etat.lecture?.k[0] === etat.panne && !local) return ['Signal perdu', 'Cette caméra ne répond plus.'];
  const k = courante(); if (!k) return cachette ? ['', ''] : ['Que voulez-vous voir ?', 'Choisissez une caméra et une heure dans la grille. Chaque nouvelle lecture consomme une cellule.'];
  if (Therm.nul(k[0], +k.slice(1)) && !D.coupe.includes(+k.slice(1))) return ['Optique givrée', `La vigie n'a plus d'image après 22 h 47.`];
  if (D.coupe.includes(+k.slice(1))) return ['Aucune image', 'Sentinelle était en veille de 22 h 06 à 22 h 25, pour économiser la batterie.'];
  return null;
}
function dessinerLecteur() {
  const v = texteLecteur(), k = courante(); $('#vide').hidden = !v; if (v) $('#vide').innerHTML = `<h2>${h(v[0])}</h2><p>${h(v[1])}</p>`;
  $('#legende').textContent = k && !v ? `${NOM_CAM[k[0]]}, ${D.heures[+k.slice(1)]}${k[0] === 'K' ? '. Gauche : salle. Droite : vigie.' : ''}` : ''; $('#lecteur').classList.toggle('sonde', etat.maint);
  if (v || !etat.maint) { sonde = null; $('#temp').hidden = true; }
}
$('#lecteur').onpointermove = $('#lecteur').onpointerdown = e => { if (!etat.maint || !$('#vide').hidden) return; const r = $('#cam').getBoundingClientRect(); sonde = [(e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height]; };
$('#lecteur').onpointerleave = () => { sonde = null; $('#temp').hidden = true; };

// Films
let filmVu = null, filmT0 = 0, faits = new Set();
const une = (n, f) => { if (!faits.has(n)) { faits.add(n); f(); } };
const FX = {
  profils(t, x, H_, T_) {
    const p = D.persos[etat.profil]; $('#v-film').classList.toggle('profil', !!p);
    $('#f-por').hidden = !p; if (!p) { Therm.camera(x, 'S', 0, t % 14); H_.innerHTML = '<span>Sentinelle</span>'; T_.innerHTML = '<h2>Qui est là ?</h2><p>Sentinelle voit la chaleur, jamais les visages. Présentez-vous un par un.</p>'; return; }
    if ($('#f-por').dataset.q !== p.id) { $('#f-por').dataset.q = p.id; $('#f-por').src = `img/p-${p.id}.webp`; } Therm.profil(x, D.sig[p.id], t, 236); H_.innerHTML = ''; const n = etat.noms[p.id];
    const s = `<h2>${h(p.nom)}</h2><p>${h(p.role)}${n ? `, <b>${h(n)}</b>` : ''}</p><p><span class="trait">${h(p.trait)}</span></p><p>${h(p.detail)}</p>`; if (T_.dataset.s !== s) { T_.innerHTML = T_.dataset.s = s; }
  },
  film(t, x, H_, T_) {
    const al = t > 26; $('#v-film').classList.toggle('alarme', al);
    if (t < 10) Therm.camera(x, 'V', 15, t % 14);
    else Therm.rendre(x, PLAGE.V, c => { Therm.piece(c, 'V', t); Therm.force = 1; Therm.acteurs(c, 'V', 15, 5); Therm.force = 0; c.globalAlpha = Math.min(.97, (t - 10) / 7); Therm.rect(c, 0, 0, 480, 270, -3); c.globalAlpha = 1; if (al) { const q = Math.min(1, (t - 26) / 7); c.globalAlpha = q * .8; for (let i = 0; i < 26; i++) { const y = (i * 53 + t * 90) % 250, X = 480 - ((t * 260 + i * 97) % 620); Therm.trait(c, [[X, y], [X + 120, y - 16]], 9, -16); } c.globalAlpha = q * .45; Therm.rect(c, 0, 0, 480, 270, -15); c.globalAlpha = 1; } }, t);
    H_.innerHTML = `<span>La vigie, en direct</span><span>${t < 10 ? '22 h 45' : t < 20 ? '22 h 47' : al ? '23 h 02' : '23 h 01'}</span>`;
    une('d0', () => { Sons.jouer('cloche'); Sons.tension(.5); });
    if (al) une('d1', () => { Sons.jouer('alarme'); Sons.jouer('rafale'); Sons.tension(1); });
    const s = D.filmTextes[t < 9 ? 0 : t < 19 ? 1 : !al ? 2 : t < 34 ? 3 : 4];
    if (T_.dataset.s !== s) T_.innerHTML = T_.dataset.s = s;
  },
  arrivee(t, x, H_, T_) {
    const sig = { corps: -3, peau: 15, mains: -2, jambe: -4 }; $('#v-film').classList.remove('alarme');
    $('#noir').hidden = t > 25; une('a0', () => { Sons.jouer('coupure'); Sons.tension(0); Sons.souffle(.12); });
    if (t > 12) une('a1', () => Sons.jouer('coeur')); if (t > 25) une('a2', () => Sons.jouer('rafale')); if (t > 35) une('a3', () => Sons.jouer('coups'));
    const q = Math.max(0, t - 27), X = Math.min(118, 10 + q * 22), marche = X < 118;
    Therm.rendre(x, PLAGE.A, c => { Therm.piece(c, 'A', t); Therm.rect(c, -2, 116, 34, 116, -20); if (q > 0) Therm.fig(c, { x: X, pose: marche ? 'marche' : 'debout', ph: marche ? X / 13 : t, c: sig, alpha: Math.min(1, q) }); }, t);
    H_.innerHTML = '<span>Le sas, en direct</span><span>Maintenant</span>'; const s = t < 28 ? '<h2>Porte extérieure ouverte</h2>' : t < 35 ? '<h2>Une personne entre</h2>' : '<h2>Profil inconnu</h2>'; if (T_.dataset.s !== s) T_.innerHTML = T_.dataset.s = s;
  },
  verite(t, x, H_, T_) {
    const n = Math.min(D.verite.length - 1, Math.floor(t / 13)), v = D.verite[n], u = t - n * 13; une('v' + n, () => Sons.jouer(n === 5 ? 'cloche' : n === 3 ? 'coeur' : 'lecture')); une('vt', () => Sons.tension(.8));
    const [a0, a1, a2] = D.scenes;
    if (n === 0) Therm.camera(x, 'S', 6, 1 + u * .5); else if (n === 2) { Therm.force = 1; Therm.camera(x, 'C', 8, 1 + u); Therm.force = 0; } else if (n === 1) Therm.rendre(x, PLAGE.K, c => { Therm.piece(c, 'K', t); Therm.rect(c, 325, 128, 26, 36, 24); Therm.rect(c, 331, 134, 5, 7, 34); Therm.fig(c, { x: 312, pose: 'debout', ph: t, tend: 1, c: { ...a0, porte: 0 } }); }, t);
    else if (n === 3 || n === 4) Therm.rendre(x, PLAGE.V, c => {
      Therm.piece(c, 'V', t); const a = n === 3 ? { ...a1, peau: 33 - Math.max(0, u - 7) * .5, affaisse: u > 8 } : { ...a2, chaud: u > 6 ? 46 : null };
      const X = n === 3 ? Math.min(232, 20 + u * 38) : u < 9 ? 296 : 296 - (u - 9) * 70;
      Therm.fig(c, { x: 262, pose: 'assis', ph: n === 3 && u < 7 ? t : 0, c: a }); Therm.fig(c, { x: X, dir: n === 3 ? 1 : -1, pose: (n === 3 && X < 232) || (n === 4 && u > 9) ? 'marche' : 'debout', ph: X / 13, tend: n === 3 ? X >= 232 : u < 6, c: { ...a0, porte: n === 4 && u < 6 } });
    }, t); else Therm.camera(x, 'V', 15, u % 14);
    H_.innerHTML = `<span>${v[1]}</span><span>${v[0]}</span>`; const s = `<p>${h(v[2])}</p>`; if (T_.dataset.s !== s) T_.innerHTML = T_.dataset.s = s;
  },
};

function vue(n) { vues.forEach(v => { $('#v-' + v).hidden = v !== n; }); document.body.classList.toggle('cam', n === 'cameras'); }
let dernEtape = -1, dernMsg = null, dernPanne = null;
function afficher() {
  if (!D) return; const e = E(), typ = e.ecran, film = ['profils', 'film', 'arrivee', 'verite'].includes(typ);
  vue(film ? 'film' : typ); $('#decor').src = typ === 'fin' ? 'img/aube.webp' : 'img/nuit.webp';
  if (typ !== 'arrivee') $('#noir').hidden = true; if (typ !== 'film') $('#v-film').classList.remove('alarme'); if (typ !== 'profils') { $('#v-film').classList.remove('profil'); $('#f-por').hidden = true; }
  if (etat.etape !== dernEtape) { if (dernEtape >= 0) { fermerSur(); prive = null; Sons.jouer('cloche'); } dernEtape = etat.etape; panneau = 'aide'; if (typ === 'cameras' && Sons.c) { Sons.tension(e.acte === 3 ? .55 : .25); Sons.souffle(.05); } if (typ === 'fin') Sons.tension(0); }
  if (film && filmVu !== etat.etape + '-' + etat.film) { filmVu = etat.etape + '-' + etat.film; filmT0 = performance.now(); faits = new Set(); $('#f-txt').dataset.s = ''; }
  if (typ === 'texte') $('#v-texte').innerHTML = `<h1>${h(e.titre)}</h1><p>${h(e.question)}</p>`;
  if (typ === 'cameras') {
    $('#tete h1').textContent = e.titre; $('#tete p').textContent = e.question;
    $('#pile').innerHTML = '<span>Batterie</span>' + Array.from({ length: Math.max(8, etat.cellules) }, (_, i) => `<i class="${i < etat.cellules ? 'p' : ''}"></i>`).join('') + etat.cellules;
    grille(); commandes(); dessinerPanneau(); dessinerLecteur();
    if (etat.panne && etat.panne !== dernPanne) Sons.jouer('refus');
  }
  dernPanne = etat.panne;
  if (typ === 'fin') {
    const f = D.fins[etat.fin], v = $('#v-fin'); v.classList.toggle('epi', !etat.scores && etat.epi >= 0);
    if (etat.scores) v.innerHTML = `<h1>Les points</h1><table>${etat.scores.map(l => `<tr><td>${portrait(l[0], 'rond')}</td><td>${h(prenom(perso(l[0]).nom))}${etat.noms[l[0]] ? ` (${h(etat.noms[l[0]])})` : ''}</td><td>${l[1]}</td></tr>`).join('')}</table>`;
    else if (etat.epi >= 0) { const p = D.persos[etat.epi]; v.innerHTML = `${portrait(p.id, 'grand')}<h1>${h(p.nom)}</h1><p>${h(D.epilogues[p.id])}</p>`; }
    else v.innerHTML = f ? `<h1>${h(f.titre)}</h1>` + f.textes.map(x => `<p>${h(x)}</p>`).join('') : `<h1>${h(e.titre)}</h1><p>L'hélicoptère se pose.</p>`;
  }
  if (cachette) return tic(); // rien ne recouvre un regard privé
  if (etat.zoom && D.pieces[etat.zoom]) { const p = D.pieces[etat.zoom]; $('#sur').hidden = false; $('#sur').dataset.zoom = 1; $('#sur').innerHTML = `<div class="papier"><h2>${h(p.titre)}</h2><small>${h(p.lieu)}</small>${texteDe(p).map(l => `<p>${h(l)}</p>`).join('')}</div><div class="rang"><button data-s="non">Fermer</button></div>`; }
  else if ($('#sur').dataset.zoom) { delete $('#sur').dataset.zoom; $('#sur').hidden = true; }
  if (etat.message && etat.message.id !== dernMsg) { dernMsg = etat.message.id; if (Date.now() - etat.message.id < 60000) { Sons.jouer('radio'); $('#sur').hidden = false; $('#sur').innerHTML = `<h1>Message radio</h1><p>${h(etat.message.t)}</p><div class="rang"><button data-s="non">Fermer</button></div>`; } }
  tic();
}
const texteDe = p => p.style === 'registre' ? p.lignes.map(l => l.join(', ')) : p.lignes ? [...(p.de ? [`De ${p.de}, ${p.quand}`] : []), ...p.lignes, ...(p.note ? [p.note] : [])] : [p.texte];
function tic() { if (!D) return; const r = etat.duree * 60000 - ecoule(etat.chrono); const cam = document.body.classList.contains('cam'); $$('.reste').forEach(el => { el.hidden = !etat.reste || !etat.duree || (el.id === 'reste') === cam; if (el.hidden) return; const t = r > 0 ? mmss(r) : '0:00'; if (el.dataset.t !== t) { el.dataset.t = t; el.innerHTML = `<span>Temps restant</span><b>${t}</b>`; } el.classList.toggle('fini', r < 60000); }); }
setInterval(tic, 500);
let dernImg = 0;
function boucle(now) {
  requestAnimationFrame(boucle); if (!D || now - dernImg < 60) return; dernImg = now; const typ = E().ecran, t = (now - filmT0) / 1000;
  if (FX[typ]) { FX[typ](t, $('#film'), $('#f-haut'), $('#f-txt')); return; }
  if (typ !== 'cameras' || !$('#vide').hidden) return; const k = courante(); if (!k) return;
  const d = local ? (now - local.t) / 1000 : ((Date.now() - etat.lecture.id) / 1000) % (Therm.DUREE + 1.5); Therm.camera($('#cam'), k[0], +k.slice(1), Math.min(d, Therm.DUREE - .05));
  if (sonde) { const el = $('#temp'); el.hidden = false; el.style.left = sonde[0] * 100 + '%'; el.style.top = sonde[1] * 100 + '%'; el.textContent = Math.round(Therm.sonde(sonde[0] * 480, sonde[1] * 270)).toString().replace('-', '−') + ' °C'; }
}
requestAnimationFrame(boucle);

// Outils et liaison
$('#b-son').onclick = e => { Sons.activer(!Sons.on); e.target.textContent = Sons.on ? 'Couper le son' : 'Mettre le son'; };
const plein = () => document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen?.().catch(() => {}); $('#b-plein').onclick = plein;
addEventListener('keydown', e => { if (/INPUT/.test(e.target.tagName) || e.ctrlKey || e.metaKey) return; if (e.key === 'f') plein(); if (e.key === 'r') $('#b-regie').click(); if (e.key === 'Escape' && !cachette) { fermerSur(); if (etat.zoom) Sync.maj(x => { x.zoom = null; }); } });
let pair, essai = 0, code = lire('glacier-code', null) || neufCode(); ecrire('glacier-code', code);
function neufCode() { return [...crypto.getRandomValues(new Uint8Array(6))].map(v => 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'[v % 31]).join(''); }
let mot = ''; const dire = t => { mot = t; statut(); };
function statut() { const direct = [...Sync.pairs].some(c => c.open), r = Relais.actif(); if (r) ecrire('glacier-liaison', true); $('#lien').textContent = direct || r ? 'Téléphone relié.' : (Relais.ouvertes() ? 'En attente du téléphone.' : mot) + ` (${Relais.bilan()})`; }
function ecouter() {
  Relais.suivre(code, statut);
  if (!window.Peer) return dire('En attente du relais…'); dire('Préparation de la liaison…'); pair = new Peer(ID_PAIR(code), window.GLACIER_PAIR || {}); Relais.parAnnuaire(pair);
  pair.on('open', () => { essai = 0; dire('En attente du téléphone.'); });
  pair.on('connection', c => { Sync.brancher(c); c.on('open', () => { dire('Téléphone relié.'); ecrire('glacier-liaison', true); }); c.on('close', () => dire('Téléphone déconnecté. Il se reliera tout seul.')); });
  pair.on('disconnected', () => setTimeout(() => { if (!pair.destroyed && pair.disconnected) pair.reconnect(); }, 3000));
  pair.on('error', e => { if (e.type === 'unavailable-id' && ++essai > 4) { code = neufCode(); ecrire('glacier-code', code); essai = 0; montrerCode(); Relais.suivre(code); } if (!['unavailable-id', 'network', 'server-error', 'socket-error', 'socket-closed'].includes(e.type)) return; dire('Pas de liaison. Vérifie la connexion internet.'); if (e.type === 'unavailable-id' || pair.destroyed) { pair.destroy(); setTimeout(ecouter, 5000); } });
}
function montrerCode() { $('#code').textContent = code; if (location.protocol.startsWith('http') && window.qrcode) { const q = qrcode(0, 'M'); q.addData(new URL('regie.html#' + code, location.href).href); q.make(); $('#qr').innerHTML = q.createSvgTag({ scalable: true, margin: 0 }); } else $('#qr').hidden = true; }
$('#b-regie').onclick = () => { if (!pair) ecouter(); montrerCode(); $('#d-regie').showModal(); };
$('#b-fen').onclick = () => { const f = open('regie.html', 'glacier-regie', 'width=1000,height=800'); if (f) { Sync.fenetres.add(f); $('#d-regie').close(); } };
if (lire('glacier-liaison', false)) ecouter();

// Neige sur le décor
{ const c = $('#neige'), x = c.getContext('2d'); let f = []; const T = () => { c.width = innerWidth; c.height = innerHeight; f = Array.from({ length: 150 }, () => ({ x: Math.random() * c.width, y: Math.random() * c.height, r: .8 + Math.random() * 2.6, v: 1 + Math.random() * 2 })); }; addEventListener('resize', T); T();
  const n = () => { requestAnimationFrame(n); if (!$('#v-cameras').hidden || !$('#v-film').hidden) return; x.clearRect(0, 0, c.width, c.height); x.fillStyle = '#ffffffc0'; for (const p of f) { p.y += p.v; p.x -= p.v * 1.4; if (p.y > c.height || p.x < 0) { p.x = Math.random() * c.width * 1.6; p.y = -5; } x.beginPath(); x.arc(p.x, p.y, p.r, 0, 7); x.fill(); } }; if (!matchMedia('(prefers-reduced-motion:reduce)').matches) n(); }
Sync.ecouteurs.push(afficher);
if (window.opener) Sync.ouvrir(window.opener); try { Sync.canal?.postMessage({ glacier: 1, bonjour: 1 }); } catch { /* seul */ }
{ const m = lire('glacier-mdp', null); if (m) entrer(m, true); }
