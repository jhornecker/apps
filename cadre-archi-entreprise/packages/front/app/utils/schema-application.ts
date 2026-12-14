import { shallowReactive } from 'vue'
import { cadreDe, contenuDe, emplacementLibre, HAUTEUR, interne, LARGEUR, traitDe, type EtatSchema } from '~/utils/editeur-schema'
import type { DispositionApi, ElementApi, Niveau, PieceApi, RelationApi, VueSchemaApi } from '~/utils/schemas'
import { etatDepuisDisposition } from '~/utils/vue-schema'

/**
 * Schéma C1 / C2 propre à une application (UX-E22) : celui que l'architecte a modifié à la main depuis la fiche.
 * SIMULÉ dans la maquette : l'enregistrement ne part pas au serveur, il reste en mémoire de session du navigateur (`depot` ci-dessous, perdu au
 * rechargement). La partie serveur (stockage, droit d'architecte, révision et conflit, historique) viendra après sa LLD ; seuls ces deux points
 * d'entrée (`lire…`, `enregistrer…`) sont à remplacer par des appels d'API. La cible d'une initiative ne remplace jamais ce schéma.
 */
export type ContenuSchema = { elements: ElementApi[]; relations: RelationApi[] }
export type SchemaEnregistre = {
  contenu: ContenuSchema
  revision: number
  /** Première et dernière écriture (ISO) et auteur de la dernière. */
  genese: string
  le: string
  par: string
  /** Flux du référentiel connus à la dernière écriture : un flux retiré à la main n'est pas redemandé, seul un flux apparu ensuite est « absent ». */
  connus: string[]
}

const depot = shallowReactive(new Map<string, SchemaEnregistre>())
const cleDepot = (id: string, niveau: Niveau): string => `${id}:${niveau}`

export const lireSchemaApplication = (id: string, niveau: Niveau): SchemaEnregistre | undefined => depot.get(cleDepot(id, niveau))

/** SIMULÉ : écrit en mémoire ; la révision monte à chaque écriture (le serveur refusera `conflit_version` si elle a changé depuis la lecture). */
export const enregistrerSchemaApplication = (id: string, niveau: Niveau, contenu: ContenuSchema, referentiel: readonly string[], par: string): void => {
  const avant = depot.get(cleDepot(id, niveau))
  const le = new Date().toISOString()
  depot.set(cleDepot(id, niveau), { contenu, revision: (avant?.revision ?? 0) + 1, genese: avant?.genese ?? le, le, par, connus: [...referentiel] })
}

/** Identité d'un flux du référentiel dans un schéma : les deux boîtes et le libellé (celle de `traitsLiens` côté serveur). */
export const cleFlux = (r: Pick<RelationApi, 'de' | 'vers' | 'libelle'>): string => `${r.de}|${r.vers}|${r.libelle}`
export const fluxDuReferentiel = (calcule: DispositionApi | null): string[] => (calcule?.liens ?? []).map(cleFlux)

/** Flux du référentiel apparus depuis la dernière écriture et absents du schéma enregistré. */
export const fluxAbsents = (calcule: DispositionApi | null, enregistre: SchemaEnregistre | undefined): RelationApi[] => {
  if (calcule === null || enregistre === undefined) return []
  const presents = new Set([...enregistre.contenu.relations.map(cleFlux), ...enregistre.connus])
  return calcule.liens.filter((l) => !presents.has(cleFlux(l))).map((l) => ({ de: l.de, vers: l.vers, libelle: l.libelle, technologie: l.technologie, mode: l.mode }))
}

