import type { CategorieExport, CodeRejet, Instant, Result } from '@cadre/domaine'
import type { FichierArchive } from './lecteur-archive.ts'

/** Jeu préparé, opaque : seul l'adaptateur qui l'a produit sait l'échanger. */
export type JeuPrepare = { readonly __marque: 'JeuPrepare' }

export type Preparation = {
  readonly jeu: JeuPrepare
  /** En-tête YAML du manifeste converti en camelCase, `null` s'il est absent ; validé par le use case (`ManifesteLu`). */
  readonly manifeste: unknown
  readonly apres: Readonly<Record<CategorieExport, number>>
  readonly rejets: Readonly<Partial<Record<CodeRejet, number>>>
  readonly liensSansCible: number
  readonly migration: 'aucune' | 'faite'
}

/** Échange effectué : confirmé (on garde la version remplacée) ou annulé (retour à l'ancien). */
export interface Echange {
  confirmer(): Promise<void>
  annuler(): Promise<void>
}

/** Remplacement complet du référentiel par un jeu préparé (aucune fusion). */
export interface RemplacementReferentiel {
  /** Effectifs actuels par catégorie (parcours des dossiers, sans lecture de contenu). */
  inventaire(): Promise<Readonly<Record<CategorieExport, number>>>
  /** Valide et prépare les fichiers retenus sans rien écrire dans le référentiel en service. */
  preparer(fichiers: readonly FichierArchive[], compatibilite: 'identique' | 'a_migrer'): Promise<Result<Preparation, { readonly code: 'migration_impossible' }>>
  /** Sous le verrou d'écriture : échange les dossiers ; en cas d'échec l'adaptateur a déjà rétabli l'ancien. */
  echanger(jeu: JeuPrepare, meta: { readonly instant: Instant; readonly utilisateur: string }): Promise<Result<Echange, { readonly code: 'echec_remplacement' }>>
  /** Abandonne une préparation non échangée (analyse seule, refus) : supprime le dossier de préparation. */
  abandonner(jeu: JeuPrepare): Promise<void>
}
