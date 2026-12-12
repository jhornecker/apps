import { err, gestesPersonne, ok, RoleAnnuaire, type PersonneAnnuaire, type Result } from '@cadre/domaine'
import type { ErreurCommande } from '../commandes/commun.ts'
import { autoriser } from '../securite/autoriser.ts'
import { idAnnuaireDe, refuser, type DepsPersonnes } from './commun.ts'

export type ChangerRolePersonne = { readonly id: string; readonly role: string }

/** Change le rôle d'une personne (ou en donne un à un compte sans rôle). Le dernier architecte et son propre rôle d'architecte sont protégés (gestes du domaine). */
export const changerRolePersonne =
  (deps: DepsPersonnes) =>
  async (entree: ChangerRolePersonne): Promise<Result<PersonneAnnuaire, ErreurCommande>> => {
    const acces = autoriser(deps, 'changerRolePersonne')
    if (!acces.ok) return acces
    if (!deps.annuaire.actif) return err({ code: 'annuaire_indisponible' })
    const role = RoleAnnuaire.safeParse(entree.role)
    if (!role.success) return refuser('role_invalide')
    const lues = await deps.annuaire.lister()
    if (!lues.ok) return lues
    const cible = lues.valeur.find((p) => p.id === entree.id)
    if (cible === undefined) return refuser('personne_inconnue')
    if (cible.role === role.data) return ok(cible)
    const geste = gestesPersonne(cible, { par: idAnnuaireDe(acces.valeur), architectes: lues.valeur.filter((p) => p.role === 'architecte').length }).changerRole
    if (!geste.permis) return refuser(geste.raison === 'propre_role' ? 'propre_role' : 'dernier_architecte')
    const r = await deps.annuaire.changerRole(cible.id, role.data, idAnnuaireDe(acces.valeur))
    if (r.ok) deps.journalTechnique?.ecrire('info', 'personne_role_change', { par: idAnnuaireDe(acces.valeur), personne: cible.id, de: cible.role ?? 'aucun', vers: role.data })
    return r
  }
