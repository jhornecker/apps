import { err, type Result } from '@cadre/domaine'
import type { DepsChat } from '../chat/deps.ts'
import { EntreeRetirerFichierChat } from '../chat/tableau/schemas.ts'
import { autoriser } from '../securite/autoriser.ts'
import { validation, type ErreurCommande } from './commun.ts'
import type { FichierChatVu } from './chat-fichier.ts'

/**
 * Retire un fichier de la conversation (UX-E13-L6, LLD § 22). Seule la personne qui l'a déposé le peut (même contrôle que `deposerFichierChat`, dans le use case).
 *
 * Effets (étape back) : (a) les octets du fichier sont effacés du stockage, copies d'historique comprises ; (b) le fichier est marqué retiré (`retireLe`), son contenu n'est plus jamais
 * envoyé au modèle ni lisible par `lire_tableau` ; (c) toute proposition ou masse en attente issue de ce fichier est annulée (`raisonAnnulation: 'fichier_retire'`), une lecture en cours est
 * arrêtée (`arreteeLe`, événement `fichier_retire`) ; (d) ce qui a déjà été validé reste ; (e) le rang `F<n>` n'est jamais réutilisé ; (f) idempotent pour un fichier déjà retiré, refus pour un
 * fichier inconnu. Journal et trace : le rang seulement, jamais le nom ni le contenu.
 *
 * **BOUCHON de l'étape Contrat** : droit et validation de l'entrée sont en place, le corps rend `non_implemente` (HTTP 400).
 */
export const retirerFichierChat =
  (deps: DepsChat) =>
  async (entree: { conversation: string; fichier: string }): Promise<Result<FichierChatVu, ErreurCommande>> => {
    const acces = autoriser(deps, 'retirerFichierChat', entree.conversation)
    if (!acces.ok) return acces
    const lu = EntreeRetirerFichierChat.safeParse(entree)
    if (!lu.success) return err(validation(lu.error.issues[0]?.path.join('.') ?? '', 'entree_invalide'))
    return err(validation('chat', 'non_implemente'))
  }
