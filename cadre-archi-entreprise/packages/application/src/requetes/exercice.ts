import {
  capacitesDesEquipes, consommationEnveloppe, ok, PARAMETRAGE_PORTEFEUILLES_PAR_DEFAUT, reliquatsEngages, runNouveauParPortefeuille, syntheseExercice,
  type ConsommationEnveloppe, type Exercice, type ExerciceId, type Instant, type RaisonFige, type TjmGlobal, type IniId, type MontantsInitiative, type NatureRun, type Result, type SyntheseExercice,
} from '@cadre/domaine'
import type { ErreurCommande } from '../commandes/commun.ts'
import { empreinteObjet } from '../commandes/empreinte.ts'
import { capaciteActive, exigerBudget } from '../extensions.ts'
import type { LecteurParametragePortefeuilles } from '../ports/parametrage-portefeuilles.ts'
import { autoriser } from '../securite/autoriser.ts'
import { PERMISSIONS } from '../securite/permissions.ts'
import { tousVisibles, type DepsRequete } from './commun.ts'
import { calculerLignes, lireExerciceIndex } from './budget-initiative.ts'
import { exerciceCalculDepuis } from './tjm-exercice.ts'

export type DepsExerciceRequete = DepsRequete & { portefeuilles?: LecteurParametragePortefeuilles | undefined }

export type ResumeExercice = { readonly id: ExerciceId; readonly titre: string; readonly annee: number; readonly debutMois: number; readonly statut: string }

/**
 * `peutCreer` : le rôle de l'utilisateur permet d'ouvrir un exercice (`creerExercice`, qui revalide) ; annoncé même sans aucun exercice.
 * `campagneParDefaut` : l'exercice qu'ouvre la page de la campagne sans exercice dans l'URL (le plus récent qui a une campagne en cours,
 * sinon le plus récent ouvert, sinon le plus récent ; nul sans exercice).
 */
export type ListeExercices = { readonly exercices: readonly ResumeExercice[]; readonly peutCreer: boolean; readonly campagneParDefaut: ExerciceId | null }

/**
 * L'exercice par défaut (le plus récent qui a une campagne en cours, sinon le plus récent ouvert, sinon le plus récent ; `undefined` sans exercice).
 * Règle partagée par `listerExercices` (`campagneParDefaut`) et la Roadmap (UX-E12-F03).
 */
export const exerciceParDefaut = (exercices: readonly Exercice[]): Exercice | undefined => {
  const tries = exercices.toSorted((a, b) => b.annee - a.annee)
  return tries.find((e) => e.statut === 'ouvert' && e.campagnes.some((c) => c.etat === 'en_cours')) ?? tries.find((e) => e.statut === 'ouvert') ?? tries[0]
}

/** Les exercices, du plus récent au plus ancien, et l'exercice par défaut de la page de la campagne (`campagneParDefaut`). */
export const listerExercices =
  (deps: DepsRequete) =>
  async (): Promise<Result<ListeExercices, ErreurCommande>> => {
    const acces = autoriser(deps, 'listerExercices')
    if (!acces.ok) return acces
    const active = exigerBudget(deps)
    if (!active.ok) return active
    const exercices = (await tousVisibles(deps, 'exercice')).toSorted((a, b) => b.annee - a.annee)
    const parDefaut = exerciceParDefaut(exercices)
    return ok({
      exercices: exercices.map((e) => ({ id: e.id, titre: e.titre, annee: e.annee, debutMois: e.debutMois, statut: e.statut })),
      peutCreer: acces.valeur.roles.some((role) => PERMISSIONS.creerExercice.includes(role)),
      campagneParDefaut: parDefaut?.id ?? null,
    })
  }

const r = Math.round
const arrondi = (n: number | null): number | null => (n === null ? null : r(n))

/** Euros arrondis à l'euro ; ETP retirés (capacité `null`) si l'extension Capacité est inactive. */
const sortieSynthese = (s: SyntheseExercice, avecEtp: boolean): SyntheseExercice => ({
  ...s,
  detail: {
    enveloppe: arrondi(s.detail.enveloppe), fraisStructure: r(s.detail.fraisStructure), runExistant: r(s.detail.runExistant),
    reliquatsEngages: r(s.detail.reliquatsEngages), disponible: arrondi(s.detail.disponible),
  },
  sommeEnveloppes: r(s.sommeEnveloppes),
  reserve: arrondi(s.reserve),
  portefeuilles: s.portefeuilles.map((p) => ({
    ...p,
    enveloppe: arrondi(p.enveloppe), reference: arrondi(p.reference), runNouveau: r(p.runNouveau), referenceApresRun: arrondi(p.referenceApresRun), reliquatsEngages: r(p.reliquatsEngages),
    capaciteEtp: avecEtp ? p.capaciteEtp : null,
  })),
  transversesActives: s.transversesActives.map((t) => (avecEtp ? t : { ...t, capaciteEtp: null })),
  alertes: s.alertes.map((a) => {
    if (a.code === 'enveloppes_depassent_disponible') return { ...a, somme: r(a.somme), disponible: r(a.disponible) }
    if (a.code === 'disponible_negatif') return { ...a, disponible: r(a.disponible) }
    return a
  }),
})

