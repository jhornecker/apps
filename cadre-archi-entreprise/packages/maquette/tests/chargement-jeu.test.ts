import { describe, expect, it } from 'vitest'
import { compterParDossier, nomsDuZip, versBase64, zipSauvegardeSimulee, apercuJeu } from '../src/chargement-jeu.ts'

describe('chargement d\'un jeu de données (simulé)', () => {
  it('lit les noms d\'un zip, y compris la sauvegarde simulée', () => {
    expect(nomsDuZip(zipSauvegardeSimulee('x'))).toEqual(['LISEZMOI.txt'])
    expect(nomsDuZip(new Uint8Array([1, 2, 3]))).toEqual([])
  })
  it('compte les fiches par dossier, avec ou sans dossier racine', () => {
    expect(compterParDossier(['referentiel/applications/APP-001.md', 'applications/APP-002.md', 'applications/', 'LISEZMOI.txt', 'cliches/x.json', 'initiatives/INI-001.md']))
      .toEqual({ applications: 2, initiatives: 1 })
  })
  it('un zip sans objet n\'est pas valide', () => {
    expect(apercuJeu('a.zip', versBase64(zipSauvegardeSimulee('x')), { application: 3 })).toMatchObject({ valide: false, totalApres: 0, totalAvant: 3 })
  })
})
