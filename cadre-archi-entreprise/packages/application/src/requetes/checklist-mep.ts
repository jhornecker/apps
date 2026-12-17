import { estPointCadre, ok, type ModeleChecklistMep, type Result } from '@cadre/domaine'
import { autoriser, type DepsSecurite } from '../securite/autoriser.ts'
import { PERMISSIONS } from '../securite/permissions.ts'
import type { ErreurCommande } from '../commandes/commun.ts'
import type { ParametrageChecklistMep } from '../ports/parametrage-checklist-mep.ts'

export type DepsChecklistMep = DepsSecurite & { parametrageChecklistMep?: ParametrageChecklistMep | undefined }

export type VueChecklistMep = {
  readonly modele: ModeleChecklistMep
  readonly source: 'fichier' | 'defaut'
  /** Code neutre d'un fichier invalide (le dernier modèle valide, ou le modèle Cadre, est alors servi). */
  readonly erreur: string | null
  /** Les points que Cadre coche seul : ils ne se suppriment pas. */
  readonly pointsCadre: readonly string[]
  /** Geste servi : vrai si l'utilisateur peut modifier le modèle (même règle que les commandes) et que le fichier est valide. */
  readonly modifiable: boolean
}

/** Modèle de checklist du comité de mise en production (UX-E37, tout rôle) : fichier, sinon dernier valide, sinon modèle Cadre. Ne lève jamais pour un fichier invalide. */
export const lireChecklistMep =
  (deps: DepsChecklistMep) =>
  async (): Promise<Result<VueChecklistMep, ErreurCommande>> => {
    const acces = autoriser(deps, 'lireChecklistMep')
    if (!acces.ok) return acces
    const port = deps.parametrageChecklistMep
    if (port === undefined) return { ok: false, erreur: { code: 'validation', chemin: 'parametrageChecklistMep', detail: 'parametrage_indisponible' } }
    const etat = await port.lire()
    return ok({ modele: etat.modele, source: etat.source, erreur: etat.erreur, pointsCadre: etat.modele.points.filter(estPointCadre).map((p) => p.id), modifiable: etat.erreur === null && acces.valeur.roles.some((r) => PERMISSIONS.modifierChecklistMep.includes(r)) })
  }
