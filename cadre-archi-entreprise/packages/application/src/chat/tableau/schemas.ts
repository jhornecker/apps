import { CorrespondanceColonne, IdQuestion, IdTableau, ProfilColonne, RefusSourceTableau, TypeObjet } from '@cadre/domaine'
import { z } from 'zod'
import { LIMITES_CHAT } from '../limites.ts'

/**
 * Masse depuis une source libre (UX-E13-L5, LLD § 12) : entrée de l'outil `preparer_masse_source`, entrée et sortie du modèle d'analyse `colonnes_source`,
 * et réponse à une question directe.
 *
 * **Le modèle ne voit jamais une cellule** : `EntreeColonnesSource` ne contient que des en-têtes et des profils (nombres, genres, motifs), au plus
 * `LIMITES_CHAT.entetesEnvoyes` colonnes ; une colonne masquée, sensible ou sans en-tête lisible n'y figure pas. Les colonnes non utilisées ne partent jamais.
 */

/** La source est **désignée** par le modèle de conversation et **lue par le code** (jamais recopiée). Pas de Qualification : elle ne porte pas de tableau. */
export const DesignationTableau = z.discriminatedUnion('genre', [
  z.strictObject({ genre: z.literal('texte_colle'), message: z.number().int().min(0).max(5).default(0) }),
  z.strictObject({ genre: z.literal('document'), fichier: z.string().regex(/^F\d{1,3}$/) }),
])
export type DesignationTableau = z.infer<typeof DesignationTableau>

export const EntreePreparerMasseSource = z.strictObject({
  source: DesignationTableau,
  /** Le type d'objet nommé par l'utilisateur ; sinon le code le déduit de la colonne d'identifiants (`types_melanges` ou `type_inconnu` si impossible). */
  type: TypeObjet.optional(),
  /** Champs nommés par l'utilisateur : seuls ceux-là sont mis à jour. */
  champs: z.array(z.string().max(60)).max(LIMITES_CHAT.champsSourceTableau).optional(),
  /** Une lecture déjà faite (`TAB-n`) : relue sans appel au modèle (redépôt d'un fichier d'arbitrage, ou réponse à une question). */
  lecture: IdTableau.optional(),
})
export type EntreePreparerMasseSource = z.infer<typeof EntreePreparerMasseSource>

/** Entrée du modèle `colonnes_source` : en-têtes et profils seulement (aucune cellule) et les champs que l'utilisateur peut modifier (`decrireModele`). */
export const EntreeColonnesSource = z.strictObject({
  type: TypeObjet.nullable(),
  colonnes: z.array(ProfilColonne.pick({ rang: true, entete: true, genre: true, remplies: true, distinctes: true, motif: true, chiffresMedian: true, longueurMediane: true })).min(1).max(LIMITES_CHAT.entetesEnvoyes),
  champsPermis: z.array(z.string().max(60)).max(60),
})
export type EntreeColonnesSource = z.infer<typeof EntreeColonnesSource>

/**
 * Sortie du modèle `colonnes_source` : un rôle par colonne envoyée. Forme invalide : **rejetée entière** (`sortie_invalide`). Un champ hors catalogue ou en double
 * n'invalide pas la sortie : le code marque la colonne `refusee` (`champ_inconnu`, `champ_en_double`) ; il ne fait jamais confiance au modèle pour l'état.
 */
export const SortieColonnesSource = z.strictObject({
  colonnes: z.array(z.strictObject({
    rang: z.number().int().min(1),
    role: CorrespondanceColonne.shape.role,
    champ: z.string().max(60).nullable(),
  })).max(LIMITES_CHAT.entetesEnvoyes),
})
export type SortieColonnesSource = z.infer<typeof SortieColonnesSource>

/** Réponse cliquée à une question directe : la **clé** d'un choix posé par le code (`ChoixQuestion.cle`), jamais un texte du modèle. Exclusive de `reponse` (L2). */
export const ReponseQuestion = z.strictObject({ lecture: IdTableau, question: IdQuestion, choix: z.string().regex(/^[A-Za-z0-9_.-]{1,40}$/) })
export type ReponseQuestion = z.infer<typeof ReponseQuestion>

/** Refus rendus au modèle par l'outil : un code du domaine, avec le nombre pour `trop_de_lignes`. */
export const RefusPreparerMasseSource = z.strictObject({ code: RefusSourceTableau, nombre: z.number().int().optional(), plafond: z.number().int().optional() })
export type RefusPreparerMasseSource = z.infer<typeof RefusPreparerMasseSource>
