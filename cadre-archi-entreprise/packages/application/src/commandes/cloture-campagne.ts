import {
  arbitrageBudgetaire, atterrissageExercice, bilanDeCampagne, Cliche as ClicheSchema, CampagneId, campagneDe, cloturer, controlerCloture, controlerClotureExercice, DecisionId, err, ExerciceId, idCampagne,
  InstanceId, lireCampagneId, ok, referenceActe, syntheseDeCampagne,
  type Cliche, type ClotureCampagne, type Exercice, type Instance, type NatureCliche, type PeriodeCampagne, type Result,
} from '@cadre/domaine'
import { z } from 'zod'
import { exigerBudget } from '../extensions.ts'
import type { Journal } from '../ports/journal.ts'
import { chargerCampagne, type DepsCampagne } from '../requetes/campagne.ts'
import { actesDeLaCampagne, photoCourante, snapshotsDe, type DepsSnapshots } from '../requetes/snapshots.ts'
import { chargerPeriode } from '../requetes/synthese-campagnes.ts'
import { autoriser } from '../securite/autoriser.ts'
import type { Action } from '../securite/permissions.ts'
import { depotCliches, preparerCliche } from './cliches.ts'
import { prochainIdFige } from './compositions.ts'
import { charger, creerAvecId, ecrireObjet, enEcriture, noteAction, preparer, prochainId, validation, type DepsEcriture, type ErreurCommande } from './commun.ts'
import { empreinteObjet } from './empreinte.ts'
import { evenementDecision } from './trace-decision.ts'

// Clôture d'une campagne de période et de l'exercice (UX-E04-F15, RG-CLO-01 à 10, Q1 à Q7 ; LLD `docs/lld/UX-E04-F15.md` V15-1 à V15-12). Une commande, plusieurs
// effets, sous le verrou global. Tout est calculé et validé avant la première écriture (bilan, cliché final, décision, exercice). Écritures, dans l'ordre :
// (1) décision d'arbitrage budgétaire `acceptee` ; (2) exercice (campagne `cloturee` + `cloture`, l'annuelle clôt l'exercice) ; (3) snapshot final ;
// (4) snapshot « Projection après » (campagne de période seulement). Un échec ou une exception en (2) à (4) défait (2) puis (1). Un cliché ne se supprime pas :
// rejouer réutilise un cliché déjà écrit de même nature et de même photo.

export type DepsClotureCampagne = DepsCampagne & DepsSnapshots & DepsEcriture & { journalTechnique?: Journal | undefined }

export const TITRE_CLOTURE_MAX = 300
export const MOTIF_CLOTURE_MAX = 4000

const Facultatif = <T extends z.ZodType>(s: T) => z.preprocess((v) => (typeof v === 'string' && v.trim() === '' ? undefined : v), s.optional())
const Commun = {
  empreinte: z.string().min(1).max(64).optional(),
  seance: InstanceId.optional(),
  titre: z.string().trim().min(1).max(TITRE_CLOTURE_MAX),
  motif: Facultatif(z.string().trim().max(MOTIF_CLOTURE_MAX)),
}
const EntreeCampagne = z.strictObject({ campagne: CampagneId, ...Commun })
const EntreeExercice = z.strictObject({ exercice: ExerciceId, ...Commun })
export type EntreeCloturerCampagne = z.input<typeof EntreeCampagne>
export type EntreeCloturerExercice = z.input<typeof EntreeExercice>

export type ResultatCloture = {
  readonly campagne: CampagneId
  /** V15-8 : la campagne était déjà clôturée, rien n'a été écrit. */
  readonly dejaCloturee: boolean
  /** Nulle : campagne clôturée avant L9 (sans bilan figé). */
  readonly cloture: ClotureCampagne | null
  readonly exercice: Exercice
}

type Lue = { readonly empreinte?: string | undefined; readonly seance?: string | undefined; readonly titre: string; readonly motif?: string | undefined }

