import { contexteMontants, err, ExerciceId, IniId, montantsInitiative, ok, Priorite, Trimestre, type ExerciceCalcul, type Result } from '@cadre/domaine'
import { z } from 'zod'
import { exigerBudget } from '../extensions.ts'
import { lireExerciceIndex } from '../requetes/budget-initiative.ts'
import { exerciceCalcul } from '../requetes/tjm-exercice.ts'
import type { Utilisateur } from '../ports/identite.ts'
import { autoriser } from '../securite/autoriser.ts'
import { appliquerDemarrage, etalementApresChangement } from './budget-initiative.ts'
import { charger, ecrireObjet, enEcriture, noteAction, preparer, validation, type DepsEcriture, type ErreurCommande } from './commun.ts'
import { contenuStable } from './empreinte.ts'
import { roleSurObjet } from './modifier-objet.ts'
import { appliquerPriorite } from './priorite.ts'

// Arbitrage en lot de la grille (UX-E04-F05, V5-9) : « Démarrer en… », « Priorité… » et « Remettre à placer » sur une sélection. Les mêmes gardes que les
// commandes d'une cellule (`definirPriorite`, `definirDemarrage`), initiative par initiative ; une refusée n'arrête pas les autres.

const FINALS = ['cloturee', 'abandonnee']

const Entree = z
  .strictObject({
    exercice: ExerciceId,
    initiatives: z.array(IniId).min(1).max(200),
    priorite: Priorite.optional(),
    demarrage: Trimestre.nullable().optional(),
  })
  .refine((e) => new Set(e.initiatives).size === e.initiatives.length, { path: ['initiatives'], message: 'doublon' })
  .refine((e) => e.priorite !== undefined || e.demarrage !== undefined, { path: ['priorite'], message: 'rien_a_appliquer' })
export type EntreeArbitrerInitiatives = z.input<typeof Entree>

export type RefusArbitrage = { readonly initiative: IniId; readonly code: string; readonly champ?: string }
export type ResultatArbitrage = { readonly appliquees: readonly IniId[]; readonly refusees: readonly RefusArbitrage[] }

/** Arbitre une initiative (priorité, démarrage) ; renvoie le refus, ou `null` si elle est appliquée (y compris sans changement réel). */
const arbitrerUne = async (
  deps: DepsEcriture, utilisateur: Utilisateur, id: IniId, exercice: ExerciceCalcul,
  priorite: z.infer<typeof Entree>['priorite'], demarrage: z.infer<typeof Entree>['demarrage'],
): Promise<RefusArbitrage | null> => {
  const lue = await charger(deps.depot, id, 'initiative')
  if (!lue.ok) return { initiative: id, code: lue.erreur.code }
  const avant = lue.valeur
  if (!roleSurObjet(avant, utilisateur)) {
    deps.journal.refus({ utilisateur: utilisateur.id, usecase: 'arbitrerInitiatives', raison: 'role_insuffisant', objet: id })
    return { initiative: id, code: 'non_autorise' }
  }
  const montants = montantsInitiative(avant, contexteMontants(exercice, avant.portefeuille, avant.equipe))
  if (FINALS.includes(avant.statut) || !montants.dansLaCampagne || montants.reliquatEngage || montants.statutBudget === 'non_retenue') return { initiative: id, code: 'etat_incompatible' }
  let modifiee = avant
  if (priorite !== undefined) {
    const p = appliquerPriorite(modifiee, priorite)
    if (!p.ok) return { initiative: id, code: p.erreur.code, ...(p.erreur.code === 'validation' ? { champ: p.erreur.chemin } : {}) }
    modifiee = p.valeur
  }
  if (demarrage !== undefined) modifiee = await etalementApresChangement(deps, modifiee, appliquerDemarrage(modifiee, demarrage))
  const prepare = await preparer(deps, modifiee, utilisateur.id)
  if (!prepare.ok) return { initiative: id, code: prepare.erreur.code }
  // Sans changement réel : rien n'est écrit, pas même une version d'historique.
  if (contenuStable(prepare.valeur) === contenuStable(avant)) return null
  const ecrit = await ecrireObjet(deps, prepare.valeur, utilisateur.id, noteAction('arbitrerInitiatives'))
  return ecrit.ok ? null : { initiative: id, code: ecrit.erreur.code }
}

/**
 * Applique une priorité et/ou un démarrage (`null` : « à placer », la durée de référence ne change pas) à une sélection d'initiatives. Un reliquat engagé, une
 * non retenue ou une initiative hors campagne n'est pas arbitrable (`etat_incompatible`) ; un porteur n'arbitre que les siennes (`non_autorise`, journalisé) ;
 * la priorité se change librement, dans les deux sens (UX-E12-L4). Une initiative déjà à la valeur demandée est comptée sans écriture.
 */
export const arbitrerInitiatives =
  (deps: DepsEcriture) =>
  async (entree: EntreeArbitrerInitiatives): Promise<Result<ResultatArbitrage, ErreurCommande>> => {
    const acces = autoriser(deps, 'arbitrerInitiatives', entree.exercice)
    if (!acces.ok) return acces
    const active = exigerBudget(deps)
    if (!active.ok) return active
    const lu = Entree.safeParse(entree)
    if (!lu.success) return err(validation(lu.error.issues[0]?.path.join('.') ?? '', 'valeur_invalide'))
    const exercice = await lireExerciceIndex(deps, lu.data.exercice)
    if (!exercice.ok) return exercice
    if (exercice.valeur.statut === 'clos') return err({ code: 'etat_incompatible', id: exercice.valeur.id, statut: exercice.valeur.statut })
    const calcul = await exerciceCalcul(deps, exercice.valeur)
    const utilisateur = acces.valeur
    const { priorite, demarrage } = lu.data
    return enEcriture(async () => {
      const appliquees: IniId[] = []
      const refusees: RefusArbitrage[] = []
      for (const id of lu.data.initiatives) {
        const refus = await arbitrerUne(deps, utilisateur, id, calcul, priorite, demarrage)
        if (refus === null) appliquees.push(id)
        else refusees.push(refus)
      }
      return ok({ appliquees, refusees })
    })
  }
