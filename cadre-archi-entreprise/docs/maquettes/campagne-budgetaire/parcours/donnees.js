/* Maquette cliquable : données fictives et calculs partagés par les pages (montants en K€).
   Ce que l'on change dans une page (retenir, projeter, build, mode édition, clôture) est gardé dans le navigateur
   pour être vu dans les autres pages ; « Réinitialiser » remet la maquette à zéro. */
const CLE = 'cadre-maquette-parcours-campagne-v5'

const EXERCICE = { nom: 'Budget 2027', enveloppe: 24000, structure: 5000, run: 7500, reliquats: 1500 }
/* Pas de cadence (F16, 6 décembre) : les portefeuilles se cochent à chaque ouverture de campagne. */
const PORTEFEUILLES = [
  { id: 'dig', nom: 'Digital', enveloppe: 4000 },
  { id: 'fin', nom: 'Finance', enveloppe: 2400 },
  { id: 'dat', nom: 'Data', enveloppe: 2400 },
]
const RESERVE = 1200
/* F20 Q3 : report = ce qui tombe après l'exercice (coût total − années précédentes − build de l'exercice) */
const reportDe = (i) => Math.max(0, i.cout - (i.anterieur ?? 0) - i.build)
const MOIS = ['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.']
/* Une campagne annuelle (projection, tous portefeuilles) coexiste avec les campagnes de période,
   chacune sur les portefeuilles cochés à son ouverture ; les campagnes « à ouvrir » reprennent ceux de la précédente de même durée. */
const TOUS = ['dig', 'fin', 'dat']
const CAMPAGNES = [
  { id: 'A', nom: 'Campagne annuelle 2027', court: 'Annuelle', nature: 'annuelle', debut: 0, mois: 12, ptfs: TOUS },
  { id: 'T1', nom: 'Campagne T1 2027', court: 'T1', nature: 'periode', debut: 0, mois: 3, ptfs: ['dig', 'dat'] },
  { id: 'S1', nom: 'Campagne S1 2027', court: 'S1', nature: 'periode', debut: 0, mois: 6, ptfs: ['fin'] },
  { id: 'T2', nom: 'Campagne T2 2027', court: 'T2', nature: 'periode', debut: 3, mois: 3, ptfs: ['dig', 'dat'] },
  { id: 'T3', nom: 'Campagne T3 2027', court: 'T3', nature: 'periode', debut: 6, mois: 3, ptfs: ['dig', 'dat'] },
  { id: 'S2', nom: 'Campagne S2 2027', court: 'S2', nature: 'periode', debut: 6, mois: 6, ptfs: ['fin'] },
  { id: 'T4', nom: 'Campagne T4 2027', court: 'T4', nature: 'periode', debut: 9, mois: 3, ptfs: ['dig', 'dat'] },
]
const INITIATIVES = [
  { id: 'INI-001', titre: 'Portail self-service distributeurs', ptf: 'dig', prio: 'P1', demarrage: 1, duree: 4, build: 2400, cout: 3100, anterieur: 300 }, /* commencée en 2026 : 300 dépensés avant 2027 (F20 Q3) */
  { id: 'INI-009', titre: 'Refonte de la facturation', ptf: 'fin', prio: 'P1', demarrage: 1, duree: 4, build: 1600, cout: 1600 },
  { id: 'INI-006', titre: 'Référentiel client unique', ptf: 'dat', prio: 'P2', demarrage: 1, duree: 2, build: 1400, cout: 1400 },
  { id: 'INI-012', titre: 'Signature électronique des contrats', ptf: 'dig', prio: 'P2', demarrage: 1, duree: 2, build: 900, cout: 900 },
  { id: 'INI-015', titre: 'Tableau de bord du risque', ptf: 'dat', prio: 'P3', demarrage: 2, duree: 2, build: 400, cout: 400 },
  { id: 'INI-018', titre: 'Mobilité des équipes terrain', ptf: 'dig', prio: 'P3', demarrage: 3, duree: 2, build: 260, cout: 520 },
  { id: 'INI-020', titre: 'Socle data lake', ptf: 'dat', prio: 'P3', demarrage: null, souhait: 2, duree: 3, build: 450, cout: 600 },
  { id: 'INI-022', titre: 'GED des pièces comptables', ptf: 'fin', prio: 'P4', demarrage: null, souhait: 3, duree: 2, build: 300, cout: 300 },
  { id: 'INI-024', titre: 'Assistant conversationnel client', ptf: 'dig', prio: 'P4', demarrage: null, souhait: 4, duree: 2, build: 210, cout: 210 },
  /* RV5 : créées sans montant ; elles n'entrent dans aucune campagne tant qu'elles ne sont pas chiffrées. */
  { id: 'INI-031', titre: 'Espace documentaire partenaires', ptf: 'dig', prio: 'P3', demarrage: null, duree: 2, build: 0, cout: 0, sansBudget: true },
  { id: 'INI-033', titre: 'Qualité des données de référence', ptf: 'dat', prio: 'P4', demarrage: null, duree: 2, build: 0, cout: 0, sansBudget: true },
]

