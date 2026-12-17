import { describe, expect, it } from 'vitest'
import { creerFileSerie } from '~/utils/file-serie'

describe('file d\'écritures', () => {
  it('exécute chaque saisie l\'une après l\'autre, sans en perdre', async () => {
    const enFile = creerFileSerie()
    const journal: string[] = []
    const lente = enFile(async () => { await new Promise((r) => setTimeout(r, 20)); journal.push('libellé') })
    const suivante = enFile(async () => { journal.push('montant') })
    await Promise.all([lente, suivante])
    expect(journal).toEqual(['libellé', 'montant'])
  })
  it('continue après un refus', async () => {
    const enFile = creerFileSerie()
    const refus = enFile(async () => { throw new Error('refus') })
    await expect(refus).rejects.toThrow('refus')
    await expect(enFile(async () => 'ok')).resolves.toBe('ok')
  })
})
