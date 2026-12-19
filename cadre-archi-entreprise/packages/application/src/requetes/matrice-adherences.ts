import {
  conflitDePriorite, conflitOuvert, conflitsDePriorite, err, filtreObligatoire, indexDe, ok, ordreMatrice, plusAdherentes, scoreAdherenceEleve, scoresCumules, SEUIL_FILTRE_OBLIGATOIRE, CodeParametre, Priorite, StatutInitiative,
  type ConflitPriorite, type ParLots, type Periode, type PrioriteAdherence, type Result, type StatutLot,
} from '@cadre/domaine'
import { z } from 'zod'
import { validation, type ErreurCommande } from '../commandes/commun.ts'
import { autoriser } from '../securite/autoriser.ts'
import { tous } from './commun.ts'
import type { DepsPortefeuilles } from './portefeuilles.ts'
import type { Assistant } from '../ports/assistant.ts'
import { chargerAdherences, vueAdherence, type AdherenceVue } from './adherences.ts'

export type InitiativeMatrice = {
  readonly id: string
  readonly titre: string
  readonly statut: string
  readonly portefeuille: string | null
  readonly origine: string | null
  /** Priorité : l'ordre de la matrice, puis la pastille de la ligne (le rang est retiré par UX-E12-L4). */
  readonly priorite: Priorite
  /** Du début le plus tôt à la fin la plus tardive de ses lots placés dans la composition affichée ; `null` : non placée. */
  readonly periode: Periode | null
  /** Score cumulé de ses adhérences non qualifiées. */
  readonly scoreCumule: number
  readonly lots: readonly { readonly id: string; readonly titre: string; readonly statut: StatutLot }[]
}

export type AdherenceMatrice = Omit<AdherenceVue, 'parLots'> & {
  /** Score au-dessus du seuil « élevé » (facteur du domaine × seuil de proposition) : puce foncée ; pâle sinon. */
  readonly eleve: boolean
  /** Paires de lots du score, chacune avec son intensité. */
  readonly parLots: readonly (ParLots & { readonly eleve: boolean })[]
  /** Conflit dont la décision d'arbitrage n'est pas tranchée (point rouge). */
  readonly conflitOuvert: boolean
  /** Statut de la décision d'arbitrage liée, si le lien en porte une. */
  readonly statutDecision: string | null
}

export type DependanceMatrice = {
  readonly source: string
  readonly sourceInitiative: string
  readonly cible: string
  readonly cibleResolue: string | null
  readonly cibleInitiative: string
  readonly criticite: 'bloquante' | 'souhaitable'
  readonly nature: string
  readonly etat: string
  /** Fond rouge pâle : la dépendance n'est pas tenue dans les périodes actuelles (non tenue ou en retard). */
  readonly nonTenue: boolean
  /** Dépendance obligatoire dont le prérequis est moins prioritaire que le projet (calculé, jamais stocké). */
  readonly conflitPriorite: boolean
  /** Textes de la dépendance, renvoyés tels quels quand le front en change le type (redéclarer remplace tout). */
  readonly justification: string | null
  readonly livrableAttendu: string | null
  readonly aConfirmer: boolean
}

export type Bandeau = {
  readonly nonQualifiees: number
  readonly dependancesNonTenues: number
  readonly conflitsOuverts: number
  readonly plusAdherentes: readonly { readonly id: string; readonly titre: string; readonly score: number }[]
}

export type MatriceAdherences = {
  readonly seuil: number
  /** Nombre d'initiatives avant filtre. */
  readonly total: number
  /** Au-delà de 150 initiatives sans filtre de portefeuille : aucune matrice, le filtre est obligatoire. */
  readonly filtreObligatoire: boolean
  /** Assistant configuré et actif : sans lui, le bloc « Assistant » de la popup est absent (mode dégradé, UX-E05-F03). */
  readonly assistantActif: boolean
  readonly limite: number
  readonly portefeuilles: readonly string[]
  readonly origines: readonly string[]
  readonly initiatives: readonly InitiativeMatrice[]
  readonly adherences: readonly AdherenceMatrice[]
  readonly dependances: readonly DependanceMatrice[]
  /** Un conflit de priorité par couple (projet, prérequis obligatoire) ; sert le bloc « conflits » et son compteur. */
  readonly conflitsPriorite: readonly ConflitPriorite[]
  /** Arbitrages non tranchés (brouillon ou soumis) qui concernent des initiatives affichées : la décision à rendre, nommée à l'écran. */
  readonly arbitragesOuverts: readonly { readonly decision: string; readonly initiatives: readonly string[] }[]
  readonly bandeau: Bandeau
}

