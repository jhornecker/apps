import {
  rattacherAuxLots,
  apresChangementDeDemarrage, apresChangementDeDuree, decalerDemarrage, tailleApresChangementDeLots, AnnotationArbitrage, contexteMontants, CodeParametre, coutTotalDemande, DureeTrimestres, err, etalementFige, ExerciceId, IniId, ok, Pourcentage, RunInitiative, SousEnveloppe, StatutBudget, statutBudgetCoherent, Trimestre, trimestresDeLExercice, trimestresDepuis,
  type Exercice as ExerciceObjet, type Initiative, type Result,
} from '@cadre/domaine'
import { z } from 'zod'
import { budgetActif, exigerBudget } from '../extensions.ts'
import { autoriser } from '../securite/autoriser.ts'
import type { Action } from '../securite/permissions.ts'
import { charger, ecrireObjet, enEcriture, noteAction, preparer, refuserSiFinal, validation, type DepsEcriture, type ErreurCommande } from './commun.ts'
import { empreinteObjet } from './empreinte.ts'
import { roleSurObjet } from './modifier-objet.ts'
import type { Utilisateur } from '../ports/identite.ts'
import { roleArchitecteOuPorteurDeLaSienne } from '../securite/role-initiative.ts'
import { lireExerciceIndex } from '../requetes/budget-initiative.ts'
import { exerciceCalcul } from '../requetes/tjm-exercice.ts'
import { tousVisibles } from '../requetes/commun.ts'

// Extension Budget (UX-E04-F02) : saisie du chiffrage d'une initiative (sous-enveloppes, run, démarrage, statut budget, % transverses).
// Rien ne bloque une saisie sur le fond : seuls le format et le rôle sont contrôlés ; les écarts sont des alertes de lecture.

const FINALS = ['cloturee', 'abandonnee']
const Empreinte = z.string().min(1).max(64).optional()

/** Exercice sur lequel l'utilisateur travaille (fiche, onglet Budget) : s'il est clos, l'écriture est refusée (`etat_incompatible`). */
const Exercice = ExerciceId.optional()

const EntreeSousEnveloppes = z.strictObject({ id: IniId, empreinte: Empreinte, exercice: Exercice, sousEnveloppes: z.array(SousEnveloppe).max(20) })
const EntreeRun = z.strictObject({ id: IniId, empreinte: Empreinte, exercice: Exercice, run: RunInitiative.nullable() })
const EntreeDemarrage = z.strictObject({ id: IniId, empreinte: Empreinte, exercice: Exercice, demarrage: Trimestre.nullable(), dureeTrimestres: DureeTrimestres.optional() })
const EntreeStatut = z.strictObject({ id: IniId, empreinte: Empreinte, statut: StatutBudget.nullable() })
const EntreeTransverses = z.strictObject({ id: IniId, empreinte: Empreinte, exercice: Exercice, transversesPct: z.record(CodeParametre, Pourcentage).optional(), enPlus: z.boolean().optional() })

export type EntreeDefinirSousEnveloppes = Omit<z.input<typeof EntreeSousEnveloppes>, 'id'> & { id: IniId }
export type EntreeDefinirRunInitiative = Omit<z.input<typeof EntreeRun>, 'id'> & { id: IniId }
export type EntreeDefinirDemarrage = Omit<z.input<typeof EntreeDemarrage>, 'id'> & { id: IniId }
export type EntreeDefinirStatutBudget = Omit<z.input<typeof EntreeStatut>, 'id'> & { id: IniId }
export type EntreeDefinirTransversesInitiative = Omit<z.input<typeof EntreeTransverses>, 'id'> & { id: IniId }

/** `dispenses` : rôles qui n'ont pas à être « sur l'objet » (le décideur annote toute initiative ; le porteur, seulement les siennes). */
export type Garde = {
  readonly porteurSeulementSurLesSiennes: boolean
  readonly dispenses?: readonly string[]
  /** UX-E04-F14 (Q5) : le chef de projet (porteur ou créateur) agit sur la sienne quel que soit son statut non final, pas seulement en brouillon, qualification ou instruction. */
  readonly porteurTousStatuts?: boolean
  /** UX-E12-F01 : la commande porte sur une donnée de l'initiative (le démarrage), pas sur le budget : l'extension Budget n'est pas exigée. */
  readonly sansBudget?: boolean
}

