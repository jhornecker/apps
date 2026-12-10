import { ok, type Result } from '@cadre/domaine'
import type { ErreurCommande } from '../commandes/commun.ts'
import type { DonneesSlideObjet, RenduDocuments } from '../ports/rendu-documents.ts'
import { autoriser } from '../securite/autoriser.ts'
import { lireEcartEquipes, type EntreeEcartEquipes, type SortieEcartEquipes } from './ecart-equipes.ts'
import type { DepsExerciceRequete } from './exercice.ts'

export type DepsExportSlideCoutEquipes = DepsExerciceRequete & { rendu: RenduDocuments }

/** Nom du fichier : `cout-equipes-<trimestre>.pptx` (photographie du jour ; rien n'est stocké, le fichier part dans la réponse). */
export const nomExportSlideCoutEquipes = (trimestre: string): string => `cout-equipes-${trimestre}.pptx`

const TITRE_MAX = 120
const enMilliersArrondis = (euros: number | null): number | null => (euros === null ? null : Math.round(euros / 1000))

/**
 * Faits de la slide « coût par équipe » : **ceux de l'écran** (`lireEcartEquipes`), capacité fixée et coût des équipes du trimestre en k€,
 * sans recalcul. Une ligne par portefeuille ; un coût ou une capacité absents restent nuls et le service dit « écart non calculé ». Fonction pure.
 */
export const donneesSlideCoutEquipes = (e: SortieEcartEquipes, date: string): DonneesSlideObjet => ({
  type: 'cout_equipe',
  date,
  contenu: {
    titre: `Coût par équipe · ${e.trimestre}`,
    lignes: e.portefeuilles.map((p) => ({
      portefeuille: p.libelle.length > TITRE_MAX ? `${p.libelle.slice(0, TITRE_MAX - 1)}…` : p.libelle,
      capacite_k: enMilliersArrondis(p.capaciteTrimestre),
      cout_k: enMilliersArrondis(p.coutTrimestre),
      situation: p.statut === 'aucune_equipe' || p.statut === 'cout_non_renseigne' || p.statut === 'capacite_non_fixee' ? p.statut : null,
    })),
  },
})

/**
 * Export pptx de la slide « coût par équipe » d'un trimestre : la **même lecture** que l'écran (`lireEcartEquipes`, donc les mêmes droits :
 * l'écart ne porte que sur ce que l'utilisateur peut voir de l'exercice), rendue par le service Python. Faits calculés par le code, aucune IA.
 * Rien n'est écrit : le fichier part dans la réponse.
 */
export const exporterSlideCoutEquipes =
  (deps: DepsExportSlideCoutEquipes) =>
  async (entree: EntreeEcartEquipes): Promise<Result<{ nom: string; contenu: Uint8Array }, ErreurCommande>> => {
    const acces = autoriser(deps, 'exporterSlideCoutEquipes')
    if (!acces.ok) return acces
    const lecture = await lireEcartEquipes(deps)(entree)
    if (!lecture.ok) return lecture
    const rendu = await deps.rendu.slideObjet(donneesSlideCoutEquipes(lecture.valeur, deps.horloge.aujourdhui()))
    if (!rendu.ok) return rendu
    return ok({ nom: nomExportSlideCoutEquipes(lecture.valeur.trimestre), contenu: rendu.valeur })
  }
