import type { PrioriteApi } from '~/utils/priorisation'
/**
 * Écran de planification (L4-E04) : formes de `GET /planification/:id` et aides de présentation. Aucune règle de gestion : le serveur
 * rend les blocs, le rangement, les alertes et les insights ; ici on ne fait que de la géométrie de timeline et des libellés.
 */
export type NiveauApi = 'orange' | 'rouge'
export type ParamInsightApi = string | number | readonly string[]
export type InsightApi = { code: string; ton: 'ok' | 'neutre' | 'info' | 'alerte'; params: Readonly<Record<string, ParamInsightApi>> }
export type OccupationApi = { enParallele: readonly number[]; livraisons: readonly number[] }
export type BlocInitiativeApi = {
  initiative: string
  titre: string
  origine: string | null
  priorite: PrioriteApi
  rang: number | null
  debut: string
  duree: number
  fin: string
  souhaite: string | null
  ligne: number
  /** Reste à découper : la taille de l'initiative au-delà de ses lots (trimestres), montré à la suite du bloc. */
  reste: number
  /** Durée minimale : la somme des lots (un trimestre sans lot) ; on peut allonger, jamais raccourcir en dessous. */
  minimum: number
  lots: readonly { cle: string; debut: string; duree: number }[]
  alertes: readonly string[]
  nonTenu: NiveauApi | null
  horsFenetre: boolean
}

/** Initiative sans lot propre : son bloc est celui de son lot implicite (la taille est la durée du placement). */
export const estImplicite = (b: Pick<BlocInitiativeApi, 'initiative' | 'lots'>): boolean => b.lots.length === 1 && b.lots[0]?.cle === b.initiative
/** Taille de l'initiative : la durée du bloc sans lot propre, sinon la somme de ses lots plus le reste à découper. */
export const tailleDe = (b: Pick<BlocInitiativeApi, 'initiative' | 'lots' | 'duree' | 'minimum' | 'reste'>): number => (estImplicite(b) ? b.duree : b.minimum + b.reste)
/** Taille après un étirement de `delta` trimestres : jamais sous la somme des lots (un trimestre pour une initiative sans lot). */
export const tailleApresEtirement = (b: Pick<BlocInitiativeApi, 'initiative' | 'lots' | 'duree' | 'minimum' | 'reste'>, delta: number): number => Math.max(estImplicite(b) ? 1 : b.minimum, tailleDe(b) + delta)
export type BlocLotApi = {
  cle: string
  initiative: string
  titreInitiative: string
  titreLot: string | null
  implicite: boolean
  origine: string | null
  debut: string
  duree: number
  fin: string
  alertes: readonly string[]
  nonTenu: NiveauApi | null
}
export type CarteBacApi = { cle: string; initiative: string; titreInitiative: string; titreLot: string | null; implicite: boolean; origine: string | null; priorite: PrioriteApi; rang: number | null; souhaite: string | null; duree: number }
export type VuePlanificationApi = {
  scenario: { id: string; titre: string; statut: string; portefeuille: string; eluPar: string | null }
  modifiable: boolean
  fenetre: { annee: number; trimestres: readonly string[]; annees: readonly number[] }
  initiatives: readonly BlocInitiativeApi[]
  lots: readonly BlocLotApi[]
  lignes: number
  bac: readonly CarteBacApi[]
  occupation: { initiatives: OccupationApi; lots: OccupationApi }
  insights: { bandeau: readonly InsightApi[]; lecture: readonly InsightApi[] }
  dependances: DependancesPlanificationApi
  alertes: readonly { code: string; lot: string }[]
  etatRoadmap: 'officielle' | 'simulee' | 'non_arbitree' | null
  election: { decision: string; statut: string } | null
}

/** `capacitaire` relève de l'extension Capacité : elle n'est offerte (et lue dans l'URL) que si l'extension est active. */
export type VueEcran = 'simplifiee' | 'dependances' | 'capacitaire'
export const VUES: readonly VueEcran[] = ['simplifiee', 'dependances']
export const VUES_AVEC_CAPACITE: readonly VueEcran[] = [...VUES, 'capacitaire']
export const estVue = (v: unknown, capacite = false): v is VueEcran => typeof v === 'string' && ((capacite ? VUES_AVEC_CAPACITE : VUES) as readonly string[]).includes(v)

