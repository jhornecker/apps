import { err, ok, type CapId, type Capacite, type Result } from '@cadre/domaine'
import { autoriser } from '../securite/autoriser.ts'
import { charger, enEcriture, enregistrer, type DepsEcriture, type ErreurCommande } from './commun.ts'

export type EntreeSupprimerCapacite = { id: CapId }
export type SortieSupprimerCapacite = { id: CapId; /** Enfants directs devenus orphelins, par ID croissant. */ enfantsDetaches: readonly CapId[] }

/**
 * Supprime une capacité, **sans cascade** (ADR projet `capacites-orphelines`) : chaque enfant direct perd son `parent` et
 * devient orphelin ; il garde niveau, enfants, liens et statut. Architecte seulement.
 *
 * Refus `capacite_referencee` (avec la liste des sources) tant qu'un lien entrant pointe vers la capacité : on ne laisse
 * jamais de lien vers un objet absent ; l'utilisateur retire d'abord ces liens.
 *
 * Ordre et reprise, sous le verrou d'écriture unique : (1) détacher les enfants un par un (écriture puis index), (2) supprimer
 * la capacité du dépôt (sa dernière version part dans `_historique/`), (3) la retirer de l'index. La capacité n'est supprimée
 * qu'une fois tous ses enfants détachés : une panne ou une erreur entre deux écritures ne laisse jamais d'enfant pointant
 * vers un parent supprimé (seulement des orphelins de plus, état valide) ; rejouer la commande termine le travail.
 */
export const supprimerCapacite =
  (deps: DepsEcriture) =>
  async (entree: EntreeSupprimerCapacite): Promise<Result<SortieSupprimerCapacite, ErreurCommande>> => {
    const acces = autoriser(deps, 'supprimerCapacite', entree.id)
    if (!acces.ok) return acces
    const auteur = acces.valeur.id
    return enEcriture(async () => {
      const lue = await charger(deps.depot, entree.id, 'capacite')
      if (!lue.ok) return lue
      const entrants = await deps.index.liensEntrants(lue.valeur.id)
      if (entrants.length > 0) {
        const references = entrants
          .map((e) => ({ id: e.source as string, type: e.sourceType, lien: e.lien.type as string }))
          .sort((a, b) => a.id.localeCompare(b.id) || a.lien.localeCompare(b.lien))
        return err({ code: 'capacite_referencee', id: lue.valeur.id, references })
      }
      const enfants = (await deps.depot.lister('capacite'))
        .filter((o): o is Capacite => o.type === 'capacite' && o.parent === lue.valeur.id)
        .sort((a, b) => a.id.localeCompare(b.id))
      for (const enfant of enfants) {
        const ecrit = await enregistrer(deps, { ...enfant, parent: null }, auteur)
        if (!ecrit.ok) return ecrit
      }
      const supprime = await deps.depot.supprimer(lue.valeur.id, auteur)
      if (!supprime.ok) return supprime
      await deps.index.retirer(lue.valeur.id)
      return ok({ id: lue.valeur.id, enfantsDetaches: enfants.map((e) => e.id) })
    })
  }
