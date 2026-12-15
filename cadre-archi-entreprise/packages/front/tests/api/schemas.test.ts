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
      ['GET', 'initiatives/INI-001/schemas/c1', undefined],
      ['POST', 'commandes/genererSchema', { initiative: 'INI-001', niveau: 'c2', precision: 'p' }],
      ['POST', 'commandes/regenererSchema', { initiative: 'INI-001', niveau: 'c2' }],
      ['POST', 'commandes/genererDossier', { initiative: 'INI-001', format: 'docx' }],
    ])
  })
})

describe('client schémas : éditeur', () => {
  it('lit, enregistre une face avec sa révision, retire la cible, propose une mise en page', async () => {
    const t = transportMemoire()
    const api = creerApiSchemas(t)
    const contenu = { elements: [], relations: [] }
    await api.enregistrerSchema({ initiative: 'INI-001', niveau: 'c2', face: 'cible', revision: 4, contenu })
    await api.retirerCibleSchema({ initiative: 'INI-001', niveau: 'c2' })
    await api.proposerMiseEnPageSchema({ initiative: 'INI-001', niveau: 'c2', contenu, consigne: 'à droite', precedente: [{ cle: 'a', x: 10, y: 20 }] })
    await api.reconstruireSchemaDepuisFichier({ initiative: 'INI-001', niveau: 'c2', fichier: 'iVBORw==', diapositive: 3, consigne: 'sans légendes' })
    expect(t.appels.map((a) => [a.methode, a.chemin, a.corps])).toEqual([
      ['PATCH', 'initiatives/INI-001/schemas/c2', { face: 'cible', revision: 4, contenu }],
      ['DELETE', 'initiatives/INI-001/schemas/c2/target', undefined],
      ['POST', 'commandes/proposerMiseEnPageSchema', { initiative: 'INI-001', niveau: 'c2', contenu, consigne: 'à droite', precedente: [{ cle: 'a', x: 10, y: 20 }] }],
      ['POST', 'commandes/reconstruireSchemaDepuisFichier', { initiative: 'INI-001', niveau: 'c2', fichier: 'iVBORw==', diapositive: 3, consigne: 'sans légendes' }],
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
