import { z } from 'zod'
import type { IniId } from './id.ts'
import type { PeriodeCampagne } from './budget.ts'
import { AffichageGrille } from './budget-arbitrage.ts'
import { campagneDe, estRetenueSurExercice, perimetreAnnuelle, perimetreCampagnePeriode, portefeuillesDeCampagne, rangsPeriode, trimestresPeriode, type LigneRetenue } from './budget-campagnes.ts'
import { baseAffichee, enveloppeDe, syntheseDeCampagne, type CadrePeriode, type LignePeriode } from './budget-periode.ts'
import { indexDe, type Trimestre } from './consolidation.ts'
import { comparerIds } from './ordre-ids.ts'
import { PRIORITES, type Priorite } from './priorisation.ts'

// Grille d'une campagne (UX-E04-F17, LLD `docs/lld/UX-E04-F17.md`) : groupes de RG-RET-08 et 09, poids de période, cumul, ligne de base, au-delà, tri.
// Fonctions pures et déterministes, montants en euros non arrondis (l'application arrondit en sortie). Le front range et met en forme, il ne calcule rien.

export const ColonneTriCampagne = z.enum(['initiative', 'titre', 'portefeuille', 'priorite', 'demarrage', 'build'])
export type ColonneTriCampagne = z.infer<typeof ColonneTriCampagne>
export const TriCampagne = z.strictObject({ colonne: ColonneTriCampagne, sens: z.enum(['asc', 'desc']) })
export type TriCampagne = z.infer<typeof TriCampagne>
export const CriteresGrilleCampagne = z.strictObject({
  affichage: AffichageGrille.default('classique'),
  tri: TriCampagne.nullable().default(null),
})
export type CriteresGrilleCampagne = z.infer<typeof CriteresGrilleCampagne>

/** Groupes de lignes, dans l'ordre d'affichage (RG-VAR-06) : période (RG-RET-08) ou annuelle (RG-RET-09). */
export const GroupeGrilleCampagne = z.enum(['engagees_avant', 'retenues', 'a_arbitrer_dabord', 'autres', 'retenues_ou_projetees', 'ni_retenues_ni_projetees'])
export type GroupeGrilleCampagne = z.infer<typeof GroupeGrilleCampagne>

/** Une initiative de la grille : ses règles de campagne (F12), sa ligne de période (F13), ce que le tri lit. */
export type EntreeGrilleCampagne = {
  readonly retenue: LigneRetenue
  readonly periode: LignePeriode
  readonly priorite: Priorite
  readonly demarrage: Trimestre | null
}

export type LigneGrilleCalculee = {
  readonly entree: EntreeGrilleCampagne
  /** Ce que la ligne pèse dans le cumul ; nul : hors cumul (non retenue, reliquat). */
  readonly poids: number | null
  /** Période : consommation de la période (« dont T1 ») des engagées et des retenues ; nul ailleurs et dans l'annuelle. */
  readonly partPeriode: number | null
  readonly cumul: number | null
  /** La ligne qui fait dépasser la base et les suivantes du cumul. */
  readonly auDela: boolean
}

export type GroupeCalcule = { readonly groupe: GroupeGrilleCampagne; readonly lignes: readonly LigneGrilleCalculee[] }

export type BlocCampagneCalcule = {
  /** Nul : affichage classique, ou les initiatives sans portefeuille de l'exercice (annuelle). */
  readonly portefeuille: string | null
  /** Base de travail (période), disponible ou enveloppe (annuelle) ; nulle si non saisie. */
  readonly base: number | null
  /** Σ des poids du bloc. */
  readonly retenu: number
  readonly ecart: number | null
  readonly groupes: readonly GroupeCalcule[]
  /** Ligne de base : avant la ligne qui fait dépasser (`avant`), sinon après les lignes comptées, avec le reste ; nulle sans base. */
  readonly ligneBase: { readonly avant: IniId | null; readonly reste: number | null } | null
}

const EPSILON = 1e-6
const somme = (valeurs: readonly number[]): number => valeurs.reduce((a, b) => a + b, 0)
const rangPriorite = (p: Priorite): number => PRIORITES.indexOf(p)
const debut = (e: EntreeGrilleCampagne): number | null => (e.demarrage === null ? null : indexDe(e.demarrage))
const nulEnDernier = (a: number | string | null, b: number | string | null): number => (a === b ? 0 : a === null ? 1 : b === null ? -1 : 0)