/** Rôle sur l'initiative pour une garde : `roleSurObjet`, ou, avec `porteurTousStatuts`, architecte ou porteur de la sienne (porteur ou créateur) sans condition de statut. */
const rolePourGarde = (i: Initiative, utilisateur: Utilisateur, garde: Garde): boolean =>
  garde.porteurTousStatuts === true ? roleArchitecteOuPorteurDeLaSienne(i, utilisateur) : roleSurObjet(i, utilisateur)

/**
 * Garde commune : rôle de la matrice, extension active, initiative chargée, rôle sur l'objet (architecte, ou porteur de la sienne),
 * initiative non finale, empreinte, puis écriture sous verrou.
 */
export const modifierInitiative = (
  deps: DepsEcriture, action: Action, id: IniId, empreinte: string | undefined, garde: Garde,
  transformer: (i: Initiative) => Result<Initiative, ErreurCommande> | Promise<Result<Initiative, ErreurCommande>>,
  motif?: string,
): Promise<Result<Initiative, ErreurCommande>> | Result<never, ErreurCommande> => {
  const acces = autoriser(deps, action, id)
  if (!acces.ok) return acces
  if (garde.sansBudget !== true) {
    const active = exigerBudget(deps)
    if (!active.ok) return active
  }
  const utilisateur = acces.valeur
  return enEcriture(async () => {
    const lue = await charger(deps.depot, id, 'initiative')
    if (!lue.ok) return lue
    if (garde.porteurSeulementSurLesSiennes && !rolePourGarde(lue.valeur, utilisateur, garde) && !(garde.dispenses ?? []).some((r) => utilisateur.roles.some((x) => x === r))) {
      deps.journal.refus({ utilisateur: utilisateur.id, usecase: action, raison: 'role_insuffisant', objet: id })
      return err({ code: 'non_autorise', usecase: action })
    }
    const final = refuserSiFinal(lue.valeur, FINALS)
    if (!final.ok) return final
    if (empreinte !== undefined && empreinte !== empreinteObjet(lue.valeur)) return err({ code: 'conflit_modification', id })
    const modifiee = await transformer(lue.valeur)
    if (!modifiee.ok) return modifiee
    // Une transformation qui rend l'initiative elle-même (geste idempotent, RG-RET-05) n'écrit rien.
    if (modifiee.valeur === lue.valeur) return ok(lue.valeur)
    const prepare = await preparer(deps, modifiee.valeur, utilisateur.id)
    if (!prepare.ok) return prepare
    const ecrit = await ecrireObjet(deps, prepare.valeur, utilisateur.id, noteAction(action, motif === undefined ? {} : { motif }))
    if (!ecrit.ok) return ecrit
    const ecrite = ecrit.valeur as Initiative
    return ok(ecrite)
  })
}

/**
 * Transformation de `definirDemarrage` : trimestre de démarrage (`null` : « à dater ») et, facultativement, durée de référence ; les lots datés
 * non livrés suivent le décalage (RG-DEM-04, `decalerDemarrage`). Partagée avec `arbitrerInitiatives`, le lissage et `calendrierApres` : une seule écriture.
 */
export const appliquerDemarrage = (i: Initiative, demarrage: Trimestre | null, dureeTrimestres?: DureeTrimestres): Initiative =>
  decalerDemarrage(dureeTrimestres === undefined ? i : { ...i, dureeTrimestres }, demarrage)

/**
 * RG-ETA-05 et RG-ETA-06 (F06) : l'étalement suit un changement de durée (annulé) ou de démarrage (conservé s'il reste valide). Le contexte est celui de
 * l'exercice de l'étalement, relu ici ; un exercice introuvable annule l'étalement (il ne pourrait plus être jugé).
 */
