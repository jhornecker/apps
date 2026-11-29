import { ok, typeDepuisId, type AdrId, type IniId, type Result } from '@cadre/domaine'
import type { ErreurCommande } from '../commandes/commun.ts'
import { dateProposition } from '../historique/proposition.ts'
import { autoriser } from '../securite/autoriser.ts'
import { joursEntre, tous, type DepsRequete } from './commun.ts'

export type AdrAttente = {
  adr: AdrId
  titre: string
  attenteJours: number
  initiative: IniId | null
  bloquant: boolean
  requisAvant: string | null
}

export type GroupeAdrEnAttente = {
  /** ID de l'enjeu ou de la revue ; `null` : ADR sans enjeu (ou sans revue). */
  cle: string | null
  adrs: readonly AdrAttente[]
}

/**
 * ADR proposés (en attente de décision), du plus ancien au plus récent, groupés par enjeu (via initiative et gaps visés)
 * ou par revue (échéance `requis_avant`, sinon revue où l'ADR est inscrit). Un ADR de plusieurs enjeux figure dans chacun.
 */
export const adrEnAttente =
  (deps: DepsRequete) =>
  async (entree: { groupe: 'enjeu' | 'revue' }): Promise<Result<readonly GroupeAdrEnAttente[], ErreurCommande>> => {
    const acces = autoriser(deps, 'adrEnAttente')
    if (!acces.ok) return acces
    const jour = deps.horloge.aujourdhui()
    const [adrs, initiatives, gaps, revues] = await Promise.all([tous(deps.index, 'adr'), tous(deps.index, 'initiative'), tous(deps.index, 'gap'), tous(deps.index, 'revue')])
    const revueClose = new Set(revues.filter((r) => r.statut === 'close').map((r) => r.id as string))
    const enjeuxDeGap = new Map(gaps.map((g) => [g.id as string, g.liens.filter((l) => l.type === 'sert').map((l) => l.cible as string)]))
    const enjeuxDeIni = new Map(
      initiatives.map((i) => [i.id as string, [...new Set(i.liens.flatMap((l) => (l.type === 'vise' ? (enjeuxDeGap.get(l.cible) ?? []) : [])))]]),
    )

    const groupes = new Map<string | null, AdrAttente[]>()
    for (const adr of adrs.filter((a) => a.statut === 'propose')) {
      const decide = adr.liens.find((l) => l.type === 'decide_pour')
      const ligne: AdrAttente = {
        adr: adr.id,
        titre: adr.titre,
        attenteJours: joursEntre(await dateProposition(deps.depot, adr), jour),
        initiative: decide?.type === 'decide_pour' ? (decide.cible as IniId) : null,
        bloquant: decide?.type === 'decide_pour' ? decide.bloquant : false,
        requisAvant: decide?.type === 'decide_pour' ? decide.requisAvant : null,
      }
      let cles: (string | null)[]
      if (entree.groupe === 'enjeu') {
        const enjeux = ligne.initiative === null ? [] : (enjeuxDeIni.get(ligne.initiative) ?? [])
        cles = enjeux.length > 0 ? enjeux : [null]
      } else {
        const inscrites = adr.liens.filter((l) => l.type === 'inscrit_a').map((l) => l.cible as string)
        // Échéance de revue, sinon la dernière revue où l'ADR est inscrit et qui n'est pas close (un ADR reporté repart à la suivante).
        const revue =
          ligne.requisAvant !== null && typeDepuisId(ligne.requisAvant) === 'revue'
            ? ligne.requisAvant
            : (inscrites.filter((r) => !revueClose.has(r)).at(-1) ?? null)
        cles = [revue]
      }
      for (const cle of cles) groupes.set(cle, [...(groupes.get(cle) ?? []), ligne])
    }
    return ok(
      [...groupes.entries()]
        .sort(([a], [b]) => (a === null ? 1 : b === null ? -1 : a.localeCompare(b)))
        .map(([cle, liste]) => ({ cle, adrs: [...liste].sort((x, y) => y.attenteJours - x.attenteJours || x.adr.localeCompare(y.adr)) })),
    )
  }