/** RG-VAR-09 : ordre par défaut, priorité puis démarrage (non datées en dernier), ID en dernier départage. */
const parDefaut = (a: EntreeGrilleCampagne, b: EntreeGrilleCampagne): number => {
  const da = debut(a)
  const db = debut(b)
  return rangPriorite(a.priorite) - rangPriorite(b.priorite) || nulEnDernier(da, db) || (da !== null && db !== null ? da - db : 0) || comparerIds(a.retenue.initiative, b.retenue.initiative)
}

const valeur = (e: EntreeGrilleCampagne, colonne: ColonneTriCampagne): number | string | null => {
  switch (colonne) {
    case 'initiative': return Number(/(\d+)$/.exec(e.retenue.initiative)?.[1] ?? 0)
    case 'titre': return e.retenue.titre.toLocaleLowerCase('fr')
    case 'portefeuille': return e.retenue.portefeuille
    case 'priorite': return rangPriorite(e.priorite)
    case 'demarrage': return debut(e)
    case 'build': return e.retenue.montants.buildExercice
  }
}

/** RG-VAR-09 : tri d'un groupe ; une colonne (valeurs nulles en dernier dans les deux sens) puis l'ordre par défaut. */
export const trierGroupe = (lignes: readonly EntreeGrilleCampagne[], tri: TriCampagne | null): EntreeGrilleCampagne[] =>
  lignes.toSorted((a, b) => {
    if (tri === null) return parDefaut(a, b)
    const x = valeur(a, tri.colonne)
    const y = valeur(b, tri.colonne)
    const nul = nulEnDernier(x, y)
    if (nul !== 0) return nul
    const sens = tri.sens === 'asc' ? 1 : -1
    const d = x === null || y === null ? 0 : typeof x === 'string' && typeof y === 'string' ? x.localeCompare(y, 'fr') * sens : (Number(x) - Number(y)) * sens
    return d || parDefaut(a, b)
  })

/** Poids d'une ligne comptée : période, la consommation (build + run nouveau, F13 Q7) de ses trimestres ; annuelle, le montant de l'exercice. Reliquat : hors cumul. */
const poidsDe = (e: EntreeGrilleCampagne, periode: PeriodeCampagne): number | null => {
  if (e.periode.reliquat) return null
  return periode === 'annuelle' ? e.periode.montantExercice : somme(rangsPeriode(periode).map((r) => e.periode.consommation[r - 1] ?? 0))
}
const partDe = (e: EntreeGrilleCampagne, periode: PeriodeCampagne): number | null =>
  periode === 'annuelle' ? null : somme(rangsPeriode(periode).map((r) => e.periode.consommation[r - 1] ?? 0))

/**
 * RG-VAR-06 : un bloc. Les groupes comptés (période : engagées avant puis retenues ; annuelle : retenues ou projetées) se cumulent dans l'ordre affiché ;
 * la ligne de base se place avant la première ligne dont le cumul dépasse strictement la base, sinon après elles avec le reste.
 */
const construireBloc = (
  portefeuille: string | null, base: number | null, periode: PeriodeCampagne,
  groupes: readonly { readonly groupe: GroupeGrilleCampagne; readonly lignes: readonly EntreeGrilleCampagne[]; readonly compte: boolean }[],
  tri: TriCampagne | null,
  exercice: string | null = null,
): BlocCampagneCalcule => {
  let cumul = 0
  let avant: IniId | null = null
  let place = false
  // Annuelle : les retenues passent devant (reliquats d'abord), puis les projetées non retenues ; la ligne de base se place entre les deux, avec ce qu'il reste
  // de l'enveloppe après les retenues (RG-VAR-06, révisé le 11 déc.). Le cumul continue de dire où l'on dépasse.
  const annuelle = exercice !== null
  const retenueDe = (e: EntreeGrilleCampagne): boolean => annuelle && estRetenueSurExercice(e.retenue, exercice)
  let retenuFerme = 0
  const sortie = groupes.map(({ groupe, lignes, compte }): GroupeCalcule => ({
    groupe,
    lignes: (annuelle && compte ? rangerRetenuesDevant(trierGroupe(lignes, tri), retenueDe) : trierGroupe(lignes, tri)).map((entree): LigneGrilleCalculee => {
      const poids = compte ? poidsDe(entree, periode) : null
      if (annuelle && compte && !place && !retenueDe(entree)) { place = true; avant = entree.retenue.initiative }
      if (poids === null) return { entree, poids, partPeriode: compte ? partDe(entree, periode) : null, cumul: null, auDela: false }
      cumul += poids
      if (annuelle) {
        if (retenueDe(entree)) retenuFerme += poids
        return { entree, poids, partPeriode: partDe(entree, periode), cumul, auDela: base !== null && cumul - base > EPSILON }
      }
      if (!place && base !== null && cumul - base > EPSILON) {
        place = true
        avant = entree.retenue.initiative
      }
      return { entree, poids, partPeriode: partDe(entree, periode), cumul, auDela: place }
    }),
  }))
  return {
    portefeuille, base, retenu: cumul, ecart: base === null ? null : cumul - base, groupes: sortie,
    ligneBase: base === null ? null : { avant, reste: annuelle ? base - retenuFerme : (place ? null : base - cumul) },
  }
}

