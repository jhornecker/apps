import { err, ok, ConvId, FichierId, type Conversation, type Result } from '@cadre/domaine'
import type { DepsChat } from '../chat/deps.ts'
import { EntreeRetirerFichierChat } from '../chat/tableau/schemas.ts'
import { autoriser } from '../securite/autoriser.ts'
import { majConversation } from './chat.ts'
import { validation, type ErreurCommande } from './commun.ts'
import type { FichierChatVu } from './chat-fichier.ts'

/** Proposition en attente qui vient de ce fichier : collecte, modification depuis une source, masse depuis une source. */
const vientDuFichier = (c: Conversation, p: Conversation['propositions'][number], fichier: string): boolean =>
  p.collecte?.fichier === fichier
  || p.modification?.source?.fichier === fichier
  || (p.masse?.origine.genre === 'source' && p.masse.origine.source.fichier === fichier)

/**
 * Retire un fichier de la conversation (UX-E13-L6, LLD § 22). Seule la personne qui l'a déposé le peut : la conversation est lue sous son identité, une conversation
 * d'un autre est « introuvable » (même contrôle que `deposerFichierChat`, dans le use case).
 *
 * Effets : (a) les octets sont effacés du stockage ; (b) le fichier est marqué retiré (`retireLe`), son contenu n'est plus jamais envoyé au modèle ni lisible
 * (`fichier_retire`) ; (c) toute proposition en attente issue de ce fichier est annulée (`raisonAnnulation: 'fichier_retire'`), une lecture de tableau en cours est
 * arrêtée (`arreteeLe`) ; (d) ce qui a déjà été validé reste ; (e) le rang `F<n>` n'est jamais réutilisé ; (f) idempotent pour un fichier déjà retiré, refus pour un
 * fichier inconnu. Journal : le rang seulement, jamais le nom ni le contenu.
 */
export const retirerFichierChat =
  (deps: DepsChat) =>
  async (entree: { conversation: string; fichier: string }): Promise<Result<FichierChatVu, ErreurCommande>> => {
    const acces = autoriser(deps, 'retirerFichierChat', entree.conversation)
    if (!acces.ok) return acces
    const lu = EntreeRetirerFichierChat.safeParse(entree)
    if (!lu.success) return err(validation(lu.error.issues[0]?.path.join('.') ?? '', 'entree_invalide'))
    const depot = deps.conversations
    if (depot === undefined) return err(validation('chat', 'non_configure'))
    const id = ConvId.safeParse(lu.data.conversation)
    const rang = FichierId.safeParse(lu.data.fichier)
    if (!id.success || !rang.success) return err(validation('fichier', 'entree_invalide'))
    const proprietaire = acces.valeur.id
    const maintenant = deps.horloge.maintenant()
    let vu: FichierChatVu | undefined
    const r = await majConversation(deps, proprietaire, id.data, (c) => {
      const f = c.fichiers.find((x) => x.id === rang.data)
      if (f === undefined) return err({ code: 'objet_introuvable', id: lu.data.fichier })
      const sans: FichierChatVu = { id: f.id, nom: f.nom, format: f.format, taille: f.taille, caracteres: f.caracteres, deposeLe: f.deposeLe, retireLe: f.retireLe }
      if (f.retireLe !== null) {
        vu = sans
        return ok(c)
      }
      const retire = { ...f, passages: [], retireLe: maintenant }
      vu = { ...sans, retireLe: maintenant }
      return ok({
        ...c,
        modifieLe: maintenant,
        fichiers: c.fichiers.map((x) => (x.id === rang.data ? retire : x)),
        propositions: c.propositions.map((p) => (p.statut === 'en_attente' && vientDuFichier(c, p, rang.data) ? { ...p, statut: 'annulee' as const, raisonAnnulation: 'fichier_retire' as const } : p)),
        tableaux: c.tableaux.map((t) => (t.fichier === rang.data && t.arreteeLe === null ? { ...t, arreteeLe: maintenant } : t)),
      })
    })
    if (!r.ok) return r
    if (vu === undefined) return err(validation('fichier', 'echec'))
    // Les octets partent après le marquage : un échec ici laisse un fichier marqué retiré dont les octets restent, jamais lus (relancer la commande les efface, idempotente).
    await depot.supprimerFichier(proprietaire, id.data, rang.data)
    deps.diagnostic?.({ evenement: 'chat_fichier_retire', rang: rang.data })
    return ok(vu)
  }
