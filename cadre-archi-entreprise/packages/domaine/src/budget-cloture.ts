import { z } from 'zod'
import { CampagneId } from './id.ts'
import { PeriodeCampagne } from './budget.ts'
import type { BilanCampagne, ClotureCampagne } from './budget-bilan.ts'
import {
  campagneDe, chevauchement, debutPeriode, dureePeriode, idCampagne, PERIODES_CAMPAGNE, periodesAOuvrir, portefeuillesProposes, rangsPeriode, trimestresPeriode,
} from './budget-campagnes.ts'
import {
  atterrissagePortefeuille, baseAffichee, basePortefeuille, consommationPortefeuille, enveloppeDe, estTraite, montantProjete, passeAvant,
  type AtterrissageExercice, type BilanFige, type CadrePeriode, type LignePeriode, type SyntheseDeCampagne,
} from './budget-periode.ts'
import { CodeParametre } from './codes.ts'
import { Trimestre } from './consolidation.ts'
import type { ErreurMetier } from './erreur.ts'
import type { Exercice } from './objets/exercice.ts'
import { err, ok, type Result } from './result.ts'

// Clôture de campagne (UX-E04-F15, RG-CLO-01 à 10, Q1 à Q7 tranchées le 6 décembre 2026 ; LLD `docs/lld/UX-E04-F15.md`) et lectures de l'écran
// « Exercice et campagnes » (F16). Fonctions pures et déterministes ; montants non arrondis sauf le bilan, figé en euros entiers.

const somme = (valeurs: readonly number[]): number => valeurs.reduce((a, b) => a + b, 0)
const r = Math.round
const rn = (n: number | null): number | null => (n === null ? null : r(n))

// --- Bilan figé ---

/** V15-1 : `CadrePeriode.bilans` lus des campagnes clôturées qui portent un bilan (une campagne clôturée avant L9 n'en a pas : sa base se calcule). */
export const bilansFiges = (exercice: Pick<Exercice, 'campagnes'>): Partial<Record<PeriodeCampagne, BilanFige>> =>
  Object.fromEntries(
    exercice.campagnes.flatMap((c) =>
      c.etat === 'cloturee' && c.cloture !== null
        ? [[c.periode, { parPortefeuille: Object.fromEntries(c.cloture.bilan.portefeuilles.map((p) => [p.portefeuille, { base: p.base, retenu: p.retenu }])) }]]
        : [],
    ),
  )

/** RG-CLO-01 (1) : le bilan d'une campagne à l'instant de la clôture, arrondi à l'euro. */
export const bilanDeCampagne = (s: SyntheseDeCampagne, a: AtterrissageExercice): BilanCampagne => ({
  base: rn(s.base),
  retenu: r(s.retenu),
  ecart: rn(s.ecart),
  portefeuilles: s.portefeuilles.map((p) => ({ portefeuille: p.portefeuille, enveloppe: rn(p.enveloppe), passe: r(p.passe), base: rn(p.base), retenu: r(p.retenu), ecart: rn(p.ecart) })),
  disponible: rn(a.disponible),
  atterrissage: rn(a.total),
  ecartAtterrissage: rn(a.ecart),
  projection: r(a.projection),
})

// --- Contrôles et effet ---

type ExerciceCloture = Pick<Exercice, 'id' | 'statut' | 'campagnes'>
export type EtatAvantCloture = 'a_cloturer' | 'deja_cloturee'

/** RG-CLO-01, 09, 10 : une campagne de période existante et en cours, sur un exercice ouvert ; déjà clôturée : idempotence (V15-8). */
export const controlerCloture = (exercice: ExerciceCloture, periode: PeriodeCampagne): Result<EtatAvantCloture, ErreurMetier> => {
  const c = campagneDe(exercice, periode)
  const id = idCampagne(exercice.id, periode)
  if (c === undefined) return err({ code: 'objet_introuvable', id })
  if (periode === 'annuelle') return err({ code: 'validation', chemin: 'campagne', detail: 'campagne_annuelle' })
  if (c.etat === 'cloturee') return ok('deja_cloturee')
  if (exercice.statut === 'clos') return err({ code: 'etat_incompatible', id: exercice.id, statut: exercice.statut })
  return ok('a_cloturer')
}