function etatDepart() {
  return {
    edition: false, campagne: 'T1',
    retenues: ['INI-001', 'INI-009', 'INI-006', 'INI-012', 'INI-015', 'INI-018'],
    /* 1b : campagne dans laquelle chaque initiative a été retenue */
    dans: { 'INI-001': 'T1', 'INI-006': 'T1', 'INI-012': 'T1', 'INI-015': 'T1', 'INI-018': 'T1', 'INI-009': 'S1' },
    bilans: {}, raf: {},
    projetees: ['INI-020', 'INI-022', 'INI-024'],
    builds: {}, prios: {}, demarrages: {}, cloturees: [], ouvertes: ['A', 'T1', 'S1'],
  }
}
function lire() {
  try { const s = JSON.parse(localStorage.getItem(CLE) || 'null'); if (s && Array.isArray(s.retenues) && s.dans && s.bilans) return s } catch (e) { /* stockage indisponible */ }
  return etatDepart()
}
let etat = lire()
function sauver() { try { localStorage.setItem(CLE, JSON.stringify(etat)) } catch (e) { /* stockage indisponible */ } }
function reinitialiser() { etat = etatDepart(); sauver(); location.reload() }

const fmt = (n) => Math.round(n).toLocaleString('fr-FR')
const signe = (n) => (n > 0 ? '+' : n < 0 ? '−' : '') + fmt(Math.abs(n))
const pct = (n, base) => (base ? (n > 0 ? '+' : n < 0 ? '−' : '') + Math.round(Math.abs(n) / base * 100) + ' %' : '—')
const couleur = (n) => (n > 0 ? 'var(--att)' : 'var(--ok)')
const ptf = (id) => PORTEFEUILLES.find((p) => p.id === id)
const nomPtf = (id) => ptf(id).nom
const campagne = (id) => CAMPAGNES.find((c) => c.id === id)

