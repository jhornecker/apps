import type { DecisionId, IniId, OptionId } from './id.ts'
import type { Decision, EffetOption, NatureEcart, OptionDecision } from './objets/decision.ts'
import type { TypeRevue } from './parametrage-validation.ts'
import { ajouterJours, indexDe, trimestreDe, type DateIso, type Trimestre } from './temps.ts'

// Le geste de décision (UX-E29, LLD geste-decision-serveur § 2.1 à 2.7) : effets calculés d'une option, ce que le code applique, dossier complet ou
// incomplet, lecture d'une phrase d'action. Fonctions pures : les montants et la charge viennent de calculs que l'application fournit (extensions Budget et
// Capacité), le domaine ne lit rien. Une extension inactive ne sert pas sa ligne.

/** Un trimestre vaut 91 jours (arrondi supérieur de `jours / 91`, LLD § 2.1). */
/** Clés des lignes que Cadre applique tout seul et que le décideur peut décocher (LLD § 2.7). */
export const CLES_AUTOMATIQUES = ['deplace_demarrage', 'avance_demarrage', 'reporte_budget', 'dependance_tenue', 'abandonne_initiative', 'libere_budget', 'dependance_assumee', 'releve_budget'] as const

export const JOURS_PAR_TRIMESTRE_GESTE = 91
export const TRIMESTRES_EFFET_MAX = 8

/** Trimestres de décalage ou d'avance d'un effet : la valeur posée, sinon l'arrondi supérieur de l'écart, au moins 1. */
export const trimestresDeLEffet = (e: Pick<EffetOption, 'jours' | 'trimestres'>): number =>
  e.trimestres ?? Math.min(TRIMESTRES_EFFET_MAX, Math.max(1, e.jours === null ? 1 : Math.ceil(e.jours / JOURS_PAR_TRIMESTRE_GESTE)))

export type TonEffet = 'neutre' | 'bien' | 'mal'
export const LIGNES_EFFET = ['calendrier_a', 'calendrier_b', 'budget', 'portefeuille', 'equipe', 'dependance', 'accepte'] as const
export type LigneEffet = (typeof LIGNES_EFFET)[number]

/** Une cellule : un code que le front met en mots, un ton posé par le code, des valeurs en nombres, dates et trimestres. */
export type CelluleEffet = {
  readonly code: string
  readonly ton: TonEffet
  readonly valeurs: Readonly<Record<string, string | number | null>>
  /** Précision sous la valeur (« 265 k€ glissent sur l'année suivante »). */
  readonly precision?: { readonly code: string; readonly valeurs: Readonly<Record<string, string | number | null>> } | undefined
}

export type BarreCalendrier = { readonly initiative: IniId; readonly debut: Trimestre | null; readonly fin: Trimestre | null; readonly abandonnee: boolean }

export type EffetsOption = {
  readonly id: OptionId
  readonly lignes: Readonly<Partial<Record<LigneEffet, CelluleEffet>>>
  /** Ce que Cadre appliquera si l'option est retenue (clés des lignes automatiques, § 4.1). */
  readonly automatiques: readonly string[]
  readonly calendrier: readonly BarreCalendrier[]
  /** Raison pour laquelle l'effet n'est pas calculable (`effet_ignore`), ou nul. */
  readonly ignore: string | null
  readonly signaux: readonly string[]
}

export type InitiativeDuGeste = {
  readonly id: IniId
  readonly titre: string
  readonly statut: string
  readonly portefeuille: string | null
  readonly debut: Trimestre | null
  readonly duree: number
  readonly lots: readonly { readonly id: string; readonly statut: string }[]
}

/** Ce qui arrive à une initiative avec l'option : décalée de `decalage` trimestres (négatif : avancée), ou abandonnée. */
export type Variante = { readonly decalage: number; readonly abandon: boolean }

/** Calculs du budget (extension Budget), fournis par l'application à partir de la campagne en cours ; nuls quand l'extension est inactive. */
export type CalculsBudget = {
  /** Budget de l'année (en euros) de l'initiative avec la variante ; nul : initiative non chiffrée. */
  readonly anneeDe: (initiative: IniId, v: Variante) => number | null
  /** Reste du portefeuille (enveloppe − arbitré, en euros) avec la variante ; négatif : dépassement ; nul : pas d'enveloppe. */
  readonly reste: (portefeuille: string, initiative: IniId, v: Variante) => number | null
}

