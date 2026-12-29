// La régie du MJ : pilote l'écran, donne les textes à dire et compte les points.
let D = null, vue = 'scene';
const VIDE = () => ({ faites: {}, votes: {}, heure: {}, but: {}, jeu: '', aveu: false, keller: {}, aides: {} });
let notes = { ...VIDE(), ...lire('glacier-mj', {}) };
const garder = () => ecrire('glacier-mj', notes);
const J = () => D.persos.slice(0, 6), P = id => D.persos.find(p => p.id === id), pre = id => P(id).nom.split(' ')[0], avec = id => pre(id) + (etat.noms[id] ? ` (${etat.noms[id]})` : '');
async function entrer(m, discret) {
  if (!window.crypto?.subtle) { $('#erreur').textContent = 'Ouvre la page en https.'; return; } $('#erreur').textContent = discret ? '' : 'Ouverture…';
  try { D = await ouvrirCoffre(m); } catch { $('#erreur').textContent = discret ? '' : 'Mot de passe incorrect.'; return; }
  try { sessionStorage.setItem('glacier-mdp', m); } catch { /* rien */ } $('#porte').hidden = true; $('#regie').hidden = false; dessiner(); relier(); veille();
}
$('#porte').onsubmit = e => { e.preventDefault(); entrer($('#mdp').value); }; $('#porte button').disabled = false;
function demander(t, p, oui, f) { const d = $('#d'); d.innerHTML = `<form method="dialog"><h2>${h(t)}</h2><p>${h(p)}</p><div class="rang"><button class="fort" value="oui">${h(oui)}</button><button value="non">Annuler</button></div></form>`; d.returnValue = ''; d.onclose = () => { if (d.returnValue === 'oui') f(d); }; d.showModal(); return d; }
function aller(i) {
  const s = D.etapes[i]; if (!s) return;
  Sync.maj(e => { e.etape = i; e.duree = s.duree; e.chrono = { cumul: 0, depuis: s.duree ? Date.now() : 0 }; e.profil = -1; e.film = Date.now(); e.lecture = null; e.zoom = null; e.panne = null; e.epi = -1; e.scores = null; if (s.acte && s.acte > (e.acteMax || 0)) { e.cellules += e.corse ? s.corse : s.cellules; e.acteMax = s.acte; } });
  vue = 'scene'; dessiner(); scrollTo(0, 0);
}
$('#suiv').onclick = () => { const s = D.etapes[etat.etape + 1]; if (s) demander(s.nom, "L'écran change tout de suite et le temps démarre.", 'Lancer', () => aller(etat.etape + 1)); };
$('#prec').onclick = () => demander("Revenir à l'étape précédente ?", "Le temps de l'étape repart de zéro.", 'Revenir', () => aller(etat.etape - 1));
$('#pause').onclick = () => Sync.maj(e => basculer(e.chrono)); $('#b-reste').onclick = () => Sync.maj(e => { e.reste = !e.reste; });
$('#regie header').addEventListener('click', e => { const b = e.target.closest('[data-min]'); if (b) Sync.maj(x => { x.duree = Math.max(1, x.duree + +b.dataset.min); }); });
function entete() {
  if (!D) return; const s = D.etapes[etat.etape], r = etat.duree * 60000 - ecoule(etat.chrono);
  $('#etape').textContent = s.nom; $('#temps').textContent = etat.duree ? (r < 0 ? '+' : '') + mmss(r) : 'Prêt'; $('#temps').classList.toggle('tard', etat.duree > 0 && r < 0);
  $('#prec').disabled = !etat.etape; $('#suiv').disabled = etat.etape === D.etapes.length - 1; $('#pause').textContent = etat.chrono.depuis ? 'Pause' : 'Reprendre'; $('#pause').disabled = !etat.duree; $('#b-reste').textContent = etat.reste ? 'Cacher le temps' : 'Montrer le temps'; $('#b-reste').setAttribute('aria-pressed', etat.reste);
}
setInterval(entete, 500);
const btn = (a, x, t, p, c) => `<button data-a="${a}" data-x="${h(x)}"${p === undefined ? '' : ` aria-pressed="${!!p}"`}${c ? ` class="${c}"` : ''}>${h(t)}</button>`;
const CAM = { A: 'Sas', S: 'Salle', C: 'Cuisine', K: 'Couloir', V: 'Vigie' };
const aide = (a, t, n) => `<details class="aide"${notes.aides[`${a}-${n}`] ? ' open' : ''} data-aide="${a}-${n}"><summary>${h(t.sujet)}</summary>${t.piece ? `<p><b>Avec la pièce ${t.piece} de ta réserve,</b> « ${h(D.pieces[t.piece].titre)} ». Donne-la à ${h(avec(D.actePiece[t.piece].qui))} avant le deuxième cran.</p>` : ''}<ol>${t.crans.map((c, k) => `<li>${h(c)}<div class="rang">${btn('aide', `${a}-${n}-${k}`, notes.aides[`${a}-${n}-${k}`] ? "Envoyée. Renvoyer" : "Envoyer à l'écran")}</div></li>`).join('')}</ol></details>`;
const VUES = {
  scene() {
    const i = etat.etape, s = D.etapes[i], a = s.acte, sp = {
      profils: () => `<section><h2>Profils à l'écran</h2><div class="rang">${D.persos.map((p, n) => btn('profil', n, avec(p.id), etat.profil === n)).join('')}${btn('profil', -1, 'Vue de la salle', etat.profil === -1)}</div></section>`,
      film: () => `<section><div class="rang">${btn('film', '', 'Relancer le film')}</div></section>`,
      cameras: () => `<section><h2>Sentinelle</h2><p>Batterie : <b>${etat.cellules}</b> cellules. Lectures faites : <b>${etat.vues.length}</b>. Regards privés utilisés : <b>${etat.prives.map(pre).join(', ') || 'aucun'}</b>.</p><div class="rang">${btn('cel', 1, 'Donner 1 cellule')}${btn('cel', -1, 'Retirer 1')}${a >= 2 ? btn('maint', '', etat.maint ? 'Maintenance ouverte' : 'Ouvrir la maintenance', etat.maint) : ''}</div>
        <h3>Panne secrète de ${h(avec(D.coupable))} (une fois, jusqu'à la fin de l'acte)</h3><p>Le nom de la caméra est sur son billet. Attends une minute ou deux avant d'appuyer, sans regarder ${h(avec(D.coupable))}. Si on s'étonne, réponds en Keller : « La batterie faiblit, une caméra s'est mise en veille. Elle reviendra. À vous. » Évite le couloir à l'acte III : il innocente Charlie.</p><div class="rang">${Object.entries(CAM).map(([k, n]) => btn('panne', k, n, etat.panne === k)).join('')}</div>
        <h3>Lire un message radio à l'écran</h3><div class="rang">${btn('radio', '', 'Écrire un message')}</div></section>
        <section><h2>Où devrait en être le groupe</h2><ul>${D.indices[a].reperes.map(t => `<li>${h(t)}</li>`).join('')}</ul></section>
        <section><h2>Aider</h2><p>Chaque question a trois crans, du plus discret au plus direct. Lis la phrase en Keller, ou envoie-la à l'écran.</p>${D.indices[a].aider.map((t, n) => aide(a, t, n)).join('')}</section>
        <section><h3>Brouiller, sans mentir sur un fait</h3><ul>${D.indices[a].brouiller.map(t => `<li>${h(t)}</li>`).join('')}</ul></section>`,
    }; sp.arrivee = sp.verite = sp.film;
    return `<section><h2>À faire</h2><div class="faire">${s.faire.map((t, k) => `<label><input type="checkbox" data-f="${i}-${k}"${notes.faites[i + '-' + k] ? ' checked' : ''}><span>${h(t)}</span></label>`).join('')}</div>${i < D.etapes.length - 1 ? `<div class="rang">${btn('suite', '', 'Étape suivante : ' + D.etapes[i + 1].nom, undefined, 'fort')}</div>` : ''}</section>
      ${s.dire ? `<section><h2>À dire</h2><div class="dire">${s.dire.map(t => `<p>${h(t)}</p>`).join('')}</div></section>` : ''}${sp[s.ecran]?.() || ''}${i === 0 ? `<section><h2>Difficulté</h2><p>Batterie : ${D.etapes.filter(x => x.acte).map(x => x.cellules).join(', ')} lectures en soirée normale, ${D.etapes.filter(x => x.acte).map(x => x.corse).join(', ')} en soirée corsée. Tu peux ajouter des lectures à tout moment.</p><div class="rang">${btn('corse', '', 'Normale', !etat.corse)}${btn('corse', 1, 'Corsée', etat.corse)}</div></section><section><h2>Qui joue qui</h2>${J().map(p => `<div class="champ"><label for="n-${p.id}">${h(pre(p.id))}</label><input id="n-${p.id}" data-nom="${p.id}" value="${h(etat.noms[p.id] || '')}" placeholder="Prénom" autocomplete="off"></div>`).join('')}<div class="rang">${btn('raz', '', 'Tout remettre à zéro')}</div></section>` : ''}`;
  },
  roles() {
    const { ambroise: a, keller: k, noe: n } = D.pnj, t = r => `<h2>${h(r.nom)}</h2><small>${h(r.quand)}</small><p>${h(r.jeu)}</p>`;
    return `<section>${t(a)}<h3>À glisser pendant le dîner</h3><ul>${J().map(p => `<li><b>${h(avec(p.id))} :</b> « ${h(a.phrases[p.id])} »</li>`).join('')}</ul></section>
      <section>${t(k)}<h3>Une vérification par acte, quand on la demande</h3><p>Une question sur Noé ou hors sujet ne compte pas : propose un autre nom. Celle sur Ambroise est la clé de l'acte III.</p>${[...J(), P('ambroise')].map(p => `<div class="faire"><label><input type="checkbox" data-k="${p.id}"${notes.keller[p.id] ? ' checked' : ''}><span><b>${h(pre(p.id))} :</b> « ${h(k.aide[p.id])} »</span></label></div>`).join('')}</section>
      <section>${t(n)}${n.qr.map(q => `<h3>${h(q[0])}</h3><p>${h(q[1])}</p>`).join('')}</section>`;
  },
  pieces() { return `<section><h2>Montrer à tous</h2><p>Quand quelqu'un montre une pièce au groupe, affiche-la ici : elle s'ouvre à l'écran et y reste consultable.</p></section>` + [1, 2, 3].map(a => `<section><h2>Acte ${['', 'I', 'II', 'III'][a]}</h2>${Object.entries(D.pieces).filter(([k]) => D.actePiece[k].acte === a).map(([k, p]) => `<h3>${k}. ${h(p.titre)}</h3><p>${D.actePiece[k].reserve ? `Dans ta réserve, à donner à ${h(avec(D.actePiece[k].qui))} si la table cale` : D.actePiece[k].mj ? 'Apportée par Noé, à poser sur la table à son arrivée' : `Dans l'enveloppe de ${h(avec(D.actePiece[k].qui))}`}. Vise : ${h(p.contre)}.</p><div class="rang">${btn('piece', k, etat.pieces.includes(k) ? "Montrer de nouveau" : "Montrer à l'écran")}${etat.pieces.includes(k) ? btn('retirer', k, 'Retirer') : ''}</div>`).join('')}</section>`).join(''); },
  final() {
    const r = resultat(), opt = v => '<option value="">Accuse…</option>' + J().map(p => `<option value="${p.id}"${v === p.id ? ' selected' : ''}>${h(avec(p.id))}</option>`).join('');
    return `<section><h2>Les bulletins</h2>${J().map(p => `<div class="champ tr"><span>${h(pre(p.id))}</span><select data-vote="${p.id}" aria-label="Accusation de ${h(pre(p.id))}">${opt(notes.votes[p.id])}</select>${btn('heure', p.id, 'Heure juste', notes.heure[p.id])}</div>`).join('')}<p>${h(D.textes.heure)} ${r.n ? `<b>${r.n} sur 6. ${h(pre(D.coupable))} ${r.dem ? 'arrive en tête : la vérité est trouvée.' : "n'arrive pas seul en tête : impuni."}</b>` : ''}</p>
      <label class="faire" style="display:block"><span><input type="checkbox" data-aveu style="width:1.2rem;height:1.2rem"${notes.aveu ? ' checked' : ''}> ${h(D.textes.aveu)}</span></label></section>
    <section><h2>La fin, à l'étape Épilogue</h2><div class="rang">${Object.entries(D.fins).map(([k, f]) => btn('fin', k, f.titre + (k === r.fin ? ' ✓' : ''), etat.fin === k && etat.epi < 0 && !etat.scores)).join('')}</div><h3>Ce qu'ils deviennent</h3><div class="rang">${J().map((p, n) => btn('epi', n, avec(p.id), etat.epi === n)).join('')}</div></section>
    <section><h2>Les buts personnels</h2>${J().filter(p => p.id !== D.coupable).map(p => `<h3>${h(avec(p.id))}</h3><p>${h(D.buts[p.id])}</p><div class="rang">${btn('but', p.id, notes.but[p.id] ? 'Atteint' : 'Pas atteint', notes.but[p.id])}</div>`).join('')}</section>
    <section><h2>Les points</h2><div class="champ"><label for="jeu">Meilleur rôle</label><select id="jeu" data-jeu><option value="">…</option>${J().map(p => `<option value="${p.id}"${notes.jeu === p.id ? ' selected' : ''}>${h(avec(p.id))}</option>`).join('')}</select></div><table>${r.pts.map(l => `<tr><td>${h(avec(l[0]))}</td><td><b>${l[1]}</b></td></tr>`).join('')}</table><div class="rang">${btn('scores', '', "Afficher les points")}</div></section>`;
  },
};
function resultat() {
  const v = {}, l = Object.values(notes.votes).filter(Boolean); l.forEach(x => { v[x] = (v[x] || 0) + 1; }); const c = D.coupable, max = Math.max(0, ...Object.entries(v).filter(([k]) => k !== c).map(x => x[1])), dem = (v[c] || 0) > max;
  const pts = J().map(({ id }) => [id, (id === c ? (notes.aveu ? 2 : l.length && !dem ? 5 : 0) : (notes.votes[id] === c ? 2 : 0) + (notes.heure[id] ? 1 : 0) + (notes.but[id] ? 2 : 0)) + (notes.jeu === id ? 1 : 0)]).sort((a, b) => b[1] - a[1]);
  return { n: l.length, dem, pts, fin: notes.aveu ? 'aveu' : !l.length ? '' : dem ? 'demasque' : 'impuni' };
}
const fin = () => { const i = D.etapes.findIndex(e => e.id === 'fin'); if (etat.etape !== i) aller(i); };
const ACT = {
  suite: () => $('#suiv').click(), profil: n => Sync.maj(e => { e.profil = +n; }), film: () => Sync.maj(e => { e.film = Date.now(); }),
  cel: n => Sync.maj(e => { e.cellules = Math.max(0, e.cellules + +n); }), maint: () => Sync.maj(e => { e.maint = !e.maint; }), panne: k => Sync.maj(e => { e.panne = e.panne === k ? null : k; }),
  radio() { const d = demander('Message radio', "Il s'affiche en grand sur l'écran.", 'Envoyer', () => { const t = $('#msg').value.trim(); if (t) Sync.maj(e => { e.message = { t, id: Date.now() }; }); }); $('p', d).insertAdjacentHTML('afterend', '<textarea id="msg" rows="3" maxlength="200" aria-label="Message"></textarea>'); },
  corse: x => Sync.maj(e => { e.corse = !!x; }),
  aide: x => { const [a, n, k] = x.split('-'); notes.aides[x] = true; notes.aides[`${a}-${n}`] = true; garder(); Sync.maj(e => { e.message = { t: D.indices[a].aider[n].crans[k], id: Date.now() }; }); dessiner(); },
  piece: k => Sync.maj(e => { if (!e.pieces.includes(k)) e.pieces.push(k); e.zoom = k; }), retirer: k => Sync.maj(e => { e.pieces = e.pieces.filter(x => x !== k); if (e.zoom === k) e.zoom = null; }),
  heure: id => { notes.heure[id] = !notes.heure[id]; garder(); dessiner(); }, but: id => { notes.but[id] = !notes.but[id]; garder(); dessiner(); },
  fin: k => { fin(); Sync.maj(e => { e.fin = k; e.epi = -1; e.scores = null; }); vue = 'final'; dessiner(); }, epi: n => { fin(); Sync.maj(e => { e.epi = +n; e.scores = null; }); vue = 'final'; dessiner(); }, scores: () => { fin(); Sync.maj(e => { e.scores = resultat().pts; }); vue = 'final'; dessiner(); },
  raz: () => demander('Tout remettre à zéro ?', 'Les lectures, les pièces et tes notes seront effacées. Les prénoms restent.', 'Effacer', () => { notes = VIDE(); garder(); Sync.maj(e => { const n = e.noms, c = e.corse; for (const k of Object.keys(e)) delete e[k]; Object.assign(e, NEUF(), { noms: n, corse: c, cree: Date.now() }); }); dessiner(); }),
};
function dessiner() { if (!D) return; $$('#menu button').forEach(b => b.setAttribute('aria-pressed', b.dataset.v === vue)); const f = document.activeElement?.id; $('#vue').innerHTML = VUES[vue](); if (f) document.getElementById(f)?.focus(); entete(); }
$('#menu').onclick = e => { const b = e.target.closest('[data-v]'); if (b) { vue = b.dataset.v; dessiner(); scrollTo(0, 0); } };
$('#vue').addEventListener('click', e => { const b = e.target.closest('[data-a]'); if (b) ACT[b.dataset.a](b.dataset.x); });
$('#vue').addEventListener('toggle', e => { const k = e.target.dataset?.aide; if (k) { notes.aides[k] = e.target.open; garder(); } }, true);
$('#vue').addEventListener('change', e => { const t = e.target, d = t.dataset; if (d.nom) return Sync.maj(x => { x.noms = { ...x.noms, [d.nom]: t.value.trim().slice(0, 20) }; }); if (d.f) notes.faites[d.f] = t.checked; else if (d.k) notes.keller[d.k] = t.checked; else if (d.vote) notes.votes[d.vote] = t.value; else if ('aveu' in d) notes.aveu = t.checked; else if ('jeu' in d) notes.jeu = t.value; garder(); if (vue === 'final') dessiner(); });

