import { effetPriorise, ok, type Decision, type Initiative, type Objet, type Result } from '@cadre/domaine'
import { charger, preparer, type DepsEcriture, type ErreurCommande } from './commun.ts'

/**
 * Effet de l'acceptation d'une décision de **priorisation** (RG-PRI-01) : chaque initiative visée par un lien `priorise` reçoit la priorité et
 * le rang décidés (le rang est nul hors P1). Lecture et validation de **toutes** les initiatives avant la première écriture (l'appelant écrit
 * ensuite). Une cible disparue, devenue finale, ou rattachée depuis à un autre portefeuille est ignorée : rien ne bloque la décision, l'alerte
 * `priorisation_sans_effet` le dit à la lecture. Les P1 que la décision ne cite pas gardent leur rang.
 */
export const effetPriorisation = async (deps: DepsEcriture, decision: Decision, auteur: string): Promise<Result<readonly Objet[], ErreurCommande>> => {
  if (decision.typeDecision !== 'priorisation') return ok([])
  const preparees: Objet[] = []
  for (const l of decision.liens) {
    if (l.type !== 'priorise') continue
    const lue = await charger(deps.depot, l.cible, 'initiative')
    if (!lue.ok) continue
    const ini: Initiative = lue.valeur
    if (ini.statut === 'cloturee' || ini.statut === 'abandonnee') continue
    if (decision.portefeuille !== null && ini.portefeuille !== decision.portefeuille) continue
    const effet = effetPriorise(l)
    if (ini.priorite === effet.priorite && ini.rang === effet.rang) continue
    const p = await preparer(deps, { ...ini, ...effet }, auteur)
    if (!p.ok) return p
    preparees.push(p.valeur)
  }
  return ok(preparees)
}