const invalide = (erreur: z.ZodError): ErreurCommande => {
  const chemin = erreur.issues[0]?.path.join('.') ?? ''
  return validation(chemin, chemin === 'titre' ? 'motif_requis' : 'valeur_invalide')
}

/** Une écriture qui lève devient une erreur retournée : la compensation s'applique comme pour tout autre échec. */
const essayer = async <T>(id: string, ecrire: () => Promise<Result<T, ErreurCommande>>): Promise<Result<T, ErreurCommande>> => {
  try {
    return await ecrire()
  } catch {
    return err({ code: 'fichier_invalide', id, detail: 'exception_ecriture' })
  }
}

/** V15-5 : le motif de l'écart va dans le corps markdown de la décision, sous un titre fixe (aucun champ ajouté). */
export const corpsDecisionCloture = (motif: string | undefined): string => (motif === undefined ? '' : `## Motif de l'écart\n\n${motif}\n`)

const cloreSousVerrou = async (deps: DepsClotureCampagne, action: Action, auteur: string, exerciceId: string, periode: PeriodeCampagne, lu: Lue): Promise<Result<ResultatCloture, ErreurCommande>> => {
  const depot = depotCliches(deps)
  if (!depot.ok) return depot
  return enEcriture(async () => {
    // 1. Lecture et contrôles, avant toute écriture.
    const lue = await charger(deps.depot, exerciceId, 'exercice')
    if (!lue.ok) return lue
    const courant: Exercice = lue.valeur
    const campagne = idCampagne(courant.id, periode)
    const controle = periode === 'annuelle' ? controlerClotureExercice(courant) : controlerCloture(courant, periode)
    if (!controle.ok) return controle
    if (controle.valeur === 'deja_cloturee') return ok({ campagne, dejaCloturee: true, cloture: campagneDe(courant, periode)?.cloture ?? null, exercice: courant })
    if (lu.empreinte !== undefined && lu.empreinte !== empreinteObjet(courant)) return err({ code: 'conflit_modification', id: courant.id })
    let seance: Instance | null = null
    if (lu.seance !== undefined) {
      const s = await charger(deps.depot, lu.seance, 'instance')
      if (!s.ok) return s
      seance = s.valeur
    }
    const aujourdhui = deps.horloge.aujourdhui()
    // 2. Bilan (RG-CLO-01) et photo : le cliché final porte la campagne et son bilan.
    const charge = await chargerCampagne(deps, courant.id)
    if (!charge.ok) return charge
    const { cadre, lignes } = chargerPeriode(charge.valeur)
    const synthese = syntheseDeCampagne(cadre, lignes, periode)
    if (synthese === undefined) return err({ code: 'objet_introuvable', id: campagne })
    const atterrissage = atterrissageExercice(cadre, lignes)
    const bilan = bilanDeCampagne(synthese, atterrissage)
    const budget = { ...(await photoCourante(deps, courant)), campagne: { campagne, bilan } }
    const natureFinale: NatureCliche = periode === 'annuelle' ? 'cloture_exercice' : 'cloture_campagne'
    const motifCliche = periode === 'annuelle' ? courant.titre : campagne
    const final = await preparerCliche(deps, depot.valeur, { motif: motifCliche, auteur, budget: { nature: natureFinale, officiel: natureFinale === 'cloture_exercice', restaure: null, budget } })
    if (!final.ok) return final
    // Rejouer après un échec : un cliché de même nature et de même photo, qu'aucune décision n'acte (sa décision a été retirée par la compensation), est réutilisé.
    const existants = await snapshotsDe(deps, courant.id)
    const actes = await actesDeLaCampagne(deps)
    const memePhoto = (c: Cliche): Cliche | null =>
      existants.find((x) => x.nature === c.nature && !actes.has(x.id) && JSON.stringify(x.budget) === JSON.stringify(c.budget)) ?? null
    const finalExistant = memePhoto(final.valeur)
    const snapshotFinal = finalExistant ?? final.valeur
    // 3. Décision (RG-CLO-01, V15-5) : différentiel depuis la référence (RG-SNP-08), motif dans le corps.
    const cibleDecision = { ...snapshotFinal, budget }
    const arbitrage = arbitrageBudgetaire(cibleDecision, referenceActe([...existants.filter((x) => x.id !== snapshotFinal.id), cibleDecision], cibleDecision, actes), {
      campagne, ecartAtterrissage: bilan.ecartAtterrissage,
    })
    const decisionId = DecisionId.parse(await prochainId(deps.depot, 'decision'))
    const decision = {
      id: decisionId, type: 'decision', typeDecision: 'arbitrage_budgetaire', statut: 'acceptee', titre: lu.titre, corps: corpsDecisionCloture(lu.motif), decideur: auteur,
      typeInstance: seance?.typeInstance ?? null, portefeuille: seance?.portefeuille ?? null, dateDecision: aujourdhui, arbitrageBudgetaire: arbitrage,
      liens: seance === null ? [] : [{ type: 'inscrit_a', cible: seance.id, ordre: null, dureeMin: null, issue: 'accepte' }],
      trace: [evenementDecision({ statut: 'brouillon' }, { date: aujourdhui, auteur }, { nature: 'issue', vers: 'acceptee', motif: '', issue: 'accepte', revue: seance?.id ?? null })],
      creeLe: aujourdhui, creePar: auteur,
    }
    // 4. Snapshot « Projection après » (V15-4) : même photo et même campagne que le cliché final, nature `projection_periode`, ID suivant ; réutilisé s'il existe.
    let projection: Cliche | null = null
    let projectionExistante: Cliche | null = null
    if (periode !== 'annuelle') {
      const candidat = { ...final.valeur, nature: 'projection_periode' as const }
      projectionExistante = finalExistant === null ? null : memePhoto(candidat)
      if (projectionExistante === null) {
        const liste = await depot.valeur.lister()
        const id = prochainIdFige('CLI', aujourdhui.slice(0, 4), finalExistant === null ? [...liste, final.valeur] : liste)
        const valide = ClicheSchema.safeParse({ ...candidat, id })
        if (!valide.success) return err(validation('projection', 'valeur_invalide'))
        projection = valide.data
      }
    }
    const idProjection = projectionExistante?.id ?? projection?.id ?? null
    // 5. Exercice clôturé : la campagne porte sa clôture (bilan, clichés, décision, séance).
    const cloture = (projection: ClotureCampagne['projection']): ClotureCampagne => ({
      le: deps.horloge.maintenant(), par: auteur, snapshot: snapshotFinal.id, projection, decision: decisionId,
      seance: seance?.id ?? null, bilan,
    })
    const prepare = await preparer(deps, cloturer(courant, periode, cloture(idProjection)), auteur)
    if (!prepare.ok) return prepare
    const clos = prepare.valeur
    if (clos.type !== 'exercice') return err(validation('exercice', 'valeur_invalide'))
    // 6. Écritures, avec compensation.
    let decisionEcrite = false
    let exerciceEcrit = false
    const defaire = async (): Promise<void> => {
      const signaler = (etape: string): void => deps.journalTechnique?.ecrire('avertissement', 'cloture_compensation_echec', { campagne, etape })
      // L'exercice n'est réécrit que s'il a changé sur disque : une écriture qui a échoué ne laisse pas de version d'historique en trop.
      if (exerciceEcrit) {
        const relu = await charger(deps.depot, courant.id, 'exercice').catch(() => null)
        if (relu === null || !relu.ok || empreinteObjet(relu.valeur) !== empreinteObjet(courant)) {
          const retabli = await essayer(courant.id, () => ecrireObjet(deps, courant, auteur, noteAction(action)))
          if (!retabli.ok) signaler('exercice')
        }
      }
      if (decisionEcrite) {
        try {
          const retire = await deps.depot.supprimer(decisionId, auteur)
          if (retire.ok) await deps.index.retirer(decisionId)
          else if (retire.erreur.code !== 'objet_introuvable') signaler('decision')
        } catch {
          signaler('decision')
        }
      }
    }
    // Les drapeaux sont posés avant chaque écriture : une écriture faite à moitié (fichier écrit, index en échec) est défaite aussi.
    // Un ID déjà pris n'est jamais compensé (la décision d'un autre ne doit pas être retirée).
    if ((await deps.depot.lire(decisionId)).ok) return err({ code: 'objet_deja_existant', id: decisionId })
    decisionEcrite = true
    const ecrite = await essayer(decisionId, () => creerAvecId(deps, decisionId, decision, auteur))
    if (!ecrite.ok) {
      await defaire()
      return ecrite
    }
    exerciceEcrit = true
    const ecrit = await essayer(courant.id, () => ecrireObjet(deps, clos, auteur, noteAction(action, lu.motif === undefined ? {} : { motif: lu.motif })))
    if (!ecrit.ok) {
      await defaire()
      return ecrit
    }
    if (finalExistant === null) {
      const fige = await essayer(final.valeur.id, async () => depot.valeur.ajouter(final.valeur))
      if (!fige.ok) {
        await defaire()
        return fige
      }
    }
    if (projection !== null) {
      const fige = await essayer(projection.id, async () => depot.valeur.ajouter(projection))
      if (!fige.ok) {
        await defaire()
        return fige
      }
    }
    return ok({ campagne, dejaCloturee: false, cloture: campagneDe(clos, periode)?.cloture ?? null, exercice: clos })
  })
}

