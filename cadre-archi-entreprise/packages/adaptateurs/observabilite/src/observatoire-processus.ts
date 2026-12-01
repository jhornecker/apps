import type { InstantaneMesures, Observatoire } from '@cadre/application'
import { TYPES_EVENEMENT, type EvenementObservabilite, type TypeEvenement } from '@cadre/domaine'

/** Capacité de l'anneau de chaque type de mesure (hypothèse de l'epic L5-E02 : mémoire bornée du processus). */
export const CAPACITES_DEFAUT: Readonly<Record<TypeEvenement, number>> = { requete: 10_000, ia: 2_000, rendu: 2_000, index: 200, erreur: 2_000 }

type Anneau = { elements: EvenementObservabilite[]; deborde: boolean }

/**
 * Mesures du processus : un anneau borné par type, perdu au redémarrage, jamais écrit dans le référentiel. `enregistrer` ne lève jamais.
 */
export class ObservatoireProcessus implements Observatoire {
  private readonly anneaux = new Map<TypeEvenement, Anneau>(TYPES_EVENEMENT.map((t) => [t, { elements: [], deborde: false }]))
  private readonly demarreLe: string
  private readonly capacites: Readonly<Record<TypeEvenement, number>>

  constructor(options: { readonly maintenant: () => string; readonly capacites?: Partial<Record<TypeEvenement, number>> }) {
    this.demarreLe = options.maintenant()
    this.capacites = { ...CAPACITES_DEFAUT, ...Object.fromEntries(Object.entries(options.capacites ?? {}).filter(([, v]) => v !== undefined)) }
  }

  enregistrer(evenement: EvenementObservabilite): void {
    try {
      const anneau = this.anneaux.get(evenement.type)
      if (anneau === undefined) return
      anneau.elements.push(evenement)
      // Écarte par lots d'un dixième : évite un décalage du tableau à chaque mesure une fois plein.
      const max = Math.max(1, this.capacites[evenement.type] ?? 1)
      if (anneau.elements.length > max + Math.ceil(max / 10)) {
        anneau.elements.splice(0, anneau.elements.length - max)
        anneau.deborde = true
      }
    } catch {
      // Une mesure ne doit jamais faire échouer l'opération mesurée.
    }
  }

  instantane(): InstantaneMesures {
    const evenements: EvenementObservabilite[] = []
    const tronque: TypeEvenement[] = []
    for (const [type, anneau] of this.anneaux) {
      const max = Math.max(1, this.capacites[type] ?? 1)
      const retenus = anneau.elements.length > max ? anneau.elements.slice(anneau.elements.length - max) : anneau.elements
      if (anneau.deborde || anneau.elements.length > max) tronque.push(type)
      evenements.push(...retenus)
    }
    return { demarreLe: this.demarreLe, evenements, tronque }
  }
}
