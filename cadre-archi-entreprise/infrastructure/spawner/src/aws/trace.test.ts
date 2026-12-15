import { describe, expect, it } from 'vitest'
import type { PortAws } from './port.ts'
import { tracerPort } from './trace.ts'

describe('tracerPort : journal pas à pas des appels AWS', () => {
  it('journalise début et fin avec la durée, sans les objets (secrets)', async () => {
    const sortie: string[] = []
    const port = { ecrireSecret: () => Promise.resolve('arn:secret'), supprimerSecret: () => Promise.reject(new Error('refusé')) } as unknown as PortAws
    let t = 0
    const p = tracerPort(port, (l) => sortie.push(l), (l) => sortie.push(`ERR ${l}`), () => (t += 5))
    expect(await p.ecrireSecret('acme', 'cadre/clients/acme', { CADRE_OIDC_CLIENT_SECRET: 'tres-secret' })).toBe('arn:secret')
    await expect(p.supprimerSecret('cadre/clients/acme')).rejects.toThrow('refusé')
    expect(sortie).toEqual([
      '[aws] ecrireSecret acme cadre/clients/acme : début',
      '[aws] ecrireSecret acme cadre/clients/acme : ok en 5 ms',
      '[aws] supprimerSecret cadre/clients/acme : début',
      'ERR [aws] supprimerSecret cadre/clients/acme : ÉCHEC en 5 ms : Error | refusé',
    ])
    expect(sortie.join('\n')).not.toContain('tres-secret')
  })
})
