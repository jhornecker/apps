import { z } from 'zod'
import type { Extension } from './decisions.ts'

/**
 * Observabilité (L5-E02) : mesures d'exploitation, journaux assainis, agrégation et alertes de la page de santé.
 * Tout est pur et déterministe (RG-OBS-07) : aucune horloge, aucune entrée-sortie, aucune IA.
 * Les mesures ne portent ni contenu, ni URL réelle, ni en-tête, ni utilisateur (voir `docs/adr/ADR-PROJET-observabilite.md`).
 */

const Instant = z.string().regex(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d{1,9})?Z$/)
const DureeMs = z.number().min(0)
const Compte = z.number().int().min(0)

/** Documents que le service de rendu génère (codes neutres). */
export const DOCUMENTS_RENDUS = ['schema', 'dossier_pptx', 'dossier_docx', 'dossier_porte', 'deck_porte_b', 'note_arbitrage', 'roadmap', 'slide_decision', 'pack_revue', 'slide_objet'] as const
export const DocumentRendu = z.enum(DOCUMENTS_RENDUS)
export type DocumentRendu = z.infer<typeof DocumentRendu>

export const ISSUES_RENDU = ['ok', 'indisponible', 'refuse'] as const
export const STATUTS_APPEL_IA = ['ok', 'indisponible', 'quota', 'erreur', 'sortie_invalide'] as const
export const SOURCES_ERREUR = ['requete', 'ia', 'rendu', 'index'] as const
export const METHODES_HTTP = ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'HEAD', 'OPTIONS'] as const

/** Un événement d'observation. Union discriminée : un schéma, un type. */
export const EvenementObservabilite = z.discriminatedUnion('type', [
  z.strictObject({ type: z.literal('requete'), instant: Instant, methode: z.enum(METHODES_HTTP), route: z.string().max(200), statut: z.number().int().min(100).max(599), dureeMs: DureeMs }),
  z.strictObject({ type: z.literal('ia'), instant: Instant, usage: z.string().max(64), modele: z.string().max(100).nullable(), statut: z.enum(STATUTS_APPEL_IA), dureeMs: DureeMs, jetonsEntree: Compte, jetonsSortie: Compte }),
  z.strictObject({ type: z.literal('rendu'), instant: Instant, document: DocumentRendu, issue: z.enum(ISSUES_RENDU), dureeMs: DureeMs }),
  z.strictObject({ type: z.literal('index'), instant: Instant, objets: Compte, dureeMs: DureeMs, issue: z.enum(['ok', 'echec']) }),
  z.strictObject({ type: z.literal('erreur'), instant: Instant, source: z.enum(SOURCES_ERREUR), code: z.string().max(80), route: z.string().max(200).optional() }),
])
export type EvenementObservabilite = z.infer<typeof EvenementObservabilite>
export type TypeEvenement = EvenementObservabilite['type']
export const TYPES_EVENEMENT: readonly TypeEvenement[] = ['requete', 'ia', 'rendu', 'index', 'erreur']

/** Types de mesure rangés par fenêtre (l'index se lit depuis le démarrage : sa reconstruction a lieu hors de toute fenêtre courte). */
const TYPES_FENETRES: ReadonlySet<TypeEvenement> = new Set<TypeEvenement>(['requete', 'ia', 'rendu', 'erreur'])

// ---------------------------------------------------------------------------------------------------------------------
// Journaux : aucun secret, aucune donnée personnelle (RG-OBS-01)
// ---------------------------------------------------------------------------------------------------------------------

export type ValeurJournal = string | number | boolean | null
export type ChampsJournal = Readonly<Record<string, ValeurJournal | undefined>>

export const MASQUE = '[masque]'
const LONGUEUR_MAX_CHAMP = 200

