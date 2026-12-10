import { ok, type Result } from '@cadre/domaine'
import type { ErreurCommande } from '../commandes/commun.ts'
import type { DonneesSlideObjet, RenduDocuments } from '../ports/rendu-documents.ts'
import { autoriser } from '../securite/autoriser.ts'
import { lireArbreEnjeux, type ArbreEnjeuxApi } from './arbre-enjeux.ts'
import type { DepsRequete } from './commun.ts'
import type { LecteurParametrageEnjeux } from '../ports/parametrage-enjeux.ts'

export type DepsExportSlideEnjeux = DepsRequete & { parametrageEnjeux?: LecteurParametrageEnjeux | undefined; rendu: RenduDocuments }

/** Bornes de la slide (une colonne par enjeu stratégique, quatre au plus) : trois enjeux opérationnels et cinq résultats clés par colonne tiennent sur la page. */
const MAX_STRATEGIQUES = 4
const MAX_ENJEUX_PAR_COLONNE = 3
const MAX_RESULTATS_PAR_COLONNE = 5
const COURT = (v: string): string => (v.length > 120 ? `${v.slice(0, 119)}…` : v)

/** Nom du fichier : `enjeux-<date>.pptx` (photographie du jour ; rien n'est stocké, le fichier part dans la réponse). */
export const nomExportSlideEnjeux = (date: string): string => `enjeux-${date}.pptx`

/**
 * Faits de la slide Enjeux et OKR : **ceux de l'arbre de l'écran Enjeux** (`lireArbreEnjeux`) : enjeux stratégiques, enjeux opérationnels, résultats clés
 * avec leur valeur (saisie ou calculée par Cadre), leur cible et la progression calculée par le domaine. Les enjeux non rattachés ne sont pas sur la slide.
 * Au-delà des bornes de la page, le reste est omis et la note le dit. Fonction pure.
 */
export const donneesSlideEnjeux = (arbre: ArbreEnjeuxApi, date: string): DonneesSlideObjet => {
  let omis = 0
  const strategiques = arbre.strategiques.slice(0, MAX_STRATEGIQUES).map((s) => {
    let restants = MAX_RESULTATS_PAR_COLONNE
    const retenus = s.operationnels.slice(0, MAX_ENJEUX_PAR_COLONNE)
    omis += s.operationnels.slice(MAX_ENJEUX_PAR_COLONNE).reduce((t, o) => t + o.resultatsCles.length, 0)
    return {
      titre: COURT(s.titre),
      enjeux: retenus.map((o) => {
        const gardes = o.resultatsCles.slice(0, restants)
        restants -= gardes.length
        omis += o.resultatsCles.length - gardes.length
        return {
          titre: COURT(o.titre),
          resultats: gardes.map((r) => ({ libelle: COURT(r.libelle), mode: r.mode, unite: r.unite, actuel: r.actuel, cible: r.cible, progression: r.progression })),
        }
      }),
    }
  })
  omis += arbre.strategiques.slice(MAX_STRATEGIQUES).reduce((t, s) => t + s.operationnels.reduce((u, o) => u + o.resultatsCles.length, 0), 0)
  return {
    type: 'enjeux',
    date,
    contenu: {
      titre: 'Enjeux et résultats clés',
      strategiques,
      ...(omis > 0 ? { note: `${String(omis)} résultat${omis > 1 ? 's' : ''} clé${omis > 1 ? 's' : ''} non affiché${omis > 1 ? 's' : ''} : la page en montre trois enjeux opérationnels et cinq résultats clés par enjeu stratégique.` } : {}),
    },
  }
}

/**
 * Export pptx de la slide Enjeux et OKR : la **même lecture** que l'écran Enjeux (`lireArbreEnjeux`, mêmes droits), rendue par le service Python. Faits
 * calculés par le code (valeurs, progression), aucune IA. Rien n'est écrit : le fichier part dans la réponse.
 */
export const exporterSlideEnjeux =
  (deps: DepsExportSlideEnjeux) =>
  async (): Promise<Result<{ nom: string; contenu: Uint8Array }, ErreurCommande>> => {
    const acces = autoriser(deps, 'exporterSlideEnjeux')
    if (!acces.ok) return acces
    const lecture = await lireArbreEnjeux(deps)()
    if (!lecture.ok) return lecture
    const date = deps.horloge.aujourdhui()
    const rendu = await deps.rendu.slideObjet(donneesSlideEnjeux(lecture.valeur, date))
    if (!rendu.ok) return rendu
    return ok({ nom: nomExportSlideEnjeux(date), contenu: rendu.valeur })
  }
