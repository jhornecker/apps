import { calculerTransverse, err, ok, ScnId, trimestreDeDate, type AlerteTransverse, type Initiative, type InitiativeTransverse, type LotChiffre, type Placement, type Result, type VueTransverse, type Trimestre, DateIso } from '@cadre/domaine'
import { z } from 'zod'
import { validation, type ErreurCommande } from '../commandes/commun.ts'
import { exigerCapacite } from '../extensions.ts'
import { autoriser } from '../securite/autoriser.ts'
import { tous, type DepsRequete } from './commun.ts'
import { contexteCapacite } from './capacite-contexte.ts'
import type { DepsPortefeuilles } from './portefeuilles.ts'

export type VueTransverseScenario = VueTransverse & {
  readonly scenario: { readonly id: string; readonly titre: string; readonly portefeuille: string }
  readonly annee: number
  readonly trimestres: readonly Trimestre[]
  /** Titres des initiatives citées (alertes, contributions, insights) : jamais une requête par cellule. */
  readonly titres: Readonly<Record<string, string>>
  /** Surcharges déclarées, par initiative (justification comprise) : l'écran les montre et permet de les corriger. */
  readonly surcharges: readonly { readonly initiative: string; readonly equipe: string; readonly pourcentage: number | null; readonly jours: number | null; readonly justification: string }[]
  readonly alertes: readonly AlerteTransverse[]
}

/**
 * Entrées du calcul transverse : pour chaque initiative, sa complexité **validée**, ses surcharges, la période d'avant-projet (porte A franchie
 * ou prévue → porte B prévue) et ses lots chiffrés placés. Partagé par la lecture d'un scénario et par la bande de la roadmap (plusieurs portefeuilles).
 */
export const initiativesTransverses = (
  initiatives: readonly Initiative[], lots: readonly Pick<LotChiffre, 'cle' | 'chargeJh'>[], placements: Readonly<Record<string, Placement>>,
): InitiativeTransverse[] => {
  const charges = new Map(lots.map((l) => [l.cle, l]))
  return initiatives.map((i) => {
    const debut = trimestreDe(i.portes.a.franchieLe ?? i.portes.a.prevue)
    const fin = trimestreDe(i.portes.b.prevue)
    const cles = i.lots.length === 0 ? [i.id as string] : i.lots.map((l) => l.id as string)
    return {
      id: i.id, titre: i.titre, complexite: i.complexite, surcharges: i.chargeTransverse,
      avantProjet: debut !== null && fin !== null ? { debut, fin: fin < debut ? debut : fin } : null,
      lots: cles.flatMap((k) => {
        const l = charges.get(k)
        const placement = placements[k]
        return l?.chargeJh != null && placement !== undefined ? [{ chargeJh: l.chargeJh, placement }] : []
      }),
    }
  })
}

const Entree = z.strictObject({ scenario: ScnId, annee: z.number().int().min(2000).max(2100).optional() })

const trimestreDe = (d: string | null): Trimestre | null => {
  const lu = DateIso.safeParse(d)
  return lu.success ? trimestreDeDate(lu.data) : null
}

/**
 * Besoin des équipes transverses d'un scénario, par trimestre (F06, RG-TRV-03 et 04) : pourcentage de la charge ou forfait en jours réparti
 * uniformément sur sa période (avant-projet : de la porte A à la porte B ; construction : placement du scénario), selon la complexité
 * **validée** ; occupation vert, orange au-delà de 85 %, rouge au-delà de 100 % ; insights qui nomment trimestre et initiatives. Aucun
 * engagement minimum. Lecture seule, calcul du domaine ; **point d'accroche de la bande « Ressources transverses »** des vues capacitaires.
 */
export const lireTransverse =
  (deps: DepsPortefeuilles & DepsRequete) =>
  async (entree: { scenario: string; annee?: number | undefined }): Promise<Result<VueTransverseScenario, ErreurCommande>> => {
    const acces = autoriser(deps, 'lireTransverse', typeof entree.scenario === 'string' ? entree.scenario : undefined)
    if (!acces.ok) return acces
    const active = exigerCapacite(deps)
    if (!active.ok) return active
    const lu = Entree.safeParse(entree)
    if (!lu.success) return err(validation(lu.error.issues[0]?.path.join('.') ?? '', 'valeur_invalide'))
    const scenario = await deps.index.lire(lu.data.scenario)
    if (scenario?.type !== 'scenario') return err({ code: 'objet_introuvable', id: lu.data.scenario })
    const c = await contexteCapacite(deps, scenario, { annee: lu.data.annee })
    if (!c.ok) return c
    const initiatives = (await tous(deps.index, 'initiative')).filter((i) => i.portefeuille === scenario.portefeuille).toSorted((a, b) => (a.id < b.id ? -1 : 1))
    const entrees = initiativesTransverses(initiatives, c.valeur.lots, c.valeur.placements)
    const vue = calculerTransverse({ trimestres: c.valeur.trimestres, equipes: c.valeur.parametrage.equipesTransverses, initiatives: entrees })
    return ok({
      ...vue, scenario: { id: scenario.id, titre: scenario.titre, portefeuille: scenario.portefeuille }, annee: c.valeur.annee, trimestres: c.valeur.trimestres,
      titres: Object.fromEntries(initiatives.map((i) => [i.id, i.titre])),
      surcharges: initiatives.flatMap((i) => i.chargeTransverse.map((s) => ({ initiative: i.id as string, equipe: s.equipe, pourcentage: s.pourcentage, jours: s.jours, justification: s.justification }))),
    })
  }