function initiative(id) {
  const i = INITIATIVES.find((x) => x.id === id)
  const dem = (etat.demarrages || {})[id]
  const x = { ...i, demarrage: dem === undefined ? i.demarrage : dem, build: etat.builds[id] ?? i.build, prio: etat.prios[id] ?? i.prio, retenue: etat.retenues.includes(id), dans: etat.retenues.includes(id) ? (etat.dans[id] ?? null) : null, projetee: !etat.retenues.includes(id) && etat.projetees.includes(id) }
  /* RV29 : reste à faire revu en fin de campagne. On garde le passé (plan des trimestres écoulés), on répartit le RAF
     à parts égales sur la nouvelle durée restante ; ce qui dépasse 2027 part en report. Nouveau coût total = passé + RAF :
     si le RAF dépasse le budget restant, le coût total augmente, tracé comme un ajustement (L6). */
  const r = (etat.raf || {})[id]
  if (!r || !x.demarrage) return x
  const plan = [1, 2, 3, 4].map((t) => planT(x, t)), passe = plan.slice(0, r.k).reduce((s, v) => s + v, 0)
  const dans2027 = Math.min(r.duree, 4 - r.k)
  return { ...x, raf: { ...r, passe, plan, coutAvant: x.cout, report: r.raf - r.raf * dans2027 / r.duree }, build: passe + r.raf * dans2027 / r.duree, cout: passe + r.raf, coutAvant: x.cout }
}
const toutes = () => INITIATIVES.filter((i) => !i.sansBudget).map((i) => initiative(i.id))
const sansBudget = (ptfs) => INITIATIVES.filter((i) => i.sansBudget && (!ptfs || ptfs.includes(i.ptf)))
/* 1a : le build 2027 se répartit à parts égales sur les trimestres de 2027 où l'initiative court. */
/* Plan d'origine : le build 2027 réparti à parts égales sur les trimestres de 2027 où l'initiative court. */
function planT(i, t) {
  if (!i.demarrage) return 0
  const fin = Math.min(4, i.demarrage + i.duree - 1)
  return t >= i.demarrage && t <= fin ? i.build / (fin - i.demarrage + 1) : 0
}
/* 1a + RV29 : consommation d'un trimestre ; après un RAF revu, le RAF se répartit sur la nouvelle durée restante. */
function consoTrimestre(i, t) {
  if (!i.raf) return planT(i, t)
  if (t <= i.raf.k) return i.raf.plan[t - 1]
  return t <= i.raf.k + i.raf.duree ? i.raf.raf / i.raf.duree : 0
}
const trimestresDe = (c) => [1, 2, 3, 4].filter((t) => (t - 1) * 3 >= c.debut && (t - 1) * 3 < c.debut + c.mois)
const buildPeriode = (i, c) => trimestresDe(c).reduce((s, t) => s + consoTrimestre(i, t), 0)

/* Règles (RV1, RV7, RV26, RV27) :
   - disponible de l'exercice = enveloppe − structure − run existant − reliquats ;
   - base d'une campagne de période = Σ (enveloppe − passé) de ses portefeuilles × mois ÷ mois restants (RV29) ; base de l'annuelle = disponible ;
   - retenu d'une campagne de période = build des initiatives retenues QUI TOMBE DANS SA PÉRIODE (1a), quelle que soit
     la campagne qui les a retenues ; l'annuelle compte le build 2027 entier des retenues et des projetées ;
   - chaque initiative retenue l'est dans une campagne (1b) ; à la clôture, le bilan est figé dans le snapshot final ;
   - atterrissage à périmètre constant, par portefeuille et par trimestre : trimestre traité (campagne ouverte ou clôturée)
     = ce qui y est consommé ; trimestre non traité = sa base, ou ce qui y est déjà engagé si c'est plus ; + la réserve. */
const disponible = () => EXERCICE.enveloppe - EXERCICE.structure - EXERCICE.run - EXERCICE.reliquats
const etatCampagne = (c) => (etat.cloturees.includes(c.id) ? 'cloturee' : etat.ouvertes.includes(c.id) ? 'en_cours' : 'prevue')
const LIBELLE_ETAT = { cloturee: 'clôturée', en_cours: 'en cours', prevue: 'à ouvrir' }
const periode = (c) => `${MOIS[c.debut]} → ${MOIS[c.debut + c.mois - 1]}`
const portee = (c) => (c.nature === 'annuelle' ? 'tous les portefeuilles' : c.ptfs.map(nomPtf).join(', '))
/* RV29 : la base d'une campagne de période = (enveloppe − passé des campagnes précédentes) au prorata des mois qui restent.
   Le passé d'une campagne clôturée est son bilan figé ; sinon sa consommation courante. */
