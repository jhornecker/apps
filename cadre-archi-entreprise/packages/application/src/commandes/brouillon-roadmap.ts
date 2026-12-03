import { BrouillonRoadmap, err, ok, type Result } from '@cadre/domaine'
import { z } from 'zod'
import type { DepotBrouillonRoadmap } from '../ports/depot-brouillon-roadmap.ts'
import { autoriser, type DepsSecurite } from '../securite/autoriser.ts'
import type { Horloge } from '../ports/horloge.ts'
import { validation, type ErreurCommande } from './commun.ts'
import { enEcriture } from './verrou.ts'

export type DepsBrouillonRoadmap = DepsSecurite & { horloge: Horloge; brouillonRoadmap?: DepotBrouillonRoadmap | undefined }

export const depotBrouillonRoadmap = (deps: DepsBrouillonRoadmap): Result<DepotBrouillonRoadmap, ErreurCommande> =>
  deps.brouillonRoadmap === undefined ? err(validation('brouillonRoadmap', 'depot_absent')) : ok(deps.brouillonRoadmap)

const Entree = z.strictObject({ nom: z.string().trim().min(1).max(200) })

/** Ouvre le brouillon de roadmap (architecte). Un seul à la fois : s'il existe déjà, refus `brouillon_existant`. */
export const creerBrouillonRoadmap =
  (deps: DepsBrouillonRoadmap) =>
  async (entree: { nom: string }): Promise<Result<BrouillonRoadmap, ErreurCommande>> => {
    const acces = autoriser(deps, 'creerBrouillonRoadmap')
    if (!acces.ok) return acces
    const depot = depotBrouillonRoadmap(deps)
    if (!depot.ok) return depot
    const lu = Entree.safeParse(entree)
    if (!lu.success) return err(validation(lu.error.issues[0]?.path.join('.') ?? '', 'valeur_invalide'))
    return enEcriture(async () => {
      if ((await depot.valeur.lire()) !== undefined) return err(validation('brouillon', 'brouillon_existant'))
      const maintenant = deps.horloge.maintenant()
      const b = BrouillonRoadmap.parse({ nom: lu.data.nom, creePar: acces.valeur.id, creeLe: maintenant, modifieLe: maintenant, version: 1, ecarts: [], journal: [], curseur: 0, postits: [] })
      const ecrit = await depot.valeur.ecrire(b, 0)
      return ecrit.ok ? ok(ecrit.valeur) : err(validation('brouillon', ecrit.erreur.code))
    })
  }

/** Jette le brouillon (architecte) : la version courante reste dans l'historique. Sans brouillon : introuvable. */
export const jeterBrouillonRoadmap =
  (deps: DepsBrouillonRoadmap) =>
  async (): Promise<Result<{ jete: true }, ErreurCommande>> => {
    const acces = autoriser(deps, 'jeterBrouillonRoadmap')
    if (!acces.ok) return acces
    const depot = depotBrouillonRoadmap(deps)
    if (!depot.ok) return depot
    return enEcriture(async () => {
      if ((await depot.valeur.lire()) === undefined) return err({ code: 'objet_introuvable', id: 'brouillon-roadmap' })
      await depot.valeur.supprimer()
      return ok({ jete: true as const })
    })
  }

/** Lit le brouillon courant (tout rôle reconnu) ; `null` si aucun. */
export const lireBrouillonRoadmap =
  (deps: DepsBrouillonRoadmap) =>
  async (): Promise<Result<BrouillonRoadmap | null, ErreurCommande>> => {
    const acces = autoriser(deps, 'lireBrouillonRoadmap')
    if (!acces.ok) return acces
    const depot = depotBrouillonRoadmap(deps)
    if (!depot.ok) return depot
    return ok((await depot.valeur.lire()) ?? null)
  }
