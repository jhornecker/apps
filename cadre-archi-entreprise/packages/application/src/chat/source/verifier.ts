import type { ChampSaisie, LectureSource } from '@cadre/domaine'
import type { CibleChargee } from '../modification/planifier.ts'
import type { SourceLue } from './lire-source.ts'
import type { SortieLectureSource } from './schemas.ts'

/** Ce que la vérification rend : les valeurs retenues, ce qui est écarté, les contradictions vérifiées et les champs cherchés sans résultat. */
export type LectureVerifiee = Pick<LectureSource, 'retenues' | 'ecartees' | 'contradictions'> & { readonly nonTrouves: string[] }

/**
 * RG-SRC-04, RG-SRC-05, RG-Q2V-01 (UX-E13-L3) : **rien n'est deviné**. Une proposition est retenue si son champ est cible, une fois (sinon contradiction),
 * et si au moins un extrait cité se retrouve (`extraitPresent`) dans le passage nommé par `repere`, à défaut dans un passage quelconque ; le repère
 * gardé est **celui du passage où l'extrait est retrouvé**. Un champ texte n'est rempli que par un passage recopié (A3) ; F07 : un extrait n'appuie que
 * s'il vient d'une réponse d'au moins `LIMITES_CHAT.reponseAppuiMin` caractères. Fonction pure. **Bouchon du contrat** : le corps est écrit par dev-back.
 */
export const verifierLecture = (
  sortie: SortieLectureSource, source: SourceLue, champs: readonly ChampSaisie[], demandes: readonly string[], cible: CibleChargee,
): LectureVerifiee => {
  void sortie
  void source
  void champs
  void demandes
  void cible
  return { retenues: [], ecartees: [], contradictions: [], nonTrouves: [] }
}
