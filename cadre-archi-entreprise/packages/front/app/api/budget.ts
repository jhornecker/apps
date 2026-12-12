import type { ApercuClotureApi } from '~/utils/cloture-campagne'
import type { SynthesesCampagnesApi } from '~/utils/exercice-campagnes'
import type { ApercuResteAFaireApi } from '~/utils/fiche-arbitrage'
import type { HistoriqueExerciceApi } from '~/utils/historique'
import type {
  ChampsFonctionTransverse, ChampsParametresExercice, ChampsParametresPortefeuille, ComparaisonSnapshotApi, DecisionActee, EntreeCloturerCampagne, EntreeCloturerExercice, EntreeReviserResteAFaire, FiltresHistoriqueExercice, LectureExerciceApi,
  LigneArbitrageApi, ListeExercicesApi, ListeSnapshotsApi, PassageExerciceApi, PrevisualisationActeApi, ResultatOuvertureApi,
} from './budget.types'
import type { TransportApi } from './transport'

/**
 * Client d'API du budget (UX-E04) : exercice, snapshots et arbitrages budgétaires, passage d'exercice, clôture, saisies de l'exercice. Seul endroit où ces chemins et ces
 * commandes sont écrits. Un seul client pour tout le domaine, comme `routes-budget.ts` côté API.
 * `PREFIXES` ne garde ici que les snapshots : le reste de `budget/` se déclare avec la migration des écrans de campagne (étape 7).
 */
export const PREFIXES = ['budget/snapshots/'] as const

/** Identité d'une écriture sur l'exercice : l'exercice et l'empreinte de la dernière lecture (verrou optimiste). */
type SurExercice = { id: string; empreinte: string }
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

  // Clôture
  previsualiserCloture: (e: { campagne: string }): Promise<ApercuClotureApi> => t.lire<ApercuClotureApi>(`budget/campagnes/${encodeURIComponent(e.campagne)}/cloture`),
  cloturerCampagne: (e: EntreeCloturerCampagne): Promise<void> => t.ecrire<undefined>('commandes/cloturerCampagne', 'POST', e),
  cloturerExercice: (e: EntreeCloturerExercice): Promise<void> => t.ecrire<undefined>('commandes/cloturerExercice', 'POST', e),
  reviserResteAFaire: (e: EntreeReviserResteAFaire): Promise<void> => t.ecrire<undefined>('commandes/reviserResteAFaire', 'POST', e),
})
export type ApiBudget = ReturnType<typeof creerApiBudget>
export const useApiBudget = (): ApiBudget => creerApiBudget(useApi())
