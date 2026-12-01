import { erreurRattachement, err, ok, typeDepuisId, type CapId, type Capacite, type Result } from '@cadre/domaine'
import { autoriser } from '../securite/autoriser.ts'
import { charger, enEcriture, enregistrer, validation, type DepsEcriture, type ErreurCommande } from './commun.ts'

export type EntreeRattacherCapacite = { id: CapId; parent: CapId }

/**
 * Rattache une **orpheline** active à un parent actif du niveau immédiatement supérieur (ADR projet `capacites-orphelines`).
 * Refus : capacité déjà rattachée (le déplacement libre reste interdit), parent de mauvais niveau, parent qui descend de la
 * capacité (cycle), parent non actif. Architecte seulement. Les enfants de l'orpheline restent attachés à elle.
 */
export const rattacherCapacite =
  (deps: DepsEcriture) =>
  async (entree: EntreeRattacherCapacite): Promise<Result<Capacite, ErreurCommande>> => {
    const acces = autoriser(deps, 'rattacherCapacite', entree.id)
    if (!acces.ok) return acces
    const auteur = acces.valeur.id
    return enEcriture(async () => {
      const lue = await charger(deps.depot, entree.id, 'capacite')
      if (!lue.ok) return lue
      if (lue.valeur.statut !== 'active') return err({ code: 'etat_incompatible', id: lue.valeur.id, statut: lue.valeur.statut })
      if (typeDepuisId(entree.parent) !== 'capacite') return err(validation('parent', 'parent_niveau'))
      const parent = await charger(deps.depot, entree.parent, 'capacite')
      if (!parent.ok) return parent
      // Tous les descendants de la capacité (ses enfants restent attachés à elle) : un parent parmi eux ferait un cycle.
      const toutes = (await deps.depot.lister('capacite')).filter((o): o is Capacite => o.type === 'capacite')
      const descendants = new Set<string>()
      let courants = [lue.valeur.id as string]
      while (courants.length > 0) {
        const suivants = toutes.filter((c) => c.parent !== null && courants.includes(c.parent) && !descendants.has(c.id)).map((c) => c.id as string)
        for (const s of suivants) descendants.add(s)
        courants = suivants
      }
      const erreur = erreurRattachement(lue.valeur, parent.valeur, descendants)
      if (erreur !== null) return err(erreur)
      const ecrit = await enregistrer(deps, { ...lue.valeur, parent: parent.valeur.id }, auteur)
      return ecrit.ok ? ok(ecrit.valeur as Capacite) : ecrit
    })
  }