/** Calcul de la charge (extension Capacité) : premier trimestre où l'équipe dépasse sa capacité avec la variante, et l'ETP à trouver ; nul : dans la capacité. */
export type CalculCharge = (portefeuille: string, initiative: IniId, v: Variante) => { readonly trimestre: Trimestre; readonly etp: number } | null

export type ContexteEffets = {
  readonly initiatives: ReadonlyMap<IniId, InitiativeDuGeste>
  readonly budget: CalculsBudget | null
  readonly charge: CalculCharge | null
}

const SANS_VARIANTE: Variante = { decalage: 0, abandon: false }

const varianteDe = (e: EffetOption | null): Variante => {
  if (e === null) return SANS_VARIANTE
  if (e.code === 'decaler') return { decalage: trimestresDeLEffet(e), abandon: false }
  if (e.code === 'avancer') return { decalage: -trimestresDeLEffet(e), abandon: false }
  if (e.code === 'abandonner') return { decalage: 0, abandon: true }
  return SANS_VARIANTE
}

const ACTIVES_FINALES: ReadonlySet<string> = new Set(['cloturee', 'abandonnee'])

/** Refus d'un effet (`effet_ignore`) : l'option est gardée en texte seul. Vide : l'effet est calculable. */
export const raisonEffetIgnore = (e: EffetOption | null, initiatives: ReadonlyMap<IniId, InitiativeDuGeste>, liees: ReadonlySet<IniId>): string | null => {
  if (e === null || e.code === 'libre' || e.code === 'assumer') return null
  if (e.initiative === null) return 'initiative_requise'
  if (!liees.has(e.initiative)) return 'initiative_non_liee'
  const ini = initiatives.get(e.initiative)
  if (ini === undefined) return 'initiative_introuvable'
  if (ACTIVES_FINALES.has(ini.statut)) return 'initiative_terminee'
  if (e.code === 'decouper' && ini.lots.length <= 1) return 'un_seul_lot'
  if ((e.code === 'decaler' || e.code === 'avancer') && ini.debut === null) return 'initiative_non_datee'
  if (e.trimestres !== null && (e.trimestres < 1 || e.trimestres > TRIMESTRES_EFFET_MAX)) return 'trimestres_hors_limites'
  return null
}

const debutApres = (ini: InitiativeDuGeste, v: Variante): Trimestre | null => (ini.debut === null ? null : trimestreDe(indexDe(ini.debut) + v.decalage))
const finDe = (debut: Trimestre | null, duree: number): Trimestre | null => (debut === null ? null : trimestreDe(indexDe(debut) + duree - 1))

const barre = (ini: InitiativeDuGeste, v: Variante): BarreCalendrier => {
  const debut = debutApres(ini, v)
  return { initiative: ini.id, debut, fin: finDe(debut, ini.duree), abandonnee: v.abandon }
}

/** Initiatives que la décision décide (`decide_pour`), dans l'ordre des liens. */
export const initiativesDeLaDecision = (d: Pick<Decision, 'liens'>): IniId[] =>
  d.liens.filter((l) => l.type === 'decide_pour').map((l) => l.cible as IniId)

const celluleCalendrier = (ini: InitiativeDuGeste, v: Variante): CelluleEffet => {
  if (v.abandon) return { code: 'abandonnee', ton: 'mal', valeurs: {} }
  if (v.decalage === 0 || ini.debut === null) return { code: 'inchange', ton: 'neutre', valeurs: {} }
  return { code: v.decalage > 0 ? 'decale' : 'avance', ton: 'neutre', valeurs: { avant: ini.debut, apres: debutApres(ini, v), trimestres: Math.abs(v.decalage) } }
}

