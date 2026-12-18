import type { HistoriqueExerciceApi } from '~/utils/historique'
import type {
  ApercuArbitrageApi, ApercuClotureApi, ApercuOuvertureApi, ApercuResteAFaireApi, CoutValeurApi, EntreeAppliquerLissage, EntreeOuvrirCampagne, EntreeModifierCampagne,
  FicheArbitrageApi, GrilleCampagneApi, LectureMontantsInitiativeApi, VuePlanningBudgetApi, DepassementApi, ReglagePlanningApi, ResultatCampagneApi, ResultatProposerLissageApi, RoadmapBudgetApi, RoadmapCampagneApi,
  RoadmapCapacitaireApi, SynthesesCampagnesApi, SyntheseCampagnePeriodeApi,
  ChampsFonctionTransverse, ChampsParametresExercice, ChampsParametresPortefeuille, ComparaisonSnapshotApi, DecisionActee, EntreeCloturerCampagne, EntreeCloturerExercice, EntreeReviserResteAFaire, FiltresHistoriqueExercice, LectureExerciceApi,
  LectureAtterrissageApi, SuiviConsommeApi, LigneArbitrageApi, ListeExercicesApi, RunApi, SousEnveloppeApi, StatutBudget, ListeSnapshotsApi, PassageExerciceApi, PrevisualisationActeApi, ResultatOuvertureApi,
} from './budget.types'
import type { ApercuDemandeApi, DemandesInitiativeApi, EntreeDemanderBudgetApi } from './demandes.types'
import type { ResultatArbitrageApi } from '~/utils/grille'
import type { TransportApi } from './transport'

/**
 * Client d'API du budget (UX-E04) : exercice, snapshots et arbitrages budgétaires, passage d'exercice, campagnes (ouverture, grille, roadmap, clôture), fiche d'arbitrage
 * et chiffrage des initiatives. Seul endroit où ces chemins et ces commandes sont écrits. Un seul client pour tout le domaine, comme `routes-budget.ts` côté API.
 */
export const PREFIXES = ['budget/'] as const

/** Identité d'une écriture sur l'exercice : l'exercice et l'empreinte de la dernière lecture (verrou optimiste). */
type SurExercice = { id: string; empreinte: string }
/** Identité d'une écriture sur une initiative : l'initiative et l'empreinte de sa dernière lecture. */
type SurInitiative = { id: string; empreinte: string }
/** Paramètre `campagne` des trois lectures de la roadmap : vide sans campagne. */
const requeteCampagne = (campagne: string | null): string => (campagne === null ? '' : `?${new URLSearchParams({ campagne }).toString()}`)