// --- Trimestres --------------------------------------------------------------------------------------------------------------

export const indexTrimestre = (t: string): number => Number(t.slice(0, 4)) * 4 + Number(t.slice(6)) - 1
export const trimestreDepuisIndex = (i: number): string => `${String(Math.floor(i / 4))}-T${String((i % 4) + 1)}`
export const decaler = (t: string, n: number): string => trimestreDepuisIndex(indexTrimestre(t) + n)
export const finDeBloc = (debut: string, duree: number): string => decaler(debut, duree - 1)
export const partiesTrimestre = (t: string): { annee: string; trimestre: string; an: string } => ({ annee: t.slice(0, 4), trimestre: t.slice(6), an: t.slice(2, 4) })

// --- Géométrie de la timeline ------------------------------------------------------------------------------------------------

/** Colonne CSS (à partir de 1) et étendue d'un bloc dans la fenêtre, tronqué à ses bords ; `null` : hors fenêtre. */
export const placeDansFenetre = (fenetre: readonly string[], debut: string, duree: number): { colonne: number; etendue: number; coupeAvant: boolean; coupeApres: boolean } | null => {
  const premier = fenetre[0]
  if (premier === undefined) return null
  const a = indexTrimestre(debut) - indexTrimestre(premier)
  const b = a + duree - 1
  const dernier = fenetre.length - 1
  if (b < 0 || a > dernier) return null
  const deb = Math.max(0, a)
  const fin = Math.min(dernier, b)
  return { colonne: deb + 1, etendue: fin - deb + 1, coupeAvant: a < 0, coupeApres: b > dernier }
}

/** Index de trimestre (0 à n−1) sous une abscisse de la grille, borné ; `null` hors de la grille. */
export const trimestreSousPointeur = (x: number, gauche: number, largeur: number, nb: number, tolerance = 0): number | null => {
  if (largeur <= 0 || x < gauche - tolerance || x > gauche + largeur + tolerance) return null
  return Math.min(nb - 1, Math.max(0, Math.floor(((x - gauche) / largeur) * nb)))
}

/** Écart en trimestres d'un déplacement horizontal de `dx` pixels sur une colonne de `largeurColonne`. */
export const ecartEnTrimestres = (dx: number, largeurColonne: number): number => (largeurColonne <= 0 ? 0 : Math.round(dx / largeurColonne) || 0)

/** Un déplacement de moins de quelques pixels est un clic, pas un glissement. */
export const SEUIL_GLISSEMENT = 4

/** Trimestre où un lot du bac se pose au clavier : sa date souhaitée si elle est dans la fenêtre, sinon le premier trimestre. */
export const trimestrePoseClavier = (fenetre: readonly string[], souhaite: string | null): string => {
  const premier = fenetre[0] ?? '2026-T1'
  return souhaite !== null && fenetre.includes(souhaite) ? souhaite : premier
}

export type GesteClavier = { type: 'deplacer'; delta: number } | { type: 'etirer'; delta: number } | { type: 'retirer' }
/** Flèches : un trimestre ; Maj + flèches : la durée ; Suppr ou Retour arrière : retour au bac. Toute autre touche : aucun geste. */
export const gesteDeTouche = (e: { key: string; shiftKey: boolean }): GesteClavier | null => {
  if (e.key === 'Delete' || e.key === 'Backspace') return { type: 'retirer' }
  const deltaGauche = e.key === 'ArrowLeft' ? -1 : 0
  const delta = e.key === 'ArrowRight' ? 1 : deltaGauche
  if (delta === 0) return null
  return e.shiftKey ? { type: 'etirer', delta } : { type: 'deplacer', delta }
}

/** Intensité (0 à 1) d'une cellule d'occupation relativement au maximum de la ligne. */
export const intensite = (valeur: number, valeurs: readonly number[]): number => {
  const max = Math.max(0, ...valeurs)
  return max === 0 ? 0 : Math.round((valeur / max) * 100) / 100
}

