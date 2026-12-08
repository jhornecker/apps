import type { AppuiSaisieApi, ExtraitAppuiApi, RepereSourceApi, SourceSaisieApi } from '~/utils/chat'
import { libelleChampSaisie, type FormateurSaisie } from '~/utils/saisie'

/**
 * Mise en forme (aucune règle) de ce que le serveur rend pour une saisie depuis une source (UX-E13-L3) : le repère d'un extrait, ce qui est écarté,
 * ce qui n'est pas trouvé. Les extraits sont des données : ils restent du texte, jamais du HTML.
 */
type Traducteur = Pick<FormateurSaisie, 't' | 'te'>

/** Texte du repère d'un extrait : un passage (« § 2 »), la question de la Qualification ; rien pour le message en cours. */
export const texteRepere = (repere: RepereSourceApi, f: Traducteur): string | null => {
  if (repere.genre === 'message') return null
  if (repere.genre === 'passage') return f.t('chat.source.repere.passage', { repere: repere.repere })
  return f.t('chat.source.repere.question', { question: f.t(`qualification.question.${repere.question}`) })
}

/** Repères distincts de plusieurs extraits, dans l'ordre. */
export const reperesDe = (extraits: readonly ExtraitAppuiApi[], f: Traducteur): string[] =>
  [...new Set(extraits.map((e) => texteRepere(e.repere, f)).filter((r): r is string => r !== null))]

/** Vrai si au moins un extrait cite une réponse de la Qualification non validée. */
export const aReponseNonValidee = (appui: AppuiSaisieApi): boolean => appui.extraits.some((e) => e.repere.genre === 'question' && !e.repere.validee)

/** Les écartés à dire : ceux d'une contradiction sont déjà dits par le bloc des contradictions. */
export const ecarteesAffichees = (source: SourceSaisieApi): SourceSaisieApi['ecartees'] =>
  source.ecartees.filter((e) => !(e.raison === 'contradiction' && source.contradictions.some((c) => c.champ === e.champ)))

/** « Non trouvé dans la source : budget, catégorie. Ces champs ne changent pas. » ; nul si tout est trouvé. */
export const texteNonTrouves = (source: SourceSaisieApi, f: Traducteur): string | null =>
  source.nonTrouves.length === 0 ? null : f.t('chat.source.non_trouves', { champs: source.nonTrouves.map((c) => libelleChampSaisie(c, f)).join(', ') })
