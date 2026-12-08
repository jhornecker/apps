import type { ConsigneChamp, PrealableSaisie, SignalSaisie, TypeMasse } from '@cadre/domaine'
import { ValeurSaisie } from '@cadre/domaine'
import { z } from 'zod'
import { LIMITES_CHAT } from '../limites.ts'
import type { ContexteOutilChat, SortieOutilChat } from '../outils-chat.ts'

/**
 * Un changement de la consigne, **tel que l'utilisateur l'a dit** : une valeur fixe (comme `proposer_modification`) ou une règle (« +10 % », « décale d'un
 * trimestre »). Exactement un des deux par changement, sinon `regle_hors_champ` (contrôlé par `normaliserConsigne`) ; les bornes de `pct` et de `trimestres`
 * sont celles de `RegleMasse` (sinon `hors_echelle`).
 */
export const ChangementMasse = z.strictObject({
  champ: z.string().max(60),
  /** Valeur fixe telle que l'utilisateur l'a dite ; absente pour une règle. */
  valeur: ValeurSaisie.optional(),
  /** Règle : « +10 % », « −5 % » (pct) ; « décale d'un trimestre » (trimestres). */
  regle: z.discriminatedUnion('genre', [
    z.strictObject({ genre: z.literal('pourcentage'), pct: z.number(), nature: z.enum(['capex', 'opex', 'toutes']).optional() }),
    z.strictObject({ genre: z.literal('decalage'), trimestres: z.number().int() }),
  ]).optional(),
})
export type ChangementMasse = z.infer<typeof ChangementMasse>

/** La consigne d'une masse telle que le modèle la donne : 3 changements au plus (`LIMITES_CHAT.champsMasse`). */
export const EntreeConsigne = z.strictObject({
  changements: z.array(ChangementMasse).min(1).max(LIMITES_CHAT.champsMasse),
  mode: z.enum(['ajouter', 'remplacer']).optional(),
})
export type EntreeConsigne = z.infer<typeof EntreeConsigne>

/**
 * RG-SEG-02, 09, 10 : normalise la consigne **une fois** pour tout le segment. Catalogue **visible** de l'utilisateur et `champMassable` (`champ_inconnu`,
 * `champ_hors_masse`, `champ_en_double`, `regle_hors_champ`) ; valeur fixe normalisée par `normaliserValeur` ; mots génériques (`CHAMPS_GENERIQUES` : « les budgets »)
 * et ambiguïtés connues : `precision_requise` (une pour le segment, `nature_sous_enveloppe` avec le choix `toutes` pour un pourcentage) ; valeur inconnue :
 * `resoudreValeur`, sinon `questionCorrespondance` avec `occurrences = nombreLignes` (« « Digital » : 12 lignes »). Rend la consigne, les préalables
 * (`creer_portefeuille`) et les infos, ou la sortie d'outil qui arrête le tour. **Bouchon du contrat** : le corps est écrit par dev-back.
 */
export const normaliserConsigne = async (
  ctx: ContexteOutilChat, type: TypeMasse, entree: EntreeConsigne, nombreLignes: number,
): Promise<{ readonly consigne: ConsigneChamp[]; readonly prealables: PrealableSaisie[]; readonly infos: SignalSaisie[] } | { readonly sortie: SortieOutilChat }> => {
  void ctx
  void type
  void entree
  void nombreLignes
  return { sortie: { contenu: JSON.stringify({ ok: false, erreur: { code: 'non_implemente' } }), erreur: true } }
}