/** Les campagnes de période en cours de l'exercice : seules elles bloquent la clôture de l'annuelle (Q4). */
export const campagnesDePeriodeEnCours = (exercice: Pick<Exercice, 'id' | 'campagnes'>): CampagneId[] =>
  exercice.campagnes.filter((c) => c.periode !== 'annuelle' && c.etat === 'en_cours').map((c) => idCampagne(exercice.id, c.periode))

/** RG-CLO-07, Q4 : l'annuelle existe et est en cours, aucune campagne de période n'est en cours ; annuelle déjà clôturée : idempotence. */
export const controlerClotureExercice = (exercice: ExerciceCloture): Result<EtatAvantCloture, ErreurMetier> => {
  const c = campagneDe(exercice, 'annuelle')
  if (c === undefined) return err({ code: 'objet_introuvable', id: idCampagne(exercice.id, 'annuelle') })
  if (c.etat === 'cloturee') return ok('deja_cloturee')
  if (exercice.statut === 'clos') return err({ code: 'etat_incompatible', id: exercice.id, statut: exercice.statut })
  const ouvertes = campagnesDePeriodeEnCours(exercice)
  if (ouvertes.length > 0) return err({ code: 'campagnes_de_periode_ouvertes', exercice: exercice.id, campagnes: ouvertes })
  return ok('a_cloturer')
}

/** RG-CLO-01, 07 : la campagne passe `cloturee` avec sa clôture ; l'annuelle clôt l'exercice (`statut: 'clos'`, Q6). */
export const cloturer = <E extends ExerciceCloture>(exercice: E, periode: PeriodeCampagne, cloture: ClotureCampagne): E => ({
  ...exercice,
  statut: periode === 'annuelle' ? 'clos' : exercice.statut,
  campagnes: exercice.campagnes.map((c) => (c.periode === periode ? { ...c, etat: 'cloturee' as const, cloture } : c)),
})

// --- « Et après » (RG-CLO-06, V15-13) ---

/** La campagne de même durée qui commence à la fin de `periode` (T1 → T2, S1 → S2) ; aucune après T4, S2 ni pour l'annuelle. */
export const campagneSuivante = (periode: PeriodeCampagne): PeriodeCampagne | null => {
  if (periode === 'annuelle') return null
  const debut = debutPeriode(periode) + dureePeriode(periode)
  return PERIODES_CAMPAGNE.find((d) => d.nature === 'periode' && d.duree === dureePeriode(periode) && d.debut === debut)?.periode ?? null
}

export const EtApres = z.strictObject({
  campagne: CampagneId,
  periode: PeriodeCampagne,
  ouverte: z.boolean(),
  portefeuilles: z.array(CodeParametre),
  enveloppes: z.number().nullable(),
  passe: z.number(),
  base: z.number().nullable(),
  dejaPris: z.number(),
  marge: z.number().nullable(),
  atterrissage: z.number().nullable(),
  /** Marge négative : Cadre signale, n'agit pas (RV28). */
  depasse: z.boolean(),
  /** UX-E04-F19 (audit L11 M6) : de combien ça dépasse (déjà pris − base), nul sans dépassement. */
  depassement: z.number().nullable(),
})
export type EtApres = z.infer<typeof EtApres>

/** RG-CLO-06 : ce qui reste pour la campagne suivante, sur les mêmes portefeuilles ; `null` s'il n'y a pas de suivante. */
export const etApres = (cadre: CadrePeriode, lignes: readonly LignePeriode[], periode: PeriodeCampagne, atterrissage: number | null): EtApres | null => {
  const suivante = campagneSuivante(periode)
  const c = campagneDe(cadre.exercice, periode)
  if (suivante === null || c === undefined) return null
  const pfs = c.portefeuilles
  const enveloppes = pfs.map((p) => enveloppeDe(cadre, p)).filter((e): e is number => e !== null)
  const bases = pfs.map((p) => basePortefeuille(cadre, lignes, p, suivante)).filter((b): b is number => b !== null)
  const base = bases.length === 0 ? null : somme(bases)
  const dejaPris = somme(pfs.map((p) => consommationPortefeuille(cadre, lignes, p, rangsPeriode(suivante))))
  const marge = base === null ? null : base - dejaPris
  return {
    campagne: idCampagne(cadre.exercice.id, suivante), periode: suivante, ouverte: campagneDe(cadre.exercice, suivante) !== undefined, portefeuilles: [...pfs],
    enveloppes: enveloppes.length === 0 ? null : somme(enveloppes), passe: somme(pfs.map((p) => passeAvant(cadre, lignes, p, suivante))),
    base, dejaPris, marge, atterrissage, depasse: marge !== null && marge < 0, depassement: marge !== null && marge < 0 ? -marge : null,
  }
}