export const etalementApresChangement = async (deps: DepsEcriture, avant: Initiative, apres: Initiative): Promise<Initiative> => {
  if (avant.etalement === null) return apres
  const sansDuree = apresChangementDeDuree(avant, apres)
  if (sansDuree.etalement === null || avant.demarrage === apres.demarrage) return sansDuree
  const exercice = await lireExerciceIndex(deps, avant.etalement.exercice)
  if (!exercice.ok) return { ...sansDuree, etalement: null }
  return apresChangementDeDemarrage(avant, sansDuree, contexteMontants(await exerciceCalcul(deps, exercice.valeur), apres.portefeuille, apres.equipe))
}

/**
 * Refuse l'écriture quand l'exercice concerné est clos (`etat_incompatible`) ou introuvable. Ces données sont portées par l'initiative, pas par un exercice :
 * l'exercice désigné par la saisie (celui que la fiche affiche) est contrôlé ; **sans exercice désigné, le serveur retient celui que la fiche lit par défaut**
 * (le plus récent ouvert, à défaut le plus récent) et refuse s'il est clos, donc quand plus aucun exercice n'est ouvert. Aucun exercice : rien à figer.
 */
export const exerciceModifiable = async (deps: DepsEcriture, exercice: ExerciceId | undefined): Promise<Result<null, ErreurCommande>> => {
  if (exercice === undefined) {
    const tous = await tousVisibles(deps, 'exercice')
    if (tous.some((e) => e.statut !== 'clos')) return ok(null)
    const recent = [...tous].sort((a, b) => b.annee - a.annee)[0]
    return recent === undefined ? ok(null) : err({ code: 'etat_incompatible', id: recent.id, statut: recent.statut })
  }
  const lu = await lireExerciceIndex(deps, exercice)
  if (!lu.ok) return lu
  return lu.valeur.statut === 'clos' ? err({ code: 'etat_incompatible', id: lu.valeur.id, statut: lu.valeur.statut }) : ok(null)
}

/**
 * Les exercices qui portent l'initiative, déterminés par le serveur sans se fier à l'écran : celui de son étalement, ceux dont la reprise porte son run basculé et,
 * si son budget est **engagé**, ceux dont un trimestre est couvert par son calendrier (démarrage et durée), avant comme après le changement. Une initiative non engagée
 * n'a pas d'argent figé dans un exercice : son démarrage reste libre (UX-E04-F07).
 */
export const exercicesPortantInitiative = async (deps: DepsEcriture, avant: Initiative, apres: Initiative): Promise<readonly ExerciceObjet[]> => {
  const engagee = avant.statutBudget === 'engagee' || apres.statutBudget === 'engagee'
  const couverts = new Set(engagee ? [avant, apres].flatMap((i) => (i.demarrage === null ? [] : trimestresDepuis(i.demarrage, i.dureeTrimestres ?? 1))) : [])
  return (await tousVisibles(deps, 'exercice')).filter((e) =>
    avant.etalement?.exercice === e.id || apres.etalement?.exercice === e.id
    || (e.reprise?.runBascule.some((r) => r.initiative === avant.id) ?? false)
    || trimestresDeLExercice(e).some((t) => couverts.has(t)))
}

export const invalide = (erreur: z.ZodError): ErreurCommande => validation(erreur.issues[0]?.path.join('.') ?? '', 'valeur_invalide')
export const SIENNES: Garde = { porteurSeulementSurLesSiennes: true }

/**
 * RG-AJU-09 : un rechiffrage à la baisse sous un coût alloué qui était réduit ou égal au demandé remet le coût alloué au demandé (`null`, comme l'ancien `min`) ;
 * une hausse actée (alloué au-dessus du demandé avant l'écriture) est conservée. Le taux d'accompagnement est celui de l'exercice désigné, à défaut le plus récent.
 */
