import { describe, expect, it } from 'vitest'
import chargement from '../../app/locales/fr/chargement.json'

/** Raisons de `chargement_refuse` (domaine `chargement.ts`) : recopiées ici, le front ne dépend pas du domaine. */
const RAISONS_CHARGEMENT_REFUSE = [
  'indisponible', 'en_cours', 'trop_gros', 'archive_invalide', 'archive_dangereuse', 'manifeste_absent', 'manifeste_invalide',
  'version_plus_recente', 'migration_impossible', 'jeu_invalide', 'sauvegarde_impossible', 'delai', 'echec_remplacement',
] as const

describe('chargement d\'un jeu de données : erreurs', () => {
  it('chaque raison de refus du serveur a son texte', () => {
    const textes = chargement.erreur as Record<string, string>
    for (const raison of RAISONS_CHARGEMENT_REFUSE) expect(textes[raison], raison).toBeTruthy()
  })
})
