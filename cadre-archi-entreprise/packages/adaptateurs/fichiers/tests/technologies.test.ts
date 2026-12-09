import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { contratJournalSynchronisation } from '@cadre/application/contrats'
import { JournalSynchronisation, Objet } from '@cadre/domaine'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { analyser, DepotFichiers, JournalSynchronisationFichiers, ParametrageNotationFichiers, serialiser } from '../src/index.ts'

// Données fictives (UX-E10-L2). Aucun appel réseau.
const communs = { titre: 'Node.js', tags: [], creeLe: '2026-11-20', creePar: 'a.durand', modifieLe: '2026-12-01', modifiePar: 'a.durand' }
const technologie = (s: object = {}) => Objet.parse({ ...communs, id: 'TEC-001', type: 'technologie', statut: 'active', categorie: 'socle_execution', ...s })

describe('UX-E10-F04 : fichier d\'une technologie', () => {
  it('sans produit ni version : aucune clé vide dans le fichier ; aller-retour', () => {
    const t = technologie()
    const texte = serialiser(t)
    for (const cle of ['produit_endoflife', 'suivi_endoflife', 'valeur_source', 'synchronisee_le', 'fin_modifiee_le', 'motif', 'position']) expect(texte).not.toContain(cle)
    expect(analyser(texte)).toEqual({ ok: true, valeur: t })
  })

  it('UX-E10-F15 : suivi manuel écrit `suivi_endoflife: manuel` ; aller-retour ; produit et manuel ensemble refusés', () => {
    const t = technologie({ suiviEndoflife: 'manuel' })
    const texte = serialiser(t)
    expect(texte).toContain('suivi_endoflife: manuel')
    expect(analyser(texte)).toEqual({ ok: true, valeur: t })
    expect(Objet.safeParse({ ...t, produitEndoflife: 'nodejs' }).success).toBe(false)
  })

  it('versions : clés snake_case, champs nuls omis, valeur de la source gardée ; aller-retour', () => {
    const t = technologie({
      produitEndoflife: 'nodejs',
      versions: [
        { cycle: '22', sortie: '2024-04-24', finSecurite: '2027-04-30', lts: true, derniereVersion: '22.11.0', source: 'endoflife', position: 'invest', synchroniseeLe: '2026-11-29' },
        { cycle: '20', finSecurite: '2027-01-31', source: 'manuelle', motif: 'contrat de support étendu', valeurSource: { finSecurite: '2026-04-30', lts: true }, finModifieeLe: '2026-12-01' },
      ],
    })
    const texte = serialiser(t)
    expect(texte).toContain('produit_endoflife: nodejs')
    expect(texte).toContain('fin_securite:')
    expect(texte).toContain('valeur_source:')
    expect(texte).not.toContain('fin_support_actif')
    expect(texte).not.toContain('sans_calendrier')
    expect(analyser(texte)).toEqual({ ok: true, valeur: t })
  })

  it('le dépôt range la technologie dans technologies/TEC-001.md', async () => {
    const racine = await mkdtemp(join(tmpdir(), 'cadre-tec-'))
    try {
      const depot = new DepotFichiers(racine, { maintenant: () => '2026-12-06T10:00:00.000Z', aujourdhui: () => '2026-12-06' })
      await depot.ecrire(technologie(), 'a.durand')
      expect(await readFile(join(racine, 'technologies', 'TEC-001.md'), 'utf8')).toContain('type: technologie')
      expect(await depot.lister('technologie')).toHaveLength(1)
    } finally {
      await rm(racine, { recursive: true, force: true })
    }
  })
})

describe('UX-E10-F05 : journal des synchronisations en fichier', () => {
  let racine = ''
  beforeEach(async () => { racine = await mkdtemp(join(tmpdir(), 'cadre-sync-')) })
  afterEach(async () => { await rm(racine, { recursive: true, force: true }) })

  const passage = JournalSynchronisation.parse({ le: '2026-12-06T06:00:00.000Z', par: 'systeme', produits: [{ produit: 'nodejs', statut: 'erreur', code: 'indisponible' }], changements: [], nouvellesVersions: [] })

  it('écrit parametrage/synchronisation-technologies.yaml en snake_case', async () => {
    await new JournalSynchronisationFichiers(racine).ajouter(passage)
    const texte = await readFile(join(racine, 'parametrage', 'synchronisation-technologies.yaml'), 'utf8')
    expect(texte).toContain('nouvelles_versions: []')
    expect(await new JournalSynchronisationFichiers(racine).lire()).toEqual({ dernier: passage, erreur: null })
  })

  it('fichier invalide : journal_invalide, jamais d\'exception, jamais écrasé', async () => {
    await mkdir(join(racine, 'parametrage'))
    const chemin = join(racine, 'parametrage', 'synchronisation-technologies.yaml')
    await writeFile(chemin, 'journaux: [ { le: pas une date } ]\n')
    const j = new JournalSynchronisationFichiers(racine)
    expect(await j.lire()).toEqual({ dernier: null, erreur: 'journal_invalide' })
    await j.ajouter(passage)
    expect(await readFile(chemin, 'utf8')).toBe('journaux: [ { le: pas une date } ]\n')
  })
})

describe('UX-E10-F05 : réglage de la synchronisation dans parametrage/notation.yaml', () => {
  it('synchronisation_auto : vrai par défaut, écrit en clé sœur des seuils, tracé, relu', async () => {
    const racine = await mkdtemp(join(tmpdir(), 'cadre-reglage-'))
    try {
      const p = new ParametrageNotationFichiers(racine)
      expect((await p.lire()).seuils.synchronisationAuto).toBe(true)
      expect((await p.ecrire({ synchronisationAuto: false }, { le: '2026-12-06T10:00:00.000Z', par: 'a.durand', motif: 'Sans Internet' })).ok).toBe(true)
      const texte = await readFile(join(racine, 'parametrage', 'notation.yaml'), 'utf8')
      expect(texte).toMatch(/^synchronisation_auto: false$/m)
      const lu = await new ParametrageNotationFichiers(racine).lire()
      expect(lu.seuils.synchronisationAuto).toBe(false)
      expect(lu.modifications[0]).toMatchObject({ motif: 'Sans Internet', seuils: { synchronisationAuto: false } })
    } finally {
      await rm(racine, { recursive: true, force: true })
    }
  })
})

contratJournalSynchronisation('fichiers', async () => {
  const racine = await mkdtemp(join(tmpdir(), 'cadre-sync-contrat-'))
  return { journal: new JournalSynchronisationFichiers(racine), nettoyer: () => rm(racine, { recursive: true, force: true }) }
})