export const alloueApresRechiffrage = async (deps: DepsEcriture, i: Initiative, sousEnveloppes: SousEnveloppe[], exercice: ExerciceId | undefined): Promise<number | null> => {
  if (i.coutTotalAlloue === null) return null
  const lue = exercice === undefined ? undefined : await lireExerciceIndex(deps, exercice)
  const lu = lue === undefined ? [...(await tousVisibles(deps, 'exercice'))].sort((a, b) => b.annee - a.annee)[0] : lue.ok ? lue.valeur : undefined
  if (lu === undefined) return i.coutTotalAlloue
  const taux = lu.accompagnementExternePct
  const avant = coutTotalDemande(i, taux)
  const apres = coutTotalDemande({ sousEnveloppes }, taux)
  return i.coutTotalAlloue <= avant && apres < i.coutTotalAlloue ? null : i.coutTotalAlloue
}

/** Remplace les sous-enveloppes (0 à 20) ; `[]` efface le chiffrage. Une seule ligne sans libellé = « sans découpage ». */
export const definirSousEnveloppes =
  (deps: DepsEcriture) =>
  async (entree: EntreeDefinirSousEnveloppes): Promise<Result<Initiative, ErreurCommande>> => {
    const lu = EntreeSousEnveloppes.safeParse(entree)
    return modifierInitiative(deps, 'definirSousEnveloppes', entree.id, lu.success ? lu.data.empreinte : undefined, SIENNES, async (i) => {
      if (!lu.success) return err(invalide(lu.error))
      const ouvert = await exerciceModifiable(deps, lu.data.exercice)
      if (!ouvert.ok) return ouvert
      // RG-BUD-01 : le build est le cumul des lots ; une ligne saisie sans lot se rattache aux lots, et la répartition faite par la migration est acquittée.
      const sous = rattacherAuxLots(lu.data.sousEnveloppes, i.lots)
      const sansDrapeau: Initiative = { ...i }
      delete sansDrapeau.budgetReparti
      return ok({ ...sansDrapeau, sousEnveloppes: sous, coutTotalAlloue: await alloueApresRechiffrage(deps, i, sous, lu.data.exercice) })
    })
  }

/** Run nouveau de l'initiative (annuel, début, nature) ; `null` l'efface. Peut être négatif (décommissionnement). */
export const definirRunInitiative =
  (deps: DepsEcriture) =>
  async (entree: EntreeDefinirRunInitiative): Promise<Result<Initiative, ErreurCommande>> => {
    const lu = EntreeRun.safeParse(entree)
    return modifierInitiative(deps, 'definirRunInitiative', entree.id, lu.success ? lu.data.empreinte : undefined, SIENNES, async (i) => {
      if (!lu.success) return err(invalide(lu.error))
      const ouvert = await exerciceModifiable(deps, lu.data.exercice)
      return ouvert.ok ? ok({ ...i, run: lu.data.run }) : ouvert
    })
  }

/**
 * Nouveau calendrier (démarrage, durée) avec ses règles : exercice désigné clos (UX-E04-F09), étalement suivi (RG-ETA-05, 06), étalement
 * antérieur figé (RG-PAS-06), exercice clos qui porte l'initiative (F09, F10). Partagé par `definirDemarrage` et la collecte (UX-E11).
 */