const celluleBudget = (budget: CalculsBudget, ini: InitiativeDuGeste, v: Variante): CelluleEffet => {
  const apres = budget.anneeDe(ini.id, v)
  if (apres === null) return { code: 'non_chiffre', ton: 'neutre', valeurs: {} }
  const avant = budget.anneeDe(ini.id, SANS_VARIANTE) ?? apres
  if (v.abandon) return { code: 'montant', ton: 'neutre', valeurs: { montant: apres }, precision: { code: 'libere', valeurs: { montant: avant } } }
  if (v.decalage > 0 && avant > apres) return { code: 'montant', ton: 'bien', valeurs: { montant: apres }, precision: { code: 'glisse', valeurs: { montant: avant - apres } } }
  return { code: 'montant', ton: 'neutre', valeurs: { montant: apres } }
}

const cellulePortefeuille = (budget: CalculsBudget, ini: InitiativeDuGeste, v: Variante): CelluleEffet | null => {
  if (ini.portefeuille === null) return null
  const reste = budget.reste(ini.portefeuille, ini.id, v)
  if (reste === null) return null
  return reste < 0 ? { code: 'depassement', ton: 'mal', valeurs: { montant: -reste } } : { code: 'reste', ton: 'bien', valeurs: { montant: reste } }
}

const celluleEquipe = (charge: CalculCharge, ini: InitiativeDuGeste, v: Variante): CelluleEffet | null => {
  if (ini.portefeuille === null) return null
  if (v.abandon) return { code: 'liberee', ton: 'bien', valeurs: {} }
  const depasse = charge(ini.portefeuille, ini.id, v)
  return depasse === null ? { code: 'dans_capacite', ton: 'bien', valeurs: {} } : { code: 'depassee', ton: 'mal', valeurs: { trimestre: depasse.trimestre, etp: depasse.etp } }
}

/**
 * Ligne « dépendance » (écart d'un arbitrage proposé depuis une alerte de dépendance non tenue) : décaler la dépendante ou avancer la prérequise de n trimestres
 * absorbe l'écart quand n × 91 ≥ écart ; sinon il reste des jours. Assumer garde l'écart, signalé. Abandonner supprime la dépendance. Un conflit d'adhérence n'a pas
 * de dépendance à calculer.
 */
const celluleDependance = (nature: NatureEcart | null, ecartJours: number | null, e: EffetOption | null): CelluleEffet | null => {
  if (nature !== 'dependance_non_tenue' || e === null) return null
  const jours = ecartJours ?? 0
  if (e.code === 'abandonner') return { code: 'supprimee', ton: 'bien', valeurs: {} }
  if (e.code === 'assumer') return { code: 'assumee', ton: 'mal', valeurs: { jours } }
  if (e.code === 'decaler' || e.code === 'avancer') {
    const absorbe = trimestresDeLEffet(e) * JOURS_PAR_TRIMESTRE_GESTE
    return absorbe >= jours ? { code: 'tenue', ton: 'bien', valeurs: {} } : { code: 'non_tenue', ton: 'mal', valeurs: { jours: jours - absorbe } }
  }
  return { code: 'inchangee', ton: 'neutre', valeurs: { jours } }
}

/** Ce que Cadre appliquera tout seul pour cet effet (clés des lignes automatiques, LLD § 2.2 et 4.1). */
export const automatiquesDe = (e: EffetOption | null, ctx: { readonly budget: boolean; readonly dependanceTenue: boolean }): string[] => {
  if (e === null) return []
  switch (e.code) {
    case 'decaler': return ['deplace_demarrage', ...(ctx.budget ? ['reporte_budget'] : []), ...(ctx.dependanceTenue ? ['dependance_tenue'] : [])]
    case 'avancer': return ['avance_demarrage', ...(ctx.dependanceTenue ? ['dependance_tenue'] : [])]
    case 'abandonner': return ['abandonne_initiative', ...(ctx.budget ? ['libere_budget'] : [])]
    case 'assumer': return ['dependance_assumee']
    case 'accorder':
    case 'accorder_partiel': return ['releve_budget']
    default: return []
  }
}