/** Le schéma enregistré complété des flux absents (et des boîtes qu'ils touchent, posées à une place libre) ; l'architecte l'a demandé par un clic. */
export const completerSchema = (calcule: DispositionApi, enregistre: SchemaEnregistre): ContenuSchema => {
  const etat: EtatSchema = { elements: enregistre.contenu.elements.map((e) => ({ ...e, x: e.x ?? 40, y: e.y ?? 40 })), relations: enregistre.contenu.relations.map((r) => ({ ...r })) }
  const noeuds = new Map(calcule.noeuds.map((n) => [n.cle, n]))
  for (const f of fluxAbsents(calcule, enregistre)) {
    for (const cle of [f.de, f.vers]) {
      const n = noeuds.get(cle)
      if (n === undefined || etat.elements.some((e) => e.cle === cle)) continue
      etat.elements.push({ cle, nom: n.nom, type: n.type, description: n.description, application: n.application, technologies: n.technologies, ...emplacementLibre(etat) })
    }
    etat.relations.push(f)
  }
  return contenuDe(etat)
}

/** Disposition d'un schéma enregistré : boîtes de taille fixe aux positions enregistrées ; la toile redessine elle-même les traits (même géométrie que l'éditeur). */
export const dispositionDepuisContenu = (niveau: Niveau, contenu: ContenuSchema): DispositionApi => {
  const etat: EtatSchema = { elements: contenu.elements.map((e) => ({ ...e, x: e.x ?? 40, y: e.y ?? 40 })), relations: contenu.relations }
  const rect = new Map(etat.elements.map((e) => [e.cle, { x: e.x, y: e.y, l: LARGEUR, h: HAUTEUR }]))
  const liens = contenu.relations.flatMap((r) => {
    const de = rect.get(r.de)
    const vers = rect.get(r.vers)
    return de === undefined || vers === undefined ? [] : [{ ...r, ...traitDe(de, vers) }]
  })
  return {
    largeur: Math.max(0, ...etat.elements.map((e) => e.x + LARGEUR)), hauteur: Math.max(0, ...etat.elements.map((e) => e.y + HAUTEUR)),
    noeuds: etat.elements.map((e) => ({ cle: e.cle, nom: e.nom, type: e.type, description: e.description, technologies: e.technologies, application: e.application, interne: interne(niveau, e.type), x: e.x, y: e.y, l: LARGEUR, h: HAUTEUR })),
    perimetre: cadreDe(niveau, etat), liens,
  }
}

const SANS_PIECE: PieceApi = { nom: '', chemin: '', ajoutePar: '', date: '' }

/**
 * Ce que l'éditeur lit : l'enregistré s'il existe, sinon le schéma calculé tel qu'il est dessiné (premier clic : on part de la disposition actuelle).
 * `parDefaut` : auteur affiché tant que rien n'est enregistré (le schéma vient alors du référentiel).
 */
export const vueDeApplication = (niveau: Niveau, titre: string, calcule: DispositionApi, enregistre: SchemaEnregistre | undefined, parDefaut: string, maintenant: string): VueSchemaApi => {
  const etat = enregistre === undefined ? etatDepuisDisposition(calcule) : { elements: enregistre.contenu.elements, relations: enregistre.contenu.relations }
  const elements = etat.elements.map((e) => ({ ...e, x: e.x ?? 40, y: e.y ?? 40 }))
  const relations = etat.relations.map((r) => ({ ...r }))
  return {
    source: { niveau, titre, origine: enregistre === undefined ? 'faits' : 'manuel', genereLe: enregistre?.le ?? maintenant, elements, relations, face: 'actuel', genese: null, revision: enregistre?.revision ?? 0 },
    disposition: enregistre === undefined ? calcule : dispositionDepuisContenu(niveau, enregistre.contenu), pptx: null, fichierSource: SANS_PIECE,
    revision: enregistre?.revision ?? 0,
    derniereVersion: enregistre === undefined
      ? { genese: { origine: 'faits', le: maintenant }, le: maintenant, origine: 'faits', par: parDefaut }
      : { genese: { origine: 'faits', le: enregistre.genese }, le: enregistre.le, origine: 'manuel', par: enregistre.par },
    cible: null, ecart: null,
  }
}
