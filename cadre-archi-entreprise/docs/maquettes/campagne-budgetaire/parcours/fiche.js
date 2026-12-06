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
  const report = Math.max(0, i.cout - i.build)
  let h = ''
  if (onglet === 'arbitrer') h = `
   <div class="lignes">
    <span>Retenue dans la campagne de période</span><input type="checkbox" id="f-ret"${i.retenue ? ' checked' : ''}${dis}>
    <span>Projetée dans l'annuelle</span><input type="checkbox" id="f-proj"${i.retenue || i.projetee ? ' checked' : ''}${i.retenue ? ' disabled' : dis}>
    <span>Priorité</span>${champPrio(i, dis)}
    <span>Démarrage</span>${champDemarrage(i, dis)}
    <span>Build 2027 (K€)</span><input class="champ" type="number" step="10" id="f-build" value="${i.build}"${dis}>
    <span>Report 2028 (K€)</span><span class="n">${fmt(report)}</span>
   </div>
   <div class="calc"><span class="eg">Atterrissage projeté de l'exercice</span><span class="eg" style="color:${couleur(a.ecart)}">${fmt(a.total)} K€ (${signe(a.ecart)})</span></div>
   <label class="k" for="f-annot">Annotation d'arbitrage</label><textarea id="f-annot" rows="2" class="champ" style="width:100%;text-align:left"${dis}>${i.retenue ? '' : 'Reportée à la campagne suivante.'}</textarea>
   ${edite ? '' : '<p class="m petit">Clique sur ✎ en haut de la fiche pour modifier cette initiative seule.</p>'}`
  if (onglet === 'detail') h = `
   <div class="calc"><span>Coût total demandé (K€)</span><span>${fmt(i.cout)}</span><span>Coût total alloué</span><span>${fmt(i.cout)}</span><span>Build 2027</span><span>${fmt(i.build)}</span><span>Report 2028</span><span>${fmt(report)}</span></div>
   <a href="initiative.html?id=${i.id}" target="_blank" rel="noopener" class="petit">Ouvrir la fiche complète de ${i.id} ↗</a>`
  if (onglet === 'ajuster') h = `
   <div class="lignes"><span>Nouveau coût total (K€)</span><input class="champ" type="number" value="${i.cout}"${dis}><span>Motif</span><input class="champ" style="width:14rem;text-align:left" placeholder="facultatif"${dis}></div>
   <button class="btn p"${dis}>Acter l'ajustement</button><p class="m petit">Onglet inchangé depuis L6 (hausse ou baisse, sans plafond).</p>`
  const el = document.getElementById('t-contenu'); el.innerHTML = h
  brancherChamps(el, apresFiche)
  const r = document.getElementById('f-ret'); if (r) r.onchange = () => { changer(i.id, 'retenue', r.checked); apresFiche() }
  const p = document.getElementById('f-proj'); if (p) p.onchange = () => { changer(i.id, 'projetee', p.checked); apresFiche() }
  const b = document.getElementById('f-build'); if (b) b.onchange = () => { changer(i.id, 'build', b.value); apresFiche() }
}
