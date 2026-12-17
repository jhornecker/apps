import type { AppId } from './id.ts'
import type { Circulation, Structure } from './objets/donnee-maitre.ts'
import { MAX_ELEMENTS, MAX_RELATIONS, type ContenuSchema, type ElementSchema, type RelationSchema, type TypeElement } from './schemas.ts'

// Données maîtres (UX-E23) : calculs purs de la LLD § 2.3 et cohérence du graphe de circulation. Rien n'est stocké de ce qui se calcule.

/** RG-DM-03 : plafond de données actives par client (décision D1 du porteur). */
export const MAX_DONNEES_MAITRES = 10

/** Clé de la boîte centrale (la donnée elle-même). */
export const CLE_DONNEE = 'donnee'

/** Types de boîtes permis dans un graphe de circulation. */
export const TYPES_CIRCULATION: readonly TypeElement[] = ['systeme', 'application', 'externe']

export type RoleFlux = 'cree' | 'modifie' | 'lit'
export type EtatMaitre = 'aucun' | 'unique' | 'plusieurs'
export type ComptesRoles = { readonly cree: number; readonly modifie: number; readonly lit: number }

/** Libellés reconnus, normalisés (sans casse, accents ni espaces en trop) : une liste du domaine, jamais traduite à la lecture. */
const ROLES_PAR_LIBELLE: Readonly<Record<string, RoleFlux>> = { cree: 'cree', modifie: 'modifie', lit: 'lit' }

const normalise = (t: string): string => t.normalize('NFD').replaceAll(/\p{Diacritic}/gu, '').toLowerCase().trim().replaceAll(/\s+/g, ' ')

/** Rôle d'un flux d'après son libellé ; `null` : flux libre, dessiné neutre. */
export const roleDuFlux = (libelle: string): RoleFlux | null => ROLES_PAR_LIBELLE[normalise(libelle)] ?? null

/** Nom comparé sans casse ni accents (unicité du titre, recherche). */
export const nomNormalise = normalise

type FaceCalculee = Pick<Circulation, 'elements' | 'relations'> & { readonly maitres?: readonly string[] }

/** La boîte centrale : l'unique boîte `systeme` (la donnée elle-même). */
export const boiteCentrale = (face: Pick<ContenuSchema, 'elements'>): ElementSchema | null => face.elements.find((e) => e.type === 'systeme') ?? null

/**
 * RG-DM-01 : les boîtes cochées à la main, hors boîte centrale ; une application citée par deux boîtes cochées compte une fois
 * (la première boîte la représente). Indépendant des flux.
 */
export const maitresDe = (donnee: { readonly circulation: Pick<Circulation, 'elements' | 'maitres'> }): readonly ElementSchema[] => {
  const cochees = new Set(donnee.circulation.maitres)
  const vues = new Set<AppId>()
  const retenues: ElementSchema[] = []
  for (const e of donnee.circulation.elements) {
    if (!cochees.has(e.cle) || e.type === 'systeme') continue
    if (e.application !== null) {
      if (vues.has(e.application)) continue
      vues.add(e.application)
    }
    retenues.push(e)
  }
  return retenues
}

/** RG-DM-02 : aucun (gris), un seul (vert), plusieurs (orange). Un signal, jamais un refus. */
export const etatMaitre = (donnee: { readonly circulation: Pick<Circulation, 'elements' | 'maitres'> }): EtatMaitre => {
  const n = maitresDe(donnee).length
  return n === 0 ? 'aucun' : n === 1 ? 'unique' : 'plusieurs'
}

/** Nombre de flux par rôle ; les flux libres ne sont pas comptés. */
export const comptesRoles = (face: Pick<Circulation, 'relations'>): ComptesRoles => {
  const comptes = { cree: 0, modifie: 0, lit: 0 }
  for (const r of face.relations) {
    const role = roleDuFlux(r.libelle)
    if (role !== null) comptes[role] += 1
  }
  return comptes
}

/** Rôle de chaque flux, dans l'ordre des relations. */
export const rolesDesFlux = (relations: readonly Pick<RelationSchema, 'libelle'>[]): readonly (RoleFlux | null)[] => relations.map((r) => roleDuFlux(r.libelle))

/** Nombre d'applications distinctes citées par les boîtes (boîte centrale exclue). */
export const applicationsDe = (face: Pick<Circulation, 'elements'>): number =>
  new Set(face.elements.filter((e) => e.type !== 'systeme' && e.application !== null).map((e) => e.application)).size

/** RG-DM-03 : le plafond est atteint quand `actives` données actives existent déjà. */
export const plafondAtteint = (actives: number): boolean => actives >= MAX_DONNEES_MAITRES

/**
 * Violations d'un graphe de circulation, en codes neutres. Vide : cohérent. Celles d'UX-E22 avec les types permis de la circulation et
 * exactement une boîte `systeme` (`systeme_unique`) ; schéma libre pour le reste (flux vers soi et flux en double permis).
 * Maîtres : une clé doit désigner une boîte existante (`maitre_inconnu`), jamais la boîte centrale (`maitre_sur_donnee`).
 */
