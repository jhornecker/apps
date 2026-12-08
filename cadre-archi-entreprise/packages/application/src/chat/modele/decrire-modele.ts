import { AmbiguiteSaisie, GenreSaisie, TypeSaisie, type ChampSaisie } from '@cadre/domaine'
import { z } from 'zod'
import { budgetActif, capaciteActive, type DepsExtensions } from '../../extensions.ts'
import type { Utilisateur } from '../../ports/identite.ts'
import type { LecteurParametragePortefeuilles } from '../../ports/parametrage-portefeuilles.ts'

/**
 * Exposition du modèle de données à l'assistant (UX-E13-L1, RG-MOD-02). `decrireModele` est le **seul chemin** par lequel le modèle découvre
 * le modèle de données : la carte du bloc de contexte et l'outil `decrire_type` en dérivent. Il ne rend aucune donnée d'objet, seulement des
 * types, des champs, des codes et des libellés métier (jamais un nom de fichier, une clé YAML, un nom de colonne d'index ou un schéma zod brut).
 */

/**
 * Point d'extension des droits sur le modèle (décision du 8 décembre 2026 : « on ne connaît que les données auxquelles on a accès »).
 * L1 : tout est visible, sauf ce qu'une extension inactive fait disparaître. Les droits viendront ici, sans toucher à `decrireModele`.
 * Un champ invisible est `champ_inconnu` pour `proposer_modification` (même visibilité).
 */
export type VisibiliteModele = {
  readonly typeVisible: (type: TypeSaisie) => boolean
  readonly champVisible: (type: TypeSaisie, champ: ChampSaisie) => boolean
}

/** L1 : `utilisateur` reçu, non utilisé ; seules les extensions inactives masquent un champ (« extension inactive, aucune trace »). */
export const visibiliteModele = (deps: DepsExtensions, utilisateur: Utilisateur): VisibiliteModele => {
  void utilisateur
  return {
    typeVisible: () => true,
    champVisible: (_type, champ) => champ.extension === null || (champ.extension === 'budget' ? budgetActif(deps) : capaciteActive(deps)),
  }
}

export const DemandeModele = z.discriminatedUnion('niveau', [
  z.strictObject({ niveau: z.literal('carte') }),
  z.strictObject({ niveau: z.literal('type'), type: TypeSaisie }),
])
export type DemandeModele = z.infer<typeof DemandeModele>

export const DescriptionChampModele = z.strictObject({
  champ: z.string(),
  libelle: z.string(),
  genre: GenreSaisie,
  valeurs: z.array(z.strictObject({ code: z.string(), libelle: z.string(), synonymes: z.array(z.string()) })).nullable(),
  unite: z.enum(['euros', 'euros_par_an', 'trimestre', 'trimestres', 'note_1_5', 'note_fibonacci']).nullable(),
  ambiguites: z.array(z.strictObject({ code: AmbiguiteSaisie, question: z.string(), choix: z.array(z.strictObject({ code: z.string(), libelle: z.string() })) })),
  /** Champ obligatoire à la création, ou `null` s'il ne s'écrit pas à la création par le chat. */
  creation: z.strictObject({ obligatoire: z.boolean() }).nullable(),
})
export type DescriptionChampModele = z.infer<typeof DescriptionChampModele>

export const DescriptionTypeModele = z.strictObject({
  type: TypeSaisie,
  libelle: z.string(),
  /** Forme de l'identifiant, ex. « INI-nnn », « INI-nnn-Ln ». */
  identifiant: z.string(),
  creable: z.boolean(),
  modifiable: z.array(DescriptionChampModele),
  creation: z.array(DescriptionChampModele),
})
export type DescriptionTypeModele = z.infer<typeof DescriptionTypeModele>

export const DescriptionModele = z.strictObject({ types: z.array(DescriptionTypeModele) })
export type DescriptionModele = z.infer<typeof DescriptionModele>

export type DepsDescriptionModele = DepsExtensions & { portefeuilles?: LecteurParametragePortefeuilles | undefined; visibilite: VisibiliteModele }

/**
 * **BOUCHON du contrat (dev-back : `libelles-modele.ts`, corps).** Rend la description du modèle visible pour l'utilisateur : niveau `carte`
 * (une entrée par type, sans champs) ou `type` (champs modifiables et de création). Les valeurs d'une liste paramétrable sont lues au
 * paramétrage (`lirePortefeuilles: TOUS`). Le bouchon rend aucun type : il ne ment pas sur ce qui existe.
 */
export const decrireModele = (deps: DepsDescriptionModele, demande: DemandeModele): Promise<DescriptionModele> => {
  void deps
  void demande
  return Promise.resolve({ types: [] })
}

/** **BOUCHON du contrat (dev-back).** Carte courte du modèle (RG-MOD-02) : une ligne par type, dérivée de `decrireModele({ niveau: 'carte' })`. */
export const carteModele = (description: DescriptionModele): string => {
  void description
  return ''
}
