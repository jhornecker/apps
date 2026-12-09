import { err, objetVisible, ok, type Result } from '@cadre/domaine'
import { extensionsActives } from '../extensions.ts'
import { validation, type ErreurCommande } from '../commandes/commun.ts'
import type { ResumeObjet } from '../ports/index-objets.ts'
import { autoriser } from '../securite/autoriser.ts'
import type { DepsRequete } from './commun.ts'

export const RESULTATS_MAX = 50

/** Recherche plein texte (titre, corps, ID) ; entrée bornée, résultats plafonnés. */
export const rechercher =
  (deps: DepsRequete) =>
  async (entree: { texte: string }): Promise<Result<readonly ResumeObjet[], ErreurCommande>> => {
    const acces = autoriser(deps, 'rechercher')
    if (!acces.ok) return acces
    const texte = entree.texte.trim()
    if (texte.length < 2 || texte.length > 200) return err(validation('texte', 'longueur_invalide'))
    const trouves = await deps.index.rechercher(texte)
    const extensions = extensionsActives(deps)
    // Extension inactive : aucune trace des décisions `adr` et des instances `revue_architecture` (leurs données restent intactes).
    if (extensions.includes('architecture') && extensions.includes('budget')) return ok(trouves.slice(0, RESULTATS_MAX))
    const visibles = []
    for (const r of trouves) {
      if (r.type === 'decision' || r.type === 'instance' || r.type === 'exercice') {
        const o = await deps.index.lire(r.id)
        if (o !== null && !objetVisible(o as { type: string; typeDecision?: string; typeInstance?: string }, extensions)) continue
      }
      visibles.push(r)
    }
    return ok(visibles.slice(0, RESULTATS_MAX))
  }
