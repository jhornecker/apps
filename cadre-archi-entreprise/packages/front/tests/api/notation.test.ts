import { describe, expect, it } from 'vitest'
import { creerApiNotation } from '~/api/notation'
import { transportMemoire } from '../socle/transport-memoire'

const CONTENU = { elements: [{ cle: 'a', nom: 'A', type: 'composant' as const, description: '', application: null, technologies: '', x: 40, y: 40 }], relations: [] }

describe('client notation', () => {
  it('lit la notation, le parc, la carte, les seuils sur les bons chemins', async () => {
    const t = transportMemoire()
    const api = creerApiNotation(t)
    await api.lireOngletNotation({ id: 'APP-001' })
    await api.lireSyntheseNotation({ id: 'APP-001' })
    await api.lireApercuNotation({ id: 'APP-001', requete: 'dette=forte' })
    await api.lireNotationParc({ requete: '' })
    await api.lireNotationParc({ requete: 'tri=sante&sens=asc' })
    await api.lireCarteTime({ requete: '' })
    await api.lireCarteTime({ requete: 'criticite=haute' })
    await api.lireEcranSeuilsNotation()
    await api.lireApercuSeuilsNotation({ requete: 'delaiRevueMois=6' })
    expect(t.appels.map((a) => `${a.methode} ${a.chemin}`)).toEqual([
      'GET applications/APP-001/notation/onglet',
      'GET applications/APP-001/notation/synthese',
      'GET applications/APP-001/notation/apercu?dette=forte',
      'GET notation/parc',
      'GET notation/parc?tri=sante&sens=asc',
      'GET notation/carte-time',
      'GET notation/carte-time?criticite=haute',
      'GET parametrage/notation/ecran',
      'GET parametrage/notation/apercu?delaiRevueMois=6',
    ])
  })

  it('encode les identifiants dans les chemins', async () => {
    const t = transportMemoire()
    await creerApiNotation(t).lireOngletNotation({ id: 'a/b' })
    expect(t.appels[0]?.chemin).toBe('applications/a%2Fb/notation/onglet')
  })

  it('envoie chaque commande en POST avec son corps tel quel', async () => {
    const t = transportMemoire()
    const api = creerApiNotation(t)
    const appels: [string, () => Promise<unknown>, unknown][] = [
      ['noterApplication', () => api.noterApplication({ id: 'APP-001', criticite: 'haute' }), { id: 'APP-001', criticite: 'haute' }],
      ['renseignerCriteres', () => api.renseignerCriteres({ id: 'APP-001', nombreUtilisateurs: 12 }), { id: 'APP-001', nombreUtilisateurs: 12 }],
      ['retenirNotes', () => api.retenirNotes({ id: 'APP-001', sante: { mode: 'proposee' } }), { id: 'APP-001', sante: { mode: 'proposee' } }],
      ['marquerNotationRevue', () => api.marquerNotationRevue({ id: 'APP-001' }), { id: 'APP-001' }],
      ['modifierSeuilsNotation', () => api.modifierSeuilsNotation({ seuils: { delaiRevueMois: 6 } }), { seuils: { delaiRevueMois: 6 } }],
      ['demanderPropositionsNotation', () => api.demanderPropositionsNotation({ sansNote: true }), { sansNote: true }],
      ['retenirPropositionsNotation', () => api.retenirPropositionsNotation({ id: 'APP-001', criteres: ['dette'] }), { id: 'APP-001', criteres: ['dette'] }],
      ['ecarterPropositionNotation', () => api.ecarterPropositionNotation({ id: 'APP-001', critere: 'dette' }), { id: 'APP-001', critere: 'dette' }],
      ['exporterNotationParc', () => api.exporterNotationParc(), {}],
      ['previsualiserImportNotation', () => api.previsualiserImportNotation({ nom: 'a.xlsx', contenuBase64: 'QQ==' }), { nom: 'a.xlsx', contenuBase64: 'QQ==' }],
      ['appliquerImportNotation', () => api.appliquerImportNotation({ nom: 'a.xlsx', contenuBase64: 'QQ==', retenus: ['APP-001'] }), { nom: 'a.xlsx', contenuBase64: 'QQ==', retenus: ['APP-001'] }],
      // Schéma propre à l'application (UX-E22-F08)
      ['enregistrerSchemaApplication', () => api.enregistrerSchemaApplication({ id: 'APP-001', niveau: 'c2', revision: 2, contenu: CONTENU }), { id: 'APP-001', niveau: 'c2', revision: 2, contenu: CONTENU }],
      ['proposerMiseEnPageSchemaApplication', () => api.proposerMiseEnPageSchemaApplication({ id: 'APP-001', niveau: 'c2', contenu: CONTENU, consigne: 'x' }), { id: 'APP-001', niveau: 'c2', contenu: CONTENU, consigne: 'x' }],
      ['reconstruireSchemaApplicationDepuisFichier', () => api.reconstruireSchemaApplicationDepuisFichier({ id: 'APP-001', niveau: 'c1', fichier: 'iVBORw==', diapositive: 2 }), { id: 'APP-001', niveau: 'c1', fichier: 'iVBORw==', diapositive: 2 }],
    ]
    for (const [, appel] of appels) await appel()
    expect(t.appels).toEqual(appels.map(([nom, , corps]) => ({ methode: 'POST', chemin: `commandes/${nom}`, corps })))
  })
})
