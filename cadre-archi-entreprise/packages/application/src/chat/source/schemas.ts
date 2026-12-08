import { CibleSaisie, FichierId, ValeurSaisie } from '@cadre/domaine'
import { z } from 'zod'

/**
 * Remplir depuis une source (UX-E13-L3, F06, F07) : entrée de l'outil `remplir_depuis_source` et sortie du modèle d'analyse.
 * La source est **désignée** par le modèle de conversation et **lue par le code** : le modèle ne la recopie jamais.
 */

export const DesignationSource = z.discriminatedUnion('genre', [
  /** 0 : le message de l'utilisateur en cours ; 1 : le précédent ; 5 au plus. */
  z.strictObject({ genre: z.literal('texte_colle'), message: z.number().int().min(0).max(5).default(0) }),
  z.strictObject({ genre: z.literal('document'), fichier: FichierId }),
  z.strictObject({ genre: z.literal('qualification') }),
])
export type DesignationSource = z.infer<typeof DesignationSource>

export const EntreeRemplirDepuisSource = z.strictObject({
  objet: CibleSaisie,
  source: DesignationSource,
  /** Champs nommés par l'utilisateur : seuls ceux-là sont cherchés, et dits « non trouvés » s'ils manquent. */
  champs: z.array(z.string().max(60)).max(12).optional(),
  /**
   * Réponses de l'utilisateur à la question posée par le système, dites en langage courant ; la lecture est réutilisée. Seuls un champ « à préciser » ou
   * contredit l'accepte (les autres sont dits `precisions_ignorees`). Contradiction : `extrait` = le passage que l'utilisateur a choisi, tel qu'il l'a dit ;
   * `valeur: null` = il n'en retient aucun.
   */
  precisions: z.array(z.strictObject({ champ: z.string().max(60), valeur: ValeurSaisie, extrait: z.string().max(400).optional() })).max(6).optional(),
})
export type EntreeRemplirDepuisSource = z.infer<typeof EntreeRemplirDepuisSource>

const Citation = z.strictObject({ extrait: z.string().trim().min(1).max(200), repere: z.string().max(120).nullable() })

/**
 * Sortie du modèle d'analyse (`remplir_source`, `valeur_qualification`). Forme invalide ou JSON illisible : **rejetée entière** (`sortie_invalide`).
 * Un champ inconnu ou hors cible n'invalide pas la sortie : la proposition est **écartée** par le code (`champ_hors_cible`) et comptée (A11).
 */
export const SortieLectureSource = z.strictObject({
  propositions: z.array(z.strictObject({
    champ: z.string().max(60),
    valeur: ValeurSaisie,
    motif: z.string().trim().min(1).max(200).nullable(),
    citations: z.array(Citation).min(1).max(3),
  })).max(24),
  contradictions: z.array(z.strictObject({ champ: z.string().max(60), citations: z.array(Citation).min(2).max(3) })).max(6),
})
export type SortieLectureSource = z.infer<typeof SortieLectureSource>