export const erreursCirculation = (contenu: FaceCalculee): readonly string[] => {
  const erreurs: string[] = []
  const cles = new Set<string>()
  for (const e of contenu.elements) {
    if (cles.has(e.cle)) erreurs.push('cle_dupliquee')
    cles.add(e.cle)
    if (!TYPES_CIRCULATION.includes(e.type)) erreurs.push('type_interdit')
  }
  if (contenu.elements.filter((e) => e.type === 'systeme').length !== 1) erreurs.push('systeme_unique')
  if (contenu.elements.length > MAX_ELEMENTS) erreurs.push('trop_d_elements')
  if (contenu.relations.length > MAX_RELATIONS) erreurs.push('trop_de_flux')
  if (contenu.relations.some((r) => !cles.has(r.de) || !cles.has(r.vers))) erreurs.push('relation_inconnue')
  const centre = boiteCentrale(contenu)?.cle
  for (const m of contenu.maitres ?? []) {
    if (!cles.has(m)) erreurs.push('maitre_inconnu')
    else if (m === centre) erreurs.push('maitre_sur_donnee')
  }
  return [...new Set(erreurs)]
}

/** Clés de maîtres sans doublon, sans clé absente du graphe : le nettoyage fait à l'écriture (un retrait de boîte retire sa clé). */
export const maitresNettoyes = (maitres: readonly string[], elements: readonly Pick<ElementSchema, 'cle'>[]): readonly string[] => {
  const presentes = new Set(elements.map((e) => e.cle))
  return [...new Set(maitres)].filter((m) => presentes.has(m))
}

/** Graphe d'une donnée créée : la seule boîte centrale (clé `donnee`, nom = titre, sans position). */
export const circulationInitiale = (titre: string, le: string, par: string): Circulation => ({
  revision: 0,
  elements: [{ cle: CLE_DONNEE, nom: titre, type: 'systeme', description: '', application: null, technologies: '', x: null, y: null }],
  relations: [],
  maitres: [],
  genese: { le, par },
})

/**
 * Champs de données maîtres omis du fichier tant que vides (aucune migration) : `circulationCible` nulle, `resume` vide, et dans une circulation
 * `genese` nulle et `maitres` vide.
 */
export const sansDonneeMaitreVide = (entete: Record<string, unknown>): Record<string, unknown> => {
  if (entete['type'] !== 'donnee_maitre') return entete
  const compacte = (c: unknown): unknown =>
    c !== null && typeof c === 'object' && !Array.isArray(c)
      ? Object.fromEntries(Object.entries(c).filter(([k, v]) => !((k === 'genese' && v === null) || (k === 'maitres' && Array.isArray(v) && v.length === 0))))
      : c
  const structureVide = (v: unknown): boolean => {
    if (v === null || typeof v !== 'object') return false
    const s = v as Record<string, unknown>
    return s['revision'] === 0 && ['attributs', 'valueObjects', 'references'].every((k) => Array.isArray(s[k]) && (s[k] as unknown[]).length === 0)
  }
  const sans = Object.entries(entete).filter(([k, v]) => !((k === 'circulationCible' && v === null) || (k === 'resume' && v === '') || (k === 'structure' && structureVide(v))))
  return Object.fromEntries(sans.map(([k, v]) => [k, k === 'circulation' || k === 'circulationCible' ? compacte(v) : v]))
}

// Structure (UX-E38, LLD docs/lld/donnees-maitres-structure.md § 2.2 et 2.3).

/** Violations d'une structure, en codes neutres (`reference_inconnue` est contrôlé par la commande, qui lit le dépôt). `id` : la donnée elle-même. */
export const erreursStructure = (structure: Pick<Structure, 'valueObjects' | 'references'>, id: string): readonly string[] => {
  const erreurs: string[] = []
  const cles = new Set<string>()
  const noms = new Set<string>()
  for (const v of structure.valueObjects) {
    if (cles.has(v.cle)) erreurs.push('cle_dupliquee')
    cles.add(v.cle)
    const n = nomNormalise(v.nom)
    if (noms.has(n)) erreurs.push('nom_duplique')
    noms.add(n)
  }
  if (structure.references.some((r) => r === id)) erreurs.push('reference_a_soi')
  return [...new Set(erreurs)]
}

const sansDoublons = (l: readonly string[]): string[] => [...new Set(l)]

/** Nettoyages faits à l'écriture, sans refus : références et attributs en double retirés (même libellé exact). */
export const structureNettoyee = (s: Omit<Structure, 'revision'>): Omit<Structure, 'revision'> => ({
  attributs: sansDoublons(s.attributs),
  valueObjects: s.valueObjects.map((v) => ({ ...v, attributs: sansDoublons(v.attributs) })),
  references: sansDoublons(s.references) as Structure['references'],
})

export type ComptesStructure = { readonly attributs: number; readonly valueObjects: number; readonly references: number }
export const comptesStructure = (s: Pick<Structure, 'attributs' | 'valueObjects' | 'references'>): ComptesStructure => ({
  attributs: s.attributs.length, valueObjects: s.valueObjects.length, references: s.references.length,
})

export const structureVide = (s: Pick<Structure, 'attributs' | 'valueObjects' | 'references'>): boolean => s.attributs.length + s.valueObjects.length + s.references.length === 0