/** Fragments de nom de champ dont une valeur **texte** est toujours masquée (jeton, secret, contenu, courriel…). */
const FRAGMENTS_SENSIBLES = ['authorization', 'cookie', 'token', 'jeton', 'secret', 'password', 'passwd', 'motdepasse', 'apikey', 'credential', 'prompt', 'contenu', 'courriel', 'email', 'bearer'] as const
/** Noms de champ trop courts pour un fragment, comparés en entier. */
const NOMS_SENSIBLES: ReadonlySet<string> = new Set(['cle', 'key', 'texte', 'corps', 'body', 'nom', 'prenom', 'mail', 'pwd', 'reponse'])

/** Formes de valeur sensibles, où qu'elles soient dans un texte : jeton JWT, `Bearer …`, `Basic …`, courriel (et identifiants d'URL), longue chaîne opaque. */
const FORMES_SENSIBLES: readonly RegExp[] = [
  /\beyJ[A-Za-z0-9_-]{5,}\.[A-Za-z0-9_-]{5,}\.[A-Za-z0-9_-]*/g,
  /\b(?:Bearer|Basic)\s+[a-z0-9._~+/=-]{6,}/gi,
  /[^\s@/]+(?::[^\s@/]*)?@[^\s@]+\.[^\s@]+/g,
  /[A-Za-z0-9_+/=-]{32,}/g,
]

const nomSensible = (nom: string): boolean => {
  const n = nom.toLowerCase().replaceAll(/[^a-z0-9]/g, '')
  return NOMS_SENSIBLES.has(n) || FRAGMENTS_SENSIBLES.some((f) => n.includes(f))
}

/** Borne large appliquée AVANT les expressions régulières : une valeur démesurée ne peut pas les faire dégénérer (S5852). */
const LONGUEUR_MAX_ANALYSE = 4096

const masquerTexte = (valeur: string): string => {
  const sans = FORMES_SENSIBLES.reduce((texte, forme) => texte.replace(forme, MASQUE), valeur.slice(0, LONGUEUR_MAX_ANALYSE))
  return sans.length > LONGUEUR_MAX_CHAMP ? `${sans.slice(0, LONGUEUR_MAX_CHAMP)}…` : sans
}

/**
 * Assainit les champs d'une ligne de journal avant écriture : valeurs plates seulement (les objets sont écartés), texte tronqué,
 * valeur texte d'un champ au nom sensible masquée, forme sensible (jeton, courriel, chaîne opaque) masquée où qu'elle soit.
 * Un nombre ou un booléen n'est jamais un secret : il passe tel quel (`jetonsEntree` reste lisible).
 */
export const assainirChampsJournal = (champs: Readonly<Record<string, unknown>>): Record<string, ValeurJournal> => {
  const sortie: Record<string, ValeurJournal> = {}
  for (const [nom, valeur] of Object.entries(champs)) {
    if (valeur === undefined) continue
    if (valeur === null) sortie[nom] = null
    else if (typeof valeur === 'boolean') sortie[nom] = valeur
    else if (typeof valeur === 'number') sortie[nom] = Number.isFinite(valeur) ? valeur : null
    else if (typeof valeur === 'string') sortie[nom] = nomSensible(nom) ? MASQUE : masquerTexte(valeur)
  }
  return sortie
}

// ---------------------------------------------------------------------------------------------------------------------
// Extensions inactives : aucune trace (RG-OBS-09)
// ---------------------------------------------------------------------------------------------------------------------