/** Annuelle : les retenues de l'exercice d'abord, les reliquats en tête de chaque ensemble ; l'ordre reçu (tri) est gardé à l'intérieur. */
const rangerRetenuesDevant = (lignes: readonly EntreeGrilleCampagne[], retenue: (e: EntreeGrilleCampagne) => boolean): EntreeGrilleCampagne[] => {
  const rang = (e: EntreeGrilleCampagne): number => (retenue(e) ? 0 : 2) + (e.periode.reliquat ? 0 : 1)
  return lignes.toSorted((a, b) => rang(a) - rang(b))
}

/** Les groupes d'une portion de lignes (toutes, ou celles d'un portefeuille), dans l'ordre d'affichage. */
const groupesDe = (cadre: CadrePeriode, periode: PeriodeCampagne, entrees: readonly EntreeGrilleCampagne[]) => {
  const parId = new Map(entrees.map((e) => [e.retenue.initiative, e]))
  const de = (ls: readonly LigneRetenue[]): EntreeGrilleCampagne[] => ls.flatMap((l) => parId.get(l.initiative) ?? [])
  const lignes = entrees.map((e) => e.retenue)
  if (periode === 'annuelle') {
    const p = perimetreAnnuelle(cadre.exercice, lignes)
    return [
      { groupe: 'retenues_ou_projetees' as const, lignes: de(p.retenuesOuProjetees), compte: true },
      { groupe: 'ni_retenues_ni_projetees' as const, lignes: de(p.autres), compte: false },
    ]
  }
  const p = perimetreCampagnePeriode(cadre.exercice, periode, trimestresPeriode(cadre.exercice, periode), lignes)
  return [
    { groupe: 'engagees_avant' as const, lignes: de(p.engageesAvant), compte: true },
    { groupe: 'retenues' as const, lignes: de(p.retenues), compte: true },
    { groupe: 'a_arbitrer_dabord' as const, lignes: de(p.aArbitrerDabord), compte: false },
    { groupe: 'autres' as const, lignes: de(p.autres), compte: false },
  ]
}

/**
 * RG-VAR-05 à 09 : la grille d'une campagne de l'exercice (`undefined` si elle n'existe pas). Classique : un bloc, base de la campagne (période) ou disponible
 * (annuelle). Par portefeuille : un bloc par portefeuille de la campagne, base du portefeuille (période) ou enveloppe (annuelle) ; dans l'annuelle, un bloc sans
 * portefeuille pour les initiatives hors des portefeuilles de l'exercice, s'il y en a. `lignesPeriode` : toutes les lignes de l'exercice (passé, bases).
 */
export const grilleCampagne = (
  cadre: CadrePeriode, lignesPeriode: readonly LignePeriode[], periode: PeriodeCampagne, entrees: readonly EntreeGrilleCampagne[], criteres: CriteresGrilleCampagne,
): BlocCampagneCalcule[] | undefined => {
  const c = campagneDe(cadre.exercice, periode)
  if (c === undefined) return undefined
  const annuelle = periode === 'annuelle'
  if (criteres.affichage === 'classique') {
    const base = annuelle ? cadre.disponible : (syntheseDeCampagne(cadre, lignesPeriode, periode)?.base ?? null)
    return [construireBloc(null, base, periode, groupesDe(cadre, periode, entrees), criteres.tri, annuelle ? cadre.exercice.id : null)]
  }
  const codes = portefeuillesDeCampagne(cadre.exercice, c)
  const blocs = codes.map((p) => {
    const base = annuelle ? enveloppeDe(cadre, p) : baseAffichee(cadre, lignesPeriode, p, periode)
    return construireBloc(p, base, periode, groupesDe(cadre, periode, entrees.filter((e) => e.retenue.portefeuille === p)), criteres.tri, annuelle ? cadre.exercice.id : null)
  })
  const hors = annuelle ? entrees.filter((e) => e.retenue.portefeuille === null || !codes.includes(e.retenue.portefeuille)) : []
  return hors.length === 0 ? blocs : [...blocs, construireBloc(null, null, periode, groupesDe(cadre, periode, hors), criteres.tri, cadre.exercice.id)]
}

