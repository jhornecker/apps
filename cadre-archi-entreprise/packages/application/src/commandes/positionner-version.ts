import { err, ok, PositionTechnologie, positionnerVersionDans, type Result, type Technologie } from '@cadre/domaine'
import { autoriser } from '../securite/autoriser.ts'
import { charger, enEcriture, enregistrer, noteAction, validation, type DepsEcriture, type ErreurCommande } from './commun.ts'

export type EntreePositionnerVersion = { id: string; cycle: string; position: string | null }

/**
 * Pose ou efface la position d'une version (UX-E10-F04, RG-TEC-05 ; F04 Q1, Q2) : architecte, directement, sans décision ; tracée par
 * l'historique. Elle ne joue sur aucune note.
 */
export const positionnerVersion =
  (deps: DepsEcriture) =>
  async (entree: EntreePositionnerVersion): Promise<Result<Technologie, ErreurCommande>> => {
    const acces = autoriser(deps, 'positionnerVersion', entree.id)
    if (!acces.ok) return acces
    const position = entree.position === null ? null : PositionTechnologie.safeParse(entree.position)
    if (position !== null && !position.success) return err(validation('position', 'valeur_invalide'))
    return enEcriture(async () => {
      const lu = await charger(deps.depot, entree.id, 'technologie')
      if (!lu.ok) return lu
      if (lu.valeur.statut !== 'active') return err({ code: 'etat_incompatible', id: lu.valeur.id, statut: lu.valeur.statut })
      const valeur = position === null ? null : position.data
      const actuelle = lu.valeur.versions.find((v) => v.cycle === entree.cycle)
      // Même position, déjà confirmée : rien à écrire ; « Confirmer » une position reprise de la version précédente écrit (UX-E43 R3).
      if (actuelle?.position === valeur && !actuelle.positionAConfirmer) return ok(lu.valeur)
      const apres = positionnerVersionDans(lu.valeur, entree.cycle, valeur)
      if (!apres.ok) return apres
      const ecrit = await enregistrer(deps, apres.valeur, acces.valeur.id, noteAction('positionnerVersion'))
      return ecrit.ok ? ok(ecrit.valeur as Technologie) : ecrit
    })
  }
