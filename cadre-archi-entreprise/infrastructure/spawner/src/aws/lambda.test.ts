import { describe, expect, it } from 'vitest'
import { chargerSecretsAws } from './lambda.ts'

describe('secrets de démarrage', () => {
  it('ne fait rien sans CADRE_SECRETS_ARN (VM, Kubernetes)', async () => {
    const env: NodeJS.ProcessEnv = { AUTRE: 'x' }
    expect(await chargerSecretsAws(env)).toBe(0)
    expect(env).toEqual({ AUTRE: 'x' })
  })
})
