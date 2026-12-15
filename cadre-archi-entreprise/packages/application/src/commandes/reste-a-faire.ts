import { CampagneId, err, ExerciceId, IniId, ok, Pourcentage, revoirResteAFaire, type Initiative, type Result } from '@cadre/domaine'
import { z } from 'zod'
import { contexteResteAFaire } from '../requetes/reste-a-faire.ts'
import { exerciceCalcul } from '../requetes/tjm-exercice.ts'
import { lireExerciceIndex } from '../requetes/budget-initiative.ts'
import { invalide, modifierInitiative } from './budget-initiative.ts'
import { validation, type DepsEcriture, type ErreurCommande } from './commun.ts'

// Réviser le reste à faire (UX-E04-F14, RG-RAF-01 à 10 ; LLD `docs/lld/UX-E04-F14.md`). Le passé jusqu'à l'arrêt est figé, le reste saisi se répartit à parts égales
// sur la durée restante. Une seule écriture : `resteAFaire`, `dureeTrimestres`, `etalement` (annulé) et, si le coût revu diffère, `coutTotalAlloue` (tracé comme
// un ajustement L6). Saisie manuelle : rien n'est proposé par le calcul.

const Empreinte = z.string().min(1).max(64).optional()
const Entree = z.strictObject({
  id: IniId,
  empreinte: Empreinte,
  exercice: ExerciceId,
  campagne: CampagneId.optional(),
  resteAFaire: z.number().finite().min(0).max(1_000_000_000_000),
  dureeRestante: z.number().int().min(1).max(40),
  featuresLivreesPct: Pourcentage.nullable().optional(),
  motif: z.string().max(500).optional(),
})
export type EntreeReviserResteAFaire = Omit<z.input<typeof Entree>, 'id'> & { id: IniId }

const appliquer = async (deps: DepsEcriture, i: Initiative, e: z.output<typeof Entree>): Promise<Result<Initiative, ErreurCommande>> => {
  const exercice = await lireExerciceIndex(deps, e.exercice)
  if (!exercice.ok) return exercice
  if (exercice.valeur.statut === 'clos') return err({ code: 'etat_incompatible', id: exercice.valeur.id, statut: exercice.valeur.statut })
  const c = contexteResteAFaire(await exerciceCalcul(deps, exercice.valeur), i, e.campagne)
  if (!c.ok) return c
  const r = revoirResteAFaire(i, c.valeur.ctx, c.valeur.arrete, { resteAFaire: e.resteAFaire, dureeRestante: e.dureeRestante, featuresLivreesPct: e.featuresLivreesPct ?? null })
  if (!r.ok) return err(validation(r.erreur === 'duree_invalide' ? 'dureeRestante' : 'resteAFaire', r.erreur))
  return ok({ ...i, ...r.valeur })
}

/** Révise le reste à faire : tout rôle sauf lecteur, le chef de projet (porteur ou créateur) sur ses initiatives seulement, quel que soit leur statut non final (Q5) ; architecte et décideur sur toutes ; motif facultatif dans la note. */
export const reviserResteAFaire =
  (deps: DepsEcriture) =>
  async (entree: EntreeReviserResteAFaire): Promise<Result<Initiative, ErreurCommande>> => {
    const lu = Entree.safeParse(entree)
    return modifierInitiative(
      deps, 'reviserResteAFaire', entree.id, lu.success ? lu.data.empreinte : undefined, { porteurSeulementSurLesSiennes: true, dispenses: ['decideur'], porteurTousStatuts: true },
      (i) => (lu.success ? appliquer(deps, i, lu.data) : err(invalide(lu.error))),
      lu.success && (lu.data.motif?.trim() ?? '') !== '' ? lu.data.motif?.trim() : undefined,
    )
  }
