import { err, ok, typeDepuisId, type DecisionId, type Decision, type DateIso, type Result, type StatutTache, type TacheDecision } from '@cadre/domaine'
import { autoriser } from '../securite/autoriser.ts'
import { MOTIF_MAX, prochaineTache } from './trace-decision.ts'
import { charger, enEcriture, enregistrer, validation, type DepsEcriture, type ErreurCommande } from './commun.ts'

export type EntreeGererTacheAdr =
  | { adr: DecisionId; operation: 'ajouter'; tache: { libelle: string; responsable: string; echeance: DateIso } }
  | { adr: DecisionId; operation: 'modifier'; id: string; tache: { libelle?: string | undefined; responsable?: string | undefined; echeance?: DateIso | undefined } }
  | { adr: DecisionId; operation: 'statut'; id: string; statut: StatutTache; motif?: string | undefined }

type EntreeAjouter = Extract<EntreeGererTacheAdr, { operation: 'ajouter' }>
type EntreeModifier = Extract<EntreeGererTacheAdr, { operation: 'modifier' }>
type EntreeStatut = Extract<EntreeGererTacheAdr, { operation: 'statut' }>

const modifierTache = (cible: TacheDecision, entree: EntreeModifier, adr: Decision): Result<TacheDecision, ErreurCommande> => {
  if (cible.statut !== 'todo') return err({ code: 'etat_incompatible', id: adr.id, statut: cible.statut })
  return ok({
    ...cible,
    ...(entree.tache.libelle === undefined ? {} : { libelle: entree.tache.libelle }),
    ...(entree.tache.responsable === undefined ? {} : { responsable: entree.tache.responsable }),
    ...(entree.tache.echeance === undefined ? {} : { echeance: entree.tache.echeance }),
  })
}

/** Changement de statut : une tâche faite ou abandonnée est définitive (son motif, son auteur et sa date restent) ; on en ajoute une nouvelle si besoin. */
const changerStatutTache = (cible: TacheDecision, entree: EntreeStatut, adr: Decision, aujourdhui: string, auteur: string): Result<TacheDecision, ErreurCommande> => {
  if (cible.statut !== 'todo') return err({ code: 'etat_incompatible', id: adr.id, statut: cible.statut })
  const motif = (entree.motif ?? '').trim()
  if (entree.statut === 'abandonnee' && motif === '') return err(validation('motif', 'motif_requis'))
  if (motif.length > MOTIF_MAX) return err(validation('motif', 'trop_long'))
  return ok({
    ...cible,
    statut: entree.statut,
    motif: entree.statut === 'abandonnee' ? motif : '',
    clotureLe: entree.statut === 'todo' ? null : aujourdhui,
    cloturePar: entree.statut === 'todo' ? null : auteur,
  })
}

/** Liste des tâches de l'ADR après l'opération demandée (ajout, correction ou changement de statut). */
const appliquerOperation = (adr: Decision, entree: EntreeGererTacheAdr, aujourdhui: string, auteur: string): Result<readonly TacheDecision[], ErreurCommande> => {
  if (entree.operation === 'ajouter') {
    return ok([
      ...adr.taches,
      {
        id: prochaineTache(adr.taches), ...entree.tache, statut: 'todo', revue: null, issue: null, creeLe: aujourdhui, creePar: auteur,
        clotureLe: null, cloturePar: null, motif: '',
      },
    ])
  }
  const cible = adr.taches.find((t) => t.id === entree.id)
  if (cible === undefined) return err(validation('id', 'tache_introuvable'))
  const nouvelle = entree.operation === 'modifier' ? modifierTache(cible, entree, adr) : changerStatutTache(cible, entree, adr, aujourdhui, auteur)
  if (!nouvelle.ok) return nouvelle
  return ok(adr.taches.map((t) => (t.id === cible.id ? nouvelle.valeur : t)))
}

/**
 * Tâches d'instruction complémentaire d'un ADR, **hors séance** comme après un report : ajouter, corriger (tant qu'elle est à
 * faire), changer le statut (todo, done, abandonnée — l'abandon exige un motif). On ne supprime jamais : une tâche abandonnée
 * reste, avec son motif, son auteur et sa date. Une tâche ajoutée ici n'a pas de revue d'origine : elle se reconnaît « hors
 * séance ». Architecte et décideur ; l'ADR peut être dans n'importe quel état.
 */
export const gererTacheAdr =
  (deps: DepsEcriture) =>
  async (entree: EntreeGererTacheAdr): Promise<Result<Decision, ErreurCommande>> => {
    const acces = autoriser(deps, 'gererTacheAdr', entree.adr)
    if (!acces.ok) return acces
    const auteur = acces.valeur.id
    if (typeDepuisId(entree.adr) !== 'decision') return err(validation('decision', 'id_invalide'))
    return enEcriture(async () => {
      const lu = await charger(deps.depot, entree.adr, 'decision')
      if (!lu.ok) return lu
      const adr = lu.valeur
      const aujourdhui = deps.horloge.aujourdhui()
      const taches = appliquerOperation(adr, entree, aujourdhui, auteur)
      if (!taches.ok) return taches
      const ecrit = await enregistrer(deps, { ...adr, taches: taches.valeur }, auteur)
      return ecrit.ok ? ok(ecrit.valeur as Decision) : ecrit
    })
  }
