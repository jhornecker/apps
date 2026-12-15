import { err, ExerciceId, exerciceSuivantACreer, figerTjm, MAX_RUN_BASCULE, ok, photographierBudget, type Cliche, type ClicheId, type Exercice, type Objet, type PassageExercice, type Result } from '@cadre/domaine'
import { z } from 'zod'
import { exigerBudget } from '../extensions.ts'
import { calculerLignes } from '../requetes/budget-initiative.ts'
import { exerciceCalcul } from '../requetes/tjm-exercice.ts'
import { calculerPassage, sortiePassage, type DepsPassage } from '../requetes/passage-exercice.ts'
import { autoriser } from '../securite/autoriser.ts'
import { snapshotsDe } from '../requetes/snapshots.ts'
import { depotCliches, figer, preparerCliche } from './cliches.ts'
import { charger, enEcriture, ecrireObjet, noteAction, preparer, validation, type DepsEcriture, type ErreurCommande } from './commun.ts'
import { empreinteObjet } from './empreinte.ts'
import type { DepotDocumentsFiges } from '../ports/depot-documents-figes.ts'
import type { Journal } from '../ports/journal.ts'

// Passage d'exercice (UX-E04-F10, V10-1, V10-2 et V10-11) : **une commande, quatre effets**, sous le verrou global. Tout est calculé et validé avant la première
// écriture (N+1, N clos, cliché de clôture, taille de la trace du run). Écritures, dans l'ordre : (1) création de N+1 (paramètres recopiés, enveloppes vides,
// run existant calculé, `reprise`) ; (2) N passe à `clos` ; (3) cliché de clôture de N, officiel (photo prise avant les écritures, écrite en dernier : les clichés
// ne se suppriment pas, un échec ne doit donc en laisser aucun) ; (4) cliché d'ouverture de N+1, non bloquant. Une erreur ou une exception en (1) à (3) défait
// ce qui est écrit (N rouvert tel qu'il était, N+1 retirée ou rétablie, index compris) : le passage est tout ou rien. Rejouer termine un passage interrompu en
// recalculant N+1 et le cliché d'après N actuel ; un cliché de clôture déjà là n'est réutilisé que si sa photo est celle de N actuel.

export type DepsPassageExercice = DepsPassage & DepsEcriture & { journalTechnique?: Journal | undefined }

const Titre = z.string().trim().min(1).max(120)
const Entree = z.strictObject({ exercice: ExerciceId, empreinte: z.string().min(1).max(64).optional(), titre: Titre })
export type EntreeOuvrirExerciceSuivant = { exercice: string; empreinte?: string | undefined; titre: string }

/** `snapshotOuverture` nul : le cliché d'ouverture n'a pas pu être pris (non bloquant) ; rejouer la commande le prend. */
export type ResultatOuvertureSuivant = {
  readonly suivant: ExerciceId; readonly dejaOuvert: boolean; readonly snapshotCloture: ClicheId | null; readonly snapshotOuverture: ClicheId | null; readonly passage: PassageExercice
}

/** Une écriture qui lève (panne technique) devient une erreur retournée : la compensation s'applique comme pour tout autre échec. */
const essayer = async <T>(id: string, ecrire: () => Promise<Result<T, ErreurCommande>>): Promise<Result<T, ErreurCommande>> => {
  try {
    return await ecrire()
  } catch {
    return err({ code: 'fichier_invalide', id, detail: 'exception_ecriture' })
  }
}

const dernierCliche = async (deps: DepsPassageExercice, exercice: ExerciceId, nature: Cliche['nature']): Promise<Cliche | null> =>
  (await snapshotsDe(deps, exercice)).find((c) => c.nature === nature) ?? null

type Calcul = Extract<Awaited<ReturnType<typeof calculerPassage>>, { readonly ok: true }>['valeur']
type Lecture = { readonly courant: Exercice; readonly calcul: Calcul }
type DepotPassage = DepotDocumentsFiges<Cliche>

