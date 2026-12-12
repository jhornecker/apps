import { describe, expect, it } from 'vitest'
import { creerApiSante } from '~/api/sante'
import { creerApiSchemas } from '~/api/schemas'
import { creerApiSession } from '~/api/session'
import { transportMemoire } from '../socle/transport-memoire'

describe('client schémas et dossier', () => {
  it('lit un schéma par niveau et envoie les commandes avec initiative et niveau', async () => {
    const t = transportMemoire()
    const api = creerApiSchemas(t)
    await api.lireSchema({ initiative: 'INI-001', niveau: 'c1' })
    await api.genererSchema({ initiative: 'INI-001', niveau: 'c2', precision: 'p' })
    await api.regenererSchema({ initiative: 'INI-001', niveau: 'c2' })
    await api.genererDossier({ initiative: 'INI-001', format: 'docx' })
    expect(t.appels.map((a) => [a.methode, a.chemin, a.corps])).toEqual([
      ['GET', 'schemas/INI-001/c1', undefined],
      ['POST', 'commandes/genererSchema', { initiative: 'INI-001', niveau: 'c2', precision: 'p' }],
      ['POST', 'commandes/regenererSchema', { initiative: 'INI-001', niveau: 'c2' }],
      ['POST', 'commandes/genererDossier', { initiative: 'INI-001', format: 'docx' }],
    ])
  })
})

describe('clients santé et session', () => {
  it('lit la santé sur une fenêtre, et les rôles de la personne connectée', async () => {
    const t = transportMemoire()
    await creerApiSante(t).lireSante({ fenetre: 15 })
    const session = creerApiSession(t)
    await session.lireMoi()
    session.oublierSession()
    expect(t.appels.map((a) => `${a.methode} ${a.chemin}`)).toEqual(['GET observabilite/sante?fenetre=15', 'GET moi'])
    expect(t.oublier).toHaveBeenCalledTimes(1)
  })
})
