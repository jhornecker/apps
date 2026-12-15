import type { EtatMaitreApi, RoleFluxApi } from '~/api/donnees-maitres.types'
import { aimanter, copie, HAUTEUR, LARGEUR, type ElementEdite, type EtatSchema } from '~/utils/editeur-schema'

/**
 * Habillage du graphe de circulation d'une donnée maître (UX-E23) : ce que la toile commune montre en plus d'un schéma ordinaire (rôle des flux,
 * marque des maîtres, boîtes claires). Le serveur fait foi pour l'état enregistré (maîtres, état, comptes, rôles : `FicheDonneeMaitre`) ; ce fichier ne
 * garde que l'aperçu pendant l'édition, pour qu'un flux ajouté ou une case cochée prenne sa couleur avant l'enregistrement.
 */
export type RoleFlux = RoleFluxApi
export type EtatMaitre = EtatMaitreApi
/** Clé de la boîte centrale (la donnée elle-même), posée par le serveur. */
export const CLE_CENTRE = 'donnee'

/** Un système maître affiché : la boîte cochée (case « maître » cochée à la main, indépendante des flux). */
export type Maitre = { cle: string; nom: string; application: string | null; nonRattachee: boolean }
/** Boîte d'application sans fiche du référentiel (type application, application nulle) : signalée « non rattachée ». Une boîte externe n'en a pas, la donnée non plus. */
export const estNonRattachee = (e: Pick<ElementEdite, 'cle' | 'type' | 'application'>): boolean => e.cle !== CLE_CENTRE && e.type === 'application' && e.application === null
/** Boîtes d'application non rattachées d'un graphe. */
export const boitesNonRattachees = (etat: EtatSchema): ElementEdite[] => etat.elements.filter(estNonRattachee)
/** D5 : un maître = vert ; plusieurs dans le même domaine = orange (signal, jamais un blocage). */
export const etatSelon = (n: number): EtatMaitre => (n === 0 ? 'aucun' : n === 1 ? 'unique' : 'plusieurs')
/** Maîtres d'un graphe en cours d'édition : les boîtes cochées qui existent encore, hors donnée ; une application citée par deux boîtes compte une fois. */
export const maitresDuGraphe = (etat: EtatSchema, cles: readonly string[]): Maitre[] => {
  const vus = new Set<string>()
  return etat.elements.flatMap((e) => {
    const id = e.application ?? e.cle
    if (e.cle === CLE_CENTRE || !cles.includes(e.cle) || vus.has(id)) return []
    vus.add(id)
    return [{ cle: e.cle, nom: e.nom, application: e.application, nonRattachee: estNonRattachee(e) }]
  })
}

export type HabillageCirculation = {
  marques: Record<string, { ton: 'ok' | 'attente'; libelle: string }>
  flux: string[]
  types: Record<string, string>
  clair: true
  compact: true
}
/** Libellé comparé sans casse, accents ni espaces en trop. */
const normalise = (s: string): string => s.normalize('NFD').replaceAll(/[̀-ͯ]/g, '').trim().replaceAll(/\s+/g, ' ').toLowerCase()
/**
 * Habillage du graphe (prop `habillage` de la toile), recalculé sur l'état courant de l'éditeur : marque des maîtres (boîtes cochées
 * « maître »), rôle de chaque flux reconnu à son libellé (« Crée », « Modifie », « Lit »), dernière ligne des boîtes (l'identifiant
 * de l'application, « non rattachée » pour une boîte d'application sans fiche ; pour la donnée, le nombre d'applications), boîtes claires et hauteur ajustée.
 */
export const habillageEtat = (
  etat: EtatSchema, cles: readonly string[], libelles: { role: (r: RoleFlux) => string; maitre: string; applications: (n: number) => string; nonRattachee?: string },
): HabillageCirculation => {
  const ton = etatSelon(maitresDuGraphe(etat, cles).length) === 'plusieurs' ? 'attente' : 'ok'
  const roles = new Map((['cree', 'modifie', 'lit'] as const).map((r) => [normalise(libelles.role(r)), r]))
  const autres = etat.elements.filter((e) => e.cle !== CLE_CENTRE)
  return {
    marques: Object.fromEntries(autres.flatMap((e) => (cles.includes(e.cle) ? [[e.cle, { ton, libelle: libelles.maitre }]] : []))),
    flux: etat.relations.map((r) => { const role = roles.get(normalise(r.libelle)); return role === undefined ? '' : `role-${role}` }),
    types: Object.fromEntries([
      ...etat.elements.filter((e) => e.cle === CLE_CENTRE).map((e) => [e.cle, libelles.applications(autres.length)]),
      ...autres.flatMap((e) => (e.application !== null ? [[e.cle, e.application]] : libelles.nonRattachee !== undefined && estNonRattachee(e) ? [[e.cle, libelles.nonRattachee]] : [])),
    ]),
    clair: true,
    compact: true,
  }
}

/**
 * Mise en page auto du graphe de circulation, dans le sens des flux : les applications qui créent ou modifient la donnée à gauche, la donnée
 * maître au centre, celles qui ne font que la lire à droite. Chaque colonne est centrée sur la donnée, les flux vont tous à la donnée sans
 * traverser de boîte, et l'écart entre colonnes laisse la place des libellés. Ne touche que `x` et `y` ; renvoie une copie.
 */
export const miseEnPageCirculation = (etat: EtatSchema, libelleRole: (r: RoleFlux) => string): EtatSchema => {
  const res = copie(etat)
  const roles = new Map((['cree', 'modifie', 'lit'] as const).map((r) => [normalise(libelleRole(r)), r]))
  const ecrit = new Set<string>()
  for (const r of etat.relations) {
    const autre = r.de === CLE_CENTRE ? r.vers : r.vers === CLE_CENTRE ? r.de : null
    if (autre === null) continue
    const role = roles.get(normalise(r.libelle))
    if (role === 'cree' || role === 'modifie') ecrit.add(autre)
    else if (role !== 'lit' && r.vers === CLE_CENTRE) ecrit.add(autre)
  }
  const autres = res.elements.filter((x) => x.cle !== CLE_CENTRE)
  const gauche = autres.filter((x) => ecrit.has(x.cle))
  const droite = autres.filter((x) => !ecrit.has(x.cle))
  const pasX = LARGEUR + 140
  const pasY = HAUTEUR + 48
  const n = Math.max(gauche.length, droite.length, 1)
  const milieu = 60 + ((n - 1) * pasY) / 2
  const colonne = (liste: ElementEdite[], x: number): void =>
    liste.forEach((el, i) => { el.x = aimanter(x); el.y = aimanter(milieu + (i - (liste.length - 1) / 2) * pasY) })
  colonne(gauche, 30)
  colonne(res.elements.filter((x) => x.cle === CLE_CENTRE), 30 + pasX)
  colonne(droite, 30 + 2 * pasX)
  return res
}
