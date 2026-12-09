import { describe, expect, it } from 'vitest'
import { lireLotsInitiative } from '../src/index.ts'
import { avecEquipes, monde, objets } from './outils.ts'

// UX-E12-L2 : les données des tests front (`packages/front/tests/socle/lots-fixtures.ts`) sont les sorties de `lireLotsInitiative` sur un monde
// fictif (onglet Lots : lot daté, lot « à la suite », lot avant le démarrage, équipes). Ce test les recalcule et compare le fichier octet pour
// octet ; `vitest run lots-fixtures -u` le régénère. Le typecheck du front vérifie que ses types suivent le serveur.

const lot = (n: number, surcharge: object = {}) => ({ id: `INI-004-L${String(n)}`, titre: `Lot ${String(n)}`, statut: 'a_planifier', ...surcharge })

const sortie = async (roles: Parameters<typeof monde>[0], initiative: string): Promise<unknown> => {
  const m = monde(roles)
  await m.poser(
    objets.initiative({
      id: 'INI-004', portefeuille: 'digital', statut: 'en_instruction', equipe: 'socle', demarrage: '2027-T3', dureeTrimestres: 4,
      lots: [lot(1, { demarrage: '2027-T4', equipe: 'paiement' }), lot(2, { dureeTrimestres: 2, equipe: 'Facturation' }), lot(3, { demarrage: '2027-T2' }), lot(4)], compteurLots: 4,
    }),
    objets.initiative({ id: 'INI-005', portefeuille: 'digital', lots: [lot(1, { id: 'INI-005-L1', equipe: 'Données' })], compteurLots: 1 }),
    objets.initiative({ id: 'INI-006', statut: 'en_instruction', lots: [lot(1, { id: 'INI-006-L1' }), lot(2, { id: 'INI-006-L2' })], compteurLots: 2 }),
  )
  const equipes = [{ code: 'socle', libelle: 'Socle', portefeuille: 'digital', personnes: 4 }, { code: 'paiement', libelle: 'Paiement', portefeuille: 'digital', personnes: 3 }, { code: 'securite', libelle: 'Sécurité', portefeuille: null, personnes: 2 }, { code: 'donnees', libelle: 'Données', portefeuille: 'data', personnes: 2 }]
  const r = await lireLotsInitiative(avecEquipes(m, equipes))({ id: initiative as never })
  if (!r.ok) throw new Error(JSON.stringify(r.erreur))
  return r.valeur
}

const module = (s: Record<string, unknown>): string => [
  '// Généré par packages/application/tests/lots-fixtures.test.ts (sorties de lireLotsInitiative sur le monde fictif) : ne pas modifier à la main.',
  "import type { LotsInitiativeApi } from '~/utils/lots'",
  '',
  ...Object.entries(s).map(([cle, valeur]) => `export const ${cle}: LotsInitiativeApi = ${JSON.stringify(valeur, null, 2)}\n`),
].join('\n')

describe('données des tests front de l\'onglet Lots', () => {
  it('égalent les sorties de lireLotsInitiative sur le monde fictif', async () => {
    const sorties = {
      lotsDates: await sortie(['architecte'], 'INI-004'),
      lotsDatesLecteur: await sortie(['lecteur'], 'INI-004'),
      lotsInitiativeADater: await sortie(['architecte'], 'INI-006'),
    }
    const lots = (sorties.lotsDates as { lots: { id: string; suiteDe: string | null; alertes: string[] }[]; choixEquipes: unknown[] }).lots
    expect(lots.map((l) => [l.id, l.suiteDe])).toEqual([['INI-004-L1', null], ['INI-004-L2', 'INI-004-L1'], ['INI-004-L3', null], ['INI-004-L4', 'INI-004-L3']])
    expect(lots[2]?.alertes).toContain('lot_avant_demarrage')
    expect((sorties.lotsDates as { choixEquipes: { code: string }[] }).choixEquipes.map((c) => c.code)).toEqual(['paiement', 'socle', 'securite', 'donnees'])
    await expect(module(sorties)).toMatchFileSnapshot('../../front/tests/socle/lots-fixtures.ts')
  })
})
