import { Cliche, CmpId, construireCliche, err, ok, SelectionPortefeuille, type ClicheId, type Result } from '@cadre/domaine'
import { z } from 'zod'
import { calculerRoadmap, type DepsCompositions } from '../requetes/compositions.ts'
import type { DepotDocumentsFiges } from '../ports/depot-documents-figes.ts'
import { autoriser } from '../securite/autoriser.ts'
import { prochainIdFige } from './compositions.ts'
import { validation, type ErreurCommande } from './commun.ts'
import { enEcriture } from './verrou.ts'

export type DepsCliches = DepsCompositions & { cliches?: DepotDocumentsFiges<Cliche> | undefined }

export const depotCliches = (deps: DepsCliches): Result<DepotDocumentsFiges<Cliche>, ErreurCommande> =>
  deps.cliches === undefined ? err(validation('cliches', 'depot_absent')) : ok(deps.cliches)

export const MOTIF_CLICHE_MAX = 500

const Entree = z.strictObject({
  motif: z.string().trim().min(1).max(MOTIF_CLICHE_MAX),
  selection: z.array(SelectionPortefeuille).max(100).optional(),
  composition: CmpId.optional(),
})

export type EntreeCreerCliche = { motif: string; selection?: readonly SelectionPortefeuille[] | undefined; composition?: string | undefined }

/**
 * Fige la roadmap affichée (la composition par défaut, une simulation passée en `selection` ou une composition enregistrée) avec un
 * **motif obligatoire** : `CLI-AAAA-NN`, écrit une fois, jamais modifié ni réindexé (RG-SCN-04). Création **manuelle seulement** :
 * aucun autre use case n'en crée. Réservée à l'architecte ; auteur et date viennent de l'identité et de l'horloge.
 */
export const creerCliche =
  (deps: DepsCliches) =>
  async (entree: EntreeCreerCliche): Promise<Result<Cliche, ErreurCommande>> => {
    const acces = autoriser(deps, 'creerCliche')
    if (!acces.ok) return acces
    const depot = depotCliches(deps)
    if (!depot.ok) return depot
    const lu = Entree.safeParse(entree)
    if (!lu.success) return err(validation(lu.error.issues[0]?.path.join('.') ?? '', lu.error.issues[0]?.path[0] === 'motif' ? 'motif_requis' : 'valeur_invalide'))
    return enEcriture(async () => {
      const calcul = await calculerRoadmap(deps, { selection: lu.data.selection, composition: lu.data.composition })
      if (!calcul.ok) return calcul
      const date = deps.horloge.aujourdhui()
      const id = prochainIdFige('CLI', date.slice(0, 4), await depot.valeur.lister()) as ClicheId
      const cliche = construireCliche({ id, date, auteur: acces.valeur.id, motif: lu.data.motif, roadmap: calcul.valeur.vue, initiatives: calcul.valeur.initiatives })
      const valide = Cliche.safeParse(cliche)
      if (!valide.success) return err(validation(valide.error.issues[0]?.path.join('.') ?? '', 'valeur_invalide'))
      const ajoute = await depot.valeur.ajouter(valide.data)
      return ajoute.ok ? ok(ajoute.valeur) : ajoute
    })
  }