const PREFIXES_ROUTES: Readonly<Record<Extension, readonly string[]>> = {
  capacite: [],
  architecture: ['/matrice-gaps', '/carte-capacites'],
  budget: ['/budget'],
}
const COMMANDES_EXTENSION: Readonly<Record<Extension, readonly string[]>> = {
  capacite: [],
  architecture: ['ouvrirNc', 'creerNcDepuisEvaluation', 'accepterNcParAdr', 'rattacherNcAGap', 'leverNc', 'creerRegle', 'modifierRegle', 'creerGap', 'creerEnjeu', 'creerCapacite', 'supprimerCapacite', 'rattacherCapacite'],
  budget: [
    'creerExercice', 'definirParametresExercice', 'definirParametresPortefeuilleExercice', 'definirFonctionTransverse',
    'definirSousEnveloppes', 'definirRunInitiative', 'definirDemarrage', 'definirStatutBudget', 'definirTransversesInitiative', 'arbitrerInitiatives', 'retenirInitiative', 'definirEtalement', 'acterAjustement', 'definirAnnotationArbitrage', 'proposerLissageCampagne', 'appliquerLissageCampagne', 'ouvrirExerciceSuivant',
    'ouvrirCampagne', 'ajouterPortefeuilleACampagne', 'modifierCampagne', 'annulerOuvertureCampagne', 'rouvrirCampagne', 'retenirDansCampagne', 'retirerDeCampagne', 'reprendreEngagees',
    'reviserResteAFaire', 'releverConsomme', 'modulerTrimestres', 'demanderRallonge', 'demanderBudget', 'retirerDemande', 'reporterPoint', 'cloturerCampagne', 'cloturerExercice',
  ],
}
/** Usages de l'assistant propres à une extension. */
export const USAGES_EXTENSION: Readonly<Record<Extension, readonly string[]>> = { capacite: ['lissage_campagne'], architecture: [], budget: ['lissage_campagne'] }

/** Extension à laquelle appartient une route (motif Fastify, par exemple `/budget/exercices/:id` ou `/commandes/leverNc`), ou `undefined` pour le cœur. */
export const extensionDeRoute = (route: string): Extension | undefined => {
  for (const extension of ['capacite', 'architecture', 'budget'] as const) {
    if (PREFIXES_ROUTES[extension].some((p) => route === p || route.startsWith(`${p}/`))) return extension
    const commande = /^\/commandes\/([A-Za-z0-9]+)$/.exec(route)?.[1]
    if (commande !== undefined && COMMANDES_EXTENSION[extension].includes(commande)) return extension
  }
  return undefined
}

/** Une mesure est visible si elle ne relève pas d'une extension inactive. */
export const mesureVisible = (e: EvenementObservabilite, extensions: readonly Extension[]): boolean => {
  const actif = (x: Extension | undefined): boolean => x === undefined || extensions.includes(x)
  switch (e.type) {
    case 'requete':
      return actif(extensionDeRoute(e.route))
    case 'erreur':
      return actif(e.route === undefined ? undefined : extensionDeRoute(e.route))
    case 'ia':
      return (['capacite', 'architecture', 'budget'] as const).every((x) => extensions.includes(x) || !USAGES_EXTENSION[x].includes(e.usage))
    case 'rendu':
    case 'index':
      return true
  }
}

// ---------------------------------------------------------------------------------------------------------------------
// Agrégation (RG-OBS-07)
// ---------------------------------------------------------------------------------------------------------------------

/** Centile par rang le plus proche : le plus petit rang dont la part des valeurs au plus égales atteint `p` %. Vide : 0. */
export const centile = (valeurs: readonly number[], p: number): number => {
  if (valeurs.length === 0) return 0
  const triees = [...valeurs].sort((a, b) => a - b)
  const rang = Math.min(triees.length, Math.max(1, Math.ceil((p / 100) * triees.length)))
  return triees[rang - 1] ?? 0
}

export const ResumeDuree = z.strictObject({ n: Compte, moyenneMs: DureeMs, p50Ms: DureeMs, p95Ms: DureeMs, maxMs: DureeMs })
export type ResumeDuree = z.infer<typeof ResumeDuree>

export const resumerDurees = (durees: readonly number[]): ResumeDuree => {
  if (durees.length === 0) return { n: 0, moyenneMs: 0, p50Ms: 0, p95Ms: 0, maxMs: 0 }
  const somme = durees.reduce((a, d) => a + d, 0)
  return { n: durees.length, moyenneMs: Math.round(somme / durees.length), p50Ms: Math.round(centile(durees, 50)), p95Ms: Math.round(centile(durees, 95)), maxMs: Math.round(Math.max(...durees)) }
}