/**
 * Portée de la matrice : `toutes` rend tout (défaut de l'API) ; `adherentes` ne garde que les initiatives qui ont au moins une adhérence ou une
 * dépendance déclarée ; `non_qualifiees` celles qui ont une adhérence à traiter ou à requalifier ; `en_difficulte` celles qui ont une dépendance non
 * tenue, un conflit de priorité ou un conflit d'arbitrage ouvert. La matrice reste carrée : une initiative écartée disparaît des lignes et des colonnes.
 */
export const PORTEES_MATRICE_ADHERENCES = ['toutes', 'adherentes', 'non_qualifiees', 'en_difficulte'] as const
export type PorteeMatriceAdherences = (typeof PORTEES_MATRICE_ADHERENCES)[number]

const Entree = z.strictObject({
  portee: z.enum(PORTEES_MATRICE_ADHERENCES).optional(),
  portefeuilles: z.array(CodeParametre).max(100).optional(),
  origines: z.array(CodeParametre).max(100).optional(),
  statuts: z.array(StatutInitiative).max(10).optional(),
  /** Priorités retenues (L4-E05) ; `['p1']` : la réduction aux P1 que la matrice propose au-delà de la volumétrie. */
  priorites: z.array(Priorite).max(3).optional(),
})
export type EntreeMatriceAdherences = z.input<typeof Entree>

const VIDE: Bandeau = { nonQualifiees: 0, dependancesNonTenues: 0, conflitsOuverts: 0, plusAdherentes: [] }

/** Initiatives qui restent dans la matrice selon la portée (toutes les retenues pour `toutes`). */
const garderSelonPortee = (
  portee: PorteeMatriceAdherences, retenues: ReadonlySet<string>, vues: readonly AdherenceMatrice[], dependances: readonly DependanceMatrice[], conflits: readonly ConflitPriorite[], arbitragesOuverts: readonly { readonly initiatives: readonly string[] }[],
): ReadonlySet<string> => {
  if (portee === 'toutes') return retenues
  const gardees = new Set<string>()
  const ajouter = (...ids: string[]): void => ids.forEach((id) => gardees.add(id))
  if (portee === 'adherentes') {
    vues.forEach((r) => ajouter(r.a, r.b))
    dependances.forEach((d) => ajouter(d.sourceInitiative, d.cibleInitiative))
  } else if (portee === 'non_qualifiees') {
    vues.filter((r) => r.etat !== 'qualifiee').forEach((r) => ajouter(r.a, r.b))
  } else {
    vues.filter((r) => r.conflitOuvert).forEach((r) => ajouter(r.a, r.b))
    dependances.filter((d) => d.nonTenue).forEach((d) => ajouter(d.sourceInitiative, d.cibleInitiative))
    conflits.forEach((c) => ajouter(c.source, c.cible))
    arbitragesOuverts.forEach((a) => ajouter(...a.initiatives))
  }
  return gardees
}

/**
 * Matrice des adhérences (L4-E03-F03) : initiatives groupées par portefeuille, adhérences proposées et qualifiées, dépendances déclarées
 * et leur tenue, bandeau de lecture. **Tout est calculé par le code** ; les filtres de portefeuille, d'origine et de statut s'appliquent
 * ici (la matrice reste carrée : une initiative filtrée disparaît des lignes et des colonnes). Au-delà de 150 initiatives sans filtre
 * de portefeuille, `filtreObligatoire` est vrai et rien n'est rendu. Le seuil de score, la période et « non qualifiées seulement »
 * sont des filtres d'affichage du front.
 */
