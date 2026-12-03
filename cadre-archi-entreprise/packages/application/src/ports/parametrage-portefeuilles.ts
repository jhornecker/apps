import type { EnveloppeExercice, ParametragePortefeuilles, ParametresBudget } from '@cadre/domaine'

/**
 * Paramétrage lu : celui du fichier quand il est valide, sinon le dernier valide, sinon le défaut.
 * `erreur` décrit le problème d'un fichier invalide (code neutre et chemin, jamais le contenu).
 */
export type EtatParametragePortefeuilles = {
  readonly parametrage: ParametragePortefeuilles
  readonly erreur: string | null
  readonly source: 'fichier' | 'defaut'
}

/** Lit `parametrage/portefeuilles.yaml` (portefeuilles et origines). Ne lève jamais pour un contenu invalide. */
export interface LecteurParametragePortefeuilles {
  lire(): Promise<EtatParametragePortefeuilles>
}

/** Saisie d'un nouveau portefeuille (le code est celui de `parametrage/portefeuilles.yaml`, stable une fois créé). */
export type NouveauPortefeuille = {
  readonly code: string
  readonly libelle: string
  readonly proprietaire: string | null
  readonly instance: string | null
  readonly plafondP1: number | null
}

/** Ajoute un portefeuille au paramétrage sans toucher au reste du fichier. `false` : le code existe déjà (rien n'est écrit). */
export interface EcrivainParametragePortefeuilles {
  ajouter(portefeuille: NouveauPortefeuille): Promise<boolean>
  /**
   * Réécrit la partie budget (UX-E03) : la clé `budget` et, pour chaque portefeuille listé, `cout_jour_squad` et `enveloppes`. Le reste du
   * fichier n'est pas touché ; les champs vides sont omis. L'ancienne version est conservée dans l'historique (auteur et instant).
   * `false` : un code de portefeuille est inconnu (rien n'est écrit).
   */
  definirBudget(parametrage: ParametrageBudgetEcrit, auteur: string, instant: string): Promise<boolean>
}

/** Partie budget du paramétrage : paramètres globaux et champs de budget de chaque portefeuille listé (jamais de revex par portefeuille). */
export type ParametrageBudgetEcrit = {
  readonly budget: ParametresBudget
  readonly portefeuilles: readonly { readonly code: string; readonly coutJourSquad: number | null; readonly enveloppes: readonly EnveloppeExercice[] }[]
}
