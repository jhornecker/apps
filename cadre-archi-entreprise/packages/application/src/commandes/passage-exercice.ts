import { err, ExerciceId, exerciceSuivantACreer, MAX_RUN_BASCULE, ok, photographierBudget, type Cliche, type ClicheId, type Exercice, type Objet, type PassageExercice, type Result } from '@cadre/domaine'
import { z } from 'zod'
import { exigerBudget } from '../extensions.ts'
import { calculerLignes } from '../requetes/budget-initiative.ts'
import { calculerPassage, sortiePassage, type DepsPassage } from '../requetes/passage-exercice.ts'
import { autoriser } from '../securite/autoriser.ts'
import { snapshotsDe } from '../requetes/snapshots.ts'
import { depotCliches, figer, preparerCliche } from './cliches.ts'
import { charger, enEcriture, ecrireObjet, noteAction, preparer, validation, type DepsEcriture, type ErreurCommande } from './commun.ts'
import { empreinteObjet } from './empreinte.ts'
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
      // 1. Lecture et contrôles, avant toute écriture.
      const lue = await charger(deps.depot, lu.data.exercice, 'exercice')
      if (!lue.ok) return lue
      const courant: Exercice = lue.valeur
      if (lu.data.empreinte !== undefined && lu.data.empreinte !== empreinteObjet(courant)) return err({ code: 'conflit_modification', id: courant.id })
      const calcule = await calculerPassage(deps, courant.id)
      if (!calcule.ok) return calcule
      const { suivant, passage, cliches } = calcule.valeur
      if (passage.etat === 'suivant_existant') return err(validation('exercice', 'exercice_suivant_existant'))
      // 2. Déjà ouvert, clichés compris : rien n'est écrit.
      if (passage.etat === 'deja_ouvert' && cliches.ouverture) {
        const cloture = await dernierCliche(deps, courant.id, 'cloture_exercice')
        const ouverture = await dernierCliche(deps, passage.suivant, 'ouverture_exercice')
        return ok({ suivant: passage.suivant, dejaOuvert: true, snapshotCloture: cloture?.id ?? null, snapshotOuverture: ouverture?.id ?? null, passage: sortiePassage(deps, passage) })
      }
      // 3. Tout se prépare et se valide ici : N+1 (recalculée d'après N actuel, même si une reprise l'avait déjà créée), N clos, cliché de clôture.
      // F15 V15-10 : N déjà clos par la clôture de l'annuelle (Q6), sans N+1 : N+1 est créée, N n'est pas réécrit.
      const clore = courant.statut !== 'clos'
      const creerSuivant = clore || suivant === null
      if (creerSuivant && passage.run.bascule.length > MAX_RUN_BASCULE) return err(validation('reprise.runBascule', 'trop_de_run_basculant'))
      let nouveauSuivant: Objet | null = null
      let courantClos: Objet | null = null
      if (creerSuivant) {
        const p = await preparer(
          deps, { ...exerciceSuivantACreer(courant, passage), titre: lu.data.titre, creeLe: suivant?.creeLe ?? deps.horloge.aujourdhui(), creePar: suivant?.creePar ?? auteur }, auteur,
        )
        if (!p.ok) return p
        nouveauSuivant = p.valeur
      }
      if (clore) {
        const c = await preparer(deps, { ...courant, statut: 'clos' }, auteur)
        if (!c.ok) return c
        courantClos = c.valeur
      }
      const photo = await preparerCliche(deps, depot.valeur, {
        motif: courant.titre, auteur,
        budget: { nature: 'cloture_exercice', officiel: true, restaure: null, budget: photographierBudget(courant, await calculerLignes(deps, courant)) },
      })
      if (!photo.ok) return photo
      // Un cliché de clôture déjà écrit est réutilisé s'il porte la photo de N actuel, ou si N est déjà clos (photo prise à la clôture de l'exercice, F15 V15-10 :
      // jamais de second cliché de clôture) ; sinon un nouveau est pris.
      const existant = await dernierCliche(deps, courant.id, 'cloture_exercice')
      const reutiliser = existant !== null && (!clore || JSON.stringify(existant.budget) === JSON.stringify(photo.valeur.budget))
      // 4. Écritures, avec compensation complète.
      let suivantTente = false
      let courantTente = false
      const defaire = async (): Promise<void> => {
        const signaler = (etape: string): void => deps.journalTechnique?.ecrire('avertissement', 'passage_compensation_echec', { exercice: courant.id, etape })
        if (courantTente) {
          const rouvert = await essayer(courant.id, () => ecrireObjet(deps, courant, auteur, noteAction('ouvrirExerciceSuivant')))
          if (!rouvert.ok) signaler('reouverture')
        }
        if (suivantTente) {
          if (suivant === null) {
            try {
              const retire = await deps.depot.supprimer(passage.suivant, auteur)
              if (retire.ok) await deps.index.retirer(passage.suivant)
              else if (retire.erreur.code !== 'objet_introuvable') signaler('retrait')
            } catch {
              signaler('retrait')
            }
          } else {
            const retabli = await essayer(suivant.id, () => ecrireObjet(deps, suivant, auteur, noteAction('ouvrirExerciceSuivant')))
            if (!retabli.ok) signaler('retablissement')
          }
        }
      }
      const note = noteAction('ouvrirExerciceSuivant')
      if (nouveauSuivant !== null) {
        suivantTente = true
        const creation = await essayer(passage.suivant, () => ecrireObjet(deps, nouveauSuivant, auteur, note))
        if (!creation.ok) {
          await defaire()
          return creation
        }
      }
      if (courantClos !== null) {
        courantTente = true
        const cloture = await essayer(courant.id, () => ecrireObjet(deps, courantClos, auteur, note))
        if (!cloture.ok) {
          await defaire()
          return cloture
        }
      }
      let snapshotCloture: ClicheId | null = existant?.id ?? null
      if (!reutiliser) {
        const fige = await essayer(photo.valeur.id, async () => depot.valeur.ajouter(photo.valeur))
        if (!fige.ok) {
          await defaire()
          return fige
        }
        snapshotCloture = fige.valeur.id
      }
      // 5. Cliché d'ouverture de N+1, s'il manque (non bloquant : l'échec est signalé, rejouer le prend).
      let snapshotOuverture: ClicheId | null = (await dernierCliche(deps, passage.suivant, 'ouverture_exercice'))?.id ?? null
      if (snapshotOuverture === null) {
        try {
          const nouvel = await charger(deps.depot, passage.suivant, 'exercice')
          if (nouvel.ok) {
            const ouverture = await figer(deps, depot.valeur, {
              motif: nouvel.valeur.titre, auteur,
              budget: { nature: 'ouverture_exercice', officiel: true, restaure: null, budget: photographierBudget(nouvel.valeur, await calculerLignes(deps, nouvel.valeur)) },
            })
            if (ouverture.ok) snapshotOuverture = ouverture.valeur.id
            else deps.journalTechnique?.ecrire('avertissement', 'snapshot_ouverture_echec', { exercice: passage.suivant, code: ouverture.erreur.code })
          }
        } catch {
          deps.journalTechnique?.ecrire('avertissement', 'snapshot_ouverture_echec', { exercice: passage.suivant, code: 'exception' })
        }
      }
      return ok({ suivant: passage.suivant, dejaOuvert: false, snapshotCloture, snapshotOuverture, passage: sortiePassage(deps, passage) })
    })
  }
