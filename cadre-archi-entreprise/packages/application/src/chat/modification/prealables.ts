import type { BilanEtape, PrealableSaisie } from '@cadre/domaine'
import { erreurDe } from './executer.ts'
import type { CasPrealables } from './cas-saisie.ts'

/**
 * Exécute les préalables d'une saisie confirmée (UX-E13-L2, RG-PRE) : chacun par la commande existante, avec l'identité et les droits de
 * l'utilisateur (le contrôle est celui de `creerPortefeuille`, refait ici : un préalable forgé n'a aucun pouvoir propre). S'arrête au
 * premier échec, les suivants sont `non_tentee`. Rien n'est défait : le bilan dit ce qui est fait.
 */
export const executerPrealables = async (
  cas: CasPrealables, prealables: readonly PrealableSaisie[],
): Promise<{ readonly bilan: BilanEtape[]; readonly erreur: NonNullable<BilanEtape['erreur']> | null }> => {
  const bilan: BilanEtape[] = []
  let erreur: NonNullable<BilanEtape['erreur']> | null = null
  for (const p of prealables) {
    if (erreur !== null) {
      bilan.push({ commande: 'creerPortefeuille', statut: 'non_tentee', erreur: null })
      continue
    }
    const r = await cas.creerPortefeuille({ code: p.code, libelle: p.libelle })
    if (!r.ok) {
      erreur = erreurDe(r.erreur)
      bilan.push({ commande: 'creerPortefeuille', statut: 'echec', erreur })
    } else bilan.push({ commande: 'creerPortefeuille', statut: 'appliquee', erreur: null })
  }
  return { bilan, erreur }
}
