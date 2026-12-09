import type { OutilChat } from './outils-chat.ts'
import { EntreeLireTableau } from './tableau/schemas.ts'

/** Cellules rendues par un appel de `lire_tableau` (LLD § 9) ; `LIMITES_CHAT.resultatOutil` borne en plus le texte rendu. */
export const CELLULES_LIRE_TABLEAU_MAX = 2000

/**
 * `lire_tableau` (UX-E13-L6, LLD § 9) : **lecture seule**. Le modèle de conversation montre ou résume le contenu d'un tableau déposé ou collé : transcription d'une plage, ou synthèse
 * (`nombre`, `somme`, `min`, `max`) **calculée par le code** sur une colonne. N'écrit RIEN ; une réponse sur le contenu ne vaut jamais saisie. Un fichier retiré (§ 22) n'est jamais lu.
 *
 * **BOUCHON de l'étape Contrat** : l'entrée, la matrice des droits (`lireConversation`, tout rôle reconnu) et le nom sont figés ; le corps (transcription, plage, synthèse, plafonds,
 * refus `source_illisible`, `plage_invalide`, `trop_de_cellules`) est écrit à l'étape back. Le bouchon rend toujours le refus `non_implemente`.
 */
export const lireTableau: OutilChat = {
  nom: 'lire_tableau',
  description:
    "Lit un TABLEAU déposé ou collé pour répondre sur son contenu : montrer quelques lignes, résumer une feuille, calculer un total. Lecture seule : n'écrit RIEN et ne remplace pas preparer_masse_source. Désigne la source sans la recopier : source = { genre: \"texte_colle\", message: 0 } ou { genre: \"document\", fichier: \"F1\" }. feuille et plage (ex. A1:N60) : la partie à transcrire. synthese = { colonne: \"D\", operation: \"somme\" } : le code calcule (nombre, somme, min, max) ; pour tout total cité, utilise synthese et ne calcule jamais toi-même.",
  entree: EntreeLireTableau,
  action: 'lireConversation',
  executer() {
    return Promise.resolve({ contenu: JSON.stringify({ ok: false, erreur: { code: 'non_implemente' } }), erreur: true })
  },
}

export const OUTILS_TABLEAU_LECTURE: readonly OutilChat[] = [lireTableau]
