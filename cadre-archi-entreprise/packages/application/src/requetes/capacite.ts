import {
  cafSquadJh, coutDevTrimestre, coutMoyenJourSquad, effectifEtendu, effectifNominal, err, ok, parametresDuGabarit, ScnId,
  type EquipeTransverse, type GabaritSquad, type ParametresCaf, type Result, type Scenario, type StatutScenario, type VueCapacite,
} from '@cadre/domaine'
import { z } from 'zod'
import { roleSurObjet } from '../commandes/modifier-objet.ts'
import { validation, type ErreurCommande } from '../commandes/commun.ts'
import { budgetActif, exigerCapacite } from '../extensions.ts'
import { autoriser } from '../securite/autoriser.ts'
import { tous, type DepsRequete } from './commun.ts'
import { contexteCapacite, SchemaHypotheses } from './capacite-contexte.ts'
import type { DepsPortefeuilles } from './portefeuilles.ts'
import { PARAMETRAGE_PORTEFEUILLES_PAR_DEFAUT } from '@cadre/domaine'

export type DepsCapacite = DepsPortefeuilles & DepsRequete

// --- Paramétrage (F01) ---

export type GabaritVue = GabaritSquad & {
  readonly effectifNominal: number
  readonly effectifEtendu: number
  /** CAF d'une squad par trimestre en jours-homme (spec : 5 personnes → 220, 7 → ≈ 310). */
  readonly cafNominalJh: number
  readonly cafEtendueJh: number
  /** Paramètres effectifs du gabarit (globaux surchargés). */
  readonly parametresEffectifs: ParametresCaf
}
export type PortefeuilleCapacite = {
  readonly code: string
  readonly libelle: string
  readonly enveloppeSquads: number | null
  readonly accompagnementPct: number | null
  readonly gabarits: readonly GabaritVue[]
}
export type ParametresCapacite = {
  readonly parametres: ParametresCaf
  readonly portefeuilles: readonly PortefeuilleCapacite[]
  readonly equipesTransverses: readonly EquipeTransverse[]
  /** Erreur du fichier de paramétrage (le dernier valide reste en vigueur) ; `null` : aucun problème. */
  readonly erreur: string | null
}

/** Gabarits de squad, paramètres de dimensionnement et équipes transverses, tels que paramétrés (extension Capacité active). */
export const lireParametresCapacite =
  (deps: DepsCapacite) =>
  async (): Promise<Result<ParametresCapacite, ErreurCommande>> => {
    const acces = autoriser(deps, 'lireParametresCapacite')
    if (!acces.ok) return acces
    const active = exigerCapacite(deps)
    if (!active.ok) return active
    const etat = await (deps.portefeuilles?.lire() ?? Promise.resolve({ parametrage: PARAMETRAGE_PORTEFEUILLES_PAR_DEFAUT, erreur: null }))
    const p = etat.parametrage
    return ok({
      parametres: p.parametresCaf,
      portefeuilles: p.portefeuilles.map((x) => ({
        code: x.code, libelle: x.libelle, enveloppeSquads: x.enveloppeSquads, accompagnementPct: x.accompagnementPct,
        gabarits: x.gabarits.map((g) => {
          const pe = parametresDuGabarit(p.parametresCaf, g)
          return { ...g, effectifNominal: effectifNominal(g, pe), effectifEtendu: effectifEtendu(g, pe), cafNominalJh: Math.round(cafSquadJh(effectifNominal(g, pe), pe)), cafEtendueJh: Math.round(cafSquadJh(effectifEtendu(g, pe), pe)), parametresEffectifs: pe }
        }),
      })),
      equipesTransverses: p.equipesTransverses,
      erreur: etat.erreur ?? null,
    })
  }

// --- Capacité d'un scénario (F02, F03) ---

export type SaisieLotCapacite = { readonly id: string; readonly titre: string; readonly statut: string; readonly taille: string | null; readonly chargeJh: number | null; readonly devParTrimestre: number | null; readonly confiance: string | null }
export type SaisieInitiativeCapacite = {
  readonly id: string
  readonly titre: string
  readonly statut: string
  readonly priorite: string
  readonly taille: string | null
  readonly chargeJh: number | null
  /** Développeurs par trimestre saisis (UX-E03-F06). */
  readonly devParTrimestre: number | null
  readonly confiance: string | null
  readonly accompagnementPct: number | null
  /** Cet utilisateur peut renseigner la taille, la charge et l'accompagnement (le serveur décide). */
  readonly modifiable: boolean
  readonly lots: readonly SaisieLotCapacite[]
}

