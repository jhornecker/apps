import {
  candidatesReprise, dureePeriode, PERIODES_CAMPAGNE, debutPeriode, err, ExerciceId, idCampagne, lireCampagneId, naturePeriode, ok, periodesAOuvrir, portefeuillesDeCampagne, sansBudget,
  trimestresPeriode, type CampagneId, type EtatCampagne, type Exercice, type IniId, type LigneRetenue, type NatureCampagne, type PeriodeAOuvrir, type PeriodeCampagne,
  type Result, type Trimestre,
} from '@cadre/domaine'
import { z } from 'zod'
import { validation, type ErreurCommande } from '../commandes/commun.ts'
import { exigerBudget } from '../extensions.ts'
import { autoriser } from '../securite/autoriser.ts'
import { calculerLignes, lireExerciceIndex } from './budget-initiative.ts'
import type { DepsRequete } from './commun.ts'

// Campagnes de l'exercice (UX-E04-F11) et reprise proposée des engagées (UX-E04-F12 Q2) : lectures. Les montants (base, retenu, atterrissage) viennent de F13.

export type InitiativeCitee = { readonly id: IniId; readonly titre: string }

export type LigneCampagneExercice = {
  readonly id: CampagneId
  readonly periode: PeriodeCampagne
  readonly nature: NatureCampagne
  /** Rang (1 à 4) du premier trimestre dans l'exercice. */
  readonly debut: number
  readonly dureeTrimestres: number
  readonly trimestres: readonly Trimestre[]
  /** Annuelle : tous les portefeuilles de l'exercice. */
  readonly portefeuilles: readonly string[]
  readonly etat: EtatCampagne
  /** Initiatives rattachées à cette campagne (`campagneRetenue`). */
  readonly retenues: number
  /** RG-RET-10 (Q4) : initiatives vivantes sans coût chiffré, sur les portefeuilles de la campagne. */
  readonly sansBudget: { readonly nombre: number; readonly initiatives: readonly InitiativeCitee[] }
}

export type ListeCampagnes = { readonly exercice: ExerciceId; readonly campagnes: readonly LigneCampagneExercice[]; readonly aOuvrir: readonly PeriodeAOuvrir[] }

const EntreeExercice = z.strictObject({ exercice: ExerciceId })

/** Les initiatives visibles vues par les règles de campagne (F12), avec leurs montants sur l'exercice. */
export const lignesRetenue = async (deps: DepsRequete, exercice: Exercice): Promise<LigneRetenue[]> =>
  (await calculerLignes(deps, exercice)).map(({ initiative: i, montants }) => ({
    initiative: i.id, titre: i.titre, statut: i.statut, portefeuille: i.portefeuille, campagneRetenue: i.campagneRetenue, montants,
  }))

/** Nombre d'initiatives retenues dans la campagne. */
export const retenuesDans = (lignes: readonly LigneRetenue[], campagne: CampagneId): number => lignes.filter((l) => l.campagneRetenue === campagne).length

const lireExercice = async (deps: DepsRequete, usecase: 'listerCampagnes' | 'listerRepriseEngagees', entree: { exercice: string }): Promise<Result<Exercice, ErreurCommande>> => {
  const acces = autoriser(deps, usecase, entree.exercice)
  if (!acces.ok) return acces
  const active = exigerBudget(deps)
  if (!active.ok) return active
  const lu = EntreeExercice.safeParse(entree)
  if (!lu.success) return err(validation('exercice', 'id_invalide'))
  return lireExerciceIndex(deps, lu.data.exercice)
}

/** Campagnes ouvertes ou clôturées de l'exercice, dans l'ordre des périodes, et les cases « à ouvrir » (F11 Q1 : calculées, jamais stockées). */
export const listerCampagnes =
  (deps: DepsRequete) =>
  async (entree: { exercice: string }): Promise<Result<ListeCampagnes, ErreurCommande>> => {
    const lu = await lireExercice(deps, 'listerCampagnes', entree)
    if (!lu.ok) return lu
    const exercice = lu.valeur
    const lignes = await lignesRetenue(deps, exercice)
    const rang = (p: PeriodeCampagne): number => PERIODES_CAMPAGNE.findIndex((d) => d.periode === p)
    // Les commandes rangent les campagnes par période ; un fichier retouché à la main peut ne pas l'être.
    const campagnes = exercice.campagnes.toSorted((a, b) => rang(a.periode) - rang(b.periode)).map((c): LigneCampagneExercice => {
      const id = idCampagne(exercice.id, c.periode)
      const sans = sansBudget(lignes, c.periode === 'annuelle' ? null : c.portefeuilles)
      return {
        id, periode: c.periode, nature: naturePeriode(c.periode), debut: debutPeriode(c.periode), dureeTrimestres: dureePeriode(c.periode),
        trimestres: trimestresPeriode(exercice, c.periode), portefeuilles: portefeuillesDeCampagne(exercice, c), etat: c.etat,
        retenues: retenuesDans(lignes, id), sansBudget: { nombre: sans.length, initiatives: sans },
      }
    })
    return ok({ exercice: exercice.id, campagnes, aOuvrir: periodesAOuvrir(exercice) })
  }

/** V12-7 (F12 Q2) : les engagées à proposer à l'ouverture de l'annuelle ; rien n'est écrit. */
export const repriseProposee = async (deps: DepsRequete, exercice: Exercice): Promise<readonly (InitiativeCitee & { readonly portefeuille: string | null })[]> =>
  candidatesReprise(exercice, await lignesRetenue(deps, exercice)).map((l) => ({ id: l.initiative, titre: l.titre, portefeuille: l.portefeuille }))

/** Les initiatives engagées que Cadre propose de retenir (liste décochable, un geste : `reprendreEngagees`). */
export const listerRepriseEngagees =
  (deps: DepsRequete) =>
  async (entree: { exercice: string }): Promise<Result<{ readonly exercice: ExerciceId; readonly initiatives: readonly (InitiativeCitee & { readonly portefeuille: string | null })[] }, ErreurCommande>> => {
    const lu = await lireExercice(deps, 'listerRepriseEngagees', entree)
    if (!lu.ok) return lu
    return ok({ exercice: lu.valeur.id, initiatives: await repriseProposee(deps, lu.valeur) })
  }

/** L'exercice d'une campagne (`EXE-2027-T1` → `EXE-2027`). */
export const exerciceDeCampagne = (id: CampagneId): ExerciceId => lireCampagneId(id).exercice