export const creerApiBudget = (t: TransportApi) => ({
  // Exercice
  listerExercices: (): Promise<ListeExercicesApi> => t.lire<ListeExercicesApi>('budget/exercices'),
  lireExercice: (e: { exercice: string }): Promise<LectureExerciceApi> => t.lire<LectureExerciceApi>(`budget/exercices/${encodeURIComponent(e.exercice)}`),
  definirParametresExercice: (e: SurExercice & ChampsParametresExercice): Promise<void> => t.ecrire<undefined>('commandes/definirParametresExercice', 'POST', e),
  definirParametresPortefeuilleExercice: (e: SurExercice & ChampsParametresPortefeuille): Promise<void> =>
    t.ecrire<undefined>('commandes/definirParametresPortefeuilleExercice', 'POST', e),
  definirFonctionTransverse: (e: SurExercice & ChampsFonctionTransverse): Promise<void> => t.ecrire<undefined>('commandes/definirFonctionTransverse', 'POST', e),
  lireSynthesesCampagnes: (e: { exercice: string }): Promise<SynthesesCampagnesApi> =>
    t.lire<SynthesesCampagnesApi>(`budget/exercices/${encodeURIComponent(e.exercice)}/syntheses-campagnes`),
  lireHistoriqueExercice: (e: { exercice: string } & FiltresHistoriqueExercice): Promise<HistoriqueExerciceApi> => {
    const q = new URLSearchParams()
    if (e.objet !== undefined) q.set('objet', e.objet)
    if (e.auteur !== undefined) q.set('auteur', e.auteur)
    if (e.depuis !== undefined) q.set('depuis', e.depuis)
    return t.lire<HistoriqueExerciceApi>(`budget/exercices/${encodeURIComponent(e.exercice)}/historique${q.size > 0 ? `?${q.toString()}` : ''}`)
  },

  // Snapshots et arbitrages budgétaires
  listerSnapshots: (e: { exercice: string }): Promise<ListeSnapshotsApi> => t.lire<ListeSnapshotsApi>(`budget/exercices/${encodeURIComponent(e.exercice)}/snapshots`),
  listerArbitragesBudgetaires: (e: { exercice: string }): Promise<LigneArbitrageApi[]> =>
    t.lire<LigneArbitrageApi[]>(`budget/exercices/${encodeURIComponent(e.exercice)}/arbitrages`),
  comparerSnapshot: (e: { id: string }): Promise<ComparaisonSnapshotApi> => t.lire<ComparaisonSnapshotApi>(`budget/snapshots/${encodeURIComponent(e.id)}/comparaison`),
  previsualiserActe: (e: { id: string }): Promise<PrevisualisationActeApi> => t.lire<PrevisualisationActeApi>(`budget/snapshots/${encodeURIComponent(e.id)}/acte`),
  acterSnapshot: (e: { id: string; seance: string; titre: string }): Promise<DecisionActee> => t.ecrire<DecisionActee>('commandes/acterSnapshot', 'POST', e),

  // Passage d'exercice
  lirePassageExercice: (e: { exercice: string }): Promise<PassageExerciceApi> => t.lire<PassageExerciceApi>(`budget/exercices/${encodeURIComponent(e.exercice)}/passage`),
  ouvrirExerciceSuivant: (e: { exercice: string; empreinte?: string; titre: string }): Promise<ResultatOuvertureApi> =>
    t.ecrire<ResultatOuvertureApi>('commandes/ouvrirExerciceSuivant', 'POST', e),

  /** Aperçu du reste à faire d'une initiative ; `resteAFaire` et `duree` sont des hypothèses facultatives. */
  lireApercuResteAFaire: (e: { id: string; exercice: string; resteAFaire?: number | undefined; duree?: number | undefined }): Promise<ApercuResteAFaireApi> => {
    const p = new URLSearchParams({ exercice: e.exercice })
    if (e.resteAFaire !== undefined) p.set('resteAFaire', String(e.resteAFaire))
    if (e.duree !== undefined) p.set('duree', String(e.duree))
    return t.lire<ApercuResteAFaireApi>(`budget/initiatives/${encodeURIComponent(e.id)}/reste-a-faire?${p.toString()}`)
  },

  // Campagnes : synthèses, ouverture, retenue
  lireSyntheseCampagne: (e: { campagne: string }): Promise<SyntheseCampagnePeriodeApi> =>
    t.lire<SyntheseCampagnePeriodeApi>(`budget/campagnes/${encodeURIComponent(e.campagne)}/synthese`),
  /** `requete` : paramètres de l'ouverture déjà encodés (`nature=…&debut=…&duree=…[&portefeuilles=…]`). */
  lireApercuOuverture: (e: { exercice: string; requete: string }): Promise<ApercuOuvertureApi> =>
    t.lire<ApercuOuvertureApi>(`budget/exercices/${encodeURIComponent(e.exercice)}/apercu-ouverture?${e.requete}`),
  ouvrirCampagne: (e: EntreeOuvrirCampagne): Promise<ResultatCampagneApi> => t.ecrire<ResultatCampagneApi>('commandes/ouvrirCampagne', 'POST', e),
  modifierCampagne: (e: EntreeModifierCampagne): Promise<ResultatCampagneApi> => t.ecrire<ResultatCampagneApi>('commandes/modifierCampagne', 'POST', e),
  retenirDansCampagne: (e: SurInitiative & { campagne: string }): Promise<void> => t.ecrire<undefined>('commandes/retenirDansCampagne', 'POST', e),
  retirerDeCampagne: (e: SurInitiative): Promise<void> => t.ecrire<undefined>('commandes/retirerDeCampagne', 'POST', e),

  // Grille d'arbitrage et coût × valeur
  /** `affichage` classique est l'affichage par défaut du serveur (omis de la requête) ; le tri s'écrit `colonne:sens`. */
  lireGrilleCampagne: (e: { campagne: string; affichage: 'classique' | 'portefeuille'; tri: { colonne: string; sens: 'asc' | 'desc' } | null }): Promise<GrilleCampagneApi> => {
    const q = new URLSearchParams({ ...(e.affichage === 'classique' ? {} : { affichage: e.affichage }), ...(e.tri === null ? {} : { tri: `${e.tri.colonne}:${e.tri.sens}` }) }).toString()
    return t.lire<GrilleCampagneApi>(`budget/campagnes/${encodeURIComponent(e.campagne)}/grille${q === '' ? '' : `?${q}`}`)
  },
  lireCoutValeurCampagne: (e: { campagne: string; portefeuille: string | null }): Promise<CoutValeurApi> =>
    t.lire<CoutValeurApi>(`budget/campagnes/${encodeURIComponent(e.campagne)}/cout-valeur${e.portefeuille === null ? '' : `?portefeuille=${encodeURIComponent(e.portefeuille)}`}`),

  // Roadmap de campagne : trois lectures et le lissage (`campagne` nul : toutes)
  lireRoadmapCampagne: (e: { exercice: string; campagne: string | null }): Promise<RoadmapCampagneApi> =>
    t.lire<RoadmapCampagneApi>(`budget/exercices/${encodeURIComponent(e.exercice)}/roadmap${requeteCampagne(e.campagne)}`),
  lireRoadmapBudget: (e: { exercice: string; campagne: string | null }): Promise<RoadmapBudgetApi> =>
    t.lire<RoadmapBudgetApi>(`budget/exercices/${encodeURIComponent(e.exercice)}/roadmap-budget${requeteCampagne(e.campagne)}`),
  lireRoadmapCapacitaire: (e: { exercice: string; campagne: string | null }): Promise<RoadmapCapacitaireApi> =>
    t.lire<RoadmapCapacitaireApi>(`budget/exercices/${encodeURIComponent(e.exercice)}/roadmap-capacitaire${requeteCampagne(e.campagne)}`),
  proposerLissageCampagne: (e: { exercice: string; campagne?: string; portefeuille?: string }): Promise<ResultatProposerLissageApi> =>
    t.ecrire<ResultatProposerLissageApi>('commandes/proposerLissageCampagne', 'POST', e),
  appliquerLissageCampagne: (e: EntreeAppliquerLissage): Promise<ResultatArbitrageApi> => t.ecrire<ResultatArbitrageApi>('commandes/appliquerLissageCampagne', 'POST', e),

  // Fiche d'arbitrage et ajustements
  lireFicheArbitrage: (e: { id: string; exercice: string; campagne?: string | null }): Promise<FicheArbitrageApi> =>
    t.lire<FicheArbitrageApi>(`budget/initiatives/${encodeURIComponent(e.id)}/fiche-arbitrage?exercice=${encodeURIComponent(e.exercice)}${e.campagne == null ? '' : `&campagne=${encodeURIComponent(e.campagne)}`}`),
  /** Aperçu d'un geste : le coût total ou le build hypothétiques, facultatifs. */
  previsualiserArbitrage: (e: { id: string; exercice: string; build?: number | null; coutTotal?: number }): Promise<ApercuArbitrageApi> => {
    const p = new URLSearchParams({ exercice: e.exercice })
    if (e.build !== undefined && e.build !== null) p.set('build', String(e.build))
    if (e.coutTotal !== undefined) p.set('coutTotal', String(e.coutTotal))
    return t.lire<ApercuArbitrageApi>(`budget/initiatives/${encodeURIComponent(e.id)}/apercu-arbitrage?${p.toString()}`)
  },
  retenirInitiative: (e: SurInitiative & { exercice: string; priorite?: string }): Promise<void> => t.ecrire<undefined>('commandes/retenirInitiative', 'POST', e),
  definirStatutBudget: (e: SurInitiative & { statut: StatutBudget | null }): Promise<void> => t.ecrire<undefined>('commandes/definirStatutBudget', 'POST', e),
  definirPriorite: (e: { id: string; priorite: string }): Promise<void> => t.ecrire<undefined>('commandes/definirPriorite', 'POST', e),
  definirEtalement: (e: SurInitiative & { exercice: string; build: number | null }): Promise<void> => t.ecrire<undefined>('commandes/definirEtalement', 'POST', e),
  acterAjustement: (e: SurInitiative & { exercice: string; coutTotal: number; motif?: string }): Promise<void> => t.ecrire<undefined>('commandes/acterAjustement', 'POST', e),
  definirAnnotationArbitrage: (e: SurInitiative & { exercice: string; annotation: string | null }): Promise<void> => t.ecrire<undefined>('commandes/definirAnnotationArbitrage', 'POST', e),

  // Chiffrage d'une initiative
  lireMontantsInitiative: (e: { id: string; exercice: string }): Promise<LectureMontantsInitiativeApi> =>
    t.lire<LectureMontantsInitiativeApi>(`budget/initiatives/${encodeURIComponent(e.id)}/montants?exercice=${encodeURIComponent(e.exercice)}`),
  // Onglets Planning et Budget par lot (UX-E40) : tout est calculé par le serveur.
  lirePlanningBudget: (e: { id: string }): Promise<VuePlanningBudgetApi> => t.lire<VuePlanningBudgetApi>(`budget/initiatives/${encodeURIComponent(e.id)}/planning-budget`),
  // Réglage de la borne de durée et des seuils de « Je dépasse » (Paramétrage, architecte) : `null` efface un seuil, une clé absente reste inchangée.
  lireReglagePlanning: (): Promise<ReglagePlanningApi> => t.lire<ReglagePlanningApi>('settings/planning'),
  definirPlanning: (e: { dureeMaxTrimestres?: number; seuilDepassementKeur?: number | null; seuilDepassementPct?: number | null }): Promise<ReglagePlanningApi> =>
    t.ecrire<ReglagePlanningApi>('commandes/definirPlanning', 'POST', e),
  // « Je dépasse » (UX-E40, W8) : `simuler` calcule l'effet sans rien écrire ; sinon applique en direct ou envoie la demande au comité.
  declarerDepassement: (e: { id: string; motif: string; ajustements: readonly { lot: string; delta: number }[]; simuler?: boolean }): Promise<DepassementApi> =>
    t.ecrire<DepassementApi>('commandes/declarerDepassement', 'POST', e),
  // Consommé, modulation et rallonge (UX-E36) : le serveur calcule l'atterrissage et sert les gestes permis.
  lireAtterrissage: (e: { id: string; etalerJusqua?: string }): Promise<LectureAtterrissageApi> =>
    t.lire<LectureAtterrissageApi>(`budget/initiatives/${encodeURIComponent(e.id)}/landing${e.etalerJusqua === undefined ? '' : `?etalerJusqua=${encodeURIComponent(e.etalerJusqua)}`}`),
  lireSuiviConsomme: (e: { exercice?: string } = {}): Promise<SuiviConsommeApi> =>
    t.lire<SuiviConsommeApi>(`budget/consumption-follow-up${e.exercice === undefined ? '' : `?exercice=${encodeURIComponent(e.exercice)}`}`),
  releverConsomme: (e: SurInitiative & { trimestre: string; euros: number | null; jours?: number | null }): Promise<void> => t.ecrire<undefined>('commandes/releverConsomme', 'POST', e),
  modulerTrimestres: (e: SurInitiative & { trimestres: readonly { trimestre: string; montant: number | null }[] }): Promise<void> => t.ecrire<undefined>('commandes/modulerTrimestres', 'POST', e),
  demanderRallonge: (e: SurInitiative & { montant: number; capex: number; justification: string; decideur: string | null }): Promise<void> => t.ecrire<undefined>('commandes/demanderRallonge', 'POST', e),
  retirerDemande: (e: { decision: string; motif?: string }): Promise<void> => t.ecrire<undefined>('commandes/retirerDemande', 'POST', e),
  // Demandes budgétaires du comité d'investissement (UX-E39).
  demanderBudget: (e: EntreeDemanderBudgetApi): Promise<void> => t.ecrire<undefined>('commandes/demanderBudget', 'POST', e),
  lireDemandesInitiative: (e: { id: string }): Promise<DemandesInitiativeApi> => t.lire<DemandesInitiativeApi>(`budget/initiatives/${encodeURIComponent(e.id)}/budget-requests`),
  apercuDemande: (e: { id: string; exercice?: string }): Promise<ApercuDemandeApi> =>
    t.lire<ApercuDemandeApi>(`budget/initiatives/${encodeURIComponent(e.id)}/budget-requests/preview${e.exercice === undefined ? '' : `?exercice=${encodeURIComponent(e.exercice)}`}`),
  definirSousEnveloppes: (e: SurInitiative & { exercice?: string; sousEnveloppes: readonly SousEnveloppeApi[] }): Promise<void> => t.ecrire<undefined>('commandes/definirSousEnveloppes', 'POST', e),
  definirRunInitiative: (e: SurInitiative & { exercice?: string; run: RunApi | null }): Promise<void> => t.ecrire<undefined>('commandes/definirRunInitiative', 'POST', e),
  definirTransversesInitiative: (e: SurInitiative & { exercice?: string; transversesPct: Readonly<Record<string, number>> }): Promise<void> =>
    t.ecrire<undefined>('commandes/definirTransversesInitiative', 'POST', e),
  /** Le démarrage et la durée d'une initiative (sans `exercice` ni `empreinte` depuis la fiche des lots ou le planning). */
  definirDemarrage: (e: { id: string; empreinte?: string; exercice?: string; demarrage: string | null; dureeTrimestres?: number }): Promise<void> =>
    t.ecrire<undefined>('commandes/definirDemarrage', 'POST', e),

  // Clôture
  previsualiserCloture: (e: { campagne: string }): Promise<ApercuClotureApi> => t.lire<ApercuClotureApi>(`budget/campagnes/${encodeURIComponent(e.campagne)}/cloture`),
  cloturerCampagne: (e: EntreeCloturerCampagne): Promise<void> => t.ecrire<undefined>('commandes/cloturerCampagne', 'POST', e),
  cloturerExercice: (e: EntreeCloturerExercice): Promise<void> => t.ecrire<undefined>('commandes/cloturerExercice', 'POST', e),
  reviserResteAFaire: (e: EntreeReviserResteAFaire): Promise<void> => t.ecrire<undefined>('commandes/reviserResteAFaire', 'POST', e),
})
export type ApiBudget = ReturnType<typeof creerApiBudget>
export const useApiBudget = (): ApiBudget => creerApiBudget(useApi())