const moyenne = (valeurs: readonly number[]): number => (valeurs.length === 0 ? 0 : Math.round(valeurs.reduce((a, v) => a + v, 0) / valeurs.length))
const maximum = (valeurs: readonly number[]): number => (valeurs.length === 0 ? 0 : Math.round(Math.max(...valeurs)))

export const RouteObservee = z.strictObject({ methode: z.enum(METHODES_HTTP), route: z.string(), n: Compte, erreursServeur: Compte, moyenneMs: DureeMs, p95Ms: DureeMs, maxMs: DureeMs })
export const ModeleObserve = z.strictObject({ modele: z.string().nullable(), appels: Compte, echecs: Compte, jetonsEntree: Compte, jetonsSortie: Compte, dureeMoyenneMs: DureeMs })
export const UsageObserve = z.strictObject({ usage: z.string(), appels: Compte, echecs: Compte })
export const DocumentObserve = z.strictObject({ document: DocumentRendu, generations: Compte, echecs: Compte, dureeMoyenneMs: DureeMs, dureeMaxMs: DureeMs })
export const ReconstructionIndex = z.strictObject({ instant: Instant, objets: Compte, dureeMs: DureeMs, issue: z.enum(['ok', 'echec']) })
export const ErreurObservee = z.strictObject({ source: z.enum(SOURCES_ERREUR), code: z.string(), n: Compte, dernierLe: Instant })

export const Observations = z.strictObject({
  requetes: z.strictObject({
    total: Compte,
    succes: Compte,
    erreursClient: Compte,
    erreursServeur: Compte,
    duree: ResumeDuree,
    routes: z.array(RouteObservee),
  }),
  ia: z.strictObject({
    appels: Compte,
    echecs: Compte,
    indisponibles: Compte,
    jetonsEntree: Compte,
    jetonsSortie: Compte,
    duree: ResumeDuree,
    modeles: z.array(ModeleObserve),
    usages: z.array(UsageObserve),
  }),
  rendu: z.strictObject({ generations: Compte, echecs: Compte, duree: ResumeDuree, documents: z.array(DocumentObserve) }),
  index: z.strictObject({ reconstructions: Compte, echecs: Compte, derniere: ReconstructionIndex.nullable(), duree: ResumeDuree }),
  erreurs: z.array(ErreurObservee),
  fenetreTronquee: z.boolean(),
})
export type Observations = z.infer<typeof Observations>

/** Nombre de routes détaillées sur la page (les plus lentes). */
export const ROUTES_AFFICHEES = 10

export type EntreeAgregation = {
  readonly evenements: readonly EvenementObservabilite[]
  /** Début de la fenêtre (instant ISO inclus). */
  readonly depuis: string
  readonly extensions: readonly Extension[]
  /** Types dont un anneau de mesures a débordé (des mesures plus anciennes ont été écartées). */
  readonly tronque?: readonly TypeEvenement[]
}

const comparer = (a: string, b: string): number => {
  if (a < b) return -1
  if (a > b) return 1
  return 0
}

const grouper = <T>(elements: readonly T[], cle: (e: T) => string): Map<string, T[]> => {
  const groupes = new Map<string, T[]>()
  for (const e of elements) groupes.set(cle(e), [...(groupes.get(cle(e)) ?? []), e])
  return groupes
}

const echecIa = (statut: string): boolean => statut === 'erreur' || statut === 'quota' || statut === 'sortie_invalide'

/**
 * Agrège les mesures d'une fenêtre. L'ordre des mesures est sans effet (tris explicites) ; une mesure d'extension inactive est écartée
 * **avant** tout calcul (RG-OBS-09). L'index se lit sur tout ce qui est retenu, les autres types sur la fenêtre.
 */
