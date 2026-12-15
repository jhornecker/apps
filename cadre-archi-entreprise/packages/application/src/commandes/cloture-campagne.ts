import {
  arbitrageBudgetaire, atterrissageExercice, bilanDeCampagne, Cliche as ClicheSchema, CampagneId, campagneDe, cloturer, controlerCloture, controlerClotureExercice, DecisionId, err, ExerciceId, idCampagne,
  figerTjm, InstanceId, lireCampagneId, ok, referenceActe, syntheseDeCampagne,
  type ArbitrageBudgetaire, type Cliche, type ClicheBudget, type ClotureCampagne, type DateIso, type Exercice, type Instance, type NatureCliche, type PeriodeCampagne, type Result, type SnapshotsActes,
  designeeAuteur,
} from '@cadre/domaine'
import { z } from 'zod'
import { exigerBudget } from '../extensions.ts'
import type { DepotDocumentsFiges } from '../ports/depot-documents-figes.ts'
import type { Journal } from '../ports/journal.ts'
import { chargerCampagne, type DepsCampagne } from '../requetes/campagne.ts'
import { exerciceCalcul } from '../requetes/tjm-exercice.ts'
import { actesDeLaCampagne, photoCourante, snapshotsDe, type DepsSnapshots } from '../requetes/snapshots.ts'
import { chargerPeriode } from '../requetes/synthese-campagnes.ts'
import { autoriser } from '../securite/autoriser.ts'
import type { Action } from '../securite/permissions.ts'
import { depotCliches, prochainIdFige, preparerCliche } from './cliches.ts'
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

type LectureCloture = { readonly courant: Exercice; readonly campagne: CampagneId; readonly seance: Instance | null }

/** 1. Lecture et contrôles, avant toute écriture. Déjà clôturée : le résultat est rendu tel quel, rien n'est écrit. */
const lireCloture = async (deps: DepsClotureCampagne, exerciceId: string, periode: PeriodeCampagne, lu: Lue): Promise<Result<LectureCloture | ResultatCloture, ErreurCommande>> => {
  const lue = await charger(deps.depot, exerciceId, 'exercice')
  if (!lue.ok) return lue
  const courant: Exercice = lue.valeur
  const campagne = idCampagne(courant.id, periode)
  const controle = periode === 'annuelle' ? controlerClotureExercice(courant) : controlerCloture(courant, periode)
  if (!controle.ok) return controle
  if (controle.valeur === 'deja_cloturee') return ok({ campagne, dejaCloturee: true, cloture: campagneDe(courant, periode)?.cloture ?? null, exercice: courant })
  if (lu.empreinte !== undefined && lu.empreinte !== empreinteObjet(courant)) return err({ code: 'conflit_modification', id: courant.id })
  if (lu.seance === undefined) return ok({ courant, campagne, seance: null })
  const s = await charger(deps.depot, lu.seance, 'instance')
  return s.ok ? ok({ courant, campagne, seance: s.valeur }) : s
}

type Photo = { readonly bilan: ClotureCampagne['bilan']; readonly budget: Cliche['budget']; readonly final: Cliche }

/** 2. Bilan (RG-CLO-01) et photo : le cliché final porte la campagne et son bilan. */
const photographier = async (deps: DepsClotureCampagne, depot: DepotDocumentsFiges<Cliche>, courant: Exercice, campagne: CampagneId, periode: PeriodeCampagne, auteur: string): Promise<Result<Photo, ErreurCommande>> => {
  const charge = await chargerCampagne(deps, courant.id)
  if (!charge.ok) return charge
  const { cadre, lignes } = chargerPeriode(charge.valeur)
  const synthese = syntheseDeCampagne(cadre, lignes, periode)
  if (synthese === undefined) return err({ code: 'objet_introuvable', id: campagne })
  const bilan = bilanDeCampagne(synthese, atterrissageExercice(cadre, lignes))
  const budget = { ...(await photoCourante(deps, courant)), campagne: { campagne, bilan } }
  const natureFinale: NatureCliche = periode === 'annuelle' ? 'cloture_exercice' : 'cloture_campagne'
  const motifCliche = periode === 'annuelle' ? courant.titre : campagne
  const final = await preparerCliche(deps, depot, { motif: motifCliche, auteur, budget: { nature: natureFinale, officiel: natureFinale === 'cloture_exercice', restaure: null, budget } })
  return final.ok ? ok({ bilan, budget, final: final.valeur }) : final
}

