import { err, ExerciceId, exerciceSuivantACreer, ok, photographierBudget, type ClicheId, type Exercice, type PassageExercice, type Result } from '@cadre/domaine'
import { z } from 'zod'
import { exigerBudget } from '../extensions.ts'
import { calculerLignes } from '../requetes/budget-initiative.ts'
import { calculerPassage, type DepsPassage } from '../requetes/passage-exercice.ts'
import { autoriser } from '../securite/autoriser.ts'
import { depotCliches, figer } from './cliches.ts'
import { charger, enEcriture, enregistrer, ecrireObjet, noteAction, preparer, validation, type DepsEcriture, type ErreurCommande } from './commun.ts'
import { empreinteObjet } from './empreinte.ts'
import type { Journal } from '../ports/journal.ts'

// Passage d'exercice (UX-E04-F10, V10-1 et V10-2) : **une commande, quatre effets**, sous le verrou global et dans l'ordre : (1) snapshot de clôture de N, officiel ;
// (2) création de N+1 (paramètres recopiés, enveloppes vides, run existant calculé, `reprise`) ; (3) N passe à `clos` ; (4) snapshot d'ouverture de N+1.
// Tout est vérifié avant la première écriture ; chaque effet est sauté s'il est déjà fait (rejouer termine un travail interrompu, ne double rien) ; si la clôture
// de N échoue après la création de N+1, N+1 est retirée (compensation) : le passage est tout ou rien du point de vue de l'utilisateur.

export type DepsPassageExercice = DepsPassage & DepsEcriture & { journalTechnique?: Journal | undefined }

const Titre = z.string().trim().min(1).max(120)
const Entree = z.strictObject({ exercice: ExerciceId, empreinte: z.string().min(1).max(64).optional(), titre: Titre })
export type EntreeOuvrirExerciceSuivant = { exercice: string; empreinte?: string | undefined; titre: string }

export type ResultatOuvertureSuivant = { readonly suivant: ExerciceId; readonly dejaOuvert: boolean; readonly snapshotCloture: ClicheId | null; readonly passage: PassageExercice }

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
      // N clos par un autre chemin (pas de passage commencé) : il n'y a plus rien à ouvrir depuis lui.
      if (courant.statut === 'clos' && suivant === null) return err({ code: 'etat_incompatible', id: courant.id, statut: courant.statut })
      // 2. Déjà ouvert, snapshots compris : rien n'est écrit.
      if (passage.etat === 'deja_ouvert' && cliches.ouverture) {
        const cloture = (await depot.valeur.lister()).find((c) => c.nature === 'cloture_exercice' && c.budget?.exercice === courant.id)
        return ok({ suivant: passage.suivant, dejaOuvert: true, snapshotCloture: cloture?.id ?? null, passage })
      }
      // 3. Snapshot de clôture de N (officiel) ; un échec arrête la commande, rien d'autre n'est écrit.
      let snapshotCloture: ClicheId | null = null
      if (!cliches.cloture) {
        const fige = await figer(deps, depot.valeur, {
          motif: courant.titre, auteur,
          budget: { nature: 'cloture_exercice', officiel: true, restaure: null, budget: photographierBudget(courant, await calculerLignes(deps, courant)) },
        })
        if (!fige.ok) return fige
        snapshotCloture = fige.valeur.id
      } else {
        snapshotCloture = (await depot.valeur.lister()).find((c) => c.nature === 'cloture_exercice' && c.budget?.exercice === courant.id)?.id ?? null
      }
      // 4. Création de N+1, si elle manque.
      let cree = false
      if (suivant === null) {
        const creation = await enregistrer(
          deps,
          { ...exerciceSuivantACreer(courant, passage), titre: lu.data.titre, creeLe: deps.horloge.aujourdhui(), creePar: auteur },
          auteur, noteAction('ouvrirExerciceSuivant'),
        )
        if (!creation.ok) return creation
        cree = true
      }
      // 5. N passe à `clos`.
      if (courant.statut !== 'clos') {
        const prepare = await preparer(deps, { ...courant, statut: 'clos' }, auteur)
        const ecrit = prepare.ok ? await ecrireObjet(deps, prepare.valeur, auteur, noteAction('ouvrirExerciceSuivant')) : prepare
        if (!ecrit.ok) {
          // Compensation : N+1, créée par cet appel, est retirée (le cliché de clôture reste, une reprise le réutilise).
          if (cree) {
            const retire = await deps.depot.supprimer(passage.suivant, auteur)
            if (retire.ok) await deps.index.retirer(passage.suivant)
          }
          return ecrit
        }
      }
      // 6. Snapshot d'ouverture de N+1, s'il manque (non bloquant).
      if (!cliches.ouverture) {
        const nouvel = await charger(deps.depot, passage.suivant, 'exercice')
        if (nouvel.ok) {
          const ouverture = await figer(deps, depot.valeur, {
            motif: nouvel.valeur.titre, auteur,
            budget: { nature: 'ouverture_exercice', officiel: true, restaure: null, budget: photographierBudget(nouvel.valeur, await calculerLignes(deps, nouvel.valeur)) },
          })
          if (!ouverture.ok) deps.journalTechnique?.ecrire('avertissement', 'snapshot_ouverture_echec', { exercice: passage.suivant, code: ouverture.erreur.code })
        }
      }
      return ok({ suivant: passage.suivant, dejaOuvert: false, snapshotCloture, passage })
    })
  }