export const agregerObservations = (entree: EntreeAgregation): Observations => {
  const visibles = entree.evenements.filter((e) => mesureVisible(e, entree.extensions))
  const dansFenetre = visibles.filter((e) => e.type === 'index' || e.instant >= entree.depuis)

  const requetes = dansFenetre.filter((e): e is Extract<EvenementObservabilite, { type: 'requete' }> => e.type === 'requete')
  const routes = [...grouper(requetes, (r) => `${r.methode} ${r.route}`).values()]
    .map((rs) => {
      const durees = rs.map((r) => r.dureeMs)
      const premiere = rs[0]
      return {
        methode: premiere?.methode ?? 'GET',
        route: premiere?.route ?? '',
        n: rs.length,
        erreursServeur: rs.filter((r) => r.statut >= 500).length,
        moyenneMs: moyenne(durees),
        p95Ms: Math.round(centile(durees, 95)),
        maxMs: maximum(durees),
      }
    })
    .sort((a, b) => b.p95Ms - a.p95Ms || b.n - a.n || comparer(a.route, b.route) || comparer(a.methode, b.methode))
    .slice(0, ROUTES_AFFICHEES)

  const appels = dansFenetre.filter((e): e is Extract<EvenementObservabilite, { type: 'ia' }> => e.type === 'ia')
  const modeles = [...grouper(appels, (a) => a.modele ?? '')]
    .map(([, as]) => ({
      modele: as[0]?.modele ?? null,
      appels: as.length,
      echecs: as.filter((a) => echecIa(a.statut)).length,
      jetonsEntree: as.reduce((s, a) => s + a.jetonsEntree, 0),
      jetonsSortie: as.reduce((s, a) => s + a.jetonsSortie, 0),
      dureeMoyenneMs: moyenne(as.filter((a) => a.statut !== 'indisponible').map((a) => a.dureeMs)),
    }))
    .sort((a, b) => b.appels - a.appels || comparer(a.modele ?? '￿', b.modele ?? '￿'))
  const usages = [...grouper(appels, (a) => a.usage)]
    .map(([usage, as]) => ({ usage, appels: as.length, echecs: as.filter((a) => echecIa(a.statut)).length }))
    .sort((a, b) => b.appels - a.appels || comparer(a.usage, b.usage))

  const rendus = dansFenetre.filter((e): e is Extract<EvenementObservabilite, { type: 'rendu' }> => e.type === 'rendu')
  const documents = [...grouper(rendus, (r) => r.document)]
    .map(([, rs]) => ({
      document: rs[0]?.document ?? 'schema',
      generations: rs.length,
      echecs: rs.filter((r) => r.issue !== 'ok').length,
      dureeMoyenneMs: moyenne(rs.map((r) => r.dureeMs)),
      dureeMaxMs: maximum(rs.map((r) => r.dureeMs)),
    }))
    .sort((a, b) => comparer(a.document, b.document))

  const indexes = dansFenetre.filter((e): e is Extract<EvenementObservabilite, { type: 'index' }> => e.type === 'index')
  const derniere = [...indexes].sort((a, b) => comparer(b.instant, a.instant) || b.objets - a.objets || b.dureeMs - a.dureeMs)[0]

  const erreurs = [...grouper(dansFenetre.filter((e): e is Extract<EvenementObservabilite, { type: 'erreur' }> => e.type === 'erreur'), (e) => `${e.source}|${e.code}`).values()]
    .map((es) => ({
      source: es[0]?.source ?? 'requete',
      code: es[0]?.code ?? '',
      n: es.length,
      dernierLe: es.reduce((max, e) => (e.instant > max ? e.instant : max), ''),
    }))
    .sort((a, b) => b.n - a.n || comparer(a.source, b.source) || comparer(a.code, b.code))

  // Fenêtre tronquée : un anneau a débordé et sa plus ancienne mesure conservée est postérieure au début demandé.
  const fenetreTronquee = (entree.tronque ?? []).some((type) => {
    if (!TYPES_FENETRES.has(type)) return false
    const instants = visibles.filter((e) => e.type === type).map((e) => e.instant)
    return instants.length > 0 && instants.reduce((min, i) => (i < min ? i : min), instants[0] ?? '') > entree.depuis
  })

  return {
    requetes: {
      total: requetes.length,
      succes: requetes.filter((r) => r.statut < 400).length,
      erreursClient: requetes.filter((r) => r.statut >= 400 && r.statut < 500).length,
      erreursServeur: requetes.filter((r) => r.statut >= 500).length,
      duree: resumerDurees(requetes.map((r) => r.dureeMs)),
      routes,
    },
    ia: {
      appels: appels.length,
      echecs: appels.filter((a) => echecIa(a.statut)).length,
      indisponibles: appels.filter((a) => a.statut === 'indisponible').length,
      jetonsEntree: appels.reduce((s, a) => s + a.jetonsEntree, 0),
      jetonsSortie: appels.reduce((s, a) => s + a.jetonsSortie, 0),
      duree: resumerDurees(appels.filter((a) => a.statut !== 'indisponible').map((a) => a.dureeMs)),
      modeles,
      usages,
    },
    rendu: { generations: rendus.length, echecs: rendus.filter((r) => r.issue !== 'ok').length, duree: resumerDurees(rendus.map((r) => r.dureeMs)), documents },
    index: {
      reconstructions: indexes.length,
      echecs: indexes.filter((i) => i.issue === 'echec').length,
      derniere: derniere === undefined ? null : { instant: derniere.instant, objets: derniere.objets, dureeMs: Math.round(derniere.dureeMs), issue: derniere.issue },
      duree: resumerDurees(indexes.map((i) => i.dureeMs)),
    },
    erreurs,
    fenetreTronquee,
  }
}