type Figes = { readonly existants: readonly ClicheBudget<Cliche>[]; readonly actes: SnapshotsActes; readonly memePhoto: (c: Cliche) => Cliche | null }

/** Rejouer après un échec : un cliché de même nature et de même photo, qu'aucune décision n'acte (sa décision a été retirée par la compensation), est réutilisé. */
const clichesFiges = async (deps: DepsClotureCampagne, exerciceId: Exercice['id']): Promise<Figes> => {
  const existants = await snapshotsDe(deps, exerciceId)
  const actes = await actesDeLaCampagne(deps)
  const memePhoto = (c: Cliche): Cliche | null =>
    existants.find((x) => x.nature === c.nature && !actes.has(x.id) && JSON.stringify(x.budget) === JSON.stringify(c.budget)) ?? null
  return { existants, actes, memePhoto }
}

/** 3. Décision (RG-CLO-01, V15-5) : différentiel depuis la référence (RG-SNP-08), motif dans le corps. */
const decisionDeCloture = (id: DecisionId, lu: Lue, auteur: string, seance: Instance | null, aujourdhui: DateIso, arbitrage: ArbitrageBudgetaire) => ({
  id, type: 'decision', typeDecision: 'arbitrage_budgetaire', statut: 'acceptee', titre: lu.titre, corps: corpsDecisionCloture(lu.motif), decideur: designeeAuteur(auteur),
  typeInstance: seance?.typeInstance ?? null, portefeuille: seance?.portefeuille ?? null, dateDecision: aujourdhui, arbitrageBudgetaire: arbitrage,
  liens: seance === null ? [] : [{ type: 'inscrit_a', cible: seance.id, ordre: null, dureeMin: null, issue: 'accepte' }],
  trace: [evenementDecision({ statut: 'brouillon' }, { date: aujourdhui, auteur }, { nature: 'issue', vers: 'acceptee', motif: '', issue: 'accepte', revue: seance?.id ?? null })],
  creeLe: aujourdhui, creePar: auteur,
})

const arbitrageDeCloture = (snapshotFinal: Cliche, budget: Cliche['budget'], existants: Figes['existants'], actes: Figes['actes'], campagne: CampagneId, bilan: ClotureCampagne['bilan']): ArbitrageBudgetaire => {
  const cibleDecision = { ...snapshotFinal, budget }
  return arbitrageBudgetaire(cibleDecision, referenceActe([...existants.filter((x) => x.id !== snapshotFinal.id), cibleDecision], cibleDecision, actes), {
    campagne, ecartAtterrissage: bilan.ecartAtterrissage,
  })
}

type Projection = { readonly projection: Cliche | null; readonly projectionExistante: Cliche | null }

/** 4. Snapshot « Projection après » (V15-4) : même photo et même campagne que le cliché final, nature `projection_periode`, ID suivant ; réutilisé s'il existe. */
const preparerProjection = async (depot: DepotDocumentsFiges<Cliche>, aujourdhui: DateIso, final: Cliche, finalExistant: Cliche | null, memePhoto: Figes['memePhoto'], periode: PeriodeCampagne): Promise<Result<Projection, ErreurCommande>> => {
  if (periode === 'annuelle') return ok({ projection: null, projectionExistante: null })
  const candidat = { ...final, nature: 'projection_periode' as const }
  const projectionExistante = finalExistant === null ? null : memePhoto(candidat)
  if (projectionExistante !== null) return ok({ projection: null, projectionExistante })
  const liste = await depot.lister()
  const id = prochainIdFige(aujourdhui.slice(0, 4), finalExistant === null ? [...liste, final] : liste)
  const valide = ClicheSchema.safeParse({ ...candidat, id })
  return valide.success ? ok({ projection: valide.data, projectionExistante: null }) : err(validation('projection', 'valeur_invalide'))
}

const idProjection = (p: Projection): ClotureCampagne['projection'] => p.projectionExistante?.id ?? p.projection?.id ?? null

type Ecritures = {
  readonly courant: Exercice
  readonly clos: Exercice
  readonly campagne: CampagneId
  readonly periode: PeriodeCampagne
  readonly decisionId: DecisionId
  readonly decision: object
  readonly clichesAFiger: readonly Cliche[]
  readonly motif: string | undefined
}

