import { comparerCodes,
  ClicheId as SchemaClicheId, ExerciceId, Instant, lignesHistorique, ObjetId, Personne, dernierSnapshot, err, ok, instantPhoto,
  type ClicheId, type LigneHistorique, type Result,
} from '@cadre/domaine'
import { z } from 'zod'
import { validation, type ErreurCommande } from '../commandes/commun.ts'
import { exigerBudget } from '../extensions.ts'
import { clichesDeLExercice, transitionsDeLaCampagne, type DepsCampagne } from '../historique/campagne.ts'
import { autoriser } from '../securite/autoriser.ts'
import { lireExerciceIndex } from './budget-initiative.ts'
import { nomsDes, personnesDesChangements, type NomsAffiches } from './noms.ts'

export const LIMITE_HISTORIQUE_EXERCICE = 500

const Entree = z.strictObject({
  exercice: ExerciceId,
  depuis: Instant.optional(),
  objet: ObjetId.optional(),
  auteur: Personne.optional(),
  limite: z.number().int().min(1).max(LIMITE_HISTORIQUE_EXERCICE).optional(),
})
export type EntreeListerHistoriqueExercice = { exercice: string; depuis?: string | undefined; objet?: string | undefined; auteur?: string | undefined; limite?: number | undefined }

export type HistoriqueExercice = {
  /** Du plus récent au plus ancien, 500 au plus. */
  readonly lignes: readonly LigneHistorique[]
  /** Avant la limite. */
  readonly total: number
  /** Modifications postérieures au dernier snapshot de l'exercice (V3-7), indépendamment des filtres. */
  readonly depuisDernierSnapshot: number
  /** Lignes « — Snapshot … pris le … — » : les snapshots de l'exercice dans la période. */
  readonly reperes: readonly { readonly snapshot: ClicheId; readonly motif: string; readonly instant: string }[]
  /** Titre de chaque objet cité (pas de requête par cellule côté écran). */
  readonly titres: Readonly<Record<string, string>>
  /** Noms (et directions) des auteurs des lignes rendues ; un identifiant inconnu est absent. */
  readonly noms: NomsAffiches
}

/**
 * Historique de la campagne (maquette 33) : qui, quand, champ, avant → après, motif et source, sur l'exercice et les initiatives de la
 * campagne. `depuis` absent : instant du snapshot officiel de l'exercice s'il existe, sinon tout l'historique. Lecture du dépôt (versions),
 * bornée aux objets de la campagne : exception assumée au « les requêtes lisent l'index ».
 */
export const listerHistoriqueExercice =
  (deps: DepsCampagne) =>
  async (entree: EntreeListerHistoriqueExercice): Promise<Result<HistoriqueExercice, ErreurCommande>> => {
    const acces = autoriser(deps, 'listerHistoriqueExercice', entree.exercice)
    if (!acces.ok) return acces
    const active = exigerBudget(deps)
    if (!active.ok) return active
    const lu = Entree.safeParse(entree)
    if (!lu.success) return err(validation(lu.error.issues[0]?.path.join('.') ?? '', 'valeur_invalide'))
    const exercice = await lireExerciceIndex(deps, lu.data.exercice)
    if (!exercice.ok) return exercice
    const snapshots = await clichesDeLExercice(deps, exercice.valeur.id)
    const officiel = snapshots.filter((c) => c.officiel).map((c) => instantPhoto(c)).toSorted(comparerCodes).at(-1)
    const depuis = lu.data.depuis ?? officiel
    const dernier = dernierSnapshot(snapshots, exercice.valeur.id)
    const transitions = await transitionsDeLaCampagne(deps, exercice.valeur)
    const filtre = { depuis, objet: lu.data.objet, auteur: lu.data.auteur }
    const filtrees = lignesHistorique(transitions, filtre)
    const depuisDernier = dernier === null ? lignesHistorique(transitions) : lignesHistorique(transitions, { depuis: instantPhoto(dernier) })
    const lignes = filtrees.slice(0, lu.data.limite ?? LIMITE_HISTORIQUE_EXERCICE)
    const titres: Record<string, string> = {}
    for (const id of new Set(lignes.map((l) => l.objet))) {
      const o = await deps.index.lire(id)
      if (o !== undefined) titres[id] = o.titre
    }
    const reperes = snapshots
      .filter((c) => depuis === undefined || instantPhoto(c) > depuis)
      .map((c) => ({ snapshot: SchemaClicheId.parse(c.id), motif: c.motif, instant: instantPhoto(c) }))
      .toSorted((a, b) => (a.instant < b.instant ? 1 : a.instant > b.instant ? -1 : 0))
    return ok({ lignes, total: filtrees.length, depuisDernierSnapshot: depuisDernier.length, reperes, titres, noms: await nomsDes(deps, [...lignes.map((l) => l.auteur), ...personnesDesChangements(lignes)]) })
  }
