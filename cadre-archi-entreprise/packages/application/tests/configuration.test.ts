import { describe, expect, it } from 'vitest'
import { ConfigurationMemoire, decrireErreurConfiguration, lireParametres, Secret } from '../src/index.ts'

describe('lireParametres', () => {
  it('liste toutes les anomalies d\'un coup, sans valeur', async () => {
    const r = await lireParametres(new ConfigurationMemoire({ B: 'trop-court', C: '' }), [
      { nom: 'A', obligatoire: true },
      { nom: 'B', secret: true, valider: (v) => (v.length < 32 ? 'au moins 32 caractères' : undefined) },
      { nom: 'C', obligatoire: true, secret: true },
    ])
    expect(r.ok).toBe(false)
    if (r.ok) return
    expect(r.erreur.manquants).toEqual(['A', 'C'])
    expect(r.erreur.invalides).toEqual([{ nom: 'B', raison: 'au moins 32 caractères' }])
    const message = decrireErreurConfiguration(r.erreur)
    expect(message).toContain('A, C')
    expect(message).not.toContain('trop-court')
  })

  it('applique les défauts et distingue texte et secret', async () => {
    const r = await lireParametres(new ConfigurationMemoire({ S: 'valeur-sensible' }), [
      { nom: 'P', defaut: '4000' },
      { nom: 'S', obligatoire: true, secret: true },
      { nom: 'O' },
    ])
    expect(r.ok).toBe(true)
    if (!r.ok) return
    expect(r.valeur.texte('P')).toBe('4000')
    expect(r.valeur.secret('S').reveler()).toBe('valeur-sensible')
    expect(r.valeur.optionnel('O')).toBeUndefined()
    expect(() => r.valeur.texte('S')).toThrow()
  })
})

describe('Secret', () => {
  it('ne fuit ni par texte, ni par JSON, ni par inspection', () => {
    const s = new Secret('abc123')
    const inspecte = (s as unknown as Record<symbol, () => string>)[Symbol.for('nodejs.util.inspect.custom')]
    const vues = [String(s), JSON.stringify({ s }), inspecte?.call(s) ?? '']
    for (const v of vues) expect(v).not.toContain('abc123')
    expect(s.reveler()).toBe('abc123')
  })
})