/**
 * Position du jour dans la fenêtre de 24 mois (0 = 1er janvier de l'année de départ, 1 exclu = 1er janvier qui suit la fenêtre), ou `null` si le jour est hors fenêtre
 * ou illisible. Au prorata des jours du mois : la ligne « vous êtes ici » avance chaque jour, pas seulement chaque mois.
 */
export const fractionAujourdhui = (annee: number, aujourdhui: string, nbMois = 24): number | null => {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(aujourdhui)
  if (m === null) return null
  const [a, mois, jour] = [Number(m[1]), Number(m[2]), Number(m[3])]
  const joursDuMois = new Date(Date.UTC(a, mois, 0)).getUTCDate()
  if (mois < 1 || mois > 12 || jour < 1 || jour > joursDuMois) return null
  const ecoules = (a - annee) * 12 + (mois - 1) + (jour - 1) / joursDuMois
  const fraction = ecoules / nbMois
  return fraction >= 0 && fraction < 1 ? fraction : null
}

/** Mois de la fenêtre : initiale du mois selon la langue (`Intl`), 24 entrées à partir de janvier de l'année de départ. */
export const initialesMois = (annee: number, langue: string, nb = 24): readonly string[] =>
  Array.from({ length: nb }, (_, i) => new Intl.DateTimeFormat(langue, { month: 'narrow', timeZone: 'UTC' }).format(new Date(Date.UTC(annee, i, 1))))

// --- Insights ----------------------------------------------------------------------------------------------------------------

export type TraducteurInsight = {
  t: (cle: string, params?: Record<string, unknown>, plural?: number) => string
  trimestre: (t: string) => string
  /** Libellé d'un portefeuille (roadmap, L4-E09) : le code tel quel quand rien n'est fourni. */
  portefeuille?: (code: string) => string
}

const liste = (v: ParamInsightApi | undefined): readonly string[] => {
  if (Array.isArray(v)) return v as readonly string[]
  if (v === undefined) return []
  return [String(v)]
}

/** Phrase d'un insight : le serveur rend un code et des paramètres, la phrase est composée ici avec vue-i18n. */
export const texteInsight = (i: InsightApi, tr: TraducteurInsight): string => {
  const p = i.params
  const n = typeof p['n'] === 'number' ? p['n'] : 1
  const trimestres = liste(p['trimestres']).map(tr.trimestre).join(', ')
  switch (i.code) {
    case 'placees':
      return tr.t('planification.insight.placees', { placees: p['placees'], total: p['total'] })
    case 'dependances_non_tenues':
      return tr.t('planification.insight.dependances_non_tenues', { n }, n)
    case 'retard_cumule':
      return p['trimestres'] === 0 ? tr.t('planification.insight.retard_cumule_zero') : tr.t('planification.insight.retard_cumule', { trimestres: p['trimestres'], initiatives: p['initiatives'] })
    case 'adherences_a_qualifier':
      return tr.t('planification.insight.adherences_a_qualifier', { n }, n)
    case 'adherence_chevauchement': {
      const elements = liste(p['elements'])
      return tr.t('planification.insight.adherence_chevauchement', {
        n, a: p['a'], b: p['b'], trimestre: tr.trimestre(String(p['trimestre'])),
        elements: elements.length === 0 ? '' : tr.t('planification.insight.adherence_elements', { elements: elements.join(', ') }),
      }, n)
    }
    case 'p1_demarrees':
      return tr.t('planification.insight.p1_demarrees', { trimestre: tr.trimestre(String(p['trimestre'])) })
    case 'p1_non_placees':
      return tr.t('planification.insight.p1_non_placees', { n, total: p['total'] }, n)
    case 'fin_du_plan':
      return tr.t('planification.insight.fin_du_plan', { trimestre: tr.trimestre(String(p['trimestre'])) })
    case 'pic_parallele':
      return tr.t('planification.insight.pic_parallele', { n, trimestres })
    case 'pic_livraisons':
      return tr.t('planification.insight.pic_livraisons', { n, trimestres })
    case 'trou':
      return tr.t('planification.insight.trou', { trimestre: tr.trimestre(String(p['trimestre'])) })
    case 'chaines_critiques': {
      const tailles = liste(p['tailles'])
      const chaines = liste(p['chaines']).map((titre, i) => tr.t('planification.insight.chaine_item', { titre, lots: tailles[i] ?? '' })).join(', ')
      return tr.t('planification.insight.chaines_critiques', { n, chaines }, n)
    }
    case 'point_de_passage':
      return tr.t('planification.insight.point_de_passage', { lot: p['lot'], aval: p['aval'] })
    case 'lots_ranges':
      return tr.t('planification.insight.lots_ranges', { lots: p['lots'], lignes: p['lignes'], initiatives: p['initiatives'] })
    case 'lots_en_parallele':
      return tr.t('planification.insight.lots_en_parallele', { n, trimestres })
    default:
      return texteInsightRoadmap(i, tr)
  }
}