/** 6. Écritures, avec compensation : la décision, puis l'exercice, puis les clichés ; un échec ou une exception défait l'exercice puis la décision. */
const ecrireAvecCompensation = async (deps: DepsClotureCampagne, action: Action, auteur: string, depot: DepotDocumentsFiges<Cliche>, e: Ecritures): Promise<Result<ResultatCloture, ErreurCommande>> => {
  const { courant, clos, campagne, decisionId } = e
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
  const echec = async <R extends { readonly ok: false }>(resultat: R): Promise<R> => {
    await defaire()
    return resultat
  }
  // Les drapeaux sont posés avant chaque écriture : une écriture faite à moitié (fichier écrit, index en échec) est défaite aussi.
  // Un ID déjà pris n'est jamais compensé (la décision d'un autre ne doit pas être retirée).
  if ((await deps.depot.lire(decisionId)).ok) return err({ code: 'objet_deja_existant', id: decisionId })
  decisionEcrite = true
  const ecrite = await essayer(decisionId, () => creerAvecId(deps, decisionId, e.decision, auteur))
  if (!ecrite.ok) return echec(ecrite)
  exerciceEcrit = true
  const ecrit = await essayer(courant.id, () => ecrireObjet(deps, clos, auteur, noteAction(action, e.motif === undefined ? {} : { motif: e.motif })))
  if (!ecrit.ok) return echec(ecrit)
  for (const cliche of e.clichesAFiger) {
    const fige = await essayer(cliche.id, async () => depot.ajouter(cliche))
    if (!fige.ok) return echec(fige)
  }
  return ok({ campagne, dejaCloturee: false, cloture: campagneDe(clos, e.periode)?.cloture ?? null, exercice: clos })
}

const cloreSousVerrou = async (deps: DepsClotureCampagne, action: Action, auteur: string, exerciceId: string, periode: PeriodeCampagne, lu: Lue): Promise<Result<ResultatCloture, ErreurCommande>> => {
  const depot = depotCliches(deps)
  if (!depot.ok) return depot
  return enEcriture(async () => {
    const lecture = await lireCloture(deps, exerciceId, periode, lu)
    if (!lecture.ok) return lecture
    if ('dejaCloturee' in lecture.valeur) return ok(lecture.valeur)
    const { courant, campagne, seance } = lecture.valeur
    const aujourdhui = deps.horloge.aujourdhui()
    const photo = await photographier(deps, depot.valeur, courant, campagne, periode, auteur)
    if (!photo.ok) return photo
    const { bilan, budget, final } = photo.valeur
    const { existants, actes, memePhoto } = await clichesFiges(deps, courant.id)
    const finalExistant = memePhoto(final)
    const snapshotFinal = finalExistant ?? final
    const arbitrage = arbitrageDeCloture(snapshotFinal, budget, existants, actes, campagne, bilan)
    const decisionId = DecisionId.parse(await prochainId(deps.depot, 'decision'))
    const decision = decisionDeCloture(decisionId, lu, auteur, seance, aujourdhui, arbitrage)
    const proj = await preparerProjection(depot.valeur, aujourdhui, final, finalExistant, memePhoto, periode)
    if (!proj.ok) return proj
    const { projection } = proj.valeur
    // 5. Exercice clôturé : la campagne porte sa clôture (bilan, clichés, décision, séance).
    const cloture: ClotureCampagne = {
      le: deps.horloge.maintenant(), par: auteur, snapshot: snapshotFinal.id, projection: idProjection(proj.valeur), decision: decisionId,
      seance: seance?.id ?? null, bilan,
    }
    // UX-E34 (RG-TJM-05) : la clôture de l'exercice fige ses TJM dans la même écriture (la photo déjà posée par la conversion, ou le Paramétrage courant), aucun chiffre passé ne bouge.
    const clos0 = cloturer(courant, periode, cloture)
    const candidat = periode === 'annuelle' ? { ...clos0, tjmFige: figerTjm((await exerciceCalcul(deps, courant)).tjm, deps.horloge.maintenant(), 'cloture') } : clos0
    const prepare = await preparer(deps, candidat, auteur)
    if (!prepare.ok) return prepare
    const clos = prepare.valeur
    if (clos.type !== 'exercice') return err(validation('exercice', 'valeur_invalide'))
    const clichesAFiger = [...(finalExistant === null ? [final] : []), ...(projection === null ? [] : [projection])]
    return ecrireAvecCompensation(deps, action, auteur, depot.valeur, { courant, clos, campagne, periode, decisionId, decision, clichesAFiger, motif: lu.motif })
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