// ---------------------------------------------------------------------------------------------------------------------
// Alertes et statut global (RG-OBS-08 : rien ne bloque)
// ---------------------------------------------------------------------------------------------------------------------

/** Seuils d'alerte (hypothèses : la spec n'en donne aucun ; voir `docs/epics/L5-E02.md`). */
export const SEUILS_SANTE = {
  requetesMin: 20,
  p95RequeteMs: 2000,
  erreursServeurPct: 5,
  erreursServeurCritiquePct: 20,
  appelsIaMin: 4,
  echecsIaPct: 25,
  rendusCritiqueMin: 3,
  reconstructionIndexMs: 30_000,
} as const

export const CODES_ALERTE_SANTE = ['requetes_lentes', 'erreurs_serveur', 'ia_en_echec', 'rendu_en_echec', 'index_lent', 'index_en_echec', 'fenetre_tronquee'] as const
export const GRAVITES_ALERTE = ['information', 'avertissement', 'critique'] as const
export const AlerteSante = z.strictObject({ code: z.enum(CODES_ALERTE_SANTE), gravite: z.enum(GRAVITES_ALERTE), valeur: z.number().optional(), seuil: z.number().optional() })
export type AlerteSante = z.infer<typeof AlerteSante>

const pourcent = (n: number, total: number): number => (total === 0 ? 0 : Math.round((n / total) * 1000) / 10)

const alerteIndex = (index: Observations['index']): AlerteSante | null => {
  if (index.derniere?.issue === 'echec') return { code: 'index_en_echec', gravite: 'critique' }
  if (index.derniere === null || index.derniere.dureeMs <= SEUILS_SANTE.reconstructionIndexMs) return null
  return { code: 'index_lent', gravite: 'avertissement', valeur: index.derniere.dureeMs, seuil: SEUILS_SANTE.reconstructionIndexMs }
}