/** Phrases de la roadmap (L4-E09) : mêmes principes, le serveur rend des codes et des paramètres, la phrase se compose ici. */
const cleFluxCentre = (p: InsightApi['params']): string => {
  if (liste(p['attend']).length > 0 && liste(p['attendu']).length > 0) return 'roadmap.insight.flux_centre_deux'
  if (liste(p['attend']).length > 0) return 'roadmap.insight.flux_centre_attend'
  return 'roadmap.insight.flux_centre_attendu'
}

const texteInsightRoadmap = (i: InsightApi, tr: TraducteurInsight): string => {
  const p = i.params
  const n = typeof p['n'] === 'number' ? p['n'] : 1
  const pf = (code: ParamInsightApi | undefined): string => (tr.portefeuille ?? ((c: string) => c))(String(code ?? ''))
  const portefeuilles = (v: ParamInsightApi | undefined): string => liste(v).map(pf).join(', ')
  switch (i.code) {
    case 'roadmap_initiatives':
      return tr.t('roadmap.insight.initiatives', { n, portefeuilles: p['portefeuilles'] }, n)
    case 'roadmap_non_tenues':
      return tr.t('roadmap.insight.non_tenues', { n }, n)
    case 'roadmap_non_arbitres':
      return tr.t('roadmap.insight.non_arbitres', { portefeuilles: portefeuilles(p['portefeuilles']) }, liste(p['portefeuilles']).length)
    case 'roadmap_attend':
      return tr.t('roadmap.insight.attend', { attend: p['attend'], attendTitre: p['attendTitre'], attendPortefeuille: pf(p['attendPortefeuille']), fournit: p['fournit'], fournitTitre: p['fournitTitre'], fournitPortefeuille: pf(p['fournitPortefeuille']), fin: tr.trimestre(String(p['fin'])) })
    case 'roadmap_p1':
      return tr.t('roadmap.insight.p1', { total: n, m: p['m'], trimestre: tr.trimestre(String(p['trimestre'])) }, typeof p['m'] === 'number' ? p['m'] : 0)
    case 'roadmap_demarrages':
      return tr.t('roadmap.insight.demarrages', { n, trimestre: tr.trimestre(String(p['trimestre'])) })
    case 'roadmap_portefeuille_coherent':
      return tr.t('roadmap.insight.portefeuille_coherent', { portefeuille: pf(p['portefeuille']) })
    case 'correspondances':
      return tr.t('roadmap.insight.correspondances', { n }, n)
    case 'correspondances_non_tenues': {
      const mois = typeof p['mois'] === 'number' ? p['mois'] : 0
      return n === 0 ? tr.t('roadmap.insight.non_tenues_zero') : tr.t('roadmap.insight.correspondances_non_tenues', { n, mois }, n)
    }
    case 'noeuds':
      return tr.t('roadmap.insight.noeuds', { n, initiative: p['initiative'], titre: p['titre'] }, n)
    case 'flux_tenu':
      return tr.t('roadmap.insight.flux_tenu', { fournit: pf(p['fournit']), attend: pf(p['attend']), mois: p['mois'] })
    case 'noeud':
      return tr.t('roadmap.insight.noeud', { initiative: p['initiative'], titre: p['titre'], correspondances: p['correspondances'], nonTenues: p['nonTenues'], adherences: p['adherences'], portefeuilles: p['portefeuilles'] })
    case 'flux_centre':
      return tr.t(cleFluxCentre(p), {
        portefeuille: pf(p['portefeuille']), attend: portefeuilles(p['attend']), attendu: portefeuilles(p['attendu']),
      })
    default:
      return i.code
  }
}

