import type { EtatSchema } from '~/utils/editeur-schema'
import type { DispositionApi } from '~/utils/schemas'

/**
 * Disposition servie (fiche application ou initiative) vue comme l'état de la toile de l'éditeur : boîtes aux positions du serveur, flux dans
 * l'ordre des liens. La toile redessine les traits elle-même (même géométrie que l'éditeur) ; rien n'est modifiable.
 */
export const etatDepuisDisposition = (d: DispositionApi): EtatSchema => ({
  elements: d.noeuds.map((n) => ({ cle: n.cle, nom: n.nom, type: n.type, description: n.description, application: n.application, technologies: n.technologies, x: n.x, y: n.y })),
  relations: d.liens.map((l) => ({ de: l.de, vers: l.vers, libelle: l.libelle, technologie: l.technologie, mode: l.mode })),
})

/** Applications du référentiel portées par les boîtes (sans doublon) : ce que lisent les calques. */
export const applicationsLiees = (e: EtatSchema): ReadonlySet<string> => new Set(e.elements.flatMap((x) => (x.application === null ? [] : [x.application])))
