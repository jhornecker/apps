import { Composition, err, ok, SelectionPortefeuille, type Result } from '@cadre/domaine'
import { z } from 'zod'
import { autoriser } from '../securite/autoriser.ts'
import { depotCompositions, type DepsCompositions } from '../requetes/compositions.ts'
import { enEcriture } from './verrou.ts'
import { validation, type ErreurCommande } from './commun.ts'

/** Numéro suivant dans l'année : `CMP-2026-01`, `CMP-2026-02`… (le plus grand numéro de l'année + 1). */
export const prochainIdFige = (prefixe: 'CMP' | 'CLI', annee: string, existants: readonly { readonly id: string }[]): string => {
  const motif = new RegExp(String.raw`^${prefixe}-${annee}-(\d+)$`)
  let max = 0
  for (const e of existants) max = Math.max(max, Number(motif.exec(e.id)?.[1] ?? 0))
  return `${prefixe}-${annee}-${String(max + 1).padStart(2, '0')}`
}

export type EntreeEnregistrerComposition = { titre: string; selection: readonly SelectionPortefeuille[] }

const Entree = z.strictObject({ titre: z.string().trim().min(1).max(200), selection: z.array(SelectionPortefeuille).max(100) })

/**
 * Enregistre une composition simulée pour la partager (`CMP-AAAA-NN`) : titre et choix par portefeuille. Écrite une fois, jamais
 * modifiée ; son état est recalculé à chaque lecture. Un choix qui désigne un scénario inconnu n'est pas refusé : la lecture le signale.
 */
export const enregistrerComposition =
  (deps: DepsCompositions) =>
  async (entree: EntreeEnregistrerComposition): Promise<Result<Composition, ErreurCommande>> => {
    const acces = autoriser(deps, 'enregistrerComposition')
    if (!acces.ok) return acces
    const depot = depotCompositions(deps)
    if (!depot.ok) return depot
    const lu = Entree.safeParse(entree)
    if (!lu.success) return err(validation(lu.error.issues[0]?.path.join('.') ?? '', 'valeur_invalide'))
    if (new Set(lu.data.selection.map((s) => s.portefeuille)).size !== lu.data.selection.length) return err(validation('selection', 'portefeuille_en_double'))
    const date = deps.horloge.aujourdhui()
    return enEcriture(async () => {
      const id = prochainIdFige('CMP', date.slice(0, 4), await depot.valeur.lister())
      const composition = Composition.safeParse({ id, titre: lu.data.titre, auteur: acces.valeur.id, date, selection: lu.data.selection })
      if (!composition.success) return err(validation(composition.error.issues[0]?.path.join('.') ?? '', 'valeur_invalide'))
      const ajoute = await depot.valeur.ajouter(composition.data)
      return ajoute.ok ? ok(ajoute.valeur) : ajoute
    })
  }