export const classeTon = (ton: InsightApi['ton']): string => `ton-${ton}`

// --- Retour optimiste -------------------------------------------------------------------------------------------------------

/** Nouvelle position d'un bloc après un geste (déplacement de `delta` trimestres, ou durée changée de `delta`, au moins 1). */
export const positionApresGeste = (b: Pick<BlocInitiativeApi, 'debut' | 'duree'>, type: 'deplacer' | 'etirer', delta: number): { debut: string; duree: number } =>
  type === 'deplacer' ? { debut: decaler(b.debut, delta), duree: b.duree } : { debut: b.debut, duree: Math.max(1, b.duree + delta) }

/**
 * Vue affichée tout de suite après un geste, avant la réponse du serveur : le bloc est à sa nouvelle place. Le serveur recalcule
 * ensuite tout le reste (alertes, insights, rangement) et sa lecture remplace cette image ; aucune règle n'est jouée ici.
 */
export const vueApresGeste = (vue: VuePlanificationApi, initiative: string, type: 'deplacer' | 'etirer', delta: number): VuePlanificationApi => ({
  ...vue,
  initiatives: vue.initiatives.map((b) => {
    if (b.initiative !== initiative) return b
    const p = positionApresGeste(b, type, delta)
    const lots = b.lots.map((l) => ({ ...l, ...positionApresGeste(l, type, delta) }))
    return { ...b, ...p, fin: finDeBloc(p.debut, p.duree), lots }
  }),
})

// --- Vue dépendances (F02) ---------------------------------------------------------------------------------------------------

export type LigneChaineApi = { cle: string; chaine: string; genre: 'chaine' | 'libre'; titre: string; initiatives: readonly string[]; lots: readonly string[]; tailleChaine: number }
export type LienChaineApi = { source: string; cible: string; nonTenu: NiveauApi | null }
export type ExterneChaineApi = { source: string; cible: string; cibleInitiative: string; cibleTitre: string | null; portefeuille: string; nonTenu: NiveauApi | null }
export type DependancesPlanificationApi = {
  lignes: readonly LigneChaineApi[]
  liens: readonly LienChaineApi[]
  externes: readonly ExterneChaineApi[]
  insights: { bandeau: readonly InsightApi[]; lecture: readonly InsightApi[] }
}

/** Disposition mémorisée des lignes : une liste de lots par ligne. Figée tant que « Réorganiser » n'est pas demandé. */
export type Disposition = readonly (readonly string[])[]

type Periode = { debut: string; duree: number }
const finIndex = (p: Periode): number => indexTrimestre(p.debut) + p.duree - 1
const seRecouvrent = (a: Periode, b: Periode): boolean => indexTrimestre(a.debut) <= finIndex(b) && indexTrimestre(b.debut) <= finIndex(a)

/**
 * Disposition affichée : celle du serveur au premier chargement ; ensuite **la disposition mémorisée**, pour que rien ne saute sous les
 * yeux quand on travaille (un lot déplacé dans la vue simplifiée garde sa ligne). Les lots disparus quittent leur ligne, une ligne vide
 * disparaît ; un lot nouveau rejoint la ligne mémorisée de son voisin de chaîne si leurs périodes ne se recouvrent pas, sinon une ligne
 * est ajoutée en fin. Pure géométrie d'affichage : aucune règle de dépendance ici. « Réorganiser » repart de la disposition du serveur.
 */
