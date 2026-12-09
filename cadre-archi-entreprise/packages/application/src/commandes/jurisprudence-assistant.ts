import { err, ok, type ComparablesProposes, type IniId, type Initiative, type Decision, type Result } from '@cadre/domaine'
import { candidats, donneesJurisprudence, SortieJurisprudence, verifierSortieJurisprudence } from '../jurisprudence/calcul.ts'
import { tous } from '../requetes/commun.ts'
import { ncsPourJurisprudence } from '../requetes/jurisprudence.ts'
import { autoriser } from '../securite/autoriser.ts'
import { actif, appeler, enErreurCommande, ouvreDegrade, type DepsAssistant } from './appel-assistant.ts'
import { charger, type ErreurCommande } from './commun.ts'

/**
 * Propose, parmi des candidats choisis par le code, les décisions les plus comparables à une initiative, avec un motif.
 * Suggestion affichée, jamais écrite : aucun objet n'est modifié. Les titres et extraits d'ADR sont passés en données
 * délimitées ; la sortie est validée par schéma puis par le code (candidats, doublons) et rejetée entière au moindre écart.
 * Sans assistant utilisable : mode dégradé.
 */
export const proposerDecisionsComparables =
  (deps: DepsAssistant) =>
  async (entree: { initiative: IniId }): Promise<Result<ComparablesProposes, ErreurCommande>> => {
    const acces = autoriser(deps, 'proposerDecisionsComparables', entree.initiative)
    if (!acces.ok) return acces
    const initiative = await charger(deps.depot, entree.initiative, 'initiative')
    if (!initiative.ok) return initiative
    const degrade: ComparablesProposes = { degrade: true, propositions: [] }
    if (!actif(deps)) return ok(degrade)

    const [adrs, initiatives, regles, ncs] = await Promise.all([tous(deps.index, 'decision'), tous(deps.index, 'initiative'), tous(deps.index, 'regle'), ncsPourJurisprudence(deps)])
    const parIni = new Map<string, Initiative>(initiatives.map((i) => [i.id as string, i]))
    const liste = candidats(initiative.valeur, adrs, parIni, ncs)
    if (liste.length === 0) return ok({ degrade: false, propositions: [] })
    const donnees = donneesJurisprudence(
      initiative.valeur, new Map(regles.map((r) => [r.id as string, r.titre])), liste, new Map(adrs.map((a: Decision) => [a.id as string, a])),
    )
    const r = await appeler(deps, acces.valeur.id, { usage: 'jurisprudence', objet: entree.initiative, donnees }, SortieJurisprudence)
    if (!r.ok) return ouvreDegrade(r.erreur) ? ok(degrade) : err(enErreurCommande(r.erreur))
    const verifiee = verifierSortieJurisprudence(r.valeur.sortie, liste)
    if (!verifiee.ok) return verifiee
    return ok({
      degrade: false,
      propositions: verifiee.valeur.map(({ comparable: c, motif }) => ({ adr: c.adr, titre: c.titre, statut: c.statut, dateDecision: c.dateDecision, motif })),
    })
  }
