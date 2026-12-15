import type { Contexte } from './commandes.ts'
import { rafraichirEtat, type Pilotage, type Pilote } from './etat.ts'

/**
 * Vérification automatique après création, mise à jour ou démarrage d'une stack (ECS, Kubernetes) : on interroge
 * l'hébergement jusqu'à ce que chaque brique réponde, en journalisant chaque tour, et on écrit `etat.json` à chaque
 * tour (la fiche du hub se met à jour sans que l'opérateur aille voir la console AWS ou kubectl).
 */
export type OptionsVerification = {
  /** Durée maximale d'attente (ms). */
  readonly delaiMs: number
  readonly intervalleMs: number
  readonly attendre?: (ms: number) => Promise<void>
  readonly maintenant?: () => number
}

const BONNES = new Set(['repond', 'desactivee'])

/** Retourne `null` quand toutes les briques répondent, sinon le message d'échec (briques et causes, sans secret). */
export const verifierStack = async (ctx: Contexte, code: string, pilotage: Pilotage, pilote: Pilote, opts: OptionsVerification): Promise<string | null> => {
  const attendre = opts.attendre ?? ((ms: number) => new Promise<void>((r) => setTimeout(r, ms)))
  const maintenant = opts.maintenant ?? Date.now
  const debut = maintenant()
  ctx.ecrire(`[verif] ${code} : contrôle automatique de la stack (${pilote}), jusqu'à ${String(Math.round(opts.delaiMs / 1000))} s`)
  for (let tour = 1; ; tour++) {
    const etat = await rafraichirEtat(ctx, code, pilotage, pilote, undefined)
    const ecoule = maintenant() - debut
    const resume = etat.briques.map((b) => `${b.nom}=${b.etat}${b.detail !== undefined ? ` (${b.detail})` : ''}`).join(' ; ')
    ctx.ecrire(`[verif] ${code} tour ${String(tour)} (${String(Math.round(ecoule / 1000))} s) : ${resume === '' ? 'aucune brique remontée' : resume}`)
    if (etat.briques.length > 0 && etat.briques.every((b) => BONNES.has(b.etat))) {
      ctx.ecrire(`[verif] ${code} : toutes les briques répondent après ${String(Math.round(ecoule / 1000))} s`)
      return null
    }
    if (ecoule + opts.intervalleMs > opts.delaiMs) {
      const mauvaises = etat.briques.filter((b) => !BONNES.has(b.etat)).map((b) => `${b.nom} : ${b.etat}${b.detail !== undefined ? ` (${b.detail})` : ''}`)
      const message = `Stack montée mais pas prête après ${String(Math.round(ecoule / 1000))} s : ${mauvaises.length > 0 ? mauvaises.join(' ; ') : 'aucune brique remontée par l\'hébergement'}`
      ctx.ecrireErreur(`[verif] ${code} : ${message}`)
      return message.slice(0, 1900)
    }
    await attendre(opts.intervalleMs)
  }
}
