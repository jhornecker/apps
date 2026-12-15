import { err, ok, type Result } from './result.ts'
import type { ErreurMetier } from './erreur.ts'
import type { Initiative } from './objets/initiative.ts'
import type { DemandeOption, OptionDecision } from './objets/decision.ts'
import type { LigneVolet, RevueEngagement } from './revues-engagement.ts'
import { refusPerimetre, refusRevue } from './revues-regles.ts'

// Options d'une décision de revue (UX-E21, LLD § 8.1, RG-REV-33 et 34). `O1` est la demande du projet : elle se lit sur la revue (jamais deux chiffres de la
// même demande) ; les autres options portent leur propre demande. Fonctions pures ; les règles communes à toutes les décisions sont dans `options-decision.ts`.

/** L'option `O1` d'une décision de revue : la demande du projet, créée par le code à `proposerDecisionRevue`. */
export const ID_OPTION_DEMANDE = 'O1'

const NUL: LigneVolet = { montant: null, dureeTrimestres: null }

/** La demande du projet, lue sur la revue (RG-REV-33) : son périmètre et son écart de budget. */
export const demandeDuProjet = (revue: Pick<RevueEngagement, 'perimetre' | 'budgetPropose'>): DemandeOption => ({ perimetre: revue.perimetre, ecart: revue.budgetPropose?.ecart ?? NUL })

/** La demande d'une option : celle de la revue pour `O1` (sa `demande` est nulle dans le fichier), la sienne pour les autres, à défaut celle du projet. */
export const demandeDeLOption = (revue: Pick<RevueEngagement, 'perimetre' | 'budgetPropose'>, option: Pick<OptionDecision, 'id' | 'demande'>): DemandeOption =>
  option.id === ID_OPTION_DEMANDE || option.demande === null ? demandeDuProjet(revue) : option.demande

/** Q14 (D33) : la recommandation est libre ; l'écart avec la demande du projet est signalé (`recommandationDifferente`). */
export const recommandationDifferente = (options: readonly Pick<OptionDecision, 'id' | 'recommandee'>[]): boolean => options.some((o) => o.recommandee && o.id !== ID_OPTION_DEMANDE)

/**
 * RG-REV-33 : `O1` ne se retire pas (`option_demande_non_retirable`) quand la décision en porte une. RG-REV-34 : les autres options portent une `demande` complète : périmètre
 * valide (RG-REV-25), écart de montant (requis avec l'extension Budget) et durée (requise pour une porte B), `chiffre_manquant` sinon ; `option_sans_demande` quand elle manque.
 * `O1` garde une demande nulle (elle se lit sur la revue).
 */
export const refusOptionsRevue = (
  i: Pick<Initiative, 'lots'>,
  revue: Pick<RevueEngagement, 'type'>,
  avant: readonly Pick<OptionDecision, 'id'>[],
  apres: readonly Pick<OptionDecision, 'id' | 'demande'>[],
  contexte: { readonly budgetActif: boolean },
): ErreurMetier | null => {
  if (avant.some((o) => o.id === ID_OPTION_DEMANDE) && !apres.some((o) => o.id === ID_OPTION_DEMANDE)) return refusRevue('option_demande_non_retirable')
  for (const o of apres) {
    if (o.id === ID_OPTION_DEMANDE) continue
    if (o.demande === null) return refusRevue('option_sans_demande', undefined, o.id)
    const refus = refusPerimetre(i, revue.type, o.demande.perimetre)
    if (refus !== null) return refus
    const { montant, dureeTrimestres } = o.demande.ecart
    if ((contexte.budgetActif && montant === null && revue.type !== 'a') || (revue.type === 'b' && dureeTrimestres === null)) return refusRevue('chiffre_manquant', undefined, o.id)
  }
  return null
}

/**
 * L'option retenue remplace le périmètre et la demande de la revue (§ 8.5) : pour `O1`, rien ne change ; pour une autre option, la revue prend son périmètre et son écart
 * (le budget vu à la saisie est gardé). `aucune` : la revue garde sa demande.
 */
export const retenirOption = (revue: RevueEngagement, option: Pick<OptionDecision, 'id' | 'demande'> | 'aucune'): Result<RevueEngagement, ErreurMetier> => {
  if (option === 'aucune' || option.id === ID_OPTION_DEMANDE) return ok(revue)
  if (option.demande === null) return err(refusRevue('option_sans_demande', revue.id, option.id))
  const vu = revue.budgetPropose?.avantVu ?? { montant: null, dureeTrimestres: null }
  return ok({ ...revue, perimetre: option.demande.perimetre, budgetPropose: { avantVu: vu, ecart: option.demande.ecart, trace: null } })
}
