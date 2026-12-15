import type { ParametragePortefeuilles, SurchargeTjm, TjmGlobal } from '@cadre/domaine'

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
  /** Remplace les champs du portefeuille de même code sans toucher au reste du fichier. `false` : le code n'existe pas (rien n'est écrit). */
  remplacer(portefeuille: NouveauPortefeuille): Promise<boolean>
}

/** Équipe à déclarer ou à remplacer (référentiel des équipes, à côté des portefeuilles). */
export type NouvelleEquipe = {
  readonly code: string
  readonly libelle: string
  readonly portefeuille: string | null
  readonly personnes: number
  /** Enveloppe de coût facultative (voir `Equipe`) : absente tant qu'elle n'est pas renseignée. */
  readonly internes?: number | undefined
  readonly coutInternes?: number | undefined
  readonly externes?: number | undefined
  readonly coutExternes?: number | undefined
  readonly debut?: string | undefined
  readonly fin?: string | undefined
  readonly active: boolean
}

/**
 * Écrit le référentiel des équipes du paramétrage. Port à part, implémenté par l'adaptateur fichiers (section `equipes:` du YAML) ; sans écrivain câblé,
 * les commandes répondent `parametrage_non_modifiable`.
 */
export interface EcrivainEquipes {
  /** `false` : le code existe déjà (rien n'est écrit). */
  ajouterEquipe(equipe: NouvelleEquipe): Promise<boolean>
  /** `false` : le code n'existe pas (rien n'est écrit). */
  remplacerEquipe(equipe: NouvelleEquipe): Promise<boolean>
}

/**
 * Écrit les TJM dans `parametrage/portefeuilles.yaml` sans toucher au reste du fichier (UX-E34). Port à part, implémenté par l'adaptateur fichiers (même file
 * d'écriture que les portefeuilles et les équipes) ; sans écrivain câblé, les commandes répondent `parametrage_non_modifiable`.
 */
export interface EcrivainTjm {
  /** Fusion partielle sous la file d'écriture (clé absente = inchangé) ; rend le TJM global résultant. */
  definirTjmGlobal(tjm: { interne?: number | undefined; externe?: number | null | undefined }): Promise<TjmGlobal>
  /** Fusion partielle sous la file d'écriture : clé absente = inchangée, `null` = clé retirée du fichier (hérite). Rend la surcharge résultante, `null` : code inconnu (rien n'est écrit). */
  definirTjmPortefeuille(code: string, tjm: DemandeTjm): Promise<SurchargeTjm | null>
  definirTjmEquipe(code: string, tjm: DemandeTjm): Promise<SurchargeTjm | null>
}

/** Surcharge partielle demandée : clé absente = inchangée, `null` = hérite. */
export type DemandeTjm = { readonly interne?: number | null | undefined; readonly externe?: number | null | undefined }