/**
 * RG-CLO-01 à 06, 09, 10 : clôture une campagne de période : bilan figé dans l'exercice, snapshot final, snapshot « Projection après », décision d'arbitrage
 * budgétaire (séance facultative, motif de l'écart dans le corps). Idempotente : une campagne déjà clôturée rend sa clôture sans rien écrire.
 */
export const cloturerCampagne =
  (deps: DepsClotureCampagne) =>
  async (entree: EntreeCloturerCampagne): Promise<Result<ResultatCloture, ErreurCommande>> => {
    const acces = autoriser(deps, 'cloturerCampagne', typeof entree.campagne === 'string' ? entree.campagne : undefined)
    if (!acces.ok) return acces
    const active = exigerBudget(deps)
    if (!active.ok) return active
    const lu = EntreeCampagne.safeParse(entree)
    if (!lu.success) return err(invalide(lu.error))
    const { exercice, periode } = lireCampagneId(lu.data.campagne)
    // L'annuelle se clôture par `cloturerExercice` (RG-CLO-07).
    if (periode === 'annuelle') return err(validation('campagne', 'campagne_annuelle'))
    return cloreSousVerrou(deps, 'cloturerCampagne', acces.valeur.id, exercice, periode, lu.data)
  }

/**
 * RG-CLO-07, 08, Q4, Q6 : clôture l'annuelle, ce qui clôt l'exercice : décision, cliché officiel `cloture_exercice`, bilan figé ; refusée tant qu'une campagne de
 * période est en cours. Le passage à N+1 reste un geste à part (`ouvrirExerciceSuivant`).
 */
export const cloturerExercice =
  (deps: DepsClotureCampagne) =>
  async (entree: EntreeCloturerExercice): Promise<Result<ResultatCloture, ErreurCommande>> => {
    const acces = autoriser(deps, 'cloturerExercice', typeof entree.exercice === 'string' ? entree.exercice : undefined)
    if (!acces.ok) return acces
    const active = exigerBudget(deps)
    if (!active.ok) return active
    const lu = EntreeExercice.safeParse(entree)
    if (!lu.success) return err(invalide(lu.error))
    return cloreSousVerrou(deps, 'cloturerExercice', acces.valeur.id, lu.data.exercice, 'annuelle', lu.data)
  }
