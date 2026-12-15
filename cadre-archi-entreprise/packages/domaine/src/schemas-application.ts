import { libelleNormalise, type ContenuSchema, type RelationSchema } from './schemas.ts'
import type { FluxNomme } from './schemas-ecart.ts'

// Schéma C1 / C2 propre à une application (UX-E22-F08, LLD docs/lld/editeur-graphe-c1c2.md § 2.10) : fonctions pures.

/** Identité d'un flux : départ, arrivée et libellé normalisé (celle de l'écart actuel → cible). */
export const empreinteFlux = (r: Pick<RelationSchema, 'de' | 'vers' | 'libelle'>): string => `${r.de}>${r.vers}>${libelleNormalise(r.libelle)}`

/** Empreintes des flux d'un schéma calculé du référentiel, sans doublon, dans l'ordre ; aucun schéma : aucune. */
export const empreintesFlux = (contenu: Pick<ContenuSchema, 'relations'> | null): string[] => [...new Set((contenu?.relations ?? []).map(empreinteFlux))]

/**
 * Flux du référentiel apparus depuis la dernière écriture et absents du schéma enregistré, nommés par les boîtes du schéma calculé.
 * Un flux connu à la dernière écriture (`fluxReferentiel`) n'est jamais redemandé, même retiré à la main ; rien n'est ajouté ici (l'architecte clique).
 */
export const fluxAbsents = (
  referentiel: Pick<ContenuSchema, 'elements' | 'relations'> | null,
  enregistre: { readonly relations: readonly Pick<RelationSchema, 'de' | 'vers' | 'libelle'>[]; readonly fluxReferentiel?: readonly string[] | undefined },
): FluxNomme[] => {
  if (referentiel === null) return []
  const vus = new Set([...enregistre.relations.map(empreinteFlux), ...(enregistre.fluxReferentiel ?? [])])
  const nom = (cle: string): string => referentiel.elements.find((e) => e.cle === cle)?.nom ?? cle
  return referentiel.relations.flatMap((r) => {
    const k = empreinteFlux(r)
    if (vus.has(k)) return []
    vus.add(k)
    return [{ de: r.de, vers: r.vers, deNom: nom(r.de), versNom: nom(r.vers), libelle: r.libelle, technologie: r.technologie, mode: r.mode }]
  })
}
