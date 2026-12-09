import type { Result } from '@cadre/domaine'
import type { ErreurAssistant } from '@cadre/application'

/**
 * Réflexion coupée (`CADRE_ASSISTANT_REFLEXION=desactivee`). Les modèles récents refusent `thinking: { type: 'disabled' }` (400, `invalid_request_error`)
 * et demandent `between_tools`. Au premier refus de ce genre pour un modèle, on réessaie une fois avec `between_tools` et on le retient pour ce modèle
 * (mémoire de l'adaptateur, jamais stockée) : les appels suivants partent directement avec la bonne valeur. Aucun autre refus n'est rejoué.
 */
export type ModeReflexion = 'disabled' | 'between_tools'

export const refusDisabled = (e: ErreurAssistant): boolean => {
  const x = e as { code: string; statut?: number; raison?: string }
  return x.code === 'assistant_erreur' && x.statut === 400 && typeof x.raison === 'string' && x.raison.includes('between_tools')
}

export class Reflexion {
  private readonly entreOutils = new Set<string>()
  constructor(private readonly coupee: boolean) {}

  /** `envoyer(thinking)` : l'appel, avec le champ `thinking` à poser (absent quand la réflexion n'est pas coupée). */
  async appeler<T>(modele: string, envoyer: (thinking: { thinking?: { type: ModeReflexion } }) => Promise<Result<T, ErreurAssistant>>): Promise<Result<T, ErreurAssistant>> {
    if (!this.coupee) return envoyer({})
    const mode: ModeReflexion = this.entreOutils.has(modele) ? 'between_tools' : 'disabled'
    const r = await envoyer({ thinking: { type: mode } })
    if (r.ok || mode === 'between_tools' || !refusDisabled(r.erreur)) return r
    this.entreOutils.add(modele)
    return envoyer({ thinking: { type: 'between_tools' } })
  }
}
