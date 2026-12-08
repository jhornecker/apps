/**
 * Source libre (UX-E13-L5) : mise en forme de ce que le serveur rend pour une question directe et pour une masse venue d'un tableau.
 * Logique pure : le front ne compare aucun nombre, ne somme rien, ne décide d'aucun geste (`gestes.telecharger`, `affichage` et `alertes` sont servis).
 */
import type { ChoixQuestionApi, ColonneSourceApi, MasseVueApi, QuestionTableauApi, SourceMasseApi } from '~/utils/chat'

export type TraducteurSource = { readonly t: (cle: string, parametres?: Record<string, unknown>) => string; readonly te: (cle: string) => boolean }

/** La source d'une masse ; nulle pour un segment (L4). */
export const sourceDeMasse = (m: MasseVueApi): SourceMasseApi | null => (m.origine.genre === 'source' ? m.origine.source : null)

/** Les questions directes d'une conversation attachées à un bloc `question_tableau` (une lecture, une question). */
export const questionDuBloc = (questions: readonly QuestionTableauApi[], lecture: string, question: string): QuestionTableauApi | undefined =>
  questions.find((q) => q.lecture === lecture && q.id === question)

/** La phrase d'une question : `chat.question.colonne.<code>` ou `chat.question.probleme.<code>` ; les valeurs citées (en-tête, ligne, brut, champ) sont interpolées, donc échappées. */
export const cleQuestion = (q: QuestionTableauApi): string => `chat.question.${q.nature === 'colonne' ? 'colonne' : 'probleme'}.${q.code}`

export const phraseQuestion = (q: QuestionTableauApi, f: TraducteurSource & { readonly champ: (c: string) => string }): string =>
  f.t(cleQuestion(q), { entete: q.entete ?? '', ligne: q.ligne ?? '', brut: q.brut ?? '', champ: q.champ === null ? '' : f.champ(q.champ), type: q.type === null ? '' : f.t(`fiche.type.${q.type}`).toLocaleLowerCase('fr') })

/** La clé `ligne_<rang>` posée par le serveur pour « garder cette ligne » (problème de doublon) : jamais affichée brute. */
const CLE_LIGNE = /^ligne_(\d+)$/

/** Le bouton d'un choix : le texte de sa clé neutre (`chat.question.choix.<cle>`) ; un candidat (objet visible) se dit « ID titre ». Jamais un texte du modèle. */
export const libelleChoix = (c: ChoixQuestionApi, f: TraducteurSource): string => {
  if (c.objet !== null) return c.titre === null ? c.objet : f.t('chat.question.candidat', { id: c.objet, titre: c.titre })
  const ligne = CLE_LIGNE.exec(c.cle)?.[1]
  if (ligne !== undefined) return f.t('chat.question.choix.ligne', { ligne })
  return f.te(`chat.question.choix.${c.cle}`) ? f.t(`chat.question.choix.${c.cle}`) : c.cle
}

/** Une colonne que le serveur n'utilise pas, avec sa raison dite en clair. */
export const colonneNonUtilisee = (c: ColonneSourceApi): boolean => c.etat !== 'sure'

export const texteColonneRefusee = (c: ColonneSourceApi, f: TraducteurSource): string => {
  const cle = `chat.question.refus_colonne.${c.raison ?? ''}`
  return f.te(cle) ? f.t(cle, { entete: c.entete }) : f.t('chat.masse.source.colonne_refusee', { entete: c.entete })
}

/** « En-tête → champ » des colonnes utilisées, tel que le serveur le sert (`associations`) ; le champ est dit par son libellé. */
export const associationsDeSource = (s: SourceMasseApi, f: TraducteurSource & { readonly champ: (c: string) => string }): readonly string[] =>
  s.associations.map((a) => f.t('chat.masse.source.association', { entete: a.entete, champ: f.champ(a.champ) }))

/** Les champs que la masse modifie, dans l'ordre des colonnes servies (un champ une fois). */
export const champsDeSource = (s: SourceMasseApi): readonly string[] => [...new Set(s.colonnes.filter((c) => c.role === 'champ' && c.champ !== null).map((c) => c.champ as string))]