// --- Lectures de l'écran « Exercice et campagnes » (F16) ---

export const LecturePortefeuille = z.strictObject({
  portefeuille: CodeParametre,
  enveloppe: z.number().nullable(),
  /** Campagne de période en cours du portefeuille (la première par son début) ; nulle sans campagne en cours. */
  campagne: CampagneId.nullable(),
  /** Sa période (libellé à l'écran) ; nulle sans campagne en cours. */
  periode: PeriodeCampagne.nullable(),
  /** Base de cette campagne (figée si clôturée : jamais ici, elle est en cours) ; nulle sans campagne ou sans enveloppe. */
  base: z.number().nullable(),
  /** Consommé des trimestres traités (RG-PER-09). */
  retenu: z.number(),
  ecart: z.number().nullable(),
  /** Montant de l'exercice des projetées non retenues (annuelle). */
  projete: z.number(),
  atterrissage: z.number(),
  ecartAtterrissage: z.number().nullable(),
})
export type LecturePortefeuille = z.infer<typeof LecturePortefeuille>

/** F16 RG-VEX-05 : une ligne par portefeuille de l'exercice. */
export const lecturePortefeuilles = (cadre: CadrePeriode, lignes: readonly LignePeriode[]): LecturePortefeuille[] =>
  cadre.exercice.portefeuilles.map((x) => {
    const p = x.portefeuille
    const c = cadre.exercice.campagnes
      .filter((k) => k.periode !== 'annuelle' && k.etat === 'en_cours' && k.portefeuilles.includes(p))
      .toSorted((a, b) => debutPeriode(a.periode) - debutPeriode(b.periode))[0]
    const a = atterrissagePortefeuille(cadre, lignes, p)
    const base = c === undefined ? null : baseAffichee(cadre, lignes, p, c.periode)
    return {
      portefeuille: p, enveloppe: x.enveloppe, campagne: c === undefined ? null : idCampagne(cadre.exercice.id, c.periode), periode: c?.periode ?? null, base, retenu: a.consomme,
      ecart: base === null ? null : a.consomme - base, projete: montantProjete(cadre, lignes, p), atterrissage: a.total, ecartAtterrissage: a.ecart,
    }
  })

/** Rang (1 à 4) du dernier trimestre traité par au moins un portefeuille ; 0 si aucun (le graphe cumulé s'arrête là, Q de F16). */
export const dernierTraite = (cadre: CadrePeriode): number =>
  Math.max(0, ...[1, 2, 3, 4].filter((rang) => cadre.exercice.portefeuilles.some((p) => estTraite(cadre, p.portefeuille, rang))))

export const PeriodeAOuvrirLue = z.strictObject({
  campagne: CampagneId,
  periode: PeriodeCampagne,
  trimestres: z.array(Trimestre),
  /** Portefeuilles proposés et la base de chacun si la campagne s'ouvrait aujourd'hui (nulle sans enveloppe) : la frise l'affiche par portefeuille. */
  portefeuilles: z.array(z.strictObject({ portefeuille: CodeParametre, base: z.number().nullable() })),
  /** Base si la campagne s'ouvrait aujourd'hui avec ces portefeuilles (somme des bases connues) ; le disponible pour l'annuelle ; nulle sans enveloppe. */
  base: z.number().nullable(),
})
export type PeriodeAOuvrirLue = z.infer<typeof PeriodeAOuvrirLue>

/** F16 RG-VEX-03 : les campagnes « prévues » (calculées, jamais stockées) et leur base à l'instant. */
export const periodesAOuvrirLues = (cadre: CadrePeriode, lignes: readonly LignePeriode[]): PeriodeAOuvrirLue[] =>
  periodesAOuvrir(cadre.exercice).map((x) => {
    const parPortefeuille = x.portefeuilles.map((p) => ({ portefeuille: p, base: basePortefeuille(cadre, lignes, p, x.periode) }))
    const bases = parPortefeuille.map((b) => b.base).filter((b): b is number => b !== null)
    return {
      campagne: idCampagne(cadre.exercice.id, x.periode), periode: x.periode, trimestres: trimestresPeriode(cadre.exercice, x.periode), portefeuilles: parPortefeuille,
      base: x.periode === 'annuelle' ? cadre.disponible : bases.length === 0 ? null : somme(bases),
    }
  })