const alerteRendu = (rendu: Observations['rendu']): AlerteSante | null => {
  if (rendu.echecs <= 0) return null
  const toutEnEchec = rendu.generations >= SEUILS_SANTE.rendusCritiqueMin && rendu.echecs === rendu.generations
  return { code: 'rendu_en_echec', gravite: toutEnEchec ? 'critique' : 'avertissement', valeur: rendu.echecs }
}

const alerteErreursServeur = (requetes: Observations['requetes']): AlerteSante | null => {
  const partServeur = pourcent(requetes.erreursServeur, requetes.total)
  if (requetes.total < SEUILS_SANTE.requetesMin || partServeur <= SEUILS_SANTE.erreursServeurPct) return null
  const critique = partServeur > SEUILS_SANTE.erreursServeurCritiquePct
  return { code: 'erreurs_serveur', gravite: critique ? 'critique' : 'avertissement', valeur: partServeur, seuil: critique ? SEUILS_SANTE.erreursServeurCritiquePct : SEUILS_SANTE.erreursServeurPct }
}

const alerteRequetesLentes = (requetes: Observations['requetes']): AlerteSante | null =>
  requetes.total >= SEUILS_SANTE.requetesMin && requetes.duree.p95Ms > SEUILS_SANTE.p95RequeteMs
    ? { code: 'requetes_lentes', gravite: 'avertissement', valeur: requetes.duree.p95Ms, seuil: SEUILS_SANTE.p95RequeteMs }
    : null

const alerteIa = (ia: Observations['ia']): AlerteSante | null => {
  const partIa = pourcent(ia.echecs, ia.appels - ia.indisponibles)
  return ia.appels - ia.indisponibles >= SEUILS_SANTE.appelsIaMin && partIa > SEUILS_SANTE.echecsIaPct
    ? { code: 'ia_en_echec', gravite: 'avertissement', valeur: partIa, seuil: SEUILS_SANTE.echecsIaPct }
    : null
}

export const evaluerAlertes = (o: Observations): readonly AlerteSante[] => {
  const { requetes, ia, rendu, index } = o
  const alertes: readonly (AlerteSante | null)[] = [
    alerteIndex(index),
    alerteRendu(rendu),
    alerteErreursServeur(requetes),
    alerteRequetesLentes(requetes),
    alerteIa(ia),
    o.fenetreTronquee ? { code: 'fenetre_tronquee', gravite: 'information' } : null,
  ]
  return alertes.filter((a): a is AlerteSante => a !== null)
}

export const STATUTS_SANTE = ['ok', 'degrade', 'critique'] as const
export type StatutSante = (typeof STATUTS_SANTE)[number]

export const statutGlobal = (alertes: readonly AlerteSante[]): StatutSante => {
  if (alertes.some((a) => a.gravite === 'critique')) return 'critique'
  if (alertes.some((a) => a.gravite === 'avertissement')) return 'degrade'
  return 'ok'
}

export const FENETRES_SANTE_MIN = [15, 60, 1440] as const
export const FenetreSante = z.union([z.literal(15), z.literal(60), z.literal(1440)])
export type FenetreSante = z.infer<typeof FenetreSante>
export const FENETRE_SANTE_DEFAUT: FenetreSante = 60

/** Vue de la page de santé (lecture, réservée à l'administrateur). */
export const VueSante = z.strictObject({
  instant: Instant,
  demarreLe: Instant,
  /** Début de la fenêtre de mesure. */
  depuis: Instant,
  fenetreMin: FenetreSante,
  /** Faux si aucun collecteur de mesures n'est branché (tests, composition partielle). */
  mesuresActives: z.boolean(),
  /** Mode dégradé normal quand faux : ce n'est pas une panne (RG-OBS-10). */
  assistantActif: z.boolean(),
  statut: z.enum(STATUTS_SANTE),
  alertes: z.array(AlerteSante),
  observations: Observations,
})
export type VueSante = z.infer<typeof VueSante>
