import type { FichierExporteApi } from './notation.types'
import type { ChampsLot, LectureRoadmapApi, LigneLotApi, LotsInitiativeApi } from './roadmap.types'
import type { TransportApi } from './transport'

/** Client d'API de la roadmap en lecture seule et des lots d'une initiative (UX-E12) : seul endroit où ces chemins et ces commandes sont écrits. */
export const PREFIXES = ['roadmap', 'lots?', 'lots$'] as const

/** Export pptx de la vision simple : par exercice (avec ou sans les non retenues) ou par année sans Budget. */
export type EntreeExporterRoadmap = { annee: number } | { exercice: string; nonRetenues: boolean }

export const creerApiRoadmap = (t: TransportApi) => ({
  /** `requete` : paramètres de la vue déjà encodés (`vue=…&exercice=…`), vide pour la vue par défaut. */
  lireRoadmap: (e: { requete: string }): Promise<LectureRoadmapApi> => t.lire<LectureRoadmapApi>(e.requete === '' ? 'roadmap/vues' : `roadmap/vues?${e.requete}`),
  exporterRoadmap: (e: EntreeExporterRoadmap): Promise<FichierExporteApi> => t.ecrire<FichierExporteApi>('commandes/exporterRoadmap', 'POST', e),
  /** Slide pptx du budget de l'exercice. */
  exporterSlideBudget: (e: { exercice: string }): Promise<FichierExporteApi> => t.ecrire<FichierExporteApi>('commandes/exporterSlideBudget', 'POST', e),
  /** Slide pptx du coût par équipe d'un trimestre (`AAAA-Tn`). */
  exporterSlideCoutEquipes: (e: { trimestre: string }): Promise<FichierExporteApi> => t.ecrire<FichierExporteApi>('commandes/exporterSlideCoutEquipes', 'POST', e),
  lireLotsInitiative: (e: { id: string }): Promise<LotsInitiativeApi> => t.lire<LotsInitiativeApi>(`objets/${encodeURIComponent(e.id)}/lots`),
  /** Tous les lots, ou ceux d'une initiative. */
  listerLots: (e: { initiative?: string } = {}): Promise<LigneLotApi[]> =>
    t.lire<LigneLotApi[]>(e.initiative === undefined ? 'lots' : `lots?initiative=${encodeURIComponent(e.initiative)}`),
  ajouterLot: (e: { initiative: string } & ChampsLot): Promise<void> => t.ecrire<undefined>('commandes/ajouterLot', 'POST', e),
  modifierLot: (e: { lot: string } & ChampsLot): Promise<void> => t.ecrire<undefined>('commandes/modifierLot', 'POST', e),
  changerStatutLot: (e: { lot: string; vers: string }): Promise<void> => t.ecrire<undefined>('commandes/changerStatutLot', 'POST', e),
  supprimerLot: (e: { lot: string }): Promise<void> => t.ecrire<undefined>('commandes/supprimerLot', 'POST', e),
})
export type ApiRoadmap = ReturnType<typeof creerApiRoadmap>
export const useApiRoadmap = (): ApiRoadmap => creerApiRoadmap(useApi())
