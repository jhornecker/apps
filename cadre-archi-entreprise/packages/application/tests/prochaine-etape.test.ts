import { describe, expect, it } from 'vitest'
import { lireProchaineEtape } from '../src/index.ts'
import { monde, objets } from './outils.ts'

describe('prochaine étape de la fiche', () => {
  it('une idée sans qualification propose de compléter la demande', async () => {
    const m = monde()
    await m.poser(objets.initiative({ id: 'INI-001', validation: 'idee' }))
    const r = await lireProchaineEtape(m.deps)({ id: 'INI-001' as never })
    expect(r).toMatchObject({ ok: true, valeur: { genre: 'completer_opportunite', lien: '?completer=1' } })
  })
  it('refuse une initiative inconnue', async () => {
    const m = monde()
    expect(await lireProchaineEtape(m.deps)({ id: 'INI-099' as never })).toMatchObject({ ok: false })
  })
})