/**
 * F16 RG-VEX-03 : l'ordre des lignes du tableau des campagnes, campagnes ouvertes ou clôturées et campagnes « prévues » confondues : l'annuelle d'abord, puis
 * par début, la plus courte d'abord (ordre de `PERIODES_CAMPAGNE`). L'écran trie ensuite au clic, sans plus.
 */
export const ordreCampagnes = (exercice: Pick<Exercice, 'id' | 'portefeuilles' | 'campagnes'>): CampagneId[] => {
  const prevues = new Set(periodesAOuvrir(exercice).map((x) => x.periode))
  return PERIODES_CAMPAGNE.filter((d) => campagneDe(exercice, d.periode) !== undefined || prevues.has(d.periode)).map((d) => idCampagne(exercice.id, d.periode))
}

export const ApercuOuvertureCampagne = z.strictObject({
  campagne: CampagneId,
  periode: PeriodeCampagne,
  trimestres: z.array(Trimestre),
  /** Pré-cochés (RG-CPG-03 révisée) : ceux de la dernière campagne de même durée. */
  proposes: z.array(CodeParametre),
  portefeuilles: z.array(CodeParametre),
  enveloppes: z.number().nullable(),
  passe: z.number(),
  base: z.number().nullable(),
  /** Mois de la période et mois restants de l'exercice depuis son début. */
  mois: z.number().int(),
  moisRestants: z.number().int(),
  disponible: z.number().nullable(),
  /** Ouverture refusée en l'état (campagne existante, chevauchement, portefeuilles requis) : le code d'erreur métier, rien n'est écrit. */
  conflit: z.strictObject({ code: z.string(), campagne: CampagneId.nullable(), portefeuille: CodeParametre.nullable() }).nullable(),
})
export type ApercuOuvertureCampagne = z.infer<typeof ApercuOuvertureCampagne>

/** Premier conflit qui refuse l'ouverture, dans l'ordre : campagne existante, portefeuilles requis, chevauchement. */
const conflitOuverture = (cadre: CadrePeriode, periode: PeriodeCampagne, pfs: readonly string[], existante: boolean): ApercuOuvertureCampagne['conflit'] => {
  const ex = cadre.exercice
  if (existante) return { code: periode === 'annuelle' ? 'annuelle_existante' : 'campagne_existante', campagne: idCampagne(ex.id, periode), portefeuille: null }
  if (periode !== 'annuelle' && pfs.length === 0) return { code: 'portefeuilles_requis', campagne: null, portefeuille: null }
  const chev = chevauchement(ex, periode, pfs)
  return chev === null ? null : { code: 'chevauchement_campagne', campagne: idCampagne(ex.id, chev.campagne), portefeuille: chev.portefeuille }
}

/** F16 RG-VEX-06 : le calcul affiché par le dialogue d'ouverture ; `portefeuilles` absent : les proposés. Aucune écriture. */
export const apercuOuverture = (cadre: CadrePeriode, lignes: readonly LignePeriode[], periode: PeriodeCampagne, portefeuilles?: readonly string[]): ApercuOuvertureCampagne => {
  const ex = cadre.exercice
  const proposes = portefeuillesProposes(ex, periode)
  const pfs = periode === 'annuelle' ? [] : [...new Set(portefeuilles ?? proposes)]
  const enveloppes = pfs.map((p) => enveloppeDe(cadre, p)).filter((e): e is number => e !== null)
  const bases = pfs.map((p) => basePortefeuille(cadre, lignes, p, periode)).filter((b): b is number => b !== null)
  const id = idCampagne(ex.id, periode)
  const existante = campagneDe(ex, periode)
  const conflit = conflitOuverture(cadre, periode, pfs, existante !== undefined)
  return {
    campagne: id, periode, trimestres: trimestresPeriode(ex, periode), proposes, portefeuilles: pfs,
    enveloppes: periode === 'annuelle' ? cadre.disponible : enveloppes.length === 0 ? null : somme(enveloppes),
    passe: somme(pfs.map((p) => passeAvant(cadre, lignes, p, periode))),
    base: periode === 'annuelle' ? cadre.disponible : bases.length === 0 ? null : somme(bases),
    mois: dureePeriode(periode) * 3, moisRestants: (5 - debutPeriode(periode)) * 3, disponible: cadre.disponible, conflit,
  }
}

