import { CorrespondanceValeur, type FamilleListe } from '@cadre/domaine'
import { avecCorrespondance, creationOfferte, nouvelleCorrespondance, plusProche, type CandidatValeur } from './correspondance.ts'
import { LIMITES_CHAT } from './limites.ts'
import type { ContexteOutilChat, SortieOutilChat } from './outils-chat.ts'

/** Une valeur inconnue d'une liste, et la liste : ce que le code sait pour poser la question (UX-E13-L2, RG-COR-02). */
export type EntreeQuestion = {
  readonly type: CorrespondanceValeur['type']
  readonly champ: string
  /** La valeur telle que l'utilisateur l'a dite. */
  readonly brut: string
  readonly famille: FamilleListe
  readonly parametre: 'portefeuilles' | 'origines' | null
  /** Les valeurs de la liste : paramétrage, énumération du domaine ou statuts atteignables, dans leur ordre. */
  readonly candidats: readonly CandidatValeur[]
}

const refus = (code: string): SortieOutilChat => ({ contenu: JSON.stringify({ ok: false, erreur: { code } }), erreur: true })

/**
 * Ouvre la question de correspondance (RG-COR-02, 03) **à la place** d'une erreur rendue au modèle : calcule les valeurs existantes, la plus proche
 * (liste fixe) ou la création offerte (liste paramétrable, selon les droits), range la question dans la conversation, émet le bloc `correspondance`
 * et arrête le tour. Le modèle ne reçoit que le numéro de la question : jamais les valeurs existantes, jamais un choix à faire à la place de
 * l'utilisateur. Rien n'est écrit dans le référentiel.
 */
export const questionCorrespondance = (ctx: ContexteOutilChat, e: EntreeQuestion): SortieOutilChat => {
  if (ctx.conversation.correspondances.length >= LIMITES_CHAT.correspondancesConversation) return refus('trop_de_correspondances')
  const brut = e.brut.trim().replaceAll(/\s+/g, ' ').slice(0, 200)
  const codes = e.candidats.map((c) => c.code)
  const creation = e.famille === 'parametrable' && e.parametre !== null ? creationOfferte(ctx.deps, ctx.utilisateur, e.parametre, brut, new Set(codes)) : null
  const c = nouvelleCorrespondance({
    type: e.type, champ: e.champ, brut, famille: e.famille, parametre: e.parametre,
    proche: e.famille === 'fixe' ? plusProche(brut, e.candidats) : null,
    existantes: codes.slice(0, LIMITES_CHAT.valeursExistantes), creation,
  }, ctx.conversation, ctx.deps.horloge.maintenant())
  if (!CorrespondanceValeur.safeParse(c).success) return refus('correspondance_invalide')
  return {
    contenu: JSON.stringify({
      ok: true,
      donnee: {
        question_posee: c.id, champ: e.champ,
        consigne: "Le système a posé la question à l'utilisateur (carte de correspondance) : n'en pose pas une autre, ne propose aucune valeur, n'écris rien de plus et attends sa réponse. Son choix sera appliqué par le système quand tu rappelleras l'outil avec la valeur telle qu'il l'avait dite.",
      },
    }),
    erreur: false,
    blocs: [{ type: 'correspondance', correspondance: c.id }],
    arreter: true,
    transformer: (conv) => avecCorrespondance(conv, c),
  }
}
