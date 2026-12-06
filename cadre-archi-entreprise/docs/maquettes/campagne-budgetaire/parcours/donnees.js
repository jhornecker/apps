/* Maquette cliquable : données fictives et calculs partagés par les pages (montants en K€).
   Ce que l'on change dans une page (retenir, build, mode édition, clôture) est gardé dans le navigateur
   pour être vu dans les autres pages ; « Réinitialiser » remet la maquette à zéro. */
const CLE = 'cadre-maquette-parcours-campagne-v1'

const EXERCICE = { nom: 'Budget 2027', enveloppe: 24000, structure: 5000, run: 7500, reliquats: 1500 }
const PORTEFEUILLES = [
  { id: 'dig', nom: 'Digital', enveloppe: 4000 },
  { id: 'fin', nom: 'Finance', enveloppe: 2400 },
  { id: 'dat', nom: 'Data', enveloppe: 2400 },
]
const RESERVE = 1200
const MOIS = ['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.']
const CAMPAGNES = [
  { id: 'T1', nom: 'Campagne T1 2027', debut: 0, mois: 3 },
  { id: 'T2', nom: 'Campagne T2 2027', debut: 3, mois: 3 },
  { id: 'S2', nom: 'Campagne S2 2027', debut: 6, mois: 6 },
]
const INITIATIVES = [
  { id: 'INI-001', titre: 'Portail self-service distributeurs', ptf: 'dig', prio: 'P1', demarrage: 1, duree: 4, build: 980, cout: 1180 },
  { id: 'INI-009', titre: 'Refonte de la facturation', ptf: 'fin', prio: 'P1', demarrage: 1, duree: 4, build: 730, cout: 730 },
  { id: 'INI-006', titre: 'Référentiel client unique', ptf: 'dat', prio: 'P2', demarrage: 2, duree: 3, build: 540, cout: 540 },
  { id: 'INI-012', titre: 'Signature électronique des contrats', ptf: 'dig', prio: 'P2', demarrage: 2, duree: 2, build: 380, cout: 380 },
  { id: 'INI-015', titre: 'Tableau de bord du risque', ptf: 'dat', prio: 'P3', demarrage: 2, duree: 2, build: 240, cout: 240 },
  { id: 'INI-018', titre: 'Mobilité des équipes terrain', ptf: 'dig', prio: 'P3', demarrage: 3, duree: 2, build: 130, cout: 260 },
  { id: 'INI-020', titre: 'Socle data lake', ptf: 'dat', prio: 'P3', demarrage: null, souhait: 3, duree: 3, build: 450, cout: 600 },
  { id: 'INI-022', titre: 'GED des pièces comptables', ptf: 'fin', prio: 'P4', demarrage: null, souhait: 2, duree: 2, build: 300, cout: 300 },
  { id: 'INI-024', titre: 'Assistant conversationnel client', ptf: 'dig', prio: 'P4', demarrage: null, souhait: 4, duree: 2, build: 210, cout: 210 },
]
const RETENUES_DEPART = ['INI-001', 'INI-009', 'INI-006', 'INI-012', 'INI-015', 'INI-018']

function etatDepart() {
  return { edition: false, retenues: [...RETENUES_DEPART], builds: {}, prios: {}, cloturees: [], ouvertes: ['T1'] }
}
function lire() {
  try { const s = JSON.parse(localStorage.getItem(CLE) || 'null'); if (s && Array.isArray(s.retenues)) return s } catch (e) { /* stockage indisponible */ }
  return etatDepart()
}
let etat = lire()
function sauver() { try { localStorage.setItem(CLE, JSON.stringify(etat)) } catch (e) { /* stockage indisponible */ } }
function reinitialiser() { etat = etatDepart(); sauver(); location.reload() }

const fmt = (n) => Math.round(n).toLocaleString('fr-FR')
const signe = (n) => (n > 0 ? '+' : n < 0 ? '−' : '') + fmt(Math.abs(n))
const pct = (n, base) => (base ? (n > 0 ? '+' : n < 0 ? '−' : '') + Math.round(Math.abs(n) / base * 100) + ' %' : '—')
const nomPtf = (id) => PORTEFEUILLES.find((p) => p.id === id).nom

function initiative(id) {
  const i = INITIATIVES.find((x) => x.id === id)
  return { ...i, build: etat.builds[id] ?? i.build, prio: etat.prios[id] ?? i.prio, retenue: etat.retenues.includes(id) }
}
const toutes = () => INITIATIVES.map((i) => initiative(i.id))

/* Règles proposées (RV1, RV4) :
   - disponible de l'exercice = enveloppe − structure − run existant − reliquats ;
   - base d'une campagne = disponible × mois de la campagne ÷ 12 (prorata de l'année, fixé à l'ouverture) ;
   - retenu = build de l'exercice des initiatives retenues dans la campagne ;
   - atterrissage à périmètre constant = retenu des campagnes passées et en cours
     + disponible × mois restants ÷ 12 (on suppose que la suite consomme exactement sa base). */