export const calendrierApres = async (
  deps: DepsEcriture, i: Initiative, demarrage: Trimestre | null, dureeTrimestres: DureeTrimestres | undefined, exercice: ExerciceId | undefined,
): Promise<Result<Initiative, ErreurCommande>> => {
  // UX-E12-F01 : sans Budget, ni exercice ni étalement ne sont visibles : le calendrier se réduit au décalage des lots.
  if (!budgetActif(deps)) return ok(appliquerDemarrage(i, demarrage, dureeTrimestres))
  // Un exercice désigné et clos (la Roadmap de campagne le désigne) : tout est figé, contrôlé ici et non côté client (UX-E04-F09).
  if (exercice !== undefined) {
    const ouvert = await exerciceModifiable(deps, exercice)
    if (!ouvert.ok) return ouvert
  }
  const apres = await etalementApresChangement(deps, i, appliquerDemarrage(i, demarrage, dureeTrimestres))
  const calendrierChange = apres.demarrage !== i.demarrage || apres.dureeTrimestres !== i.dureeTrimestres
  // RG-PAS-06 : un étalement d'un exercice antérieur est figé : on ne redate pas l'initiative (date ou durée) depuis un exercice postérieur.
  if (i.etalement !== null && calendrierChange && exercice !== undefined && etalementFige(i.etalement, exercice)) return err({ code: 'etat_incompatible', id: i.id, statut: 'etalement_anterieur' })
  const etalementChange = JSON.stringify(apres.etalement) !== JSON.stringify(i.etalement)
  // Le démarrage est porté par l'initiative (hors budget) : il reste modifiable. Mais l'étalement d'un exercice clos ne se recalcule ni ne s'annule.
  if (i.etalement !== null && (calendrierChange || etalementChange)) {
    const ouvert = await exerciceModifiable(deps, i.etalement.exercice)
    if (!ouvert.ok) return ouvert
  }
  // `exercice` fourni ou non : un exercice clos qui porte l'initiative (calendrier, étalement, reprise) ne se touche pas (UX-E04-F09 et F10, C1).
  if (calendrierChange || etalementChange) {
    const clos = (await exercicesPortantInitiative(deps, i, apres)).find((e) => e.statut === 'clos')
    if (clos !== undefined) return err({ code: 'etat_incompatible', id: clos.id, statut: clos.statut })
  }
  return ok(apres)
}

/**
 * Chiffrage et durée venus d'un classeur de collecte (UX-E11) : mêmes règles que `definirSousEnveloppes` (exercice modifiable, RG-AJU-09),
 * `definirRunInitiative` (exercice modifiable) et `definirDemarrage` (`calendrierApres`) ; la durée ne descend pas sous la somme des lots
 * (`tailleApresChangementDeLots`). `avant` : l'initiative du référentiel (nulle pour une création) ; `apres` : la saisie fusionnée.
 */
export const chiffrageImporte = async (deps: DepsEcriture, avant: Initiative | null, apres: Initiative): Promise<Result<Initiative, ErreurCommande>> => {
  const egal = (a: unknown, b: unknown): boolean => JSON.stringify(a) === JSON.stringify(b)
  const seChange = !egal(apres.sousEnveloppes, avant?.sousEnveloppes ?? [])
  const runChange = !egal(apres.run, avant?.run ?? null)
  if (seChange || runChange) {
    const ouvert = await exerciceModifiable(deps, undefined)
    if (!ouvert.ok) return ouvert
  }
  if (avant === null) return ok(apres)
  let i: Initiative = seChange ? { ...apres, coutTotalAlloue: await alloueApresRechiffrage(deps, avant, apres.sousEnveloppes, undefined) } : apres
  if (apres.dureeTrimestres !== avant.dureeTrimestres && apres.dureeTrimestres !== null) {
    const duree = tailleApresChangementDeLots({ lots: avant.lots, dureeTrimestres: apres.dureeTrimestres }, avant) ?? apres.dureeTrimestres
    const calendrier = await calendrierApres(deps, { ...i, dureeTrimestres: avant.dureeTrimestres }, avant.demarrage, duree, undefined)
    if (!calendrier.ok) return calendrier
    i = calendrier.valeur
  }
  return ok(i)
}

/** Trimestre de démarrage (`null` : « à dater ») et, facultativement, durée : les lots datés suivent le décalage. Sans l'extension Budget aussi (UX-E12-F01). */
export const definirDemarrage =
  (deps: DepsEcriture) =>
  async (entree: EntreeDefinirDemarrage): Promise<Result<Initiative, ErreurCommande>> => {
    const lu = EntreeDemarrage.safeParse(entree)
    return modifierInitiative(
      deps, 'definirDemarrage', entree.id, lu.success ? lu.data.empreinte : undefined, { ...SIENNES, sansBudget: true },
      async (i) => {
        if (!lu.success) return err(invalide(lu.error))
        return calendrierApres(deps, i, lu.data.demarrage, lu.data.dureeTrimestres, lu.data.exercice)
      },
    )
  }

export type SortieStatutBudget = { readonly initiative: Initiative; readonly alertes: readonly { readonly code: 'statut_budget_incoherent'; readonly statut: StatutBudget }[] }

