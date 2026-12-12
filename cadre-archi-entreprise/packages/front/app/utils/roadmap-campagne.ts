import type { SegmentBarre } from '~/utils/barres-empilees'
import { indexTrimestre, trimestreDepuisIndex } from '~/utils/trimestres'
import type { SegmentTrimestreApi } from '~/api/budget.types'
export type { BlocCampagneApi, EnteteBandeApi, BandeCampagneApi, CampagneRoadmapApi, RoadmapCampagneApi, SegmentTrimestreApi, LigneInfobulleApi, GroupeInfobulleApi, LigneGlobaleApi, InfobulleTrimestreApi, EntreeLegendeApi, TrimestreBudgetApi, CaseTableauTrimestresApi, LigneTableauTrimestresApi, RoadmapBudgetApi, SerieChargeApi, RoadmapCapacitaireApi, DecalageApi, PropositionLissageApi, ResultatProposerLissageApi } from '~/api/budget.types'

/**
 * Roadmap pendant la campagne (UX-E04-F09) : types des trois lectures (`GET /budget/exercices/:id/roadmap`, `roadmap-budget`, `roadmap-capacitaire`) et de la
 * proposition de lissage. Aucune règle : les montants, les ETP, les écarts, les dépassements et les décalages viennent du serveur ; ici on traduit un
 * geste (déplacer de n trimestres) en trimestre cible.
 */


/** Trimestre cible d'un déplacement de `ecart` trimestres ; `null` s'il sort de l'horizon reçu (aucun dépôt hors de la piste). */
export const trimestreCible = (horizon: readonly string[], debut: string, ecart: number): string | null => {
  const premier = horizon[0]
  const dernier = horizon[horizon.length - 1]
  if (premier === undefined || dernier === undefined || ecart === 0) return null
  const cible = indexTrimestre(debut) + ecart
  if (cible < indexTrimestre(premier) || cible > indexTrimestre(dernier)) return null
  return trimestreDepuisIndex(cible)
}

/**
 * Segments du serveur vers ceux du graphique : un portefeuille, ses reliquats (hachurés) et ses projetées (clair, F18) partagent la teinte et le groupe du tableau équivalent.
 */
export const segmentsBarre = (
  segments: readonly SegmentTrimestreApi[], nom: (code: string | null) => string, libelleReliquats: (portefeuille: string) => string, libelleRun: string,
  libelleProjetees: (portefeuille: string) => string = libelleReliquats,
): SegmentBarre[] => segments.map((s): SegmentBarre => {
  const groupe = s.portefeuille ?? '_'
  if (s.genre === 'run') return { cle: s.cle, libelle: libelleRun, valeur: s.valeur, genre: 'run' }
  if (s.genre === 'projetees') return { cle: s.cle, libelle: libelleProjetees(nom(s.portefeuille)), valeur: s.valeur, genre: 'teinte', teinte: s.teinte, clair: true, groupe }
  if (s.genre === 'reliquats') return { cle: s.cle, libelle: libelleReliquats(nom(s.portefeuille)), valeur: s.valeur, genre: 'teinte', teinte: s.teinte, hachure: true, groupe }
  return { cle: s.cle, libelle: nom(s.portefeuille), valeur: s.valeur, genre: 'teinte', teinte: s.teinte, groupe }
})