const disponible = () => EXERCICE.enveloppe - EXERCICE.structure - EXERCICE.run - EXERCICE.reliquats
const baseCampagne = (c) => disponible() * c.mois / 12
const baseCampagnePtf = (c, p) => p.enveloppe * c.mois / 12
const retenu = (ptf) => toutes().filter((i) => i.retenue && (!ptf || i.ptf === ptf)).reduce((s, i) => s + i.build, 0)
const campagneCourante = () => CAMPAGNES.find((c) => c.id === 'T1')
/* Dans la maquette, seules les initiatives de T1 sont manipulables : T2 et S2 sont prévues. */
const retenuCampagne = (c) => (c.id === 'T1' ? retenu() : 0)
function moisEngages() { return CAMPAGNES.filter((c) => etat.ouvertes.includes(c.id) || etat.cloturees.includes(c.id)).reduce((s, c) => s + c.mois, 0) }
function atterrissage() {
  const engage = CAMPAGNES.filter((c) => etat.ouvertes.includes(c.id) || etat.cloturees.includes(c.id)).reduce((s, c) => s + retenuCampagne(c), 0)
  const restant = disponible() * (12 - moisEngages()) / 12
  return { engage, restant, total: engage + restant, ecart: engage + restant - disponible(), moisRestants: 12 - moisEngages() }
}
/* Base d'équilibre : ce que chaque mois restant devrait recevoir pour atterrir sur le disponible. */
function baseEquilibre(mois) {
  const a = atterrissage()
  return a.moisRestants ? (disponible() - a.engage) * mois / a.moisRestants : 0
}
function etatCampagne(c) {
  if (etat.cloturees.includes(c.id)) return 'cloturee'
  if (etat.ouvertes.includes(c.id)) return 'en_cours'
  return 'prevue'
}
const LIBELLE_ETAT = { cloturee: 'clôturée', en_cours: 'en cours', prevue: 'prévue' }
const periode = (c) => `${MOIS[c.debut]} → ${MOIS[c.debut + c.mois - 1]}`

/* Barre de parcours de la maquette, commune aux pages. */
function barreParcours(actif) {
  const liens = [['index.html', 'Sommaire'], ['budget.html', '1 · Exercice et campagnes'], ['grille.html', '2 · Arbitrer la campagne'], ['roadmap.html', '3 · Roadmap'], ['cloture.html', '4 · Clôturer et atterrissage']]
  const nav = document.createElement('nav')
  nav.className = 'parcours'
  nav.setAttribute('aria-label', 'Parcours de la maquette')
  nav.innerHTML = '<b>Maquette</b>' + liens.map(([h, l]) => `<a href="${h}"${h === actif ? ' class="on" aria-current="page"' : ''}>${l}</a>`).join('') + '<button class="raz" type="button">Réinitialiser</button>'
  nav.querySelector('.raz').onclick = reinitialiser
  document.body.prepend(nav)
}

/* Bandeau d'atterrissage, commun à la grille, à la roadmap et à la clôture. */
function bandeauCampagne(conteneur) {
  const c = campagneCourante(), b = baseCampagne(c), r = retenu(), e = r - b, a = atterrissage()
  conteneur.innerHTML = `
  <div class="cartouche">
    <div class="fort"><span class="k">Base de travail ${c.id}</span><div class="big" style="color:var(--base)">${fmt(b)} <small>K€</small></div><div class="m petit">${c.mois} mois sur 12 · indicatif</div></div>
    <div><span class="k">Retenu dans la campagne</span><div class="big">${fmt(r)} <small>K€</small></div><div class="m petit">build 2027 de ${toutes().filter((i) => i.retenue).length} initiatives</div></div>
    <div><span class="k">Écart à la base</span><div class="big" style="color:${e > 0 ? 'var(--att)' : 'var(--ok)'}">${signe(e)} <small>K€</small></div><div class="m petit"><span class="pill ${e > 0 ? 'att' : 'ok'}">${pct(e, b)}${e > 0 ? ', autorisé' : ''}</span></div></div>
    <div class="fort"><span class="k">Atterrissage projeté</span><div class="big" style="color:${a.ecart > 0 ? 'var(--att)' : 'var(--ok)'}">${fmt(a.total)} <small>K€</small></div><div class="m petit">à périmètre constant · <b>${signe(a.ecart)}</b> sur ${fmt(disponible())}</div></div>
  </div>
  <div class="corps petit ${a.ecart > 0 ? 'alerte' : 'alerte ok'}" style="border-radius:0 0 12px 12px"><span>${a.ecart > 0
    ? `⚠ Si la suite de l'exercice consomme exactement sa base (${fmt(a.restant)} sur ${a.moisRestants} mois), l'exercice atterrit à <b>${fmt(a.total)}</b>, soit <b>${signe(a.ecart)}</b> (${pct(a.ecart, disponible())}) au-delà du disponible. Pour atterrir à ${fmt(disponible())}, les ${a.moisRestants} mois restants devraient se contenter de ${fmt(disponible() - a.engage)} (${fmt(baseEquilibre(3))} par trimestre au lieu de ${fmt(disponible() / 4)}).`
    : `✓ À périmètre constant, l'exercice atterrit à ${fmt(a.total)} : dans le disponible (${signe(a.ecart)}).`}</span></div>`
}
