import type { SchemaPropreApi } from '~/api/adequation.types'
import { contenuDe, emplacementLibre, type EtatSchema } from '~/utils/editeur-schema'
import type { DispositionApi, ElementApi, Niveau, PieceApi, RelationApi, VueSchemaApi } from '~/utils/schemas'
import { etatDepuisDisposition } from '~/utils/vue-schema'

/**
 * Schéma C1 / C2 propre à une application (UX-E22-F08, LLD `editeur-graphe-c1c2.md` § 2.10) : enregistré par le serveur (`enregistrerSchemaApplication`,
 * révision et `conflit_version`), lu avec l'onglet d'adéquation technique (`graphe.propres`), flux absents compris. Ici, seulement la mise en forme
 * pour l'éditeur et l'ajout, au clic, des flux absents que le serveur a nommés. La cible d'une initiative ne remplace jamais ce schéma.
 */
export type ContenuSchema = { elements: ElementApi[]; relations: RelationApi[] }

/** Le schéma enregistré complété des flux absents servis par le serveur (et des boîtes qu'ils touchent, posées à une place libre) ; l'architecte l'a demandé par un clic. */
export const completerSchema = (calcule: DispositionApi | null, propre: SchemaPropreApi): ContenuSchema => {
  const etat: EtatSchema = { elements: propre.source.elements.map((e) => ({ ...e, x: e.x ?? 40, y: e.y ?? 40 })), relations: propre.source.relations.map((r) => ({ ...r })) }
  const noeuds = new Map((calcule?.noeuds ?? []).map((n) => [n.cle, n]))
  for (const f of propre.fluxAbsents) {
    const absente = [f.de, f.vers].some((cle) => !etat.elements.some((e) => e.cle === cle) && !noeuds.has(cle))
    if (absente) continue
    for (const cle of [f.de, f.vers]) {
      const n = noeuds.get(cle)
      if (n === undefined || etat.elements.some((e) => e.cle === cle)) continue
      etat.elements.push({ cle, nom: n.nom, type: n.type, description: n.description, application: n.application, technologies: n.technologies, ...emplacementLibre(etat) })
    }
    etat.relations.push({ de: f.de, vers: f.vers, libelle: f.libelle, technologie: f.technologie, mode: f.mode })
  }
  return contenuDe(etat)
}

const SANS_PIECE: PieceApi = { nom: '', chemin: '', ajoutePar: '', date: '' }

/**
 * Ce que l'éditeur lit : l'enregistré s'il existe (source, disposition, révision et dernière version du serveur), sinon le schéma calculé tel qu'il est
 * dessiné, en révision 0 (premier clic : on part de la disposition actuelle). `parDefaut` : auteur affiché tant que rien n'est enregistré.
 */
export const vueDeApplication = (niveau: Niveau, titre: string, calcule: DispositionApi | null, propre: SchemaPropreApi | null, parDefaut: string, maintenant: string): VueSchemaApi | null => {
  if (propre !== null) {
    const elements = propre.source.elements.map((e) => ({ ...e, x: e.x ?? 40, y: e.y ?? 40 }))
    return {
      source: { ...propre.source, elements }, disposition: propre.disposition, pptx: null, fichierSource: SANS_PIECE,
      revision: propre.revision, derniereVersion: propre.derniereVersion, cible: null, ecart: null,
    }
  }
  if (calcule === null) return null
  const etat = etatDepuisDisposition(calcule)
  return {
    source: { niveau, titre, origine: 'faits', genereLe: maintenant, elements: etat.elements, relations: etat.relations, face: 'actuel', genese: null, revision: 0 },
    disposition: calcule, pptx: null, fichierSource: SANS_PIECE, revision: 0,
    derniereVersion: { genese: { origine: 'faits', le: maintenant }, le: maintenant, origine: 'faits', par: parDefaut },
    cible: null, ecart: null,
  }
}