/** 1. Lecture et contrôles, avant toute écriture. 2. Déjà ouvert, clichés compris : le résultat est rendu tel quel, rien n'est écrit. */
const lireEtControler = async (deps: DepsPassageExercice, exercice: ExerciceId, empreinte: string | undefined): Promise<Result<Lecture | ResultatOuvertureSuivant, ErreurCommande>> => {
  const lue = await charger(deps.depot, exercice, 'exercice')
  if (!lue.ok) return lue
  const courant: Exercice = lue.valeur
  if (empreinte !== undefined && empreinte !== empreinteObjet(courant)) return err({ code: 'conflit_modification', id: courant.id })
  const calcule = await calculerPassage(deps, courant.id)
  if (!calcule.ok) return calcule
  const { passage, cliches } = calcule.valeur
  if (passage.etat === 'suivant_existant') return err(validation('exercice', 'exercice_suivant_existant'))
  if (passage.etat !== 'deja_ouvert' || !cliches.ouverture) return ok({ courant, calcul: calcule.valeur })
  const cloture = await dernierCliche(deps, courant.id, 'cloture_exercice')
  const ouverture = await dernierCliche(deps, passage.suivant, 'ouverture_exercice')
  return ok({ suivant: passage.suivant, dejaOuvert: true, snapshotCloture: cloture?.id ?? null, snapshotOuverture: ouverture?.id ?? null, passage: sortiePassage(deps, passage) })
}

type Preparation = {
  readonly nouveauSuivant: Objet | null
  readonly courantClos: Objet | null
  readonly photo: Cliche
  readonly existant: Cliche | null
  readonly reutiliser: boolean
}

/**
 * 3. Tout se prépare et se valide ici : N+1 (recalculée d'après N actuel, même si une reprise l'avait déjà créée), N clos, cliché de clôture.
 * F15 V15-10 : N déjà clos par la clôture de l'annuelle (Q6), sans N+1 : N+1 est créée, N n'est pas réécrit.
 */
const preparerPassage = async (deps: DepsPassageExercice, depot: DepotPassage, auteur: string, titre: string, { courant, calcul }: Lecture): Promise<Result<Preparation, ErreurCommande>> => {
  const { suivant, passage } = calcul
  const clore = courant.statut !== 'clos'
  const creerSuivant = clore || suivant === null
  if (creerSuivant && passage.run.bascule.length > MAX_RUN_BASCULE) return err(validation('reprise.runBascule', 'trop_de_run_basculant'))
  let nouveauSuivant: Objet | null = null
  let courantClos: Objet | null = null
  if (creerSuivant) {
    const p = await preparer(deps, { ...exerciceSuivantACreer(courant, passage), titre, creeLe: suivant?.creeLe ?? deps.horloge.aujourdhui(), creePar: suivant?.creePar ?? auteur }, auteur)
    if (!p.ok) return p
    nouveauSuivant = p.valeur
  }
  if (clore) {
    // UX-E34 (RG-TJM-05) : N clos par le passage fige ses TJM comme à la clôture de l'exercice ; N+1 n'a pas de photo (elle hérite).
    const c = await preparer(deps, { ...courant, statut: 'clos', tjmFige: figerTjm((await exerciceCalcul(deps, courant)).tjm, deps.horloge.maintenant(), 'cloture') }, auteur)
    if (!c.ok) return c
    courantClos = c.valeur
  }
  const photo = await preparerCliche(deps, depot, {
    motif: courant.titre, auteur,
    budget: { nature: 'cloture_exercice', officiel: true, restaure: null, budget: photographierBudget(courant, await calculerLignes(deps, courant)) },
  })
  if (!photo.ok) return photo
  // Un cliché de clôture déjà écrit est réutilisé s'il porte la photo de N actuel, ou si N est déjà clos (photo prise à la clôture de l'exercice, F15 V15-10 :
  // jamais de second cliché de clôture) ; sinon un nouveau est pris.
  const existant = await dernierCliche(deps, courant.id, 'cloture_exercice')
  const reutiliser = existant !== null && (!clore || JSON.stringify(existant.budget) === JSON.stringify(photo.valeur.budget))
  return ok({ nouveauSuivant, courantClos, photo: photo.valeur, existant, reutiliser })
}

