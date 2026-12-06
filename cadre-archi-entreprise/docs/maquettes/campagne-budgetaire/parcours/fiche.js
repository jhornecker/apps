/* Fiche d'arbitrage commune à la grille et à la Roadmap (tiroir à droite). */
let fiche = null, onglet = 'arbitrer', stylo = false, apresFiche = () => {}
function installerFiche(rafraichir) {
  apresFiche = rafraichir
  document.body.insertAdjacentHTML('beforeend', `<div class="voile" id="voile"></div>
<aside class="tiroir" id="tiroir" role="dialog" aria-modal="true" aria-labelledby="t-titre">
 <header><div><a class="id" id="t-id" target="_blank" rel="noopener" title="Ouvrir la fiche de l'initiative dans un nouvel onglet"></a><h2 id="t-titre"></h2><span class="m petit" id="t-sous"></span></div><button class="stylo" id="t-stylo" type="button" aria-pressed="false" title="Modifier cette initiative seulement, sans passer toute la page en édition">✎</button><button class="x" aria-label="Fermer" id="t-fermer">×</button></header>
 <div class="onglets" role="tablist"><button role="tab" data-o="arbitrer" aria-selected="true">Arbitrer</button><button role="tab" data-o="detail" aria-selected="false">🔍 Détail</button><button role="tab" data-o="ajuster" aria-selected="false">✎ Ajuster</button></div>
 <div class="contenu" id="t-contenu"></div>
</aside>`)
  document.querySelectorAll('#tiroir .onglets button').forEach((b) => b.onclick = () => { onglet = b.dataset.o; rendreFiche() })
  document.getElementById('t-fermer').onclick = fermerFiche
  document.getElementById('t-stylo').onclick = () => { stylo = !stylo; rendreFiche() }
  document.getElementById('voile').onclick = fermerFiche
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && fiche) fermerFiche() })
}
function ouvrirFiche(id) { fiche = id; onglet = 'arbitrer'; stylo = false; document.body.classList.add('ouvert'); rendreFiche(); document.getElementById('t-fermer').focus() }
function fermerFiche() { fiche = null; document.body.classList.remove('ouvert') }
function rendreFiche() {
  const i = initiative(fiche), a = atterrissage(), edite = etat.edition || stylo, dis = edite ? '' : ' disabled'
  const st = document.getElementById('t-stylo')
  st.hidden = etat.edition; st.setAttribute('aria-pressed', String(stylo)); st.classList.toggle('on', stylo)
  const tid = document.getElementById('t-id')
  tid.textContent = i.id; tid.href = `initiative.html?id=${i.id}`
  document.getElementById('t-titre').textContent = i.titre
  document.getElementById('t-sous').innerHTML = `<span class="ptf t-${i.ptf}">${nomPtf(i.ptf)}</span> · ${i.prio} · ${i.retenue ? 'retenue' : i.projetee ? 'projetée' : 'ni retenue ni projetée'}`
  document.querySelectorAll('#tiroir .onglets button').forEach((b) => b.setAttribute('aria-selected', String(b.dataset.o === onglet)))
  const report = reportDe(i), ante = i.anterieur ?? 0
  let h = ''
  if (onglet === 'arbitrer') h = `
   <div class="lignes">
    <span>Retenue dans la campagne de période</span><input type="checkbox" id="f-ret"${i.retenue ? ' checked' : ''}${dis}>
    <span>Projetée dans l'annuelle</span><input type="checkbox" id="f-proj"${i.retenue || i.projetee ? ' checked' : ''}${i.retenue ? ' disabled' : dis}>
    <span>Priorité</span>${champPrio(i, dis)}
    <span>Démarrage</span>${champDemarrage(i, dis)}
    <span>Build 2027 (K€)</span><input class="champ" type="number" step="10" id="f-build" value="${i.build}"${dis}>
    ${ante ? `<span>dont années précédentes (K€)</span><span class="n">${fmt(ante)}</span>` : ''}
    <span>dont années suivantes, report (K€)</span><span class="n">${fmt(report)}</span>
   </div>
   <div class="calc"><span class="eg">Atterrissage projeté de l'exercice</span><span class="eg" style="color:${couleur(a.ecart)}">${fmt(a.total)} K€ (${signe(a.ecart)})</span></div>
   <label class="k" for="f-annot">Annotation d'arbitrage</label><textarea id="f-annot" rows="2" class="champ" style="width:100%;text-align:left"${dis}>${i.retenue ? '' : 'Reportée à la campagne suivante.'}</textarea>
   ${edite ? '' : '<p class="m petit">Clique sur ✎ en haut de la fiche pour modifier cette initiative seule.</p>'}`
  if (onglet === 'detail') h = `
   <div class="calc"><span>Coût total demandé (K€)</span><span>${fmt(i.cout)}</span><span>Coût total alloué</span><span>${fmt(i.cout)}</span>${ante ? `<span>dont années précédentes</span><span>${fmt(ante)}</span>` : ''}<span>dont 2027 (build)</span><span>${fmt(i.build)}</span><span>dont années suivantes (report)</span><span>${fmt(report)}</span></div>
   <a href="initiative.html?id=${i.id}" target="_blank" rel="noopener" class="petit">Ouvrir la fiche complète de ${i.id} ↗</a>`
  if (onglet === 'ajuster') {
    const k = dernierTrimestreClos(i.ptf), v = i.demarrage ? revueRaf(i, k) : null
    h = !v ? '<p class="m">Pas encore datée : rien à revoir. Le coût total se change dans l\'onglet Détail de la fiche complète.</p>' : `
   <p class="petit m" style="margin:0">Reste à faire, revu à tout moment : l'initiative vit sa vie, indépendamment de l'arbitrage du trimestre (RV29). Passé arrêté à ${k ? 'fin T' + k : 'aujourd\'hui (aucun trimestre clos)'}.</p>
   <div class="calc"><span>Coût total</span><span>${fmt(v.coutAvant)}</span><span>Passé</span><span>${fmt(v.passe)}</span><span>Reste au budget</span><span>${fmt(v.resteBudget)}</span></div>
   <div class="lignes">
    <span>Features livrées (%)</span><input class="champ" type="number" min="0" max="100" step="5" id="a-feat" value="${v.features}" placeholder="%"${dis}>
    <span>Reste à faire (K€)</span><input class="champ" type="number" min="0" step="10" id="a-raf" value="${Math.round(v.raf)}"${dis}>
    <span>Durée restante</span><select class="champ" style="width:auto" id="a-duree"${dis}>${[1, 2, 3, 4, 5, 6, 7, 8].map((n) => `<option value="${n}"${n === v.duree ? ' selected' : ''}>${n} trim.${n === v.dureeDef ? ' (plan)' : n > v.dureeDef ? ` (+${n - v.dureeDef})` : ` (−${v.dureeDef - n})`}</option>`).join('')}</select>
    <span>Motif</span><input class="champ" style="width:14rem;text-align:left" id="a-motif" placeholder="facultatif, conseillé" value="${v.motif}"${dis}>
   </div>
   <div class="calc"><span class="eg">Coût total revu</span><span class="eg" style="color:${v.ecart > 0 ? 'var(--att)' : 'inherit'}">${v.ecart ? `${fmt(v.coutAvant)} → <b>${fmt(v.passe + v.raf)}</b> (${signe(v.ecart)})` : 'inchangé'}</span><span>Par trimestre</span><span>${fmt(v.raf / v.duree)}</span></div>
   ${v.ecart > 0 ? '<div class="alerte"><span>Hausse du coût total : tracée comme un ajustement (historique, motif). Une campagne déjà close ne bouge pas ; la hausse se voit tout de suite dans l\'atterrissage et dans le reste à faire de la campagne suivante.</span></div>' : ''}
   ${edite ? '' : '<p class="m petit">Clique sur ✎ en haut de la fiche pour modifier.</p>'}`
  }
  const el = document.getElementById('t-contenu'); el.innerHTML = h
  brancherChamps(el, apresFiche)
  const r = document.getElementById('f-ret'); if (r) r.onchange = () => { changer(i.id, 'retenue', r.checked); apresFiche() }
  const p = document.getElementById('f-proj'); if (p) p.onchange = () => { changer(i.id, 'projetee', p.checked); apresFiche() }
  const kA = dernierTrimestreClos(i.ptf), aRaf = (id, champ, v) => { majRaf(i.id, kA, champ, v); apresFiche() }
  const ar = document.getElementById('a-raf'); if (ar) ar.onchange = () => aRaf(i.id, 'raf', Math.max(0, +ar.value || 0))
  const ad = document.getElementById('a-duree'); if (ad) ad.onchange = () => aRaf(i.id, 'duree', +ad.value)
  const af = document.getElementById('a-feat'); if (af) af.onchange = () => aRaf(i.id, 'features', af.value === '' ? '' : +af.value)
  const am = document.getElementById('a-motif'); if (am) am.onchange = () => aRaf(i.id, 'motif', am.value)
  const b = document.getElementById('f-build'); if (b) b.onchange = () => { changer(i.id, 'build', b.value); apresFiche() }
}