let pair, conn, essai, code = (location.hash.slice(1) || lire('glacier-ecran', '')).toUpperCase();
let mot = ['', false, false];
function dire(...a) { mot = a; statut(); }
function statut() { const r = Relais.actif(), direct = conn?.open || window.opener; if (r && !direct) { ecrire('glacier-ecran', code); afficherLien(`Reliée à l'écran ${code}, par internet.`, true); } else if (!direct && code && mot[2]) afficherLien((Relais.ouvertes() ? `Recherche de l'écran ${code}…` : mot[0]) + ` (${Relais.bilan()})`, false, true); else afficherLien(...mot); }
let dernLien = '';
function afficherLien(t, ok, s) { const cle = t + ok + s; if (cle === dernLien) return; dernLien = cle; const l = $('#lien'); l.className = ok ? 'ok' : ''; l.innerHTML = h(t) + (s ? ' <button id="saisir">Saisir le code</button>' : ''); }
function relier() { if (window.opener) { Sync.ouvrir(window.opener); return dire("Reliée à l'écran, sur cet ordinateur.", true); } try { Sync.canal?.postMessage({ glacier: 1, bonjour: 1 }); } catch { /* seul */ } if (!code) return dire("Sur le même ordinateur, la liaison est automatique.", false, true); Relais.suivre(code, statut); if (!window.Peer) return dire('Liaison directe indisponible. Essai par internet…', false, true); connecter(); }
function connecter() {
  clearTimeout(essai); if (conn?.open) return; dire(`Connexion à l'écran ${code}…`, false, true);
  const app = () => { conn = pair.connect(ID_PAIR(code), { reliable: true }); Sync.brancher(conn); const c = conn; c.on('open', () => { ecrire('glacier-ecran', code); dire(`Reliée à l'écran ${code}.`, true); }); c.on('close', () => { if (c === conn) rater('Liaison coupée. Nouvel essai…'); }); };
  if (pair && pair.open && !pair.destroyed && !pair.disconnected) { const vieux = conn; app(); vieux?.close(); } else { pair?.destroy(); pair = new Peer(window.GLACIER_PAIR || {}); Relais.parAnnuaire(pair, ID_PAIR(code)); pair.on('open', app); const p = pair; pair.on('disconnected', () => setTimeout(() => { if (p === pair && !p.destroyed && p.disconnected) p.reconnect(); }, 2000)); pair.on('error', e => rater(e.type === 'peer-unavailable' ? `Écran ${code} introuvable. Appuie sur « Régie » sur l'écran.` : 'Pas de liaison. Vérifie la connexion internet.')); }
  essai = setTimeout(() => { if (!conn?.open) { if (!pair?.open || pair.disconnected) { pair?.destroy(); pair = null; } connecter(); } }, Relais.actif() ? 60000 : 12000);
}
function rater(t) { dire(t, false, true); clearTimeout(essai); essai = setTimeout(connecter, Relais.actif() ? 60000 : 4000); }
document.addEventListener('visibilitychange', () => { if (D && code && !window.opener && document.visibilityState === 'visible' && !conn?.open) connecter(); });
$('#lien').onclick = e => { if (e.target.id !== 'saisir') return; const d = demander("Code de l'écran", "Il s'affiche quand on appuie sur « Régie » sur l'écran.", 'Relier', () => { const v = $('#cod').value.trim().toUpperCase(); if (v) { code = v; conn?.close(); pair?.destroy(); pair = null; Relais.suivre(code, statut); connecter(); } }); $('p', d).insertAdjacentHTML('afterend', `<input id="cod" maxlength="6" autocomplete="off" value="${h(code)}" aria-label="Code">`); };
Sync.ecouteurs.push(() => { if (!D) return; if (document.activeElement?.dataset?.nom) return entete(); dessiner(); });
{ let m; try { m = sessionStorage.getItem('glacier-mdp'); } catch { /* rien */ } if (m) entrer(m, true); }
