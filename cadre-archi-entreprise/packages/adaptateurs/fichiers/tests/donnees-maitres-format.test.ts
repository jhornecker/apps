import { mkdtemp, readFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'
import { HorlogeFixe } from '@cadre/application'
import { DonneeMaitre, type ObjetId } from '@cadre/domaine'
import { analyser, DepotFichiers, serialiser } from '../src/index.ts'

const racines: string[] = []
afterEach(async () => {
  await Promise.all(racines.splice(0).map((r) => rm(r, { recursive: true, force: true })))
})

const donnee = DonneeMaitre.parse({
  id: 'DM-01', type: 'donnee_maitre', statut: 'active', titre: 'Client', domaine: 'Distribution', resume: '',
  creeLe: '2026-12-01', creePar: 'a.durand', modifieLe: '2026-12-01', modifiePar: 'a.durand',
  circulation: {
    elements: [{ cle: 'donnee', nom: 'Client', type: 'systeme' }, { cle: 'crm', nom: 'CRM', type: 'application', application: 'APP-001' }],
    relations: [{ de: 'crm', vers: 'donnee', libelle: 'Crée' }],
    revision: 2, maitres: ['crm'], genese: null,
  },
})

describe('donnée maître : fichier', () => {
  it('écrit en snake_case, clés vides omises, relu à l’identique', () => {
    const texte = serialiser(donnee)
    expect(texte).toContain('type: donnee_maitre')
    expect(texte).not.toContain('circulation_cible')
    expect(texte).not.toContain('resume')
    expect(texte).not.toContain('genese')
    const relu = analyser(texte)
    expect(relu.ok && relu.valeur).toEqual(donnee)
  })

  it('structure : omise tant que vide, sinon écrite en snake_case et relue à l’identique', () => {
    expect(serialiser(donnee)).not.toContain('structure')
    const avec = DonneeMaitre.parse({
      ...donnee, structure: { revision: 1, attributs: ['Identifiant (clé)'], valueObjects: [{ cle: 'adresse', nom: 'Adresse', cardinalite: 'un_n', attributs: ['Rue'] }], references: ['DM-02'] },
    })
    const texte = serialiser(avec)
    expect(texte).toContain('value_objects:')
    const relu = analyser(texte)
    expect(relu.ok && relu.valeur).toEqual(avec)
  })

  it('une cible présente est écrite sous circulation_cible', () => {
    const avecCible = DonneeMaitre.parse({ ...donnee, circulationCible: { ...donnee.circulation, revision: 0, maitres: [] } })
    const texte = serialiser(avecCible)
    expect(texte).toContain('circulation_cible:')
    const relu = analyser(texte)
    expect(relu.ok && relu.valeur).toEqual(avecCible)
  })
})

describe('donnée maître : dépôt de fichiers', () => {
  it('un fichier .md par donnée sous donnees-maitres/, écriture atomique avec historique, relu à l\'identique', async () => {
    const racine = await mkdtemp(join(tmpdir(), 'cadre-dm-'))
    racines.push(racine)
    const depot = new DepotFichiers(racine, new HorlogeFixe())
    expect((await depot.ecrire(donnee, 'a.durand')).ok).toBe(true)
    expect(await readFile(join(racine, 'donnees-maitres', 'DM-01.md'), 'utf8')).toBe(serialiser(donnee))
    const relu = await depot.lire('DM-01' as ObjetId)
    expect(relu.ok && relu.valeur).toEqual(donnee)
    expect((await depot.lister('donnee_maitre')).map((o) => o.id)).toEqual(['DM-01'])
    await depot.ecrire({ ...donnee, domaine: 'Vente' }, 'a.durand')
    expect((await depot.versions('DM-01' as ObjetId)).length).toBeGreaterThanOrEqual(1)
  })
})
