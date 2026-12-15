import type { EtatChamp, OrigineChamp } from '~/components/fiches/PastilleEtatChamp.vue'
import type { Provenance } from '~/utils/notation'

/**
 * Les quatre provenances de la notation deviennent les trois états de champ (UX-E32-F01) : « importé » et « assistant » ne sont plus des états mais
 * l'origine d'un champ saisi ; un critère « calculé » reste calculé. La lecture actuelle ne sait pas faire mieux : le serveur rendra `etats` (à écrire).
 */
export const etatDeProvenance = (p: Provenance): { etat: EtatChamp; origine: OrigineChamp | null } => {
  if (p === 'calcul') return { etat: 'calcule', origine: null }
  return { etat: 'saisi', origine: p === 'importe' ? 'import' : p === 'assistant' ? 'assistant' : 'personne' }
}
