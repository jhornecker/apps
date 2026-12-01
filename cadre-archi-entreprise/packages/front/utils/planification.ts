/**
 * Écran de planification (L4-E04) : formes de `GET /planification/:id` et aides de présentation. Aucune règle de gestion : le serveur
 * rend les blocs, le rangement, les alertes et les insights ; ici on ne fait que de la géométrie de timeline et des libellés.
 */
export type TrimestreApi = string // `AAAA-Tn`
export type NiveauApi = 'orange' | 'rouge'
export type ParamInsightApi = string | number | readonly string[]
export type InsightApi = { code: string; ton: 'ok' | 'neutre' | 'info' | 'alerte'; params: Readonly<Record<string, ParamInsightApi>> }
export type OccupationApi = { enParallele: readonly number[]; livraisons: readonly number[] }
export type BlocInitiativeApi = {
  initiative: string
  titre: string
  origine: string | null
  debut: TrimestreApi
  duree: number
  fin: TrimestreApi
  souhaite: TrimestreApi | null
  ligne: number
  lots: readonly { cle: string; debut: TrimestreApi; duree: number }[]
  alertes: readonly string[]
  nonTenu: NiveauApi | null
  horsFenetre: boolean
}
export type BlocLotApi = {
  cle: string
  initiative: string
  titreInitiative: string
  titreLot: string | null
  implicite: boolean
  origine: string | null
  debut: TrimestreApi
  duree: number
  fin: TrimestreApi
  alertes: readonly string[]
  nonTenu: NiveauApi | null
}
export type CarteBacApi = { cle: string; initiative: string; titreInitiative: string; titreLot: string | null; implicite: boolean; origine: string | null; souhaite: TrimestreApi | null; duree: number }
export type VuePlanificationApi = {
  scenario: { id: string; titre: string; statut: string; portefeuille: string; eluPar: string | null }
  modifiable: boolean
  fenetre: { annee: number; trimestres: readonly TrimestreApi[]; annees: readonly number[] }
  initiatives: readonly BlocInitiativeApi[]
  lots: readonly BlocLotApi[]
  lignes: number
  bac: readonly CarteBacApi[]
  occupation: { initiatives: OccupationApi; lots: OccupationApi }
  insights: { bandeau: readonly InsightApi[]; lecture: readonly InsightApi[] }
  alertes: readonly { code: string; lot: string }[]
  etatRoadmap: 'officielle' | 'simulee' | 'non_arbitree' | null
  election: { decision: string; statut: string } | null
}

export type VueEcran = 'simplifiee' | 'dependances'
export const VUES: readonly VueEcran[] = ['simplifiee', 'dependances']
export const estVue = (v: unknown): v is VueEcran => typeof v === 'string' && (VUES as readonly string[]).includes(v)

// --- Trimestres --------------------------------------------------------------------------------------------------------------

export const indexTrimestre = (t: TrimestreApi): number => Number(t.slice(0, 4)) * 4 + Number(t.slice(6)) - 1
export const trimestreDepuisIndex = (i: number): TrimestreApi => `${String(Math.floor(i / 4))}-T${String((i % 4) + 1)}`
export const decaler = (t: TrimestreApi, n: number): TrimestreApi => trimestreDepuisIndex(indexTrimestre(t) + n)
export const finDeBloc = (debut: TrimestreApi, duree: number): TrimestreApi => decaler(debut, duree - 1)
export const partiesTrimestre = (t: TrimestreApi): { annee: string; trimestre: string; an: string } => ({ annee: t.slice(0, 4), trimestre: t.slice(6), an: t.slice(2, 4) })

// --- Géométrie de la timeline ------------------------------------------------------------------------------------------------

/** Colonne CSS (à partir de 1) et étendue d'un bloc dans la fenêtre, tronqué à ses bords ; `null` : hors fenêtre. */
export const placeDansFenetre = (fenetre: readonly TrimestreApi[], debut: TrimestreApi, duree: number): { colonne: number; etendue: number; coupeAvant: boolean; coupeApres: boolean } | null => {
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
export const trimestrePoseClavier = (fenetre: readonly TrimestreApi[], souhaite: TrimestreApi | null): TrimestreApi => {
  const premier = fenetre[0] ?? '2026-T1'
  return souhaite !== null && fenetre.includes(souhaite) ? souhaite : premier
}

export type GesteClavier = { type: 'deplacer'; delta: number } | { type: 'etirer'; delta: number } | { type: 'retirer' }
/** Flèches : un trimestre ; Maj + flèches : la durée ; Suppr ou Retour arrière : retour au bac. Toute autre touche : aucun geste. */
export const gesteDeTouche = (e: { key: string; shiftKey: boolean }): GesteClavier | null => {
  if (e.key === 'Delete' || e.key === 'Backspace') return { type: 'retirer' }
  const delta = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0
  if (delta === 0) return null
  return e.shiftKey ? { type: 'etirer', delta } : { type: 'deplacer', delta }
}

/** Intensité (0 à 1) d'une cellule d'occupation relativement au maximum de la ligne. */
export const intensite = (valeur: number, valeurs: readonly number[]): number => {
  const max = Math.max(0, ...valeurs)
  return max === 0 ? 0 : Math.round((valeur / max) * 100) / 100
}

/** Mois de la fenêtre : initiale du mois selon la langue (`Intl`), 24 entrées à partir de janvier de l'année de départ. */
export const initialesMois = (annee: number, langue: string, nb = 24): readonly string[] =>
  Array.from({ length: nb }, (_, i) => new Intl.DateTimeFormat(langue, { month: 'narrow', timeZone: 'UTC' }).format(new Date(Date.UTC(annee, i, 1))))

// --- Insights ----------------------------------------------------------------------------------------------------------------

export type TraducteurInsight = { t: (cle: string, params?: Record<string, unknown>, plural?: number) => string; trimestre: (t: TrimestreApi) => string }

const liste = (v: ParamInsightApi | undefined): readonly string[] => (Array.isArray(v) ? (v as readonly string[]) : v === undefined ? [] : [String(v)])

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
    case 'fin_du_plan':
      return tr.t('planification.insight.fin_du_plan', { trimestre: tr.trimestre(String(p['trimestre'])) })
    case 'pic_parallele':
      return tr.t('planification.insight.pic_parallele', { n, trimestres })
    case 'pic_livraisons':
      return tr.t('planification.insight.pic_livraisons', { n, trimestres })
    case 'trou':
      return tr.t('planification.insight.trou', { trimestre: tr.trimestre(String(p['trimestre'])) })
    case 'chaines_critiques':
      return tr.t('planification.insight.chaines_critiques', { n, chaines: liste(p['chaines']).join(', ') }, n)
    case 'point_de_passage':
      return tr.t('planification.insight.point_de_passage', { lot: p['lot'], aval: p['aval'] })
    case 'lots_ranges':
      return tr.t('planification.insight.lots_ranges', { lots: p['lots'], lignes: p['lignes'], initiatives: p['initiatives'] })
    case 'lots_en_parallele':
      return tr.t('planification.insight.lots_en_parallele', { n, trimestres })
    default:
      return i.code
  }
}

export const classeTon = (ton: InsightApi['ton']): string => `ton-${ton}`

// --- Retour optimiste -------------------------------------------------------------------------------------------------------

/** Nouvelle position d'un bloc après un geste (déplacement de `delta` trimestres, ou durée changée de `delta`, au moins 1). */
export const positionApresGeste = (b: Pick<BlocInitiativeApi, 'debut' | 'duree'>, type: 'deplacer' | 'etirer', delta: number): { debut: TrimestreApi; duree: number } =>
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