/** Statut budget (entrant, qualifiée, engagée, non retenue) : architecte et décideur ; rend l'alerte de cohérence avec les portes (jamais bloquante). */
export const definirStatutBudget =
  (deps: DepsEcriture) =>
  async (entree: EntreeDefinirStatutBudget): Promise<Result<SortieStatutBudget, ErreurCommande>> => {
    const lu = EntreeStatut.safeParse(entree)
    const ecrit = await modifierInitiative(deps, 'definirStatutBudget', entree.id, lu.success ? lu.data.empreinte : undefined, { porteurSeulementSurLesSiennes: false }, async (i) => {
      if (!lu.success) return err(invalide(lu.error))
      const ouvert = await exerciceModifiable(deps, undefined)
      if (!ouvert.ok) return ouvert
      // RG-RET-03 (UX-E04-F12) : « ne plus projeter » (non retenue, ou sortie de la campagne) est refusé tant qu'elle est retenue dans une campagne.
      if (i.campagneRetenue !== null && (lu.data.statut === null || lu.data.statut === 'non_retenue')) return err({ code: 'retenue_dans_une_campagne', initiative: i.id, campagne: i.campagneRetenue })
      return ok({ ...i, statutBudget: lu.data.statut })
    })
    if (!ecrit.ok) return ecrit
    const i = ecrit.valeur
    return ok({ initiative: i, alertes: i.statutBudget !== null && !statutBudgetCoherent(i) ? [{ code: 'statut_budget_incoherent', statut: i.statutBudget }] : [] })
  }

/** Surcharge du % des fonctions transverses (code → %) ; `{}` : pourcentages de l'exercice. Remplace la table. `enPlus` (RG-BUD-23) : les transverses s'ajoutent au coût saisi. */
export const definirTransversesInitiative =
  (deps: DepsEcriture) =>
  async (entree: EntreeDefinirTransversesInitiative): Promise<Result<Initiative, ErreurCommande>> => {
    const lu = EntreeTransverses.safeParse(entree)
    return modifierInitiative(deps, 'definirTransversesInitiative', entree.id, lu.success ? lu.data.empreinte : undefined, SIENNES, async (i) => {
      if (!lu.success) return err(invalide(lu.error))
      const ouvert = await exerciceModifiable(deps, lu.data.exercice)
      if (!ouvert.ok) return ouvert
      const { transversesEnPlus: _avant, ...reste } = i
      const enPlus = lu.data.enPlus ?? _avant === true
      return ok({ ...reste, transversesPct: lu.data.transversesPct ?? i.transversesPct, ...(enPlus ? { transversesEnPlus: true as const } : {}) })
    })
  }

const EntreeAnnotation = z.strictObject({ id: IniId, empreinte: Empreinte, exercice: Exercice, annotation: z.string().nullable() })
export type EntreeDefinirAnnotationArbitrage = Omit<z.input<typeof EntreeAnnotation>, 'id'> & { id: IniId }

/** Annotation d'arbitrage (F07) : une note courte, remplacée à chaque enregistrement ; `null` ou vide l'efface. Le porteur n'écrit que sur les siennes. */
export const definirAnnotationArbitrage =
  (deps: DepsEcriture) =>
  async (entree: EntreeDefinirAnnotationArbitrage): Promise<Result<Initiative, ErreurCommande>> => {
    const lu = EntreeAnnotation.safeParse(entree)
    return modifierInitiative(deps, 'definirAnnotationArbitrage', entree.id, lu.success ? lu.data.empreinte : undefined, { porteurSeulementSurLesSiennes: true, dispenses: ['decideur'] }, async (i) => {
      if (!lu.success) return err(invalide(lu.error))
      const ouvert = await exerciceModifiable(deps, lu.data.exercice)
      if (!ouvert.ok) return ouvert
      const brute = lu.data.annotation?.trim() ?? ''
      if (brute === '') return ok({ ...i, annotationArbitrage: null })
      const valide = AnnotationArbitrage.safeParse(brute)
      return valide.success ? ok({ ...i, annotationArbitrage: valide.data }) : err(validation('annotation', 'valeur_invalide'))
    })
  }
