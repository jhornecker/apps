import { DUREE_MAX_ABSOLUE, err, ok, seuilsDepassement, type Result } from '@cadre/domaine'
import { z } from 'zod'
import type { DepsPlanning, VuePlanning } from '../requetes/planning.ts'
import { autoriser } from '../securite/autoriser.ts'
import { validation, type ErreurCommande } from './commun.ts'

/** Chaque champ absent reste inchangé ; `null` efface un seuil (non réglé). */
export const EntreeDefinirPlanning = z.strictObject({
  dureeMaxTrimestres: z.number().int().min(1).max(DUREE_MAX_ABSOLUE).optional(),
  seuilDepassementKeur: z.number().min(0).max(1_000_000).nullable().optional(),
  seuilDepassementPct: z.number().min(0).max(1000).nullable().optional(),
})
export type EntreeDefinirPlanning = z.input<typeof EntreeDefinirPlanning>

/** Règle la durée maximale d'un lot et d'une initiative (administrateur, 8 par défaut, 40 au plus). Baisser la borne ne touche aucune donnée existante. */
export const definirPlanning =
  (deps: DepsPlanning) =>
  async (entree: EntreeDefinirPlanning): Promise<Result<VuePlanning, ErreurCommande>> => {
    const acces = autoriser(deps, 'definirPlanning')
    if (!acces.ok) return acces
    const lu = EntreeDefinirPlanning.safeParse(entree)
    if (!lu.success) return err(validation(lu.error.issues[0]?.path.join('.') ?? '', 'invalide'))
    if (deps.planning === undefined) return err(validation('planning', 'parametrage_indisponible'))
    const courant = (await deps.planning.lire()).parametrage
    const keur = lu.data.seuilDepassementKeur === undefined ? courant.seuil_depassement_keur : (lu.data.seuilDepassementKeur ?? undefined)
    const pct = lu.data.seuilDepassementPct === undefined ? courant.seuil_depassement_pct : (lu.data.seuilDepassementPct ?? undefined)
    const ecrit = await deps.planning.ecrire({ duree_max_trimestres: lu.data.dureeMaxTrimestres ?? courant.duree_max_trimestres, ...(keur === undefined ? {} : { seuil_depassement_keur: keur }), ...(pct === undefined ? {} : { seuil_depassement_pct: pct }) })
    if (!ecrit.ok) return err(validation(ecrit.erreur.code === 'validation' ? ecrit.erreur.chemin : '', ecrit.erreur.code === 'validation' ? ecrit.erreur.detail : 'invalide'))
    const e = ecrit.valeur
    return ok({ dureeMaxTrimestres: e.duree_max_trimestres, seuilDepassementKeur: e.seuil_depassement_keur ?? null, seuilDepassementPct: e.seuil_depassement_pct ?? null, seuilsEffectifs: seuilsDepassement(e), erreur: null })
  }
