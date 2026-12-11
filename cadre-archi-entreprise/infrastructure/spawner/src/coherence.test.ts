import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'
import { comparerVariables, variablesComposeRacine, variablesConfiguration, variablesGabarit } from './coherence.ts'
import { descripteurMaximal, SECRETS_MAXIMAUX } from './essais/fixtures.ts'
import { rendreCompose } from './rendu-compose.ts'

const lire = (relatif: string): string => readFileSync(fileURLToPath(new URL(relatif, import.meta.url)), 'utf8')
// Relatifs à infrastructure/spawner/src/ : ../../ = infrastructure/, ../../../ = racine de cadre-archi-entreprise.
const composeRacine = lire('../../../docker-compose.yml')
const configurationTs = lire('../../../packages/api/src/configuration.ts')
const rendu = rendreCompose(descripteurMaximal(), SECRETS_MAXIMAUX, { racine: '/srv/cadre', urlHub: 'https://hub.exemple.fr/api' })

describe('cohérence des variables CADRE_* / NUXT_*', () => {
  it('lit des ensembles non triviaux dans les trois sources', () => {
    expect(variablesComposeRacine(composeRacine).size).toBeGreaterThan(50)
    expect(variablesConfiguration(configurationTs).size).toBeGreaterThan(30)
    expect(variablesConfiguration(configurationTs)).toContain('CADRE_GROUPES_LECTEUR')
    expect(variablesGabarit(rendu).size).toBeGreaterThan(60)
  })

  it('le gabarit n\'oublie aucune variable du docker-compose.yml racine', () => {
    const r = comparerVariables({ composeRacine, configurationTs, rendu })
    expect(r.oublieesDuComposeRacine, `variables du compose racine absentes du gabarit : ${r.oublieesDuComposeRacine.join(', ')}`).toEqual([])
  })

  it('le gabarit n\'oublie aucune variable lue par configuration.ts', () => {
    const r = comparerVariables({ composeRacine, configurationTs, rendu })
    expect(r.oublieesDeLaConfiguration, `variables de configuration.ts absentes du gabarit : ${r.oublieesDeLaConfiguration.join(', ')}`).toEqual([])
  })

  it('les exceptions sont à jour et aucune variable de développement n\'est rendue', () => {
    const r = comparerVariables({ composeRacine, configurationTs, rendu })
    expect(r.exceptionsObsoletes).toEqual([])
    expect(r.renduesEnAvanceObsoletes).toEqual([])
    expect(r.interditesRendues).toEqual([])
  })

  it('détecte une variable oubliée (le test de cohérence échoue bien)', () => {
    const r = comparerVariables({
      composeRacine,
      configurationTs: `${configurationTs}\n// { nom: 'CADRE_NOUVELLE_VARIABLE' }`,
      rendu,
    })
    expect(r.oublieesDeLaConfiguration).toEqual(['CADRE_NOUVELLE_VARIABLE'])
  })
})
