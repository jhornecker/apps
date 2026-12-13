import { comparerCodes, err, lireReponseEndoflife, ok, type CycleSource, type ErreurSourceCycleDeVie, type Result } from '@cadre/domaine'
import type { ListeProduitsLue, SourceCycleDeVie } from '../ports/source-cycle-de-vie.ts'

/**
 * Source en mémoire (tests) : réponses brutes au format de l'API publique, par produit, validées comme le fait l'adaptateur HTTP.
 * Un produit absent rend `produit_inconnu` ; une erreur posée par `enPanne` est rendue telle quelle. Compte les appels.
 * UX-E10-F15 : la liste officielle est fournie par `produits` (`null` : `indisponible`) ; `listes` compte ses lectures.
 */
export class SourceCycleDeVieMemoire implements SourceCycleDeVie {
  readonly actif: boolean
  readonly appels: string[] = []
  listes = 0
  #produits: readonly string[] | null = null
  readonly #reponses = new Map<string, unknown>()
  readonly #pannes = new Map<string, ErreurSourceCycleDeVie>()

  constructor(reponses: Readonly<Record<string, unknown>> = {}, actif = true) {
    this.actif = actif
    for (const [p, r] of Object.entries(reponses)) this.#reponses.set(p, r)
  }

  /** Liste officielle servie par `listerProduits` ; `null` : la source ne répond pas (`indisponible`). */
  produits(liste: readonly string[] | null): this {
    this.#produits = liste === null ? null : [...liste].sort(comparerCodes)
    return this
  }

  listerProduits(): Promise<Result<ListeProduitsLue, ErreurSourceCycleDeVie>> {
    this.listes += 1
    if (!this.actif) return Promise.resolve(err('desactive'))
    if (this.#produits === null) return Promise.resolve(err('indisponible'))
    return Promise.resolve(ok({ produits: this.#produits, lueLe: '2026-12-07T06:00:00.000Z', ancienne: false }))
  }

  repondre(produit: string, reponse: unknown): void {
    this.#reponses.set(produit, reponse)
  }

  enPanne(produit: string, code: ErreurSourceCycleDeVie): void {
    this.#pannes.set(produit, code)
  }

  lireProduit(produit: string): Promise<Result<readonly CycleSource[], ErreurSourceCycleDeVie>> {
    this.appels.push(produit)
    if (!this.actif) return Promise.resolve(err('desactive'))
    const panne = this.#pannes.get(produit)
    if (panne !== undefined) return Promise.resolve(err(panne))
    if (!this.#reponses.has(produit)) return Promise.resolve(err('produit_inconnu'))
    const lu = lireReponseEndoflife(this.#reponses.get(produit))
    return Promise.resolve(lu.ok ? ok(lu.valeur) : err(lu.erreur))
  }
}
