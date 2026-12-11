import { adresseDansDomaines, err, normaliserAdresse, RoleAnnuaire, type PersonneAnnuaire, type Result } from '@cadre/domaine'
import type { ErreurCommande } from '../commandes/commun.ts'
import { autoriser } from '../securite/autoriser.ts'
import { idAnnuaireDe, refuser, type DepsPersonnes } from './commun.ts'

export type InviterPersonne = { readonly adresse: string; readonly nom: string; readonly role: string }

/**
 * Invite (ou crée) une personne et lui donne un rôle (RG-USR-01). L'adresse est contrôlée contre les domaines du client AVANT tout appel
 * à l'annuaire (`domaine_non_autorise`) ; le hub rejoue ce contrôle. Le journal ne garde jamais l'adresse.
 */
export const inviterPersonne =
  (deps: DepsPersonnes) =>
  async (entree: InviterPersonne): Promise<Result<PersonneAnnuaire, ErreurCommande>> => {
    const acces = autoriser(deps, 'inviterPersonne')
    if (!acces.ok) return acces
    if (!deps.annuaire.actif) return err({ code: 'annuaire_indisponible' })
    const adresse = normaliserAdresse(entree.adresse)
    if (adresse === undefined) return refuser('adresse_invalide')
    if (!adresseDansDomaines(adresse, deps.annuaire.domainesAutorises())) {
      deps.journalTechnique?.ecrire('avertissement', 'personne_refusee', { action: 'inviter', raison: 'domaine_non_autorise', par: idAnnuaireDe(acces.valeur) })
      return refuser('domaine_non_autorise')
    }
    const nom = entree.nom.trim()
    if (nom === '' || nom.length > 200 || /[\r\n]/.test(nom)) return refuser('nom_invalide')
    const role = RoleAnnuaire.safeParse(entree.role)
    if (!role.success) return refuser('role_invalide')
    const r = await deps.annuaire.inviter({ adresse, nom, role: role.data, par: idAnnuaireDe(acces.valeur) })
    if (r.ok) deps.journalTechnique?.ecrire('info', 'personne_invitee', { par: idAnnuaireDe(acces.valeur), personne: r.valeur.id, role: role.data })
    return r
  }
