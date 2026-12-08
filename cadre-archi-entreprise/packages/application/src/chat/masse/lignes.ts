import type { ConsigneChamp, LigneMasse, ObjetId } from '@cadre/domaine'
import type { Utilisateur } from '../../ports/identite.ts'
import type { DepsChat } from '../deps.ts'

/**
 * RG-SEG-03, 04 : applique la consigne à chaque objet du segment. Pour chaque identifiant : `chargerCible` (masqué ou disparu : ligne retirée et comptée dans
 * `disparus`), puis par champ `appliquerRegle`, `estInchange` et `obstacleSaisie` (le premier obstacle refuse la ligne, avec sa raison ; un champ sans valeur est
 * `inchangee` avec le motif `sans_valeur`) ; `afficher` avant et après (`montant` pour une règle de pourcentage sur des sous-enveloppes) ; `cibles` = les
 * changements utiles. `modifiee` si au moins un champ change et qu'aucun n'est refusé, `inchangee` si rien ne change, `refusee` sinon. Chaque ligne porte
 * son empreinte (RG-SEG-11) et un `rang` nul. **Bouchon du contrat** : le corps est écrit par dev-back.
 */
export const lignesMasse = async (
  deps: DepsChat, utilisateur: Utilisateur, ids: readonly ObjetId[], consigne: readonly ConsigneChamp[],
): Promise<{ readonly lignes: LigneMasse[]; readonly disparus: number }> => {
  void deps
  void utilisateur
  void ids
  void consigne
  return { lignes: [], disparus: 0 }
}