function passeAvant(p, c) {
  return CAMPAGNES.filter((x) => x.nature === 'periode' && x.ptfs.includes(p) && x.debut + x.mois <= c.debut)
    .reduce((s, x) => s + (bilanFige(x)?.parPtf[p] ?? consoPtf(p, x)), 0)
}
const basePtf = (p, c) => (ptf(p).enveloppe - passeAvant(p, c)) * c.mois / (12 - c.debut)
const baseCampagne = (c) => (c.nature === 'annuelle' ? disponible() : c.ptfs.reduce((s, p) => s + basePtf(p, c), 0))
const retenuPtf = (p) => toutes().filter((i) => i.retenue && (!p || i.ptf === p)).reduce((s, i) => s + i.build, 0)
const projetePtf = (p) => toutes().filter((i) => i.projetee && (!p || i.ptf === p)).reduce((s, i) => s + i.build, 0)
const consoPtf = (p, c) => toutes().filter((i) => i.retenue && i.ptf === p).reduce((s, i) => s + buildPeriode(i, c), 0)
const bilanFige = (c) => (etatCampagne(c) === 'cloturee' ? etat.bilans[c.id] ?? null : null)
function retenuCampagne(c) {
  if (etatCampagne(c) === 'prevue') return 0
  if (c.nature === 'annuelle') return retenuPtf() + projetePtf()
  const f = bilanFige(c)
  return f ? f.retenu : c.ptfs.reduce((s, p) => s + consoPtf(p, c), 0)
}
/* Fige le bilan d'une campagne de période dans son snapshot final (maquette : dans l'état local). */
function figerBilan(c) {
  const parPtf = Object.fromEntries(c.ptfs.map((p) => [p, consoPtf(p, c)]))
  /* RV21 (B) : la clôture d'une campagne de période trace aussi la projection de l'annuelle (« Projection après T1 »). */
  const at = atterrissage()
  etat.bilans[c.id] = { base: baseCampagne(c), parPtfBase: Object.fromEntries(c.ptfs.map((p) => [p, basePtf(p, c)])), parPtf, retenu: Object.values(parPtf).reduce((s, x) => s + x, 0), projection: at.projection, atterrissage: at.total }
}
/* RV29 : revue du reste à faire, partagée par la clôture (k = dernier trimestre de la campagne) et par l'onglet Ajuster
   de la fiche (k = dernier trimestre clos du portefeuille) : l'initiative vit sa vie, la hausse est tracée. */
const dernierTrimestreClos = (p) => Math.max(0, ...CAMPAGNES.filter((c) => c.nature === 'periode' && c.ptfs.includes(p) && etatCampagne(c) === 'cloturee').flatMap(trimestresDe))
function revueRaf(i, k) {
  const r = i.raf && i.raf.k === k ? i.raf : null
  /* F14 Q2 : le passé comprend ce qui a été dépensé avant l'exercice */
  const passe = r ? r.passe : (i.anterieur ?? 0) + [1, 2, 3, 4].filter((t) => t <= k).reduce((s, t) => s + consoTrimestre(i, t), 0)
  const coutAvant = r ? r.coutAvant : i.cout, resteBudget = coutAvant - passe, raf = r ? r.raf : resteBudget
  const dureeDef = Math.max(1, i.demarrage + i.duree - 1 - k), duree = r ? r.duree : dureeDef
  return { k, passe, coutAvant, resteBudget, raf, duree, dureeDef, features: r?.features ?? '', ecart: raf - resteBudget, motif: r?.motif ?? '' }
}
function majRaf(id, k, champ, v) {
  const v0 = revueRaf(initiative(id), k)
  etat.raf[id] = { k, raf: v0.raf, duree: v0.duree, features: v0.features, motif: v0.motif, [champ]: v }
  sauver()
}
const initiativesDe = (c) => toutes().filter((i) => c.ptfs.includes(i.ptf))
/* Trimestres traités pour un portefeuille : couverts par une de ses campagnes de période ouvertes ou clôturées. */
const traite = (p, t) => CAMPAGNES.some((c) => c.nature === 'periode' && c.ptfs.includes(p) && etatCampagne(c) !== 'prevue' && trimestresDe(c).includes(t))
const moisTraites = (p) => [1, 2, 3, 4].filter((t) => traite(p, t)).length * 3
/* Base réévaluée d'un trimestre non traité : (enveloppe − consommé des trimestres traités) ÷ trimestres restants (L8, Q1). */
function baseReevaluee(p) {
  const T = [1, 2, 3, 4], tr = T.filter((t) => traite(p, t)), nt = T.length - tr.length
  const consomme = tr.reduce((s, t) => s + toutes().filter((i) => i.retenue && i.ptf === p).reduce((a, i) => a + consoTrimestre(i, t), 0), 0)
  return nt ? Math.max(0, ptf(p).enveloppe - consomme) / nt : 0
}
/* Repère d'un trimestre dans les vues Budget (L8, Q3) : la même base que l'atterrissage. Trimestre traité : base de sa
   campagne (figée si clôturée) au prorata de ses trimestres ; non traité : base réévaluée. Dans l'appli, les reliquats
   qui tombent dans le trimestre s'y ajoutent (ils sont dans la barre, en hachuré) ; la maquette n'en a pas par trimestre. */
