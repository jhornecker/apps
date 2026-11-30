import { ok, type InstanceId, type Result } from '@cadre/domaine'
import { charger, type DepsEcriture, type ErreurCommande } from '../commandes/commun.ts'
import { autoriser } from '../securite/autoriser.ts'
import { texteInvitation } from '../transcriptions/invitation.ts'

/** Texte d'invitation à la revue, avec la mention de l'enregistrement : l'architecte le copie (l'envoi par Outlook viendra plus tard). */
export const lireInvitationRevue =
  (deps: DepsEcriture & { courrier: { lienBase: string; langue: string } }) =>
  async (entree: { revue: InstanceId }): Promise<Result<{ sujet: string; texte: string }, ErreurCommande>> => {
    const acces = autoriser(deps, 'lireInvitationRevue', entree.revue)
    if (!acces.ok) return acces
    const revue = await charger(deps.depot, entree.revue, 'instance')
    return revue.ok ? ok(texteInvitation(revue.valeur, deps.courrier.lienBase, deps.courrier.langue)) : revue
  }