const effetsDe = (option: OptionDecision, d: Pick<Decision, 'arbitrage' | 'liens'>, ctx: ContexteEffets, liees: ReadonlySet<IniId>): EffetsOption => {
  const ignore = raisonEffetIgnore(option.effet, ctx.initiatives, liees)
  const effet = ignore === null ? option.effet : null
  const lignes: Partial<Record<LigneEffet, CelluleEffet>> = {}
  const calendrier: BarreCalendrier[] = []
  const signaux: string[] = []
  const v = varianteDe(effet)
  const cible = effet?.initiative === null || effet === null ? null : (ctx.initiatives.get(effet.initiative) ?? null)
  const premiere = [...liees].map((i) => ctx.initiatives.get(i)).find((i) => i !== undefined)
  const sujet = cible ?? premiere ?? null
  const a = cible ?? premiere
  const b = [...liees].filter((i) => i !== a?.id).map((i) => ctx.initiatives.get(i)).find((i) => i !== undefined)
  if (a !== undefined) lignes.calendrier_a = celluleCalendrier(a, cible === null ? SANS_VARIANTE : v)
  if (b !== undefined) lignes.calendrier_b = celluleCalendrier(b, SANS_VARIANTE)
  for (const i of liees) {
    const ini = ctx.initiatives.get(i)
    if (ini !== undefined) calendrier.push(barre(ini, ini.id === cible?.id ? v : SANS_VARIANTE))
  }
  if (sujet !== null && ctx.budget !== null && effet !== null && effet.code !== 'libre' && effet.code !== 'assumer') {
    lignes.budget = celluleBudget(ctx.budget, sujet, v)
    const p = cellulePortefeuille(ctx.budget, sujet, v)
    if (p !== null) lignes.portefeuille = p
  } else if (sujet !== null && ctx.budget !== null && effet !== null) {
    const p = cellulePortefeuille(ctx.budget, sujet, SANS_VARIANTE)
    if (p !== null) lignes.portefeuille = p
  }
  if (sujet !== null && ctx.charge !== null && effet !== null) {
    const e = celluleEquipe(ctx.charge, sujet, v)
    if (e !== null) lignes.equipe = e
  }
  const dep = celluleDependance(d.arbitrage?.nature ?? null, d.arbitrage?.ecartJours ?? null, effet)
  if (dep !== null) lignes.dependance = dep
  if (option.accepte !== '') lignes.accepte = { code: 'texte', ton: 'neutre', valeurs: { texte: option.accepte } }
  if (cible !== null && (effet?.code === 'decaler' || effet?.code === 'avancer') && cible.lots.some((l) => l.statut === 'en_cours' || l.statut === 'livre')) signaux.push('lot_non_decale')
  return {
    id: option.id, lignes, calendrier, signaux, ignore,
    automatiques: automatiquesDe(effet, { budget: ctx.budget !== null && lignes.budget !== undefined && lignes.budget.code !== 'non_chiffre', dependanceTenue: dep?.code === 'tenue' }),
  }
}

/** Effets de chaque option d'une décision, à la lecture (LLD § 2.2) : rien n'est écrit. `aujourdhui` : le calendrier avant toute option. */
export const effetsOptions = (
  decision: Pick<Decision, 'options' | 'arbitrage' | 'liens'>, ctx: ContexteEffets,
): { readonly aujourdhui: readonly BarreCalendrier[]; readonly options: readonly EffetsOption[] } => {
  const liees = new Set(initiativesDeLaDecision(decision))
  const aujourdhui = [...liees].flatMap((i) => { const ini = ctx.initiatives.get(i); return ini === undefined ? [] : [barre(ini, SANS_VARIANTE)] })
  return { aujourdhui, options: decision.options.map((o) => effetsDe(o, decision, ctx, liees)) }
}

// --- Appliquer une option (LLD § 4.1) ---

export type EcritureInitiative = {
  readonly initiative: IniId
  /** Nouveau démarrage (décaler, avancer). */
  readonly demarrage?: Trimestre
  readonly abandon?: true
  /** Marquer assumées les dépendances entre les initiatives liées. */
  readonly assumer?: true
  /** Demande budgétaire accordée (UX-E36, UX-E39) : relève (hausse) ou baisse (baisse) le budget de l'initiative du montant accordé, jamais le phasage des trimestres. */
  readonly demande?: { readonly sens: 'hausse' | 'baisse'; readonly montant: number; readonly capex: number; readonly opex: number }
}
export type LigneApplication = { readonly cle: string; readonly objet: string; readonly avant: string | null; readonly apres: string | null }
export type TacheAutomatique = { readonly cle: string; readonly libelle: string }

export const DELAI_TACHE_JOURS = 30