function baseTrimestre(p, t) {
  const c = CAMPAGNES.find((x) => x.nature === 'periode' && x.ptfs.includes(p) && etatCampagne(x) !== 'prevue' && trimestresDe(x).includes(t))
  return c ? baseAffichee(p, c) / trimestresDe(c).length : baseReevaluee(p)
}
function atterrissagePtf(p) {
  /* Décision du 6 décembre (L8, Q1) : une seule base. Pour un trimestre non traité, la base est la base de travail
     réévaluée, (enveloppe − consommé des trimestres traités) ÷ trimestres restants, ou le déjà engagé (RAF compris) si c'est plus. */
  const x = ptf(p), conso = (t) => toutes().filter((i) => i.retenue && i.ptf === p).reduce((s, i) => s + consoTrimestre(i, t), 0)
  const T = [1, 2, 3, 4], tr = T.filter((t) => traite(p, t)), consomme = tr.reduce((s, t) => s + conso(t), 0)
  const nt = T.length - tr.length, bq = baseReevaluee(p)
  let restant = 0
  for (const t of T) if (!traite(p, t)) restant += Math.max(bq, conso(t))
  const total = consomme + restant
  return { retenu: consomme, restant, total, ecart: total - x.enveloppe, mois: 12 - moisTraites(p) }
}
function atterrissage() {
  const parts = TOUS.map(atterrissagePtf)
  const engage = parts.reduce((s, a) => s + a.retenu, 0), restant = parts.reduce((s, a) => s + a.restant, 0) + RESERVE
  return { engage, restant, total: engage + restant, ecart: engage + restant - disponible(), projection: retenuPtf() + projetePtf() }
}
const campagneCourante = () => campagne(etat.campagne) ?? campagne('T1')
const campagnesOuvertes = () => CAMPAGNES.filter((c) => etatCampagne(c) === 'en_cours')

/* Barre de parcours de la maquette, commune aux pages. */
/* Étapes d'une campagne (RV25) : Arbitrer → Planifier → Clôturer ; deux fonctions différentes, pas deux affichages.
   On va et vient librement ; les numéros donnent le sens de lecture. */
function etapesCampagne(conteneur, actif) {
  const c = campagneCourante(), ann = c.nature === 'annuelle'
  const finExercice = ann && CAMPAGNES.some((x) => x.nature === 'periode' && etatCampagne(x) !== 'cloturee')
  const E = [['grille.html', '1 · Arbitrer', ann ? 'projeter, montants, priorités' : 'retenir, montants, priorités'], ['roadmap.html', '2 · Planifier', 'dates, budget par trimestre, capacité'], ['cloture.html', '3 · Clôturer', finExercice ? 'en fin d\'exercice' : 'bilan, snapshot, décision']]
  conteneur.innerHTML = `<nav class="etapes" aria-label="Étapes de la campagne">${E.map(([h, l, s]) => `<a href="${h}"${h === actif ? ' aria-current="step"' : ''}${h === 'cloture.html' && finExercice ? ' class="attente"' : ''}><b>${l}</b><span>${s}</span></a>`).join('')}</nav>`
}
function barreParcours(actif) {
  const liens = [['index.html', 'Sommaire'], ['budget.html', 'Exercice et campagnes'], ['grille.html', 'Arbitrer'], ['roadmap.html', 'Planifier'], ['cloture.html', 'Clôturer'], ['realisation.html', 'Réalisation : coût, valeur, TCO']]
  const nav = document.createElement('nav')
  nav.className = 'parcours'
  nav.setAttribute('aria-label', 'Parcours de la maquette')
  nav.innerHTML = '<b>Maquette</b>' + liens.map(([h, l]) => `<a href="${h}"${h === actif ? ' class="on" aria-current="page"' : ''}>${l}</a>`).join('') + '<button class="raz" type="button">Réinitialiser</button>'
  nav.querySelector('.raz').onclick = reinitialiser
  document.body.prepend(nav)
}

