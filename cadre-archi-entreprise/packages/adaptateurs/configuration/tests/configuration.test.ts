import { ConfigurationMemoire } from '@cadre/application'
import { describe, expect, it } from 'vitest'
import { ConfigurationComposee, ConfigurationEnv } from '../src/index.ts'

const contrat = (nom: string, creer: (v: Record<string, string>) => { lire(c: string): Promise<string | undefined> }) =>
  describe(`contrat Configuration : ${nom}`, () => {
    it('lit une valeur, ignore l\'absente et la vide', async () => {
      const c = creer({ A: 'x', VIDE: '' })
      expect(await c.lire('A')).toBe('x')
      expect(await c.lire('B')).toBeUndefined()
      expect(await c.lire('VIDE')).toBeUndefined()
    })
  })

contrat('mémoire', (v) => new ConfigurationMemoire(v))
contrat('environnement', (v) => new ConfigurationEnv(v))
contrat('composée', (v) => new ConfigurationComposee([new ConfigurationMemoire({}), new ConfigurationEnv(v)]))

describe('ConfigurationComposee', () => {
  it('donne la priorité à la première source (vault avant environnement)', async () => {
    const c = new ConfigurationComposee([new ConfigurationMemoire({ K: 'vault' }), new ConfigurationEnv({ K: 'env', L: 'env' })])
    expect(await c.lire('K')).toBe('vault')
    expect(await c.lire('L')).toBe('env')
  })
})
