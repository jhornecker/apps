import { calculerConflitsDates, calculerOrdreConstruction, comparerIds, comparerNoeudsOrdre, indexDe, ok, type Initiative, type Placement, type Result, type Trimestre } from '@cadre/domaine'
import type { ErreurCommande } from '../commandes/commun.ts'
import { autoriser } from '../securite/autoriser.ts'
import { chargerAdherences } from './adherences.ts'
import type { InitiativeOrdonnee, OrdreConstruction } from './ordre-construction.ts'
import type { DepsPortefeuilles } from './portefeuilles.ts'

const FINAUX: ReadonlySet<string> = new Set(['cloturee', 'abandonnee'])
/** Qualifications qui regroupent : une adhérence proposée (non qualifiée) ou qualifiée « voisinage ». Conflit, doublon et dépendance ne regroupent pas. */
const QUALIFICATIONS_QUI_REGROUPENT: ReadonlySet<string | null> = new Set([null, 'voisinage'])

/** Premier démarrage des lots (non abandonnés) de l'initiative, ou de l'initiative elle-même sans lot ; `null` : non placée. */
const premierDemarrage = (i: Initiative, placements: Readonly<Record<string, Placement>>): Trimestre | null => {
  const unites = i.lots.length === 0 ? [i.id as string] : i.lots.filter((l) => l.statut !== 'abandonne').map((l) => l.id as string)
  const debuts = unites.flatMap((id) => {
    const p = placements[id]
    return p === undefined ? [] : [p.debut]
  })
  return debuts.sort((x, y) => indexDe(x) - indexDe(y))[0] ?? null
}

/**
 * Ordre de construction (`GET /adherences/ordre`, contrat `OrdreConstruction`) : initiatives actives (ni clôturées ni abandonnées) qui ont au moins
 * une dépendance bloquante ou une adhérence qui regroupe avec une autre initiative active. Seules les dépendances **bloquantes** donnent l'ordre
 * (une souhaitable, dont un écart assumé, n'en impose pas). Règles du calcul : `calculerOrdreConstruction` (domaine).
 */
export const lireOrdreConstruction =
  (deps: DepsPortefeuilles) =>
  async (): Promise<Result<OrdreConstruction, ErreurCommande>> => {
    const acces = autoriser(deps, 'lireOrdreConstruction')
    if (!acces.ok) return acces
    const donnees = await chargerAdherences(deps)
    if (!donnees.ok) return donnees
    const { initiatives, adherences, contexte, dependances } = donnees.valeur
    const actives = new Map(initiatives.filter((i) => !FINAUX.has(i.statut)).map((i) => [i.id as string, i]))

    const prerequis = dependances.resultat.dependances.flatMap((d) =>
      d.criticite === 'bloquante' && d.cibleInitiative !== null && d.cibleInitiative !== d.sourceInitiative && actives.has(d.sourceInitiative) && actives.has(d.cibleInitiative)
        ? [{ source: d.sourceInitiative as string, cible: d.cibleInitiative as string }]
        : [],
    )
    const paires = adherences.flatMap((r) =>
      QUALIFICATIONS_QUI_REGROUPENT.has(r.qualification) && actives.has(r.a) && actives.has(r.b) ? [{ a: r.a as string, b: r.b as string }] : [],
    )
    const presentes = new Set([...prerequis.flatMap((p) => [p.source, p.cible]), ...paires.flatMap((p) => [p.a, p.b])])
    const attend = new Map<string, Set<string>>()
    for (const p of prerequis) attend.set(p.source, (attend.get(p.source) ?? new Set()).add(p.cible))

    const noeuds: InitiativeOrdonnee[] = [...presentes].flatMap((id) => {
      const i = actives.get(id)
      return i === undefined ? [] : [{ id: i.id, titre: i.titre, priorite: i.priorite, demarrage: premierDemarrage(i, contexte.placements), attend: [...(attend.get(id) ?? [])].sort(comparerIds) as InitiativeOrdonnee['attend'] }]
    })
    const ordre = calculerOrdreConstruction(noeuds, prerequis, paires)
    const dansBoucle = new Set(ordre.bloques.flatMap((g) => g.map((i) => i.id as string)))
    const dates = calculerConflitsDates(noeuds, prerequis, dansBoucle)
    const sansLien: InitiativeOrdonnee[] = [...actives.values()]
      .filter((i) => !presentes.has(i.id as string))
      .map((i) => ({ id: i.id, titre: i.titre, priorite: i.priorite, demarrage: premierDemarrage(i, contexte.placements), attend: [] }))
      .sort(comparerNoeudsOrdre)
    return ok({
      niveaux: ordre.niveaux.map((n) => ({
        rang: n.rang,
        elements: n.groupes.map((g) => (g.length === 1 ? { type: 'initiative' as const, initiative: g[0] as InitiativeOrdonnee } : { type: 'ensemble' as const, motif: 'adherence' as const, initiatives: [...g] })),
      })),
      bloques: ordre.bloques.map((g) => ({ motif: 'cycle_dependances' as const, initiatives: [...g] })),
      conflits: dates.conflits.map((c) => ({ amont: c.amont as InitiativeOrdonnee['id'], aval: c.aval as InitiativeOrdonnee['id'], ecart: c.ecart })),
      liensTenus: dates.liensTenus,
      pointBloquant: dates.pointBloquant === null ? null : { initiative: dates.pointBloquant.initiative as InitiativeOrdonnee['id'], touchees: dates.pointBloquant.touchees },
      sansLien,
    })
  }