export type CapaciteScenario = {
  readonly scenario: { readonly id: string; readonly titre: string; readonly statut: StatutScenario; readonly portefeuille: string }
  readonly portefeuille: { readonly code: string; readonly libelle: string | null }
  readonly annee: number
  readonly annees: readonly number[]
  readonly vue: VueCapacite
  /** Les lots chiffrés (ou non) du calcul : clé, charge, confiance, placement. */
  readonly lots: readonly {
    readonly cle: string
    readonly initiative: string
    readonly titreInitiative: string
    readonly titreLot: string | null
    readonly statut: string
    readonly priorite: string
    readonly chargeJh: number | null
    readonly confiance: string | null
    readonly placement: { readonly debut: string; readonly duree: number } | null
  }[]
  /** Saisies brutes du référentiel (sans hypothèses) : tailles, charges, confiance, accompagnement. */
  readonly saisies: readonly SaisieInitiativeCapacite[]
  /** Des hypothèses du bac à sable sont appliquées : rien n'est écrit. */
  readonly hypothetique: boolean
  /** Coût d'un développeur pendant un trimestre (coefficient projet × jours productifs × coût journalier de squad) : aide de saisie ; `null` quand l'extension Budget est inactive (UX-E03-F06). */
  readonly coutDevTrimestre: number | null
}

const EntreeCapacite = z.strictObject({ scenario: ScnId, annee: z.number().int().min(2000).max(2100).optional(), hypotheses: SchemaHypotheses.optional() })
/** `hypotheses` : transitoires, validées par `SchemaHypotheses` dans le use case (entrée non fiable). */
export type EntreeLireCapacite = { scenario: string; annee?: number | undefined; hypotheses?: unknown }

/**
 * Capacité d'un scénario : besoin en dev par trimestre, capacité (nominale, étendue), verdict « ça rentre ? » avec ses propositions
 * nommées, confiance moyenne, besoin de recrutement et projection de coût. Tout est calculé par le code (`calculerCapacite`), rien n'est
 * écrit. `hypotheses` fait du scénario un **bac à sable** : modifications transitoires, recalcul en direct, référentiel intact.
 *
 * C'est la lecture réutilisable des vues capacitaires de la planification et de la roadmap (reportées).
 */
export const lireCapacite =
  (deps: DepsCapacite) =>
  async (entree: EntreeLireCapacite): Promise<Result<CapaciteScenario, ErreurCommande>> => {
    const acces = autoriser(deps, 'lireCapacite', typeof entree.scenario === 'string' ? entree.scenario : undefined)
    if (!acces.ok) return acces
    const active = exigerCapacite(deps)
    if (!active.ok) return active
    const lu = EntreeCapacite.safeParse(entree)
    if (!lu.success) return err(validation(lu.error.issues[0]?.path.join('.') ?? '', 'valeur_invalide'))
    const scenario = await deps.index.lire(lu.data.scenario)
    if (scenario?.type !== 'scenario') return err({ code: 'objet_introuvable', id: lu.data.scenario })
    const contexte = await contexteCapacite(deps, scenario, { annee: lu.data.annee, hypotheses: lu.data.hypotheses })
    if (!contexte.ok) return contexte
    const c = contexte.valeur
    const initiatives = (await tous(deps.index, 'initiative')).filter((i) => i.portefeuille === scenario.portefeuille).toSorted((a, b) => (a.id < b.id ? -1 : 1))
    return ok({
      scenario: { id: scenario.id, titre: scenario.titre, statut: scenario.statut, portefeuille: scenario.portefeuille },
      portefeuille: { code: scenario.portefeuille, libelle: c.portefeuille?.libelle ?? null },
      annee: c.annee, annees: c.annees, vue: c.vue,
      lots: c.lots.map((l) => ({
        cle: l.cle, initiative: l.initiative, titreInitiative: l.titreInitiative, titreLot: l.titreLot, statut: l.statut, priorite: l.priorite, chargeJh: l.chargeJh, confiance: l.confiance,
        placement: c.placements[l.cle] ?? null,
      })),
      saisies: initiatives.map((i) => ({
        id: i.id, titre: i.titre, statut: i.statut, priorite: i.priorite, taille: i.taille, chargeJh: i.chargeJh, devParTrimestre: i.devParTrimestre, confiance: i.confiance, accompagnementPct: i.accompagnementPct,
        modifiable: roleSurObjet(i, acces.valeur) && i.statut !== 'cloturee' && i.statut !== 'abandonnee',
        lots: i.lots.map((l) => ({ id: l.id, titre: l.titre, statut: l.statut, taille: l.taille, chargeJh: l.chargeJh, devParTrimestre: l.devParTrimestre, confiance: l.confiance })),
      })),
      hypothetique: lu.data.hypotheses !== undefined && Object.keys(lu.data.hypotheses).length > 0,
      coutDevTrimestre: budgetActif(deps)
        ? coutDevTrimestre({ coefficientProjet: c.parametrage.budget.coefficientProjet, joursProductifsTrimestre: parametresDuGabarit(c.parametrage.parametresCaf, c.portefeuille?.gabarits[0] ?? null).joursProductifsTrimestre, coutJourSquad: coutMoyenJourSquad(c.portefeuille?.coutJourSquad, c.parametrage.budget.coutJourSquad) })
        : null,
    })
  }

