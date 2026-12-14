import { describe, expect, it } from 'vitest'
import { apercuAdequationTechnique, apercuNotation, lireAdequationFonctionnelle, lireAdequationTechnique, lireCarteTime, lireSyntheseAdequation, lireNotationParc, lireOngletNotation, lireSyntheseNotation } from '../src/index.ts'
import { mondeParc } from './parc-fictif.ts'

// UX-E10-L4 (audit m1) : les données des tests front (`packages/front/tests/socle/notation-fixtures.ts`) sont les sorties de ces
// requêtes sur le parc fictif. Ce test les recalcule et compare le fichier octet pour octet ; `vitest run notation-fixtures -u` le régénère.
// Chaque sortie y est déclarée avec le type que le front en attend : le typecheck du front vérifie que ses types recopiés suivent le serveur.

const TYPES = {
  parc: 'NotationParcApi', parcLecteur: 'NotationParcApi', carte: 'CarteTimeApi', onglet: 'OngletNotationApi', ongletLecteur: 'OngletNotationApi',
  apercuDetteForte: 'ApercuNotation', apercuForce: 'ApercuNotation', synthese: 'SyntheseNotationApi', syntheseSansNote: 'SyntheseNotationApi',
  adequationTechnique: 'AdequationTechniqueApi', adequationTechniqueLecteur: 'AdequationTechniqueApi', adequationFonctionnelle: 'AdequationFonctionnelleApi',
  apercuAdequationTechnique: 'AdequationTechniqueApi', syntheseAdequation: 'SyntheseAdequationApi',
} as const

const module = (s: Record<keyof typeof TYPES, unknown>): string => [
  '// Généré par packages/application/tests/notation-fixtures.test.ts (sorties des requêtes sur le parc fictif) : ne pas modifier à la main.',
  "import type { ApercuNotation, CarteTimeApi, NotationParcApi, OngletNotationApi, SyntheseNotationApi } from '~/utils/notation'",
  "import type { AdequationFonctionnelleApi, AdequationTechniqueApi, SyntheseAdequationApi } from '~/api/adequation.types'",
  '',
  ...Object.entries(TYPES).map(([cle, type]) => `export const ${cle}: ${type} = ${JSON.stringify(s[cle as keyof typeof TYPES], null, 2)}\n`),
].join('\n')

const valeur = <T>(r: { ok: true; valeur: T } | { ok: false; erreur: unknown }): T => {
  if (!r.ok) throw new Error(JSON.stringify(r.erreur))
  return r.valeur
}

const sorties = async () => {
  const m = await mondeParc()
  const l = await mondeParc(['lecteur'])
  return {
    parc: valeur(await lireNotationParc(m.deps)()),
    parcLecteur: valeur(await lireNotationParc(l.deps)()),
    carte: valeur(await lireCarteTime(m.deps)()),
    onglet: valeur(await lireOngletNotation(m.deps)({ id: 'APP-002' })),
    ongletLecteur: valeur(await lireOngletNotation(l.deps)({ id: 'APP-002' })),
    apercuDetteForte: valeur(await apercuNotation(m.deps)({ id: 'APP-002', dette: 'forte', sante: 'proposee' })),
    apercuForce: valeur(await apercuNotation(m.deps)({ id: 'APP-002', sante: '2' })),
    synthese: valeur(await lireSyntheseNotation(m.deps)({ id: 'APP-002' })),
    syntheseSansNote: valeur(await lireSyntheseNotation(m.deps)({ id: 'APP-010' })),
    adequationTechnique: valeur(await lireAdequationTechnique(m.deps)({ id: 'APP-002' })),
    adequationTechniqueLecteur: valeur(await lireAdequationTechnique(l.deps)({ id: 'APP-002' })),
    adequationFonctionnelle: valeur(await lireAdequationFonctionnelle(m.deps)({ id: 'APP-002' })),
    apercuAdequationTechnique: valeur(await apercuAdequationTechnique(m.deps)({ id: 'APP-002', criteres: { dette: 'forte' }, globale: { note: 2, motif: null } })),
    syntheseAdequation: valeur(await lireSyntheseAdequation(m.deps)({ id: 'APP-002' })),
  }
}

describe('données des tests front de la notation', () => {
  it('égalent les sorties des requêtes sur le parc fictif', async () => {
    await expect(module(await sorties())).toMatchFileSnapshot('../../front/tests/socle/notation-fixtures.ts')
  })
})
