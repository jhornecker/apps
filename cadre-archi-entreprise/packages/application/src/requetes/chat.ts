import { ConvId, err, ok, type BlocChat, type CorrespondanceValeur, type CreationProposee, type FichierChat, type Instant, type ModificationProposee, type Proposition, type Result, type ResumeConversation } from '@cadre/domaine'
import { LIMITES_CHAT } from '../chat/limites.ts'
import { tourEnCours } from '../commandes/chat.ts'
import { validation, type ErreurCommande } from '../commandes/commun.ts'
import type { DepsChat } from '../chat/deps.ts'
import { autoriser } from '../securite/autoriser.ts'

/** État du chat pour le panneau : l'assistant est-il utilisable, et dans quelles limites. Tout rôle (le panneau explique le mode dégradé). */
export type EtatChat = {
  readonly actif: boolean
  readonly limites: { readonly messageCaracteres: number; readonly messagesUtilisateur: number; readonly fichiers: number; readonly conversations: number }
}

export const lireEtatChat =
  (deps: DepsChat) =>
  async (): Promise<Result<EtatChat, ErreurCommande>> => {
    const acces = autoriser(deps, 'lireEtatChat')
    if (!acces.ok) return acces
    return ok({
      actif: deps.conversationnel?.actif === true && deps.conversations !== undefined,
      limites: { messageCaracteres: LIMITES_CHAT.messageCaracteres, messagesUtilisateur: LIMITES_CHAT.messagesUtilisateur, fichiers: LIMITES_CHAT.fichiers, conversations: LIMITES_CHAT.conversations },
    })
  }

export const listerConversations =
  (deps: DepsChat) =>
  async (): Promise<Result<readonly ResumeConversation[], ErreurCommande>> => {
    const acces = autoriser(deps, 'listerConversations')
    if (!acces.ok) return acces
    if (deps.conversations === undefined) return ok([])
    const liste = await deps.conversations.lister(acces.valeur.id)
    return ok(
      liste
        .map((c) => ({ id: c.id, titre: c.titre, modifieLe: c.modifieLe, messages: c.messages.filter((m) => m.role !== 'outils').length }))
        .sort((a, b) => b.modifieLe.localeCompare(a.modifieLe)),
    )
  }

/** Message tel que le client l'affiche : ni arguments d'appel ni résultats d'outils, seulement le nom des outils consultés. */
export type MessageVue =
  | { readonly role: 'utilisateur'; readonly date: Instant; readonly texte: string; readonly fichiers: readonly string[] }
  | { readonly role: 'assistant'; readonly date: Instant; readonly texte: string; readonly outils: readonly string[]; readonly blocs: readonly BlocChat[]; readonly coupee: boolean }

/** Modification telle que le client la lit : sans l'empreinte ni les changements normalisés (ce que la confirmation rejoue reste au serveur). */
export type ModificationVue = Omit<ModificationProposee, 'empreinte' | 'changements'>

/** Création telle que le client la lit : sans les compléments normalisés, que la confirmation rejoue (UX-E13-L2). */
export type CreationVue = Omit<CreationProposee, 'complements'>

/**
 * `modifiable` : vrai seulement pour une création d'avant L2 (sans `creation`) ; faux pour une collecte (le classeur fait foi), une
 * modification et toute création nouvelle (« Corriger » passe par le chat).
 */
export type PropositionVue = Omit<Proposition, 'jeton' | 'objets' | 'modification' | 'creation'> & {
  readonly jeton: string | null
  readonly modifiable: boolean
  readonly modification: ModificationVue | null
  readonly creation: CreationVue | null
}

export type ConversationVue = {
  readonly id: string
  readonly titre: string
  readonly creeLe: Instant
  readonly modifieLe: Instant
  /** Un tour tourne encore (le navigateur s'est peut-être déconnecté) : relire dans quelques secondes. */
  readonly enCours: boolean
  readonly messages: readonly MessageVue[]
  readonly fichiers: readonly Omit<FichierChat, 'passages'>[]
  readonly propositions: readonly PropositionVue[]
  /** Questions de valeur inconnue et choix retenus (UX-E13-L2). */
  readonly correspondances: readonly CorrespondanceValeur[]
}

/** Proposition telle que le client l'affiche : sans les objets bruts ; le jeton n'est rendu que tant qu'elle peut être confirmée. */
export const vueProposition = (p: Proposition): PropositionVue => ({
  id: p.id, creeLe: p.creeLe, expireLe: p.expireLe, statut: p.statut, fondeeSurDonnees: p.fondeeSurDonnees, synthese: p.synthese, resultat: p.resultat, erreur: p.erreur,
  collecte: p.collecte, modifiable: p.collecte === null && p.modification === null && p.creation === null, jeton: p.statut === 'en_attente' ? p.jeton : null,
  prealables: p.prealables, creation: p.creation === null ? null : { objets: p.creation.objets, bilan: p.creation.bilan },
  modification: p.modification === null ? null : { cible: p.modification.cible, type: p.modification.type, titre: p.modification.titre, lignes: p.modification.lignes, alertes: p.modification.alertes, infos: p.modification.infos, bilan: p.modification.bilan, source: p.modification.source },
})

export const lireConversation =
  (deps: DepsChat) =>
  async (entree: { id: string }): Promise<Result<ConversationVue, ErreurCommande>> => {
    const acces = autoriser(deps, 'lireConversation', entree.id)
    if (!acces.ok) return acces
    const id = ConvId.safeParse(entree.id)
    if (!id.success) return err(validation('id', 'id_invalide'))
    const c = await deps.conversations?.lire(acces.valeur.id, id.data)
    if (c === undefined) return err({ code: 'objet_introuvable', id: entree.id })
    const messages: MessageVue[] = []
    for (const m of c.messages) {
      if (m.role === 'utilisateur') messages.push({ role: 'utilisateur', date: m.date, texte: m.texte, fichiers: m.fichiers })
      else if (m.role === 'assistant') messages.push({ role: 'assistant', date: m.date, texte: m.texte, outils: [...new Set(m.appels.map((a) => a.nom))], blocs: m.blocs, coupee: m.coupee })
    }
    return ok({
      id: c.id, titre: c.titre, creeLe: c.creeLe, modifieLe: c.modifieLe, enCours: tourEnCours(c, deps.horloge.maintenant()), messages,
      fichiers: c.fichiers.map((f) => ({ id: f.id, nom: f.nom, format: f.format, taille: f.taille, caracteres: f.caracteres, deposeLe: f.deposeLe })),
      // Le jeton n'est rendu qu'à son propriétaire et seulement tant que la proposition peut encore être confirmée.
      propositions: c.propositions.map(vueProposition),
      correspondances: c.correspondances,
    })
  }
