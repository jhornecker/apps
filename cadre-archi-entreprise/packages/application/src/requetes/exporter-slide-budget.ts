import { ecartMontantBudget, ok, PARAMETRAGE_PORTEFEUILLES_PAR_DEFAUT, type ChiffresPortefeuille, type LecturePortefeuille, type Result } from '@cadre/domaine'
import type { ErreurCommande } from '../commandes/commun.ts'
import type { DonneesSlideObjet, RenduDocuments } from '../ports/rendu-documents.ts'
import { autoriser } from '../securite/autoriser.ts'
import type { DepsCampagne } from './campagne.ts'
import { listerSynthesesCampagnes } from './synthese-campagnes.ts'

export type DepsExportSlideBudget = DepsCampagne & { rendu: RenduDocuments }

/** Nom du fichier : `budget-<exercice>.pptx` (rien n'est stocké, le fichier part dans la réponse). */
export const nomExportSlideBudget = (exercice: string): string => `budget-${exercice}.pptx`

const TITRE_MAX = 120
/** Au-delà de ce taux de l'enveloppe, le portefeuille est « proche du plafond » (voyant orange). */
export const SEUIL_PROCHE_PLAFOND = 0.9
const kiloeuros = (euros: number): number => Math.round(euros / 1000)

/** Voyant d'un portefeuille : le montant arbitré (retenu + projeté) comparé à son enveloppe. Un signal, jamais une limite. */
export const voyantBudget = (p: { readonly enveloppe: number | null; readonly arbitre: number }): 'dans_enveloppe' | 'proche_plafond' | 'depassement' | 'sans_enveloppe' => {
  const ecart = ecartMontantBudget(p.arbitre, p.enveloppe)
  if (ecart.etat === 'sans_reference') return 'sans_enveloppe'
  if (ecart.etat === 'depasse') return 'depassement'
  return p.enveloppe !== null && p.enveloppe > 0 && p.arbitre / p.enveloppe >= SEUIL_PROCHE_PLAFOND ? 'proche_plafond' : 'dans_enveloppe'
}

/**
 * Faits de la slide Budget : **ceux de l'écran** (`listerSynthesesCampagnes`), un portefeuille par ligne, en k€. « Arbitré » = retenu + projeté,
 * « consommé » = retenu ; le voyant compare l'arbitré à l'enveloppe. Libellés depuis le paramétrage (le code tel quel s'il est inconnu). Fonction pure.
 */
export const donneesSlideBudget = (portefeuilles: readonly LecturePortefeuille[], chiffres: readonly ChiffresPortefeuille[], exercice: string, libelles: ReadonlyMap<string, string>, date: string): DonneesSlideObjet => ({
  type: 'budget',
  date,
  contenu: {
    titre: `Budget · ${exercice}`,
    lignes: portefeuilles.map((p) => {
      const nom = libelles.get(p.portefeuille) ?? p.portefeuille
      // Arbitré et voyant : la synthèse budgétaire unique ; consommé : le retenu des trimestres traités (lecture de l'écran Exercice).
      const arbitre = chiffres.find((c) => c.portefeuille === p.portefeuille)?.arbitre ?? p.retenu + p.projete
      return {
        nom: nom.length > TITRE_MAX ? `${nom.slice(0, TITRE_MAX - 1)}…` : nom,
        enveloppe_k: p.enveloppe === null ? null : kiloeuros(p.enveloppe),
        arbitre_k: kiloeuros(arbitre),
        consomme_k: kiloeuros(p.retenu),
        voyant: voyantBudget({ enveloppe: p.enveloppe, arbitre }),
      }
    }),
  },
})

/**
 * Export pptx de la slide Budget d'un exercice : la **même lecture** que l'écran (`listerSynthesesCampagnes`, mêmes droits, extension Budget requise),
 * rendue par le service Python. Faits calculés par le code, aucune IA. Rien n'est écrit.
 */
export const exporterSlideBudget =
  (deps: DepsExportSlideBudget) =>
  async (entree: { exercice: string }): Promise<Result<{ nom: string; contenu: Uint8Array }, ErreurCommande>> => {
    const acces = autoriser(deps, 'exporterSlideBudget', entree.exercice)
    if (!acces.ok) return acces
    const lecture = await listerSynthesesCampagnes(deps)(entree)
    if (!lecture.ok) return lecture
    const etat = await (deps.portefeuilles?.lire() ?? Promise.resolve({ parametrage: PARAMETRAGE_PORTEFEUILLES_PAR_DEFAUT }))
    const libelles = new Map(etat.parametrage.portefeuilles.map((p) => [p.code, p.libelle]))
    const rendu = await deps.rendu.slideObjet(donneesSlideBudget(lecture.valeur.portefeuilles, lecture.valeur.budget.portefeuilles, lecture.valeur.exercice, libelles, deps.horloge.aujourdhui()))
    if (!rendu.ok) return rendu
    return ok({ nom: nomExportSlideBudget(lecture.valeur.exercice), contenu: rendu.valeur })
  }
