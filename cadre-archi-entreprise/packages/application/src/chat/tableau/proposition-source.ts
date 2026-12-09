import { Proposition, type ComptesSource, type Conversation, type CorrespondanceColonne, type LectureTableau, type ModeArbitrage, type TypeMasse } from '@cadre/domaine'
import { alertesMasse } from '../masse/alertes-masse.ts'
import { LIMITES_CHAT } from '../limites.ts'
import { avecProposition, erreur } from '../modification/construire.ts'
import type { ContexteOutilChat, SortieOutilChat } from '../outils-chat.ts'
import type { ResultatClassement } from './classer.ts'

/**
 * La proposition d'une masse depuis une source (UX-E13-L5, § 3 étapes 6 à 8), commune à la lecture d'un tableau et au redépôt d'un fichier d'arbitrage : les comptes, les alertes, la carte
 * et la trace rendue au modèle (comptes et codes seulement).
 */

export const numero = (ids: readonly string[]): number => ids.reduce((m, id) => Math.max(m, Number(/(\d+)$/.exec(id)?.[1] ?? 0)), 0) + 1

export type EntreeProposition = {
  readonly ctx: ContexteOutilChat
  readonly lecture: LectureTableau
  readonly lignesLues: number
  readonly type: TypeMasse
  readonly colonnes: readonly CorrespondanceColonne[]
  /** Colonnes retenues, dans l'ordre : elles donnent l'association « en-tête → champ » servie à la vue. */
  readonly utilisees: readonly CorrespondanceColonne[]
  readonly cl: ResultatClassement
  readonly mode: ModeArbitrage
  readonly decisions: number
  readonly colonnesIncertainesIgnorees: number
  readonly depuisArbitrage: boolean
  /** Range la lecture (et, au redépôt, les correspondances retenues) dans la conversation. */
  readonly ranger: (c: Conversation) => Conversation
}

export const proposerSource = async (e: EntreeProposition): Promise<SortieOutilChat> => {
  const { ctx, cl, mode, type, lecture: l } = e
  const { deps, conversation } = ctx
  if (deps.aleatoire === undefined) return erreur({ code: 'non_configure' })
  const comptes: ComptesSource = {
    lues: e.lignesLues,
    sures: cl.lignes.filter((x) => x.issue === 'modifiee').length,
    aCreer: 0, ecartees: 0, nonReprises: 0, lignesFeuille: 0,
    // Une ligne du fichier sans décision lisible reste à arbitrer : elle compte parmi les problèmes sans ligne rangée.
    problemes: cl.aProbleme.filter((x) => x.probleme !== null).length + cl.nonArbitrees,
    decisions: e.decisions,
    nonModifiables: cl.lignes.filter((x) => x.issue === 'refusee').length,
    inchangees: cl.lignes.filter((x) => x.issue === 'inchangee').length,
    sansCorrespondance: cl.aProbleme.filter((x) => x.probleme === null).length,
    ignorees: cl.ignorees,
    lignesFichier: mode === 'fichier' ? cl.aProbleme.length : 0,
    colonnesUtilisees: e.utilisees.length,
    colonnesIncertainesIgnorees: e.colonnesIncertainesIgnorees,
    parType: [], liens: { aCreer: 0, existants: 0, ecartes: 0, nonTentes: 0 },
  }
  if (cl.lignes.length === 0 && cl.aProbleme.length === 0 && cl.nonArbitrees === 0) return erreur({ code: 'rien_a_modifier', ...comptes })
  if (comptes.sures === 0 && mode !== 'fichier') return erreur({ code: 'rien_a_modifier', ...comptes })
  const calcul = await alertesMasse(deps, type, cl.lignes, ctx.donneesLues)
  const maintenant = deps.horloge.maintenant()
  const n = numero(conversation.propositions.map((p) => p.id))
  const lignesComptes = { lignes: cl.lignes.length, modifiees: comptes.sures, inchangees: comptes.inchangees, refusees: comptes.nonModifiables, creations: 0 }
  const valide = Proposition.safeParse({
    id: `PRO-${String(n)}`, jeton: deps.aleatoire.jeton(24), creeLe: maintenant, expireLe: new Date(Date.parse(maintenant) + LIMITES_CHAT.propositionValiditeMin * 60_000).toISOString(),
    statut: 'en_attente', fondeeSurDonnees: ctx.donneesLues, objets: [], synthese: [], resultat: [], erreur: null, collecte: null, modification: null, creation: null, prealables: cl.prealables,
    masse: {
      origine: {
        genre: 'source',
        source: {
          lecture: l.id, genre: l.genre, fichier: l.fichier, nom: l.nom, feuille: l.feuille, type, colonnes: e.colonnes, aProbleme: cl.aProbleme, comptes,
          associations: e.utilisees.slice(0, 12).map((c) => ({ rang: c.rang, entete: c.entete, champ: c.champ ?? '' })), arbitrage: mode, depuisArbitrage: e.depuisArbitrage,
        },
      },
      lignes: cl.lignes, comptes: lignesComptes, alertes: calcul.alertes, infos: calcul.infos.slice(0, 10), traitees: 0, bilan: null,
    },
  })
  if (!valide.success) return erreur({ code: 'proposition_invalide' })
  const p = valide.data
  try {
    const { parType, liens, ...nombres } = comptes
    void parType
    void liens
    deps.diagnostic?.({ evenement: 'chat_masse_source', ...nombres, arbitrage: mode })
  } catch {
    // Le diagnostic ne coupe jamais un tour.
  }
  return {
    contenu: JSON.stringify({
      ok: true,
      donnee: {
        proposition: p.id, type, comptes, arbitrage: mode, alertes: calcul.alertes.map((a) => a.code),
        consigne: mode === 'fichier'
          ? "La carte est affichée avec un fichier à compléter : dis en une phrase combien de lignes sont sûres et combien demandent une décision, puis termine par « J'applique les lignes sûres ? » et attends."
          : "La carte est affichée à l'utilisateur ; rien n'est modifié tant qu'il n'a pas confirmé. Résume en une phrase les comptes (sûres, à décider, sans correspondance, non modifiables) et termine par « J'applique les lignes sûres ? » puis attends.",
      },
    }),
    erreur: false, blocs: [{ type: 'proposition', proposition: p.id }], arreter: true,
    transformer: (c) => avecProposition(e.ranger(c), p),
  }
}
