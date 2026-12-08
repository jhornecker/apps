import { CorrespondanceValeur, type FamilleListe } from '@cadre/domaine'
import { tousVisibles } from '../requetes/commun.ts'
import { avecCorrespondance, creationOfferte, nouvelleCorrespondance, plusProche, procheLexical, type CandidatValeur } from './correspondance.ts'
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
  /** L'objet visé : visible et chargé (`id`, `titre`), ou l'objet proposé d'une création (`id` nul). */
  readonly objet: CorrespondanceValeur['objet']
  /** Les valeurs de la liste : paramétrage, énumération du domaine ou statuts atteignables, dans leur ordre. */
  readonly candidats: readonly CandidatValeur[]
  /** Lignes que la question concerne : 1 par défaut ; le nombre de lignes du segment pour une masse (UX-E13-L4 : une question pour toutes). */
  readonly occurrences?: number | undefined
}

/** Comptes par code (initiatives **visibles** par portefeuille ou origine) : une seule lecture ; `null` pour une liste fixe et pour un type autre qu'initiative. */
const comptes = async (ctx: ContexteOutilChat, e: EntreeQuestion): Promise<ReadonlyMap<string, number> | null> => {
  if (e.type !== 'initiative' || e.parametre === null) return null
  const champ = e.parametre === 'portefeuilles' ? 'portefeuille' : 'origine'
  const n = new Map<string, number>()
  for (const i of await tousVisibles(ctx.deps, 'initiative')) {
    const v = i[champ]
    if (v !== null) n.set(v, (n.get(v) ?? 0) + 1)
  }
  return n
}

/**
 * Les valeurs rendues : la valeur proche en tête, puis l'ordre alphabétique des libellés (liste paramétrable) ou l'ordre de l'énumération (liste fixe) ;
 * 100 au plus, la valeur proche toujours dedans.
 */
export const ordonnerValeurs = (candidats: readonly CandidatValeur[], proche: string | null, famille: FamilleListe): string[] => {
  const libelle = (c: CandidatValeur): string => c.noms[1] ?? c.code
  const base = famille === 'parametrable' ? candidats.toSorted((a, b) => libelle(a).localeCompare(libelle(b), 'fr', { sensitivity: 'base' })) : [...candidats]
  const codes = base.map((c) => c.code)
  return (proche === null ? codes : [proche, ...codes.filter((c) => c !== proche)]).slice(0, LIMITES_CHAT.valeursExistantes)
}

const refus = (code: string): SortieOutilChat => ({ contenu: JSON.stringify({ ok: false, erreur: { code } }), erreur: true })

/**
 * Ouvre la question de correspondance (RG-COR-02, 03) **à la place** d'une erreur rendue au modèle : calcule les valeurs existantes, la plus proche
 * (liste fixe : proximité ; liste paramétrable : rapprochement lexical, sinon rien) ou la création offerte (liste paramétrable, selon les droits), range la question dans la conversation, émet le bloc `correspondance`
 * et arrête le tour. Le modèle ne reçoit que le numéro de la question : jamais les valeurs existantes, jamais un choix à faire à la place de
 * l'utilisateur. Rien n'est écrit dans le référentiel.
 */
export const questionCorrespondance = async (ctx: ContexteOutilChat, e: EntreeQuestion): Promise<SortieOutilChat> => {
  if (ctx.conversation.correspondances.length >= LIMITES_CHAT.correspondancesConversation) return refus('trop_de_correspondances')
  const brut = e.brut.trim().replaceAll(/\s+/g, ' ').slice(0, 200)
  const codes = e.candidats.map((c) => c.code)
  const creation = e.famille === 'parametrable' && e.parametre !== null ? creationOfferte(ctx.deps, ctx.utilisateur, e.parametre, brut, new Set(codes)) : null
  const proche = e.famille === 'fixe' ? plusProche(brut, e.candidats) : procheLexical(brut, e.candidats)
  const nombres = await comptes(ctx, e)
  const c = nouvelleCorrespondance({
    type: e.type, champ: e.champ, brut, famille: e.famille, parametre: e.parametre, objet: e.objet, proche,
    existantes: ordonnerValeurs(e.candidats, proche, e.famille).map((code) => ({ code, nombre: nombres === null ? null : (nombres.get(code) ?? 0) })), creation,
  }, ctx.conversation, ctx.deps.horloge.maintenant(), e.occurrences ?? 1)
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
