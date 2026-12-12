import { err, gestesPersonne, ok, type Result } from '@cadre/domaine'
import type { ErreurCommande } from '../commandes/commun.ts'
import { autoriser } from '../securite/autoriser.ts'
import { idAnnuaireDe, refuser, type DepsPersonnes } from './commun.ts'

export type RetirerAccesPersonne = { readonly id: string }

/** Retire le rôle d'une personne : son compte n'est pas supprimé. Le dernier architecte et son propre rôle d'architecte sont protégés ; un compte sans rôle n'a rien à retirer. */
export const retirerAccesPersonne =
  (deps: DepsPersonnes) =>
  async (entree: RetirerAccesPersonne): Promise<Result<null, ErreurCommande>> => {
    const acces = autoriser(deps, 'retirerAccesPersonne')
    if (!acces.ok) return acces
    if (!deps.annuaire.actif) return err({ code: 'annuaire_indisponible' })
    const lues = await deps.annuaire.lister()
    if (!lues.ok) return lues
    const cible = lues.valeur.find((p) => p.id === entree.id)
    if (cible?.role == null) return refuser('personne_inconnue')
    const geste = gestesPersonne(cible, { par: idAnnuaireDe(acces.valeur), architectes: lues.valeur.filter((p) => p.role === 'architecte').length }).retirer
    if (!geste.permis) return refuser(geste.raison === 'propre_role' ? 'propre_role' : 'dernier_architecte')
    const r = await deps.annuaire.retirerAcces(cible.id, idAnnuaireDe(acces.valeur))
    if (r.ok) deps.journalTechnique?.ecrire('info', 'personne_acces_retire', { par: idAnnuaireDe(acces.valeur), personne: cible.id, role: cible.role })
    return r.ok ? ok(null) : r
  }
