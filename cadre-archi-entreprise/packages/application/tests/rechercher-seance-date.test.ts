import { describe, expect, it } from 'vitest'
import { rechercher } from '../src/index.ts'
import { monde, objets } from './outils.ts'

// M3 (test Haiku C8) : une séance se retrouve par sa date en clair et par son type, et s'affiche avec sa date en clair.
describe('rechercher : séances', () => {
  it('trouve par « janvier 2027 », « 14 janvier », « séance », « design authority » ; titre sans date ISO', async () => {
    const m = monde(['architecte'])
    await m.poser(objets.revue({ id: 'REV-2027-01', date: '2027-01-14', titre: 'Design authority du 2027-01-14' }))
    for (const q of ['janvier 2027', '14 janvier', 'séance', 'design authority', 'seance']) {
      const r = await rechercher(m.deps)({ texte: q })
      expect(r.ok && r.valeur.map((x) => x.id), q).toContain('REV-2027-01')
      expect(r.ok && r.valeur.find((x) => x.id === 'REV-2027-01')?.titre).toBe('Design authority du 14 janvier 2027')
    }
    const aucun = await rechercher(m.deps)({ texte: 'mars 2030' })
    expect(aucun.ok && aucun.valeur.map((x) => x.id)).not.toContain('REV-2027-01')
  })
})