// --- Comparaison de 2 ou 3 scénarios (F03) ---

export type LigneComparaison = {
  readonly scenario: string
  readonly titre: string
  readonly statut: StatutScenario
  readonly portefeuille: string
  readonly verdict: VueCapacite['verdict']
  /** Trimestres où ça ne rentre pas, et trimestres en extension. */
  readonly trimestresNeRentrentPas: number
  readonly trimestresEtendus: number
  readonly picBesoin: number
  readonly squadsProposees: number
  readonly recrutement: VueCapacite['recrutement']
  readonly coutTotal: number
  readonly confiance: VueCapacite['confiance']
  readonly propositions: readonly string[]
}

const EntreeComparaison = z.strictObject({ scenarios: z.array(ScnId).min(2).max(3), annee: z.number().int().min(2000).max(2100).optional() })

/** Compare côte à côte 2 ou 3 scénarios : verdict, pic de besoin, recrutement, coût, confiance. Rien n'est écrit. */
export const comparerCapacite =
  (deps: DepsCapacite) =>
  async (entree: { scenarios: readonly string[]; annee?: number | undefined }): Promise<Result<{ readonly annee: number; readonly lignes: readonly LigneComparaison[] }, ErreurCommande>> => {
    const acces = autoriser(deps, 'comparerCapacite')
    if (!acces.ok) return acces
    const active = exigerCapacite(deps)
    if (!active.ok) return active
    const lu = EntreeComparaison.safeParse(entree)
    if (!lu.success) return err(validation(lu.error.issues[0]?.path.join('.') ?? '', 'valeur_invalide'))
    const lignes: LigneComparaison[] = []
    let annee = lu.data.annee ?? 0
    for (const id of lu.data.scenarios) {
      const objet = await deps.index.lire(id)
      if (objet?.type !== 'scenario') return err({ code: 'objet_introuvable', id })
      const s: Scenario = objet
      const c = await contexteCapacite(deps, s, { annee: lu.data.annee ?? (annee === 0 ? undefined : annee) })
      if (!c.ok) return c
      if (annee === 0) annee = c.valeur.annee
      const v = c.valeur.vue
      lignes.push({
        scenario: s.id, titre: s.titre, statut: s.statut, portefeuille: s.portefeuille, verdict: v.verdict,
        trimestresNeRentrentPas: v.trimestres.filter((t) => t.etat === 'ne_rentre_pas').length, trimestresEtendus: v.trimestres.filter((t) => t.etat === 'etendu').length,
        picBesoin: Math.max(0, ...v.trimestres.map((t) => t.besoin)), squadsProposees: v.recrutement.totalSquads, recrutement: v.recrutement, coutTotal: v.cout.total.total, confiance: v.confiance,
        propositions: v.propositions.map((p) => p.type),
      })
    }
    return ok({ annee, lignes })
  }