/** 4. Écritures, avec compensation complète : N rouvert tel qu'il était, N+1 retirée ou rétablie. Rend l'ID du cliché de clôture. */
const ecrirePassage = async (deps: DepsPassageExercice, depot: DepotPassage, auteur: string, { courant, calcul }: Lecture, p: Preparation): Promise<Result<ClicheId | null, ErreurCommande>> => {
  const { suivant, passage } = calcul
  let suivantTente = false
  let courantTente = false
  const note = noteAction('ouvrirExerciceSuivant')
  const signaler = (etape: string): void => deps.journalTechnique?.ecrire('avertissement', 'passage_compensation_echec', { exercice: courant.id, etape })
  const retirerSuivant = async (): Promise<void> => {
    try {
      const retire = await deps.depot.supprimer(passage.suivant, auteur)
      if (retire.ok) await deps.index.retirer(passage.suivant)
      else if (retire.erreur.code !== 'objet_introuvable') signaler('retrait')
    } catch {
      signaler('retrait')
    }
  }
  const defaire = async (): Promise<void> => {
    if (courantTente) {
      const rouvert = await essayer(courant.id, () => ecrireObjet(deps, courant, auteur, note))
      if (!rouvert.ok) signaler('reouverture')
    }
    if (!suivantTente) return
    if (suivant === null) {
      await retirerSuivant()
      return
    }
    const retabli = await essayer(suivant.id, () => ecrireObjet(deps, suivant, auteur, note))
    if (!retabli.ok) signaler('retablissement')
  }
  const echec = async <R extends { readonly ok: false }>(resultat: R): Promise<R> => {
    await defaire()
    return resultat
  }
  const { nouveauSuivant, courantClos } = p
  if (nouveauSuivant !== null) {
    suivantTente = true
    const creation = await essayer(passage.suivant, () => ecrireObjet(deps, nouveauSuivant, auteur, note))
    if (!creation.ok) return echec(creation)
  }
  if (courantClos !== null) {
    courantTente = true
    const cloture = await essayer(courant.id, () => ecrireObjet(deps, courantClos, auteur, note))
    if (!cloture.ok) return echec(cloture)
  }
  if (p.reutiliser) return ok(p.existant?.id ?? null)
  const fige = await essayer(p.photo.id, async () => depot.ajouter(p.photo))
  return fige.ok ? ok(fige.valeur.id) : echec(fige)
}

/** 5. Cliché d'ouverture de N+1, s'il manque (non bloquant : l'échec est signalé, rejouer le prend). */
const prendreOuverture = async (deps: DepsPassageExercice, depot: DepotPassage, auteur: string, suivant: ExerciceId): Promise<ClicheId | null> => {
  const present = (await dernierCliche(deps, suivant, 'ouverture_exercice'))?.id ?? null
  if (present !== null) return present
  try {
    const nouvel = await charger(deps.depot, suivant, 'exercice')
    if (!nouvel.ok) return null
    const ouverture = await figer(deps, depot, {
      motif: nouvel.valeur.titre, auteur,
      budget: { nature: 'ouverture_exercice', officiel: true, restaure: null, budget: photographierBudget(nouvel.valeur, await calculerLignes(deps, nouvel.valeur)) },
    })
    if (ouverture.ok) return ouverture.valeur.id
    deps.journalTechnique?.ecrire('avertissement', 'snapshot_ouverture_echec', { exercice: suivant, code: ouverture.erreur.code })
  } catch {
    deps.journalTechnique?.ecrire('avertissement', 'snapshot_ouverture_echec', { exercice: suivant, code: 'exception' })
  }
  return null
}

export const ouvrirExerciceSuivant =
  (deps: DepsPassageExercice) =>
  async (entree: EntreeOuvrirExerciceSuivant): Promise<Result<ResultatOuvertureSuivant, ErreurCommande>> => {
    const acces = autoriser(deps, 'ouvrirExerciceSuivant', typeof entree.exercice === 'string' ? entree.exercice : undefined)
    if (!acces.ok) return acces
    const active = exigerBudget(deps)
    if (!active.ok) return active
    const lu = Entree.safeParse(entree)
    if (!lu.success) return err(validation(lu.error.issues[0]?.path.join('.') ?? 'exercice', 'valeur_invalide'))
    const auteur = acces.valeur.id
    const depot = depotCliches(deps)
    if (!depot.ok) return depot
    return enEcriture(async () => {
      const lecture = await lireEtControler(deps, lu.data.exercice, lu.data.empreinte)
      if (!lecture.ok) return lecture
      if ('dejaOuvert' in lecture.valeur) return ok(lecture.valeur)
      const preparation = await preparerPassage(deps, depot.valeur, auteur, lu.data.titre, lecture.valeur)
      if (!preparation.ok) return preparation
      const snapshotCloture = await ecrirePassage(deps, depot.valeur, auteur, lecture.valeur, preparation.valeur)
      if (!snapshotCloture.ok) return snapshotCloture
      const { passage } = lecture.valeur.calcul
      const snapshotOuverture = await prendreOuverture(deps, depot.valeur, auteur, passage.suivant)
      return ok({ suivant: passage.suivant, dejaOuvert: false, snapshotCloture: snapshotCloture.valeur, snapshotOuverture, passage: sortiePassage(deps, passage) })
    })
  }
