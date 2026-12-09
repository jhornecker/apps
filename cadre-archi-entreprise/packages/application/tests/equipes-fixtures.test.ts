import { describe, expect, it } from 'vitest'
import { lireEquipes } from '../src/index.ts'
import { avecEquipes, monde, objets } from './outils.ts'

// Les données des tests front du référentiel des équipes (`packages/front/tests/socle/equipes-fixtures.ts`) sont les sorties de `lireEquipes` sur un monde
// fictif : deux portefeuilles (dont un sans équipe), une équipe transverse, une équipe désactivée, un ancien texte non reconnu. Ce test les recalcule et compare
// le fichier octet pour octet ; `vitest run equipes-fixtures -u` le régénère. Le typecheck du front vérifie que ses types suivent le serveur.

const lot = (n: number, surcharge: object = {}) => ({ id: `INI-001-L${String(n)}`, titre: `Lot ${String(n)}`, statut: 'a_planifier', ...surcharge })

const sortie = async (roles: Parameters<typeof monde>[0]): Promise<unknown> => {
  const m = monde(roles)
  await m.poser(
    objets.initiative({ id: 'INI-001', portefeuille: 'digital', equipe: 'portail', lots: [lot(1, { equipe: 'Facturation' }), lot(2, { equipe: 'securite' }), lot(3)], compteurLots: 3 }),
    objets.initiative({ id: 'INI-002', portefeuille: 'digital', equipe: 'paiement', lots: [{ ...lot(1), id: 'INI-002-L1', equipe: 'facturation' }], compteurLots: 1 }),
  )
  const equipes = [
    { code: 'portail', libelle: 'Équipe Portail', portefeuille: 'digital', personnes: 5 },
    { code: 'paiement', libelle: 'Équipe Paiement', portefeuille: 'digital', personnes: 3 },
    { code: 'ancienne', libelle: 'Ancienne équipe', portefeuille: 'digital', personnes: 2, active: false },
    { code: 'securite', libelle: 'Sécurité', portefeuille: null, personnes: 1 },
  ]
  const r = await lireEquipes(avecEquipes(m, equipes, [{ code: 'digital', libelle: 'Digital' }, { code: 'data', libelle: 'Data' }]))()
  if (!r.ok) throw new Error(JSON.stringify(r.erreur))
  return r.valeur
}

const module = (s: Record<string, unknown>): string => [
  '// Généré par packages/application/tests/equipes-fixtures.test.ts (sorties de lireEquipes sur le monde fictif) : ne pas modifier à la main.',
  "import type { EquipesApi } from '~/utils/equipes'",
  '',
  ...Object.entries(s).map(([cle, valeur]) => `export const ${cle}: EquipesApi = ${JSON.stringify(valeur, null, 2)}\n`),
].join('\n')

describe('données des tests front du référentiel des équipes', () => {
  it('égalent les sorties de lireEquipes sur le monde fictif', async () => {
    const sorties = { equipesArchitecte: await sortie(['architecte']), equipesLecteur: await sortie(['lecteur']) }
    const a = sorties.equipesArchitecte as { groupes: { portefeuille: string | null; capacite: number }[]; nonReconnues: { texte: string; lots: number }[]; droits: object }
    expect(a.groupes.map((g) => [g.portefeuille, g.capacite])).toEqual([['digital', 8], ['data', 0], [null, 1]])
    expect(a.nonReconnues).toEqual([{ texte: 'Facturation', lots: 2, initiatives: 2 }])
    expect(a.droits).toEqual({ declarer: true, rattacher: true })
    await expect(module(sorties)).toMatchFileSnapshot('../../front/tests/socle/equipes-fixtures.ts')
  })
})
