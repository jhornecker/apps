import type { OutilChat } from './outils-chat.ts'
import { lireGrille, repondre } from './tableau/lire-grille.ts'
import { EntreeLireTableau } from './tableau/schemas.ts'

export { CELLULES_LIRE_TABLEAU_MAX } from './tableau/lire-grille.ts'

/**
 * `lire_tableau` (UX-E13-L6, LLD § 9) : **lecture seule**. Le modèle de conversation montre ou résume le contenu d'un tableau déposé ou collé : transcription d'une plage, ou synthèse
 * (`nombre`, `somme`, `min`, `max`) **calculée par le code** sur une colonne. N'écrit RIEN ; une réponse sur le contenu ne vaut jamais saisie. Un fichier retiré (§ 22) n'est jamais lu.
 *
 * La feuille est lue comme une grille libre (adresses Excel), sans ligne d'en-têtes imposée : le modèle peut lire un classeur de forme quelconque (`tableau/lire-grille.ts`).
 * Refus : `source_illisible`, `plage_invalide`, `trop_de_cellules`.
 */
export const lireTableau: OutilChat = {
  nom: 'lire_tableau',
  description:
    "Lit un TABLEAU déposé ou collé pour répondre sur son contenu : montrer quelques lignes, résumer une feuille, calculer un total. Lecture seule : n'écrit RIEN et ne remplace pas preparer_masse_source. Désigne la source sans la recopier : source = { genre: \"texte_colle\", message: 0 } ou { genre: \"document\", fichier: \"F1\" }. Sans plage : aperçu des premières lignes et liste des feuilles ; la forme est libre (pas d'en-têtes imposés), chaque cellule est rendue avec son adresse (ligne r, colonne lettre). feuille et plage (ex. A1:N60) : la partie à transcrire ; si la réponse est tronquée, redemande la suite avec une plage plus bas. synthese = { colonne: \"D\", operation: \"somme\" } : le code calcule (nombre, somme, min, max) ; pour tout total cité, utilise synthese et ne calcule jamais toi-même.",
  entree: EntreeLireTableau,
  action: 'lireConversation',
  async executer(ctx, brut) {
    const e = EntreeLireTableau.safeParse(brut)
    if (!e.success) return { contenu: JSON.stringify({ ok: false, erreur: { code: 'plage_invalide' } }), erreur: true }
    const g = await lireGrille(ctx, e.data)
    const r = g.ok ? repondre(g.valeur, e.data) : g
    return r.ok ? { contenu: JSON.stringify(r.valeur), erreur: false } : { contenu: JSON.stringify({ ok: false, erreur: r.erreur }), erreur: true }
  },
}

export const OUTILS_TABLEAU_LECTURE: readonly OutilChat[] = [lireTableau]