/** Sans l'extension Capacité, les ETP de l'exercice ne sortent pas. */
const exerciceSansEtp = (e: Exercice): Exercice => ({
  ...e,
  transverses: e.transverses.map((t) => ({ ...t, capaciteEtp: null })),
})

/** Chiffres de l'écran « Paramètres » que la synthèse du domaine ne porte pas : demandé, capacité en j/h, charge des demandes sur les pools. */
export type ComplementsExercice = {
  /** Initiatives en reliquat engagé (leur part est déjà dans les charges fixes). */
  readonly reliquatsInitiatives: number
  /** Frais de structure + run existant. */
  readonly chargesFixes: number
  /** Disponible de l'exercice ÷ 12 (cartouche F16) ; nul sans enveloppe globale. */
  readonly disponibleParMois: number | null
  /** Demandé de la campagne (build + run de l'exercice des initiatives retenues, hors reliquats engagés), au total et par portefeuille. */
  readonly demande: number
  readonly runNouveau: number
  readonly portefeuilles: Readonly<Record<string, { readonly demande: number; /** Consommation de la référence (enveloppe, ou réserve) par le demandé ; nulle sans référence. */ readonly consommation: ConsommationEnveloppe | null; readonly capaciteJh?: number; readonly capaciteJhTrimestre?: number; readonly capaciteEuros?: number }>>
  /** Capacité interne totale ; absente si l'extension Capacité est inactive. */
  readonly capacite?: { readonly etp: number; readonly jh: number; readonly jhTrimestre: number; readonly euros: number }
  readonly transverses: {
    readonly pourcentage: number
    readonly poolEtp?: number
    readonly chargeEtp?: number
    /** Charge des demandes par fonction (ETP) : % de chaque initiative × coût total accompagnement compris ÷ TJ global ÷ jours productifs par ETP. */
    readonly parFonction: Readonly<Record<string, { readonly chargeEtp?: number; readonly depasse?: boolean }>>
  }
}

/** `modifiable` : l'exercice est ouvert et le rôle de l'utilisateur permet de saisir ses paramètres (le serveur revalide chaque saisie). */
export type LectureExercice = {
  readonly exercice: Exercice
  readonly empreinte: string
  readonly modifiable: boolean
  readonly synthese: SyntheseExercice
  readonly complements: ComplementsExercice
  /** UX-E04-F10 : le détail du run repris à l'ouverture (titres des initiatives basculées) ; nul pour un exercice créé à la main. */
  readonly reprise: RepriseDetaillee | null
  /** Rôle de l'architecte et exercice ouvert : le passage à l'exercice suivant est possible (le serveur revalide). */
  readonly peutPasser: boolean
  /** UX-E34 : les TJM de l'exercice. `fige` : la photo (clôture ou conversion) fait foi ; sinon le Paramétrage courant (`global`). */
  readonly tjm: { readonly fige: boolean; readonly raison: RaisonFige | null; readonly le: Instant | null; readonly global: TjmGlobal; readonly parametrage: TjmGlobal; readonly peutHeriter: boolean }
}
export type RepriseDetaillee = { readonly depuis: ExerciceId; readonly runExistantReconduit: number; readonly runBascule: readonly { readonly initiative: IniId; readonly titre: string; readonly nature: NatureRun; readonly annuel: number }[] }

const somme = (valeurs: readonly number[]): number => valeurs.reduce((a, b) => a + b, 0)
const arrondi2 = (n: number): number => Math.round(n * 100) / 100

