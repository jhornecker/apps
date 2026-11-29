import { err, ok, typeDepuisId, type AdrId, type Adr, type DateIso, type Result, type StatutTache, type TacheAdr } from '@cadre/domaine'
import { autoriser } from '../securite/autoriser.ts'
import { MOTIF_MAX, prochaineTache } from './trace-adr.ts'
import { charger, enEcriture, enregistrer, validation, type DepsEcriture, type ErreurCommande } from './commun.ts'

export type EntreeGererTacheAdr =
  | { adr: AdrId; operation: 'ajouter'; tache: { libelle: string; responsable: string; echeance: DateIso } }
  | { adr: AdrId; operation: 'modifier'; id: string; tache: { libelle?: string | undefined; responsable?: string | undefined; echeance?: DateIso | undefined } }
  | { adr: AdrId; operation: 'statut'; id: string; statut: StatutTache; motif?: string | undefined }

/**
 * Tâches d'instruction complémentaire d'un ADR, **hors séance** comme après un report : ajouter, corriger (tant qu'elle est à
 * faire), changer le statut (todo, done, abandonnée — l'abandon exige un motif). On ne supprime jamais : une tâche abandonnée
 * reste, avec son motif, son auteur et sa date. Une tâche ajoutée ici n'a pas de revue d'origine : elle se reconnaît « hors
 * séance ». Architecte et décideur ; l'ADR peut être dans n'importe quel état.
 */
export const gererTacheAdr =
  (deps: DepsEcriture) =>
  async (entree: EntreeGererTacheAdr): Promise<Result<Adr, ErreurCommande>> => {
    const acces = autoriser(deps, 'gererTacheAdr', entree.adr)
    if (!acces.ok) return acces
    const auteur = acces.valeur.id
    if (typeDepuisId(entree.adr) !== 'adr') return err(validation('adr', 'id_invalide'))
    return enEcriture(async () => {
      const lu = await charger(deps.depot, entree.adr, 'adr')
      if (!lu.ok) return lu
      const adr = lu.valeur
      const aujourdhui = deps.horloge.aujourdhui()
      let taches: readonly TacheAdr[]
      if (entree.operation === 'ajouter') {
        taches = [
          ...adr.taches,
          {
            id: prochaineTache(adr.taches), ...entree.tache, statut: 'todo', revue: null, issue: null, creeLe: aujourdhui, creePar: auteur,
            clotureLe: null, cloturePar: null, motif: '',
          },
        ]
      } else {
        const cible = adr.taches.find((t) => t.id === entree.id)
        if (cible === undefined) return err(validation('id', 'tache_introuvable'))
        let nouvelle: TacheAdr
        if (entree.operation === 'modifier') {
          if (cible.statut !== 'todo') return err({ code: 'etat_incompatible', id: adr.id, statut: cible.statut })
          nouvelle = {
            ...cible,
            ...(entree.tache.libelle === undefined ? {} : { libelle: entree.tache.libelle }),
            ...(entree.tache.responsable === undefined ? {} : { responsable: entree.tache.responsable }),
            ...(entree.tache.echeance === undefined ? {} : { echeance: entree.tache.echeance }),
          }
        } else {
          // Une tâche faite ou abandonnée est définitive (son motif, son auteur et sa date restent) : on en ajoute une nouvelle si besoin.
          if (cible.statut !== 'todo') return err({ code: 'etat_incompatible', id: adr.id, statut: cible.statut })
          const motif = (entree.motif ?? '').trim()
          if (entree.statut === 'abandonnee' && motif === '') return err(validation('motif', 'motif_requis'))
          if (motif.length > MOTIF_MAX) return err(validation('motif', 'trop_long'))
          nouvelle = {
            ...cible,
            statut: entree.statut,
            motif: entree.statut === 'abandonnee' ? motif : '',
            clotureLe: entree.statut === 'todo' ? null : aujourdhui,
            cloturePar: entree.statut === 'todo' ? null : auteur,
          }
        }
        taches = adr.taches.map((t) => (t.id === cible.id ? nouvelle : t))
      }
      const ecrit = await enregistrer(deps, { ...adr, taches }, auteur)
      return ecrit.ok ? ok(ecrit.valeur as Adr) : ecrit
    })
  }
