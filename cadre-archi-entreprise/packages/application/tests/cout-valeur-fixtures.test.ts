import { describe, expect, it } from 'vitest'
import { lireCoutValeurCampagne, lireFicheArbitrage, lireGrilleCampagne } from '../src/index.ts'
import { mondeValeur } from './valeur-fictive.ts'

// UX-E08-F04 : les données des tests front de la vue Coût × valeur (`packages/front/tests/socle/cout-valeur-fixtures.ts`) sont les sorties de ces requêtes sur
// le portefeuille fictif. Ce test les recalcule et compare le fichier octet pour octet ; `vitest run cout-valeur-fixtures -u` le régénère. Chaque sortie y est
// déclarée avec le type que le front en attend : le typecheck du front vérifie que ses types recopiés suivent le serveur.

const TYPES = { t1: 'CoutValeurApi', t1Digital: 'CoutValeurApi', annuelle: 'CoutValeurApi', grilleT1: 'GrilleCampagneApi', fiche: "Pick<FicheArbitrageApi, 'initiative' | 'titre' | 'portefeuille' | 'valeur'>" } as const

const module = (s: Record<keyof typeof TYPES, unknown>): string => [
  '// Généré par packages/application/tests/cout-valeur-fixtures.test.ts (sorties des requêtes sur le portefeuille fictif) : ne pas modifier à la main.',
  "import type { CoutValeurApi } from '~/utils/cout-valeur'",
  "import type { FicheArbitrageApi } from '~/utils/fiche-arbitrage'",
  "import type { GrilleCampagneApi } from '~/utils/grille-campagne'",
  '',
  ...Object.entries(TYPES).map(([cle, type]) => `export const ${cle}: ${type} = ${JSON.stringify(s[cle as keyof typeof TYPES], null, 2)}\n`),
].join('\n')

const valeur = <T>(r: { ok: true; valeur: T } | { ok: false; erreur: unknown }): T => {
  if (!r.ok) throw new Error(JSON.stringify(r.erreur))
  return r.valeur
}

// La fiche latérale : ce que l'onglet Détail ajoute (RG-CXV-14) ; les montants ont leurs propres données de test.
const fiche = (f: { initiative: string; titre: string; portefeuille: string | null; valeur: unknown }) => ({ initiative: f.initiative, titre: f.titre, portefeuille: f.portefeuille, valeur: f.valeur })

const sorties = async () => {
  const m = await mondeValeur()
  return {
    t1: valeur(await lireCoutValeurCampagne(m.deps)({ campagne: 'EXE-2027-T1' })),
    t1Digital: valeur(await lireCoutValeurCampagne(m.deps)({ campagne: 'EXE-2027-T1', portefeuille: 'dig' })),
    annuelle: valeur(await lireCoutValeurCampagne(m.deps)({ campagne: 'EXE-2027-A' })),
    grilleT1: valeur(await lireGrilleCampagne(m.deps)({ campagne: 'EXE-2027-T1' })),
    fiche: fiche(valeur(await lireFicheArbitrage(m.deps)({ id: 'INI-001', exercice: 'EXE-2027', campagne: 'EXE-2027-T1' }))),
  }
}

describe('données des tests front de la vue Coût × valeur', () => {
  it('égalent les sorties des requêtes sur le portefeuille fictif', async () => {
    await expect(module(await sorties())).toMatchFileSnapshot('../../front/tests/socle/cout-valeur-fixtures.ts')
  })
})
