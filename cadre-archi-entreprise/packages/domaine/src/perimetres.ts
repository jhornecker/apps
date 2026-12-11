import { z } from 'zod'
import { CodeParametre } from './codes.ts'
import type { PerimetreDeclare } from './flash-profil.ts'
import { cleTag } from './tags.ts'

// Périmètres déclarés (LLD docs/lld/flash-profil.md, 2.3) : `parametrage/perimetres.yaml`, qui rattache une personne (identifiant de l'IdP) à des portefeuilles
// (manager portfolio) ou à des directions (directeur hors DSI). Il ne sert qu'à filtrer le Flash : il ne donne ni ne retire aucun droit.

/** Bornes du paramétrage : un fichier de périmètres est minuscule. */
export const PERIMETRES_BORNES = { utilisateurs: 1000, portefeuilles: 20, directions: 20, direction: 120, identifiant: 128 } as const

/** Identifiant de l'IdP : lettres, chiffres et `_ . @ + | : -`, jamais d'espace ni de séparateur de chemin. */
export const IdUtilisateurPerimetre = z.string().min(1).max(PERIMETRES_BORNES.identifiant).regex(/^[\w.@+|:-]+$/)
export type IdUtilisateurPerimetre = z.infer<typeof IdUtilisateurPerimetre>

/** Le périmètre d'une personne : portefeuilles (codes) et directions (texte, comparé au sponsor des initiatives sans casse ni accents). */
export const PerimetreUtilisateur = z.strictObject({
  portefeuilles: z.array(CodeParametre).max(PERIMETRES_BORNES.portefeuilles).default([]),
  directions: z.array(z.string().trim().min(1).max(PERIMETRES_BORNES.direction)).max(PERIMETRES_BORNES.directions).default([]),
})
export type PerimetreUtilisateur = z.infer<typeof PerimetreUtilisateur>

export const PerimetreDeUtilisateur = z.strictObject({ id: IdUtilisateurPerimetre, ...PerimetreUtilisateur.shape })
export type PerimetreDeUtilisateur = z.infer<typeof PerimetreDeUtilisateur>

/** `parametrage/perimetres.yaml`. Un identifiant n'y figure qu'une fois. Fichier absent : le défaut, aucun périmètre déclaré. */
export const ParametragePerimetres = z
  .strictObject({ utilisateurs: z.array(PerimetreDeUtilisateur).max(PERIMETRES_BORNES.utilisateurs).default([]) })
  .refine((p) => new Set(p.utilisateurs.map((u) => u.id)).size === p.utilisateurs.length, { path: ['utilisateurs'], message: 'identifiant_en_double' })
export type ParametragePerimetres = z.infer<typeof ParametragePerimetres>
export const PARAMETRAGE_PERIMETRES_PAR_DEFAUT: ParametragePerimetres = { utilisateurs: [] }

/** Ce que Cadre sait du périmètre déclaré d'une personne (RG-FLP-02) ; vide quand elle n'est pas déclarée. */
export const perimetreDeclareDe = (parametrage: ParametragePerimetres, utilisateur: string): PerimetreDeclare => {
  const u = parametrage.utilisateurs.find((x) => x.id === utilisateur)
  return { portefeuilles: u?.portefeuilles ?? [], directions: u?.directions ?? [] }
}

/** Le paramétrage une fois le périmètre de `utilisateur` remplacé (ajouté s'il manque). Un périmètre vide retire l'entrée. */
export const avecPerimetre = (parametrage: ParametragePerimetres, utilisateur: string, perimetre: PerimetreUtilisateur): ParametragePerimetres => {
  const autres = parametrage.utilisateurs.filter((u) => u.id !== utilisateur)
  const vide = perimetre.portefeuilles.length === 0 && perimetre.directions.length === 0
  return { utilisateurs: vide ? autres : [...autres, { id: utilisateur, ...perimetre }] }
}

/** RG-FLP-02 : le sponsor d'une initiative fait office de direction ; égalité exacte sans casse ni accents (`cleTag`), jamais « commence par ». */
export const sponsorDansDirections = (sponsor: string | null, directions: readonly string[]): boolean =>
  sponsor !== null && directions.some((d) => cleTag(d) === cleTag(sponsor))

/** Entrée de la commande `definirPerimetre` : la personne et son périmètre complet (remplace le précédent ; vide, il la retire). */
export const EntreeDefinirPerimetre = z.strictObject({ utilisateur: IdUtilisateurPerimetre, ...PerimetreUtilisateur.shape })
export type EntreeDefinirPerimetre = z.infer<typeof EntreeDefinirPerimetre>
