import { describe, expect, it } from 'vitest'
import type { CampagneId, ExerciceId } from '@cadre/domaine'
import { lireRoadmapVues, ParametragePortefeuillesMemoire } from '../src/index.ts'
import { monde, objets, type Monde } from './outils.ts'

// UX-E12-L2 : les données des tests front (`packages/front/tests/socle/roadmap-fixtures.ts`) sont les sorties de `lireRoadmapVues` sur le monde
// fictif de la maquette (Roadmap en lecture seule). Ce test les recalcule et compare le fichier octet pour octet ; `vitest run roadmap-fixtures -u`
// le régénère. Chaque sortie est déclarée avec le type que le front en attend : le typecheck du front vérifie que ses types suivent le serveur.

const T1 = 'EXE-2027-T1' as CampagneId
const PARAM = new ParametragePortefeuillesMemoire({ portefeuilles: [{ code: 'digital', libelle: 'Digital' }, { code: 'finance', libelle: 'Finance' }, { code: 'data', libelle: 'Data' }], equipes: [{ code: 'socle', libelle: 'Socle', portefeuille: 'digital', personnes: 2 }, { code: 'paiement', libelle: 'Paiement', portefeuille: 'finance', personnes: 1 }, { code: 'securite', libelle: 'Sécurité', portefeuille: null, personnes: 1 }] })
const sous = (montant: number) => [{ libelle: null, montant, nature: 'capex' as const, source: 'interne' as const }]
const ini = (id: string, portefeuille: string | null, surcharge: object = {}) =>
  objets.initiative({ id, titre: `Initiative ${id}`, portefeuille, origine: 'metier', statut: 'en_instruction', statutBudget: 'qualifiee', ...surcharge })
const lot = (initiative: string, n: number, surcharge: object = {}) => ({ id: `${initiative}-L${String(n)}`, titre: `Lot ${String(n)}`, statut: 'a_planifier', ...surcharge })

const monter = async (): Promise<Monde> => {
  const m = monde(['lecteur'])
  await m.poser(
    objets.exercice({
      enveloppe: 12_000_000, joursProductifsEtpAn: 240,
      portefeuilles: [{ portefeuille: 'digital', enveloppe: 6_000_000, tj: 1000, capaciteEtp: 16 }, { portefeuille: 'finance', enveloppe: 3_000_000, tj: 1000, capaciteEtp: 10 }],
      campagnes: [{ periode: 'annuelle', portefeuilles: [], etat: 'en_cours' }],
    }),
    ini('INI-004', 'digital', {
      demarrage: '2027-T3', dureeTrimestres: 4, priorite: 'p1', sousEnveloppes: sous(600_000), campagneRetenue: T1, liens: [{ type: 'depend_de', cible: 'INI-041' }],
      lots: [lot('INI-004', 1, { demarrage: '2027-T2', equipe: 'socle' }), lot('INI-004', 2, { dureeTrimestres: 2, equipe: 'Facturation' }), lot('INI-004', 3)],
    }),
    ini('INI-012', 'digital', { demarrage: '2027-T1', dureeTrimestres: 3, priorite: 'p2', sousEnveloppes: sous(450_000) }),
    ini('INI-041', 'finance', { demarrage: '2027-T2', dureeTrimestres: 5, priorite: 'p1', sousEnveloppes: sous(300_000), lots: [lot('INI-041', 1, { equipe: 'paiement' })] }),
    ini('INI-043', 'finance', { demarrage: '2027-T1', dureeTrimestres: 4, priorite: 'p3', statutBudget: 'non_retenue', sousEnveloppes: sous(120_000) }),
    ini('INI-050', 'data', { dateSouhaitee: '2028-T1', priorite: 'p2', sousEnveloppes: sous(200_000), lots: [lot('INI-050', 1, { demarrage: '2027-T4' })] }),
    ini('INI-060', null, { demarrage: '2027-T4', priorite: 'p3' }),
  )
  return m
}

const TYPES = { roadmapAvecBudget: 'LectureRoadmapApi', roadmapAvecBudgetNonRetenues: 'LectureRoadmapApi', roadmapSansBudget: 'LectureRoadmapApi', roadmapSansCapacite: 'LectureRoadmapApi' } as const

const module = (s: Record<keyof typeof TYPES, unknown>): string => [
  '// Généré par packages/application/tests/roadmap-fixtures.test.ts (sorties de lireRoadmapVues sur le monde fictif) : ne pas modifier à la main.',
  "import type { LectureRoadmapApi } from '~/utils/roadmap'",
  '',
  ...Object.entries(TYPES).map(([cle, type]) => `export const ${cle}: ${type} = ${JSON.stringify(s[cle as keyof typeof TYPES], null, 2)}\n`),
].join('\n')

const lire = async (m: Monde, extensions: readonly string[], entree = {}): Promise<unknown> => {
  const r = await lireRoadmapVues({ ...m.deps, portefeuilles: PARAM, extensions: extensions as never })(entree)
  if (!r.ok) throw new Error(JSON.stringify(r.erreur))
  return r.valeur
}

describe('données des tests front de la Roadmap en lecture seule', () => {
  it('égalent les sorties de lireRoadmapVues sur le monde fictif', async () => {
    const m = await monter()
    const sorties = {
      roadmapAvecBudget: await lire(m, ['architecture', 'budget', 'capacite'], { exercice: 'EXE-2027' as ExerciceId }),
      roadmapAvecBudgetNonRetenues: await lire(m, ['architecture', 'budget', 'capacite'], { exercice: 'EXE-2027' as ExerciceId, nonRetenues: true }),
      roadmapSansBudget: await lire(m, ['architecture']),
      roadmapSansCapacite: await lire(m, ['architecture', 'budget']),
    }
    expect(JSON.stringify(sorties.roadmapSansBudget)).not.toMatch(/retenue|projetee/)
    await expect(module(sorties)).toMatchFileSnapshot('../../front/tests/socle/roadmap-fixtures.ts')
  })
})