const complementsExercice = (exercice: Exercice, synthese: SyntheseExercice, lignes: readonly (MontantsInitiative & { portefeuille: string | null })[], avecEtp: boolean): ComplementsExercice => {
  const comptees = lignes.filter((l) => l.dansLaCampagne && l.statutBudget !== 'non_retenue' && !l.reliquatEngage)
  const demandeDe = (code: string): number => r(somme(comptees.filter((l) => l.portefeuille === code).map((l) => l.totalExercice)))
  const jours = exercice.joursProductifsEtpAn
  const portefeuilles = Object.fromEntries(
    synthese.portefeuilles.map((p) => {
      const jh = p.capaciteEtp === null ? undefined : p.capaciteEtp * jours
      const demande = demandeDe(p.portefeuille)
      const c = consommationEnveloppe(demande, p.reference)
      return [p.portefeuille, {
        demande,
        consommation: c === null ? null : { ...c, ecart: r(c.ecart) },
        ...(avecEtp && jh !== undefined ? { capaciteJh: r(jh), capaciteJhTrimestre: r(jh / 4), capaciteEuros: r(jh * p.tjEffectif) } : {}),
      }]
    }),
  )
  const capaciteEtp = somme(synthese.portefeuilles.map((p) => p.capaciteEtp ?? 0))
  const capaciteJh = somme(synthese.portefeuilles.map((p) => (p.capaciteEtp ?? 0) * jours))
  const parFonction = Object.fromEntries(
    synthese.transversesActives.map((f) => {
      const jh = somme(comptees.flatMap((l) => l.trimestresExercice.flatMap((t) => t.transverses.filter((x) => x.code === f.code).map((x) => x.jh))))
      const chargeEtp = arrondi2(jh / jours)
      return [f.code, avecEtp ? { chargeEtp, depasse: f.active && f.capaciteEtp !== null && chargeEtp > f.capaciteEtp } : {}]
    }),
  )
  const pool = somme(synthese.transversesActives.map((f) => f.capaciteEtp ?? 0))
  return {
    reliquatsInitiatives: lignes.filter((l) => l.reliquatEngage).length,
    chargesFixes: r(synthese.detail.fraisStructure + synthese.detail.runExistant),
    disponibleParMois: synthese.detail.disponible === null ? null : r(synthese.detail.disponible / 12),
    demande: r(somme(comptees.map((l) => l.totalExercice))),
    runNouveau: r(somme(synthese.portefeuilles.map((p) => p.runNouveau))),
    portefeuilles,
    ...(avecEtp ? { capacite: { etp: capaciteEtp, jh: r(capaciteJh), jhTrimestre: r(capaciteJh / 4), euros: r(somme(synthese.portefeuilles.map((p) => (p.capaciteEtp ?? 0) * jours * p.tjEffectif))) } } : {}),
    transverses: {
      pourcentage: somme(synthese.transversesActives.map((f) => f.pourcentage)),
      ...(avecEtp ? { poolEtp: arrondi2(pool), chargeEtp: arrondi2(somme(Object.values(parFonction).map((f) => ('chargeEtp' in f ? (f.chargeEtp ?? 0) : 0)))) } : {}),
      parFonction,
    },
  }
}

/**
 * Un exercice et sa synthèse : disponible (enveloppe − structure − run existant global − reliquats engagés), réserve, lignes par portefeuille
 * (référence, run nouveau défalqué, TJ, capacité) et alertes. Les reliquats et le run nouveau viennent des montants des initiatives (F02).
 */
export const lireExercice =
  (deps: DepsExerciceRequete) =>
  async (entree: { id: ExerciceId }): Promise<Result<LectureExercice, ErreurCommande>> => {
    const acces = autoriser(deps, 'lireExercice', entree.id)
    if (!acces.ok) return acces
    const active = exigerBudget(deps)
    if (!active.ok) return active
    const lu = await lireExerciceIndex(deps, entree.id)
    if (!lu.ok) return lu
    const exercice = lu.valeur
    const calculees = await calculerLignes(deps, exercice)
    const lignes = calculees.map((l) => ({ ...l.montants, portefeuille: l.portefeuille }))
    const reliquats = reliquatsEngages(lignes)
    const etat = await (deps.portefeuilles?.lire() ?? Promise.resolve({ parametrage: PARAMETRAGE_PORTEFEUILLES_PAR_DEFAUT }))
    const calcul = exerciceCalculDepuis(exercice, etat.parametrage)
    const synthese = syntheseExercice(calcul, {
      reliquatsEngages: reliquats.total,
      reliquatsParPortefeuille: reliquats.parPortefeuille,
      runNouveauParPortefeuille: runNouveauParPortefeuille(lignes),
      codesConnus: etat.parametrage.portefeuilles.map((p) => p.code),
      capacites: capacitesDesEquipes(etat.parametrage.equipes, etat.parametrage.portefeuilles.map((p) => p.code)),
    })
    const etp = capaciteActive(deps)
    const modifiable = exercice.statut === 'ouvert' && acces.valeur.roles.some((role) => PERMISSIONS.definirParametresExercice.includes(role))
    const titres = new Map(calculees.map((l) => [l.initiative.id, l.initiative.titre]))
    const reprise = exercice.reprise === null ? null : { ...exercice.reprise, runBascule: exercice.reprise.runBascule.map((b) => ({ ...b, titre: titres.get(b.initiative) ?? b.initiative })) }
    const peutPasser = exercice.statut === 'ouvert' && acces.valeur.roles.some((role) => PERMISSIONS.ouvrirExerciceSuivant.includes(role))
    return ok({ exercice: etp ? exercice : exerciceSansEtp(exercice), empreinte: empreinteObjet(exercice), modifiable, synthese: sortieSynthese(synthese, etp), complements: complementsExercice(exercice, synthese, lignes, etp), reprise, peutPasser,
      tjm: { fige: exercice.tjmFige !== null, raison: exercice.tjmFige?.raison ?? null, le: exercice.tjmFige?.le ?? null, global: calcul.tjm.global, parametrage: etat.parametrage.tjm,
        peutHeriter: exercice.statut === 'ouvert' && acces.valeur.roles.some((role) => PERMISSIONS.heriterTjmExercice.includes(role)) } })
  }