export const figerDisposition = (precedente: Disposition | null, serveur: readonly LigneChaineApi[], periodes: Readonly<Record<string, Periode>>): Disposition => {
  if (precedente === null) return serveur.map((l) => l.lots)
  const existants = new Set(serveur.flatMap((l) => l.lots))
  const lignes: string[][] = precedente.map((r) => r.filter((cle) => existants.has(cle))).filter((r) => r.length > 0)
  const places = new Set(lignes.flat())
  const libre = (ligne: readonly string[], cle: string): boolean => {
    const p = periodes[cle]
    return p === undefined || ligne.every((autre) => { const q = periodes[autre]; return q === undefined || !seRecouvrent(p, q) })
  }
  for (const l of serveur) {
    const nouveaux = l.lots.filter((cle) => !places.has(cle))
    for (const cle of nouveaux) {
      const voisine = lignes.find((r) => r.some((autre) => l.lots.includes(autre)) && libre(r, cle))
      if (voisine === undefined) lignes.push([cle])
      else voisine.push(cle)
      places.add(cle)
    }
  }
  const debut = (cle: string): number => indexTrimestre(periodes[cle]?.debut ?? '0-T1')
  return lignes.map((r) => r.toSorted((a, b) => debut(a) - debut(b) || Number(a > b) - Number(a < b)))
}

export type LigneAffichee = { cle: string; genre: 'chaine' | 'libre'; titre: string; initiatives: readonly string[]; lots: readonly string[]; premiereLibre: boolean }

/** Métadonnées d'une ligne de la disposition : le titre vient de la ligne du serveur qui porte son premier lot. */
export const lignesAffichees = (disposition: Disposition, serveur: readonly LigneChaineApi[], initiativeDe: (lot: string) => string): readonly LigneAffichee[] => {
  const parLot = new Map(serveur.flatMap((l) => l.lots.map((cle) => [cle, l] as const)))
  let libreVue = false
  return disposition.map((lots) => {
    const source = parLot.get(lots[0] ?? '')
    const genre = source?.genre ?? 'libre'
    const premiereLibre = genre === 'libre' && !libreVue
    if (genre === 'libre') libreVue = true
    return { cle: lots[0] ?? '', genre, titre: source?.titre ?? '', initiatives: [...new Set(lots.map(initiativeDe))], lots, premiereLibre }
  })
}

export type Tenon = { cle: string; x1: number; x2: number; ligne1: number; ligne2: number; nonTenu: NiveauApi | null }

/**
 * Points d'attache des dépendances : fin du lot prérequis → début du lot qui attend, en fraction de la fenêtre (0 à 1) et ligne.
 * Une dépendance dont un bout est hors fenêtre ou hors disposition n'est pas dessinée. Même ligne : un tenon à la jonction ; deux
 * lignes : un coude entre les deux (le dessin est celui de `TimelineDependances`).
 */
export const tenons = (liens: readonly LienChaineApi[], disposition: Disposition, periodes: Readonly<Record<string, Periode>>, fenetre: readonly string[]): readonly Tenon[] => {
  const premier = indexTrimestre(fenetre[0] ?? '0-T1')
  const n = fenetre.length
  const ligneDe = new Map(disposition.flatMap((r, i) => r.map((cle) => [cle, i] as const)))
  const resultat: Tenon[] = []
  for (const l of liens) {
    const s = periodes[l.source]
    const c = periodes[l.cible]
    const ls = ligneDe.get(l.source)
    const lc = ligneDe.get(l.cible)
    if (s === undefined || c === undefined || ls === undefined || lc === undefined) continue
    const x1 = (finIndex(c) + 1 - premier) / n
    const x2 = (indexTrimestre(s.debut) - premier) / n
    if (x1 < 0 || x1 > 1 || x2 < 0 || x2 > 1) continue
    resultat.push({ cle: `${l.cible}>${l.source}`, x1, x2, ligne1: lc, ligne2: ls, nonTenu: l.nonTenu })
  }
  return resultat
}

/** Coude entre deux points d'attache, en unités du dessin (800 de large, 100 par ligne) : horizontal, vertical, horizontal. */
export const cheminCoude = (t: Pick<Tenon, 'x1' | 'x2' | 'ligne1' | 'ligne2'>): string => {
  const x1 = Math.round(t.x1 * 800)
  const x2 = Math.round(t.x2 * 800)
  const y1 = t.ligne1 * 100 + 50
  const y2 = t.ligne2 * 100 + 50
  const xm = x2 >= x1 ? Math.round((x1 + x2) / 2) : x1 + 12
  return `M ${String(x1)} ${String(y1)} H ${String(xm)} V ${String(y2)} H ${String(x2)}`
}