/* Sélecteur des campagnes ouvertes, commun à la grille, à la roadmap et à la clôture. */
function selecteurCampagne(conteneur, surChoix) {
  conteneur.innerHTML = campagnesOuvertes().map((c) => `<button data-c="${c.id}" aria-pressed="${c.id === etat.campagne}">${c.court}<span class="m" style="font-weight:500"> · ${c.nature === 'annuelle' ? 'projection' : c.ptfs.map(nomPtf).join(', ')}</span></button>`).join('')
  conteneur.querySelectorAll('[data-c]').forEach((b) => b.onclick = () => { etat.campagne = b.dataset.c; sauver(); surChoix() })
}

/* Bandeau d'atterrissage, commun à la grille, à la roadmap et à la clôture. */
function bandeauCampagne(conteneur) {
  const c = campagneCourante(), b = baseCampagne(c), r = retenuCampagne(c), e = r - b, a = atterrissage(), d = disponible()
  const annuelle = c.nature === 'annuelle'
  conteneur.innerHTML = `
  <div class="cartouche">
    <div class="fort"><span class="k">${annuelle ? 'Disponible de l\'exercice' : 'Base de travail ' + c.court}</span><div class="big" style="color:var(--base)">${fmt(b)} <small>K€</small></div><div class="m petit">${annuelle ? '12 mois · tous portefeuilles' : `${c.mois} mois · ${portee(c)} · indicatif${c.debut > 0 && c.nature !== 'annuelle' ? `<br>(enveloppes − passé ${fmt(c.ptfs.reduce((s, p) => s + passeAvant(p, c), 0))}) × ${c.mois} ÷ ${12 - c.debut} mois restants` : ''}`}</div></div>
    <div><span class="k">${annuelle ? 'Retenu + projeté' : 'Retenu sur ' + c.court}</span><div class="big">${fmt(r)} <small>K€</small></div><div class="m petit">${annuelle ? `retenu ${fmt(retenuPtf())} · projeté ${fmt(projetePtf())}` : `build qui tombe dans ${c.court} · ${initiativesDe(c).filter((i) => i.retenue && buildPeriode(i, c) > 0).length} initiatives`}</div></div>
    <div><span class="k">${annuelle ? 'Reste à affecter' : 'Écart à la base'}</span><div class="big" style="color:${annuelle ? 'var(--texte)' : couleur(e)}">${annuelle ? fmt(b - r) : signe(e)} <small>K€</small></div><div class="m petit">${annuelle ? 'initiatives encore inconnues' : `<span class="pill ${e > 0 ? 'att' : 'ok'}">${pct(e, b)}${e > 0 ? ', autorisé' : ''}</span>`}</div></div>
    <div class="fort"><span class="k">Atterrissage projeté</span><div class="big" style="color:${couleur(a.ecart)}">${fmt(a.total)} <small>K€</small></div><div class="m petit">à périmètre constant · <b>${signe(a.ecart)}</b> sur ${fmt(d)}</div></div>
  </div>
  <div class="corps petit ${a.ecart > 0 ? 'alerte' : 'alerte ok'}" style="border-radius:0 0 12px 12px"><span>${a.ecart > 0
    ? `⚠ Si chaque portefeuille consomme sa base (ou ce qui y est déjà engagé, si c'est plus) sur les trimestres qui lui restent, l'exercice atterrit à <b>${fmt(a.total)} K€</b>, soit <b>${signe(a.ecart)}</b> (${pct(a.ecart, d)}) au-delà du disponible. ${TOUS.map((p) => { const x = atterrissagePtf(p); return `${nomPtf(p)} ${signe(x.ecart)}` }).join(' · ')}.`
    : `✓ À périmètre constant, l'exercice atterrit à ${fmt(a.total)} K€ : dans le disponible (${signe(a.ecart)}).`}</span></div>`
}

function campagneDeRetenue(id) {
  const c = campagneCourante()
  if (c.nature !== 'annuelle') return c.id
  /* Sans campagne de période (elles sont facultatives, F11 Q2), la retenue reste dans l'annuelle. */
  const i = initiative(id), cand = CAMPAGNES.filter((x) => x.nature === 'periode' && x.ptfs.includes(i.ptf) && etatCampagne(x) !== 'cloturee').sort((a, b) => a.debut - b.debut)
  return (cand.find((x) => buildPeriode(i, x) > 0) ?? cand.find((x) => etatCampagne(x) === 'en_cours') ?? cand[0])?.id ?? c.id
}
const baseAffichee = (p, c) => bilanFige(c)?.parPtfBase?.[p] ?? basePtf(p, c)

/* Gestes communs (grille, roadmap, fiche) : écriture directe, en mode Édition seulement. */
function changer(id, champ, valeur) {
  /* Retirer une retenue la laisse projetée dans l'annuelle ; retenir depuis l'annuelle rattache à la campagne de période
     où tombe son build (correctifs du 6 décembre). */
  if (champ === 'retenue') {
    etat.retenues = valeur ? [...new Set([...etat.retenues, id])] : etat.retenues.filter((x) => x !== id)
    if (valeur) etat.dans[id] = etat.dans[id] ?? campagneDeRetenue(id)
    else { delete etat.dans[id]; etat.projetees = [...new Set([...etat.projetees, id])] }
  }
  if (champ === 'projetee') etat.projetees = valeur ? [...new Set([...etat.projetees, id])] : etat.projetees.filter((x) => x !== id)
  if (champ === 'build') etat.builds[id] = Math.max(0, Math.round(+valeur || 0))
  if (champ === 'prio') etat.prios[id] = valeur
  if (champ === 'demarrage') { etat.demarrages = etat.demarrages || {}; etat.demarrages[id] = valeur ? +valeur : null }
  sauver()
}
const champPrio = (i, dis) => `<select class="champ" style="width:auto" aria-label="Priorité de ${i.id}" data-prio="${i.id}"${dis}>${['P1', 'P2', 'P3', 'P4'].map((p) => `<option${p === i.prio ? ' selected' : ''}>${p}</option>`).join('')}</select>`
const champDemarrage = (i, dis) => `<select class="champ" style="width:auto;text-align:left" aria-label="Démarrage de ${i.id}" data-dem="${i.id}"${dis}><option value=""${i.demarrage ? '' : ' selected'}>À placer${i.souhait ? ' (souhait T' + i.souhait + ')' : ''}</option>${[1, 2, 3, 4].map((t) => `<option value="${t}"${t === i.demarrage ? ' selected' : ''}>T${t} 2027</option>`).join('')}</select>`
function brancherChamps(racine, apres) {
  racine.querySelectorAll('[data-prio]').forEach((x) => x.onchange = () => { changer(x.dataset.prio, 'prio', x.value); apres() })
  racine.querySelectorAll('[data-dem]').forEach((x) => x.onchange = () => { changer(x.dataset.dem, 'demarrage', x.value); apres() })
}

/* Tous les tableaux sont triables (RV20) : clic sur un en-tête, second clic pour inverser, troisième pour revenir à l'ordre d'origine.
   Les lignes de total et de séparation restent en place : on trie entre elles. Un tableau marqué data-tri="page" est trié par la page
   elle-même (grille : le cumul et la ligne de base se recalculent, comme le tri serveur de l'appli). */
const TRI = new WeakMap()
const valeurTri = (cel) => {
  if (!cel) return null
  if (cel.dataset.tri !== undefined) return cel.dataset.tri === '' ? null : +cel.dataset.tri
  const cb = cel.querySelector('input[type=checkbox]'); if (cb) return cb.checked ? 1 : 0
  const ch = cel.querySelector('input,select'), t = (ch ? ch.value : cel.textContent).trim()
  if (!t || t === '—') return null
  const m = t.replace(/[\s  ]/g, '').replace('−', '-').replace(',', '.').match(/^[+-]?\d+(\.\d+)?/)
  return m ? parseFloat(m[0]) : t.toLowerCase()
}
const comparer = (a, b) => a === null ? (b === null ? 0 : 1) : b === null ? -1 : typeof a === 'number' && typeof b === 'number' ? a - b : String(a).localeCompare(String(b), 'fr', { numeric: true })
const speciale = (tr) => tr.classList.contains('tot') || tr.classList.contains('fixe') || !!tr.querySelector('td[colspan]')
function appliquerTri(table) {
  const t = TRI.get(table), tb = table.tBodies[0]; if (!tb) return
  const rows = [...tb.rows]; rows.forEach((r, k) => { if (r.dataset.ordre === undefined) r.dataset.ordre = k })
  const runs = []; let run = []
  for (const r of rows) { if (speciale(r)) { runs.push(run, [r]); run = [] } else run.push(r) }
  runs.push(run)
  const cle = (r) => t && t.sens ? valeurTri(r.cells[t.col]) : null
  const dir = t && t.sens === 'desc' ? -1 : 1
  const cmp = (a, b) => { if (!t || !t.sens) return a.dataset.ordre - b.dataset.ordre; const x = cle(a), y = cle(b); if (x === null || y === null) return comparer(x, y) || a.dataset.ordre - b.dataset.ordre; return comparer(x, y) * dir || a.dataset.ordre - b.dataset.ordre }
  for (const g of runs) if (g.length > 1) g.sort(cmp)
  runs.flat().forEach((r) => tb.appendChild(r))
}
function marquerTableaux() {
  document.querySelectorAll('table thead').forEach((th) => {
    const table = th.closest('table'), last = th.rows[th.rows.length - 1]
    ;[...last.cells].forEach((c, k) => { if (!c.classList.contains('triable')) { c.classList.add('triable'); c.tabIndex = 0; c.dataset.col = k } })
    const t = TRI.get(table); [...last.cells].forEach((c, k) => c.setAttribute('aria-sort', t && t.col === k && t.sens ? (t.sens === 'asc' ? 'ascending' : 'descending') : 'none'))
  })
}
let observateurTri
function rejouerTri() {
  marquerTableaux()
  document.querySelectorAll('table').forEach((table) => { if (TRI.get(table)?.sens && table.dataset.tri !== 'page') appliquerTri(table) })
  observateurTri?.takeRecords()
}
function cliquerTri(c) {
  const table = c.closest('table'), col = +c.dataset.col, t = TRI.get(table) ?? { col, sens: null }
  const sens = t.col !== col ? 'asc' : t.sens === null ? 'asc' : t.sens === 'asc' ? 'desc' : null
  TRI.set(table, { col, sens })
  if (table.dataset.tri === 'page') { window.trierPage?.(col, sens); rejouerTri(); return }
  appliquerTri(table); rejouerTri()
}
document.addEventListener('click', (e) => { const c = e.target.closest('th.triable'); if (c && !e.target.closest('input,select,button,a')) cliquerTri(c) })
document.addEventListener('keydown', (e) => { const c = e.target.closest?.('th.triable'); if (c && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); cliquerTri(c) } })
document.addEventListener('DOMContentLoaded', () => {
  rejouerTri()
  observateurTri = new MutationObserver(() => rejouerTri())
  observateurTri.observe(document.body, { childList: true, subtree: true })
})