export const lireMatriceAdherences =
  (deps: DepsPortefeuilles & { assistant?: Assistant | undefined }) =>
  async (entree: EntreeMatriceAdherences = {}): Promise<Result<MatriceAdherences, ErreurCommande>> => {
    const acces = autoriser(deps, 'lireMatriceAdherences')
    if (!acces.ok) return acces
    const lu = Entree.safeParse(entree)
    if (!lu.success) return err(validation(lu.error.issues[0]?.path.join('.') ?? '', 'valeur_invalide'))
    const donnees = await chargerAdherences(deps)
    if (!donnees.ok) return donnees
    const { initiatives, adherences, parametrage, contexte, dependances } = donnees.valeur
    const filtres = lu.data
    const portefeuilles = [...new Set(initiatives.flatMap((i) => (i.portefeuille === null ? [] : [i.portefeuille])))].sort((x, y) => Number(x > y) - Number(x < y))
    const origines = [...new Set(initiatives.flatMap((i) => (i.origine === null ? [] : [i.origine])))].sort((x, y) => Number(x > y) - Number(x < y))
    const base = { seuil: parametrage.seuil, assistantActif: deps.assistant?.actif === true, total: initiatives.length, limite: SEUIL_FILTRE_OBLIGATOIRE, portefeuilles, origines }
    if (filtreObligatoire(initiatives.length, filtres.portefeuilles ?? [])) {
      return ok({ ...base, filtreObligatoire: true, initiatives: [], adherences: [], dependances: [], conflitsPriorite: [], arbitragesOuverts: [], bandeau: VIDE })
    }

    const retenues = initiatives.filter(
      (i) =>
        (filtres.portefeuilles === undefined || filtres.portefeuilles.length === 0 || (i.portefeuille !== null && filtres.portefeuilles.includes(i.portefeuille))) &&
        (filtres.origines === undefined || filtres.origines.length === 0 || (i.origine !== null && filtres.origines.includes(i.origine))) &&
        (filtres.statuts === undefined || filtres.statuts.length === 0 || filtres.statuts.includes(i.statut)) &&
        (filtres.priorites === undefined || filtres.priorites.length === 0 || filtres.priorites.includes(i.priorite)),
    )
    const ids = new Set(retenues.map((i) => i.id as string))
    const affichees = adherences.filter((r) => ids.has(r.a) && ids.has(r.b))
    const toutesDecisions = await tous(deps.index, 'decision')
    const decisions = new Map(toutesDecisions.map((d) => [d.id as string, d.statut]))
    const vues: AdherenceMatrice[] = affichees.map((r) => {
      const v = vueAdherence(r, initiatives)
      const statutDecision = v.qualifiee?.decision == null ? null : (decisions.get(v.qualifiee.decision) ?? null)
      return {
        ...v, statutDecision, conflitOuvert: conflitOuvert(r.qualification, statutDecision),
        eleve: scoreAdherenceEleve(v.score, parametrage.seuil), parLots: v.parLots.map((p) => ({ ...p, eleve: scoreAdherenceEleve(p.score, parametrage.seuil) })),
      }
    })

    // Arbitrage non tranché (brouillon ou soumis) : les initiatives qu'il concerne sont « en difficulté », même sans adhérence qualifiée en conflit (dépendance non tenue, par exemple).
    const dejaCompte = new Set(vues.flatMap((r) => (r.conflitOuvert && r.qualifiee?.decision != null ? [r.qualifiee.decision as string] : [])))
    const arbitragesOuverts = toutesDecisions
      .filter((d) => d.typeDecision === 'arbitrage' && (d.statut === 'brouillon' || d.statut === 'soumise') && !dejaCompte.has(d.id as string))
      .map((d) => ({ decision: d.id as string, initiatives: d.liens.flatMap((l) => (l.type === 'decide_pour' && ids.has(l.cible) ? [l.cible as string] : [])) }))
      .filter((a) => a.initiatives.length > 0)

    const cumules = scoresCumules(affichees)
    const lignes: InitiativeMatrice[] = ordreMatrice(retenues).map((i) => {
      const periodes = (i.lots.length === 0 ? [i.id as string] : i.lots.filter((l) => l.statut !== 'abandonne').map((l) => l.id as string)).flatMap((id) => {
        const p = contexte.placements[id]
        return p === undefined ? [] : [p]
      })
      const debut = periodes.map((p) => p.debut).sort((x, y) => indexDe(x) - indexDe(y))[0]
      const fins = periodes.map((p) => indexDe(p.debut) + p.duree - 1).sort((x, y) => y - x)[0]
      return {
        id: i.id, titre: i.titre, statut: i.statut, portefeuille: i.portefeuille, origine: i.origine, priorite: i.priorite,
        periode: debut === undefined || fins === undefined ? null : { debut, fin: `${String(Math.floor(fins / 4))}-T${String((fins % 4) + 1)}` },
        scoreCumule: cumules.get(i.id) ?? 0, lots: i.lots.map((l) => ({ id: l.id, titre: l.titre, statut: l.statut })),
      }
    })

    const priorites = new Map<string, PrioriteAdherence>(retenues.map((i) => [i.id as string, i.priorite]))
    const dependancesAffichees: DependanceMatrice[] = dependances.resultat.dependances.flatMap((d) =>
      d.cibleInitiative !== null && d.cibleInitiative !== d.sourceInitiative && ids.has(d.sourceInitiative) && ids.has(d.cibleInitiative)
        ? [{
            source: d.source, sourceInitiative: d.sourceInitiative, cible: d.cible, cibleResolue: d.cibleResolue, cibleInitiative: d.cibleInitiative, criticite: d.criticite, nature: d.nature,
            etat: d.etat, nonTenue: d.alerte !== null, justification: d.justification, livrableAttendu: d.livrableAttendu, aConfirmer: d.aConfirmer,
            conflitPriorite: d.criticite === 'bloquante' && conflitDePriorite(priorites, d.sourceInitiative, d.cibleInitiative),
          }]
        : [],
    )
    const titres = new Map(retenues.map((i) => [i.id as string, i.titre]))
    const conflits = conflitsDePriorite(retenues.map((i) => ({ id: i.id, priorite: i.priorite })), dependancesAffichees)
    const portee = filtres.portee ?? 'toutes'
    const gardees = garderSelonPortee(portee, ids, vues, dependancesAffichees, conflits, arbitragesOuverts)
    // « Non qualifiées » ne dessine que les adhérences à traiter, sans flèche de dépendance : les qualifiées entre deux initiatives gardées ne sont pas servies.
    const nonQualifiees = portee === 'non_qualifiees'
    return ok({
      ...base, filtreObligatoire: false, initiatives: lignes.filter((l) => gardees.has(l.id)),
      adherences: vues.filter((r) => gardees.has(r.a) && gardees.has(r.b) && (!nonQualifiees || r.etat !== 'qualifiee')),
      dependances: nonQualifiees ? [] : dependancesAffichees.filter((d) => gardees.has(d.sourceInitiative) && gardees.has(d.cibleInitiative)),
      conflitsPriorite: conflits.filter((c) => gardees.has(c.source) && gardees.has(c.cible)),
      arbitragesOuverts: arbitragesOuverts.filter((a) => a.initiatives.some((i) => gardees.has(i))),
      // Le bandeau dit toute la situation des initiatives retenues, quelle que soit la portée affichée.
      bandeau: {
        nonQualifiees: vues.filter((r) => r.etat !== 'qualifiee').length,
        dependancesNonTenues: dependancesAffichees.filter((d) => d.nonTenue).length,
        conflitsOuverts: vues.filter((r) => r.conflitOuvert).length + arbitragesOuverts.length,
        plusAdherentes: plusAdherentes(cumules, 5).map((p) => ({ ...p, titre: titres.get(p.id) ?? p.id })),
      },
    })
  }
