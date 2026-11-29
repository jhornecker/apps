import { err, ok, type Lien, type LienGerable, type LienEntrant, type Objet, type ObjetId, type Result } from '@cadre/domaine'
import type { ErreurCommande } from '../commandes/commun.ts'
import { empreinteObjet } from '../commandes/empreinte.ts'
import { avecStatutsAtteignables, statutsAtteignablesPour, type ResumeModifiable } from '../commandes/changer-statut.ts'
import { liensGerablesPour } from '../commandes/gerer-lien.ts'
import { champsModifiablesPour } from '../commandes/modifier-objet.ts'
import { autoriser } from '../securite/autoriser.ts'
import { resume, type DepsRequete } from './commun.ts'

export type Fiche = {
  objet: Objet
  /** Liens déclarés par l'objet, avec un résumé de leur cible (`null` si elle n'existe plus). */
  sortants: readonly { lien: Lien; cible: ResumeModifiable | null }[]
  /** Liens déclarés par d'autres objets vers celui-ci (sens inverse, déduit de l'index). */
  entrants: readonly { source: ResumeModifiable; lien: LienEntrant['lien'] }[]
  /** Champs que **cet utilisateur** peut modifier **dans l'état actuel** de l'objet (vide : lecture seule). Le serveur revalide à l'écriture. */
  modifiable: readonly string[]
  /** Liens que **cet utilisateur** peut ajouter ou retirer **dans l'état actuel** (type de lien et types de cibles) ; vide : listes en lecture seule. */
  liensGerables: readonly LienGerable[]
  /** Statuts que **cet utilisateur** peut choisir d'un clic sur le statut (vide : pas de menu). Le serveur revalide la transition et la cohérence. */
  statutsAtteignables: readonly string[]
  /** Empreinte du contenu, à renvoyer à `ModifierObjet` pour détecter une modification concurrente. */
  empreinte: string
}

/**
 * Objet et voisins directs. Les sections affichées (quels liens, quel ordre, quels libellés) relèvent de la
 * configuration d'affichage, appliquée par le client : la requête rend tous les voisins.
 */
export const lireFiche =
  (deps: DepsRequete) =>
  async (entree: { id: ObjetId }): Promise<Result<Fiche, ErreurCommande>> => {
    const acces = autoriser(deps, 'lireFiche', entree.id)
    if (!acces.ok) return acces
    const objet = await deps.index.lire(entree.id)
    if (objet === undefined) return err({ code: 'objet_introuvable', id: entree.id })
    const sortants = []
    for (const lien of objet.liens) {
      const cible = await deps.index.lire(lien.cible)
      sortants.push({ lien, cible: cible === undefined ? null : avecStatutsAtteignables(resume(cible), acces.valeur) })
    }
    const entrants = []
    for (const e of await deps.index.liensEntrants(entree.id)) {
      const source = await deps.index.lire(e.source)
      if (source !== undefined) entrants.push({ source: avecStatutsAtteignables(resume(source), acces.valeur), lien: e.lien })
    }
    return ok({ objet, sortants, entrants, modifiable: champsModifiablesPour(objet, acces.valeur), liensGerables: liensGerablesPour(objet, acces.valeur), statutsAtteignables: statutsAtteignablesPour(objet, acces.valeur), empreinte: empreinteObjet(objet) })
  }
