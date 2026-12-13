import { describe, expect, it } from 'vitest'
import { revendicationsSures } from '../../server/bff/bff.ts'

const jeton = (p: Record<string, unknown>): string => `e30.${Buffer.from(JSON.stringify(p)).toString('base64url')}.sig`

describe('revendicationsSures', () => {
  it('garde les revendications utiles, jamais sub ni oid ni l\'adresse', () => {
    const r = revendicationsSures(jeton({ aud: 'a', ver: '2.0', sub: 'S', oid: 'O', email: 'x@acme.test', roles: ['architecte'] }))
    expect(r).toMatchObject({ aud: 'a', ver: '2.0', roles: ['architecte'], rolesPresents: true, domaine: 'acme.test' })
    expect(JSON.stringify(r)).not.toMatch(/"S"|"O"|x@acme/)
  })
  it('signale l\'absence de roles', () => {
    expect(revendicationsSures(jeton({ aud: 'a', email: 'x@acme.test' }))).toMatchObject({ rolesPresents: false })
  })
  it('jeton illisible', () => {
    expect(revendicationsSures('nimporte')).toEqual({ erreur: 'jeton_illisible' })
  })
})
