import type { ParametrageEnjeux } from '@cadre/domaine'

/** Réglages des enjeux : ceux du fichier quand il est valide, sinon le dernier valide, sinon le défaut. `erreur` : code neutre, jamais le contenu. */
export type EtatParametrageEnjeux = {
  readonly parametrage: ParametrageEnjeux
  readonly erreur: string | null
  readonly source: 'fichier' | 'defaut'
}

/** Lit `parametrage/enjeux.yaml`. Ne lève jamais pour un contenu invalide. */
export interface LecteurParametrageEnjeux {
  lire(): Promise<EtatParametrageEnjeux>
}
