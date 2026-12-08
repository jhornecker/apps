import { ok, type ChampSaisie, type GenreSource, type Result } from '@cadre/domaine'
import type { Utilisateur } from '../../ports/identite.ts'
import type { DepsChat } from '../deps.ts'
import type { CibleChargee } from '../modification/planifier.ts'

/**
 * RG-SRC-03, RG-ASS-01 (UX-E13-L3) : les champs qu'une source peut remplir **pour cet utilisateur** : `champsRemplissables` ∩ catalogue visible
 * (`VisibiliteModele`) ∩ `obstacleSaisie(…, vers: null) === null`, puis ∩ `demandes` s'il y en a. Aucun : refus avec l'obstacle le plus fréquent
 * (`non_autorise`, `pas_sur_cet_objet`, `statut_final`…), **avant tout appel au modèle**. **Bouchon du contrat** : le corps est écrit par dev-back.
 */
export const champsCibles = async (
  deps: DepsChat, utilisateur: Utilisateur, cible: CibleChargee, genre: GenreSource, demandes?: readonly string[],
): Promise<Result<readonly ChampSaisie[], { code: string }>> => {
  void deps
  void utilisateur
  void cible
  void genre
  void demandes
  return ok([])
}
