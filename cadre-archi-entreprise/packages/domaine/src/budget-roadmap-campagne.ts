import type { NatureCampagne } from './budget.ts'
import { arrondirEtp, atterrissagePortefeuille, baseTrimestre, consommationPortefeuille, enveloppeDe, montantProjete, montantRetenu, type CadrePeriode, type LignePeriode } from './budget-periode.ts'
import { retenues, type BlocRoadmap, type EnteteBande, type LectureBudget, type LectureCapacite, type LigneHorizon, type LigneTableauTrimestres, type SerieCharge, type TableauTrimestres, type TrimestreBudget } from './budget-roadmap.ts'
import { indexDe } from './consolidation.ts'
import { comparerIds } from './ordre-ids.ts'
import { PRIORITES } from './priorisation.ts'

// Roadmap par campagne (UX-E04-F18, LLD `docs/lld/UX-E04-F18.md` V18-3 à V18-7) : périmètre, ordre des blocs, en-tête de portefeuille, tableau
// portefeuille × trimestre et lecture sous les graphes. Fonctions pures ; les montants sortent arrondis à l'euro, les ETP au demi-ETP supérieur.

const somme = (valeurs: readonly number[]): number => valeurs.reduce((a, b) => a + b, 0)
const r = Math.round
const EPSILON = 1e-6

/**
 * V18-3 : `frise` = toutes les lignes (retenues et projetées, F09) marquées `projetee` ; `charge` (vues Budget et Capacitaire) = dans une campagne de période,
 * les seules retenues dans une campagne de l'exercice et les reliquats engagés ; sinon les mêmes que la frise.
 */
export const perimetreRoadmap = (lignes: readonly LigneHorizon[], retenues: ReadonlySet<string>, nature: NatureCampagne | null): { readonly frise: LigneHorizon[]; readonly charge: LigneHorizon[] } => {
  const frise = lignes.map((l) => ({ ...l, projetee: !l.montants.reliquatEngage && !retenues.has(l.initiative) }))
  return { frise, charge: nature === 'periode' ? frise.filter((l) => !l.projetee) : frise }
}

/** V18-4 : retenues (et reliquats) d'abord, puis projetées ; dans chaque groupe priorité, démarrage, ID. */
export const ordreBlocsCampagne = (a: BlocRoadmap, b: BlocRoadmap): number => {
  const groupe = (x: BlocRoadmap): number => (x.retenue || x.reliquat ? 0 : 1)
  return groupe(a) - groupe(b) || PRIORITES.indexOf(a.priorite) - PRIORITES.indexOf(b.priorite) || indexDe(a.debut) - indexDe(b.debut) || comparerIds(a.initiative, b.initiative)
}

/** V18-4 : en-tête de pilotage d'une bande de portefeuille (RG-VPL-02) ; `initiatives` = blocs de la bande. */
export const enteteBande = (cadre: CadrePeriode, lignes: readonly LignePeriode[], p: string, initiatives: number): EnteteBande => {
  const a = atterrissagePortefeuille(cadre, lignes, p)
  const enveloppe = enveloppeDe(cadre, p)
  return {
    initiatives, enveloppe: enveloppe === null ? null : r(enveloppe), engage: r(montantRetenu(cadre, lignes, p)), projete: r(montantProjete(cadre, lignes, p)),
    atterrissage: r(a.total), ecart: a.ecart === null ? null : r(a.ecart),
  }
}

/**
 * V18-6 : par portefeuille de l'exercice, la consommation des retenues de chaque trimestre (build + run nouveau, la mesure de la grille et de la clôture) face à la
 * base du trimestre (`baseTrimestre`) ; total = Σ des portefeuilles, référence totale = Σ des références non nulles (nulle si aucune).
 */
export const tableauTrimestres = (cadre: CadrePeriode, lignes: readonly LignePeriode[]): TableauTrimestres => {
  const portefeuilles = cadre.exercice.portefeuilles.map((x): LigneTableauTrimestres => {
    const trimestres = [1, 2, 3, 4].map((rang) => {
      const montant = consommationPortefeuille(cadre, lignes, x.portefeuille, [rang])
      const reference = baseTrimestre(cadre, lignes, x.portefeuille, rang)
      return { montant: r(montant), reference: reference === null ? null : r(reference), depasse: reference !== null && montant > reference + EPSILON }
    })
    return { portefeuille: x.portefeuille, enveloppe: x.enveloppe === null ? null : r(x.enveloppe), trimestres, total: somme(trimestres.map((t) => t.montant)) }
  })
  const enveloppes = portefeuilles.flatMap((l) => (l.enveloppe === null ? [] : [l.enveloppe]))
  const total: LigneTableauTrimestres = {
    portefeuille: null, enveloppe: enveloppes.length === 0 ? null : somme(enveloppes),
    trimestres: [0, 1, 2, 3].map((k) => {
      const refs = portefeuilles.flatMap((l) => { const v = l.trimestres[k]?.reference; return v == null ? [] : [v] })
      const montant = somme(portefeuilles.map((l) => l.trimestres[k]?.montant ?? 0))
      const reference = refs.length === 0 ? null : somme(refs)
      return { montant, reference, depasse: reference !== null && montant > reference }
    }),
    total: somme(portefeuilles.map((l) => l.total)),
  }
  return { portefeuilles, total }
}

/**
 * V18-7 : pic (premier en cas d'égalité) et moyenne des quatre trimestres de l'exercice (projetées comprises dans l'annuelle) ; déjà engagé sur l'exercice suivant :
 * le build des quatre trimestres suivants des seules retenues (reliquats compris), ni projetées ni run (audit L11).
 */
export const lectureBudget = (serie: readonly TrimestreBudget[], lignes: readonly LigneHorizon[], anneeSuivante: number): LectureBudget => {
  const exercice = serie.slice(0, 4)
  const pic = exercice.reduce<TrimestreBudget | null>((m, t) => (m === null || t.total > m.total ? t : m), null)
  const report = somme(retenues(lignes).filter((l) => l.projetee !== true).map((l) => somme(l.horizon.slice(4).map((q) => q.build))))
  return {
    pic: pic === null ? null : { trimestre: pic.trimestre, montant: pic.total }, moyenne: exercice.length === 0 ? 0 : r(somme(exercice.map((t) => t.total)) / exercice.length),
    engageSuivant: r(report), anneeSuivante,
  }
}

/** V18-7 : la même lecture en ETP, arrondie au demi-ETP supérieur (RG-PER-12) ; pic et moyenne avec les projetées de l'annuelle, l'engagé suivant (ETP·trimestre) sans. */
export const lectureCapacite = (total: SerieCharge, anneeSuivante: number): LectureCapacite => {
  const exercice = total.trimestres.slice(0, 4)
  const charge = (t: (typeof exercice)[number]): number => t.besoin + (t.projete ?? 0)
  const pic = exercice.reduce<(typeof exercice)[number] | null>((m, t) => (m === null || charge(t) > charge(m) ? t : m), null)
  return {
    pic: pic === null ? null : { trimestre: pic.trimestre, besoin: arrondirEtp(charge(pic)) }, moyenne: exercice.length === 0 ? 0 : arrondirEtp(somme(exercice.map(charge)) / exercice.length),
    engageSuivant: arrondirEtp(somme(total.trimestres.slice(4).map((t) => t.besoin))), anneeSuivante,
  }
}