const LIBELLES_TACHE: Readonly<Record<string, (ini: string) => string>> = {
  deplace_demarrage: (i) => `Vérifier le nouveau démarrage de ${i} avec son équipe`,
  avance_demarrage: (i) => `Vérifier l'avance du démarrage de ${i} avec son équipe`,
  reporte_budget: (i) => `Reporter à la main le budget de ${i}`,
  libere_budget: (i) => `Réaffecter à la main le budget libéré par ${i}`,
  abandonne_initiative: (i) => `Abandonner à la main ${i}`,
  dependance_assumee: () => 'Suivre l\'écart de dépendance assumé',
  dependance_tenue: () => 'Contrôler que la dépendance est tenue',
  releve_budget: (i) => `Modifier à la main le budget de ${i}`,
}

/** Application d'une option : les écritures et la trace que `rendreDecision` écrit, et ce qui devient une tâche parce que décoché. Fonction pure. */
export const appliquerOption = (
  option: Pick<OptionDecision, 'effet'>, initiatives: ReadonlyMap<IniId, InitiativeDuGeste>, automatiques: readonly string[], retirees: ReadonlySet<string>, decision: DecisionId,
  /** Demande budgétaire de la décision : son sens et le montant accordé (celui de l'option pour `accorder`, celui de la séance pour `accorder_partiel`). */
  demande: { readonly sens: 'hausse' | 'baisse'; readonly montant: number; readonly capex: number; readonly opex: number } | null = null,
): { readonly ecritures: readonly EcritureInitiative[]; readonly lignes: readonly LigneApplication[]; readonly taches: readonly TacheAutomatique[]; readonly signaux: readonly string[] } => {
  const e = option.effet
  const ecritures: EcritureInitiative[] = []
  const lignes: LigneApplication[] = []
  const taches: TacheAutomatique[] = []
  const signaux: string[] = []
  const gardee = (cle: string): boolean => automatiques.includes(cle) && !retirees.has(cle)
  const nom = (i: IniId | null): string => i ?? decision
  for (const cle of automatiques) {
    if (!retirees.has(cle) || e === null) continue
    taches.push({ cle, libelle: (LIBELLES_TACHE[cle] ?? (() => cle))(nom(e.initiative)) })
  }
  if (e === null) return { ecritures, lignes, taches, signaux }
  const ini = e.initiative === null ? undefined : initiatives.get(e.initiative)
  if ((e.code === 'decaler' || e.code === 'avancer') && ini !== undefined && ini.debut !== null) {
    const cle = e.code === 'decaler' ? 'deplace_demarrage' : 'avance_demarrage'
    const n = e.code === 'decaler' ? trimestresDeLEffet(e) : -trimestresDeLEffet(e)
    if (gardee(cle)) {
      const apres = trimestreDe(indexDe(ini.debut) + n)
      ecritures.push({ initiative: ini.id, demarrage: apres })
      lignes.push({ cle, objet: ini.id, avant: ini.debut, apres })
      if (ini.lots.some((l) => l.statut === 'en_cours' || l.statut === 'livre')) signaux.push('lot_non_decale')
    }
  }
  if (e.code === 'abandonner' && ini !== undefined && gardee('abandonne_initiative')) {
    ecritures.push({ initiative: ini.id, abandon: true })
    lignes.push({ cle: 'abandonne_initiative', objet: ini.id, avant: ini.statut, apres: 'abandonnee' })
  }
  if ((e.code === 'accorder' || e.code === 'accorder_partiel') && ini !== undefined && demande !== null && demande.montant > 0 && gardee('releve_budget')) {
    ecritures.push({ initiative: ini.id, demande })
    lignes.push({ cle: 'releve_budget', objet: ini.id, avant: null, apres: `${demande.sens === 'hausse' ? '+' : '-'}${String(demande.montant)}` })
  }
  if (e.code === 'assumer' && gardee('dependance_assumee')) {
    for (const i of initiatives.keys()) ecritures.push({ initiative: i, assumer: true })
    lignes.push({ cle: 'dependance_assumee', objet: decision, avant: null, apres: 'assumee' })
  }
  return { ecritures, lignes, taches, signaux }
}

