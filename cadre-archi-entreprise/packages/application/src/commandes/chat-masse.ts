import type { OrigineMasse, Result, SourceNote } from '@cadre/domaine'
import type { DepsChat } from '../chat/deps.ts'
import type { CasPrealables, CasSaisie } from '../chat/modification/cas-saisie.ts'
import type { TraceSaisie } from '../chat/modification/trace.ts'
import type { PropositionVue } from '../requetes/chat.ts'
import { autoriser } from '../securite/autoriser.ts'
import { validation, type ErreurCommande } from './commun.ts'

/**
 * Mise à jour en masse par segment (UX-E13-L4) : les deux chemins qui écrivent une masse. Le corps est écrit par dev-back ; le contrat fixe les entrées,
 * les sorties et le rôle (`SAUF_LECTEUR`).
 */

/** Source d'une masse posée sur la trace et la note d'écriture : le genre et le nom de la source ; **nulle** pour un segment (D3, `OrigineMasse.genre = 'segment'`). */
export const sourceDeMasse = (origine: OrigineMasse): SourceNote | null => {
  void origine
  return null
}

/**
 * Confirme une masse : jeton à usage unique (`prendreProposition`, genre `masse`), les lignes `modifiee` appliquées par paquets de 100 (`executerMasse`), l'état
 * `executee`, `echec` (rien d'appliqué) ou `interrompue` (`erreur.code = masse_interrompue`, reprise possible 30 minutes), la progression rangée à chaque paquet.
 * **Bouchon du contrat** : le rôle est contrôlé, le corps est écrit par dev-back.
 */
export const confirmerMasse =
  (deps: DepsChat, casTraces: (trace: TraceSaisie) => CasSaisie, prealables: CasPrealables) =>
  async (entree: { conversation: string; proposition: string; jeton: string; canal?: 'bouton' | 'saisie' }): Promise<Result<PropositionVue, ErreurCommande>> => {
    void casTraces
    void prealables
    const acces = autoriser(deps, 'confirmerMasse', entree.conversation)
    if (!acces.ok) return acces
    return { ok: false, erreur: validation('', 'non_implemente') }
  }

/**
 * Reprend une masse interrompue (« Reprendre », 30 minutes, mêmes cibles, mêmes lignes non tentées) : nouveau jeton **non nécessaire**, l'utilisateur est le même.
 * **Bouchon du contrat** : le rôle est contrôlé, le corps est écrit par dev-back.
 */
export const reprendreMasse =
  (deps: DepsChat, casTraces: (trace: TraceSaisie) => CasSaisie) =>
  async (entree: { conversation: string; proposition: string }): Promise<Result<PropositionVue, ErreurCommande>> => {
    void casTraces
    const acces = autoriser(deps, 'reprendreMasse', entree.conversation)
    if (!acces.ok) return acces
    return { ok: false, erreur: validation('', 'non_implemente') }
  }