type LienDependance = { readonly type: string; readonly cible?: string; readonly assumee?: unknown }
type AvecLiensDependance = { readonly liens: readonly LienDependance[]; readonly lots?: readonly { readonly liens?: readonly LienDependance[] }[] }

/** Une dépendance de `i` vers l'une des `autres` initiatives (ou l'un de leurs lots). */
export const cibleUneDesInitiatives = (cible: string, autres: ReadonlySet<string>): boolean => autres.has(cible) || autres.has(cible.replace(/-L\d+$/, ''))

/** Vrai si `i` déclare au moins une dépendance non encore assumée vers l'une des `autres` initiatives. */
export const aDependanceVers = (i: AvecLiensDependance, autres: ReadonlySet<string>): boolean =>
  [...i.liens, ...(i.lots ?? []).flatMap((l) => l.liens ?? [])].some((l) => l.type === 'depend_de' && l.cible !== undefined && (l.assumee === undefined || l.assumee === null) && cibleUneDesInitiatives(l.cible, autres))

// --- Dossier complet ou incomplet (LLD § 2.5) ---

export type DossierDecision = { readonly complet: boolean; readonly presents: number; readonly attendus: number; readonly manquants: readonly string[] }

/**
 * Dossier d'une décision qui n'est pas une porte (Q1 : aucun document exigé) : décideur désigné, au moins deux options, une option recommandée, des effets
 * calculables pour chaque option qui en porte un. Jamais bloquant. Une porte garde les attendus de sa revue (`attendusPorte`).
 */
export const dossierDecision = (
  decision: Pick<Decision, 'decideur' | 'options'>, ctx: { readonly attendusPorte?: { readonly presents: number; readonly attendus: number; readonly manquants: readonly string[] } | undefined; readonly sansEffetCalculable: ReadonlySet<OptionId> },
): DossierDecision => {
  if (ctx.attendusPorte !== undefined) return { ...ctx.attendusPorte, complet: ctx.attendusPorte.manquants.length === 0 }
  const verifs: readonly (readonly [string, boolean])[] = [
    ['decideur', decision.decideur !== null],
    ['deux_options', decision.options.length >= 2],
    ['option_recommandee', decision.options.some((o) => o.recommandee)],
    ['effets_calculables', decision.options.every((o) => o.effet === null || !ctx.sansEffetCalculable.has(o.id))],
  ]
  const manquants = verifs.filter(([, ok]) => !ok).map(([code]) => code)
  return { complet: manquants.length === 0, presents: verifs.length - manquants.length, attendus: verifs.length, manquants }
}

// --- Dossier d'une porte (UX-E35, LLD parcours-portes-serveur § 2.2, règle tranchée par le porteur le 15 décembre) ---

/**
 * Ce que le dossier d'une porte compte : les pièces attendues du recueil de la revue (mêmes codes que `scoreRevue`), la séance planifiée, au moins un scénario
 * (l'option `O1`, demande du projet, compte), l'architecture et la sécurité (`hld`, `analyse_secu` fournis) et la Design Authority passée (avis rendu).
 * Le décideur et le dossier présenté ne comptent pas. Porte A : mêmes critères ; l'architecture et la sécurité ne comptent que si son recueil les exige,
 * la Design Authority que si son paramétrage l'exige (prérequis `avis_architecture`).
 */
export type EntreeDossierPorte = {
  readonly type: TypeRevue
  /** Codes des pièces attendues du recueil de la revue (paramétrage du type). */
  readonly recueil: readonly string[]
  /** Codes constatés « fourni » parmi le recueil, `hld` et `analyse_secu` compris. */
  readonly fournis: ReadonlySet<string>
  readonly seancePlanifiee: boolean
  readonly scenarios: number
  /** La Design Authority est exigée par le paramétrage de la porte (porte B : toujours). */
  readonly designAuthorityExigee: boolean
  readonly designAuthorityPassee: boolean
}

/** Codes d'architecture et de sécurité que la porte B exige toujours, même si son recueil paramétré ne les liste plus. */
const ATTENDUS_ARCHI_PORTE_B = ['hld', 'analyse_secu'] as const

export const dossierDePorte = (e: EntreeDossierPorte): { readonly presents: number; readonly attendus: number; readonly manquants: readonly string[] } => {
  const extras = e.type === 'b' ? ATTENDUS_ARCHI_PORTE_B.filter((c) => !e.recueil.includes(c)) : []
  // Porte B explicite : la ligne « Revue Design Authority » (`avis_da`) du recueil est déjà la Design Authority passée : elle compte une seule fois, sous le nom `design_authority`.
  const avisDansRecueil = e.recueil.includes('avis_da')
  const verifs: (readonly [string, boolean])[] = [
    ...[...e.recueil, ...extras].map((code): readonly [string, boolean] => [code === 'avis_da' ? 'design_authority' : code, e.fournis.has(code)]),
    ['seance', e.seancePlanifiee],
    ['scenario', e.scenarios >= 1],
    ...(e.designAuthorityExigee && !avisDansRecueil ? [['design_authority', e.designAuthorityPassee] as const] : []),
  ]
  const manquants = verifs.filter(([, ok]) => !ok).map(([code]) => code)
  return { presents: verifs.length - manquants.length, attendus: verifs.length, manquants }
}

// --- Catégorie d'un point de séance (UX-E35, LLD parcours-portes-serveur § 2.1) : calculée, rien n'est stocké, le titre n'est jamais lu ---

export const CATEGORIES_POINT = ['design_authority', 'porte_a', 'porte_b', 'demande_budgetaire', 'autres'] as const
export type CategoriePoint = (typeof CATEGORIES_POINT)[number]

/** Bloc de la séance d'une décision : avis d'architecture et ADR (Design Authority), porte A, porte B (selon le type de sa revue), demande budgétaire (UX-E39), sinon les autres points. */
export const categoriePoint = (decision: Pick<Decision, 'typeDecision'> & { readonly demandeBudgetaire?: unknown }, revue?: { readonly type: TypeRevue } | null): CategoriePoint => {
  if (decision.demandeBudgetaire !== undefined && decision.demandeBudgetaire !== null) return 'demande_budgetaire'
  if (decision.typeDecision === 'avis_architecture' || decision.typeDecision === 'adr') return 'design_authority'
  if (decision.typeDecision !== 'porte' || revue === undefined || revue === null) return 'autres'
  return revue.type === 'a' ? 'porte_a' : revue.type === 'b' ? 'porte_b' : 'autres'
}

// --- Lecture d'une phrase d'action (LLD § 5, déterministe) ---

/** Phrase libre d'une action → qui et pour quand : « avant le 15/01 », « sous 2 semaines », un nom de personne de l'annuaire. */
export const lireAction = (
  phrase: string, aujourdhui: DateIso, personnes: readonly { readonly id: string; readonly nom: string }[],
): { readonly libelle: string; readonly responsable: string | null; readonly echeance: DateIso | null } => {
  const libelle = phrase.trim()
  const bas = libelle.toLowerCase()
  const responsable = personnes.find((p) => p.nom.split(/\s+/).some((m) => m.length > 2 && bas.includes(m.toLowerCase())))?.id ?? null
  const date = /(?:avant|d'ici|pour)\s+(?:le\s+)?(\d{1,2})\/(\d{1,2})(?:\/(\d{4}))?/.exec(bas)
  const duree = /(?:sous|dans)\s+(\d+)\s+(semaines?|jours?)/.exec(bas)
  let echeance: DateIso | null = null
  if (date?.[1] !== undefined && date[2] !== undefined) {
    const annee = date[3] === undefined ? Number(aujourdhui.slice(0, 4)) : Number(date[3])
    const jour = (a: number): DateIso | null => {
      const d = new Date(Date.UTC(a, Number(date[2]) - 1, Number(date[1])))
      return d.getUTCMonth() === Number(date[2]) - 1 && d.getUTCDate() === Number(date[1]) ? (d.toISOString().slice(0, 10) as DateIso) : null
    }
    const cette = jour(annee)
    echeance = date[3] === undefined && cette !== null && cette < aujourdhui ? jour(annee + 1) : cette
  } else if (duree?.[1] !== undefined && duree[2] !== undefined) {
    echeance = ajouterJours(aujourdhui, Math.min(Number(duree[1]), 365) * (duree[2].startsWith('s') ? 7 : 1))
  }
  return { libelle, responsable, echeance }
}
