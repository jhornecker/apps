import { CATEGORIES_EXPORT, type Manifeste } from '@cadre/domaine'
import { describe, expect, it } from 'vitest'
import { analyserJeuDonnees } from '../src/index.ts'
import { fichierObjet, jeuFictif, monterJeuDonnees, ZIP } from './jeu-donnees-outils.ts'
import { objets } from './outils.ts'

const entree = { nom: 'jeu-demo.zip', octets: ZIP }

describe('analyserJeuDonnees (LLD chargement-jeu-donnees § 5)', () => {
  it('rend l\'aperçu avant / après, sans rien écrire dans le référentiel', async () => {
    const m = await monterJeuDonnees()
    const r = await analyserJeuDonnees(m.deps)(entree)
    if (!r.ok) throw new Error('aperçu attendu')
    expect(r.valeur).toMatchObject({ nom: 'jeu-demo.zip', taille: 4, valide: true, totalAvant: 1, totalApres: 3, rejetes: 0 })
    expect(r.valeur.lignes.find((l) => l.type === 'initiative')).toEqual({ type: 'initiative', avant: 1, apres: 2 })
    expect((await m.depot.lister('initiative')).map((o) => o.id)).toEqual(['INI-001'])
    expect(m.remplacementReferentiel.appels).not.toContain('echanger')
    expect(m.remplacementReferentiel.enAttente).toBe(0)
    expect(m.exportReferentiel.appels).toEqual([])
  })

  it('un jeu avec rejets rend 200 et valide: false', async () => {
    const m = await monterJeuDonnees()
    m.lecteurArchive.fichiers = await jeuFictif({}, [{ chemin: 'initiatives/INI-999.md', contenu: Uint8Array.from([123]) }])
    const r = await analyserJeuDonnees(m.deps)(entree)
    if (!r.ok) throw new Error('aperçu attendu')
    expect(r.valeur.valide).toBe(false)
    expect(r.valeur.rejetes).toBeGreaterThan(0)
  })

  it('refuse par raison : indisponible, archive, manifeste, version', async () => {
    const m = await monterJeuDonnees()
    expect(await analyserJeuDonnees({ ...m.deps, lecteurArchive: undefined })(entree)).toEqual({ ok: false, erreur: { code: 'chargement_refuse', raison: 'indisponible' } })
    m.lecteurArchive.refus = 'archive_dangereuse'
    expect(await analyserJeuDonnees(m.deps)(entree)).toEqual({ ok: false, erreur: { code: 'chargement_refuse', raison: 'archive_dangereuse' } })
    m.lecteurArchive.refus = undefined
    m.lecteurArchive.fichiers = (await jeuFictif()).filter((f) => !f.chemin.endsWith('manifeste.yaml'))
    expect(await analyserJeuDonnees(m.deps)(entree)).toEqual({ ok: false, erreur: { code: 'chargement_refuse', raison: 'manifeste_absent' } })
    m.lecteurArchive.fichiers = await jeuFictif({ versionModele: 9999 })
    expect(await analyserJeuDonnees(m.deps)(entree)).toEqual({ ok: false, erreur: { code: 'chargement_refuse', raison: 'version_plus_recente' } })
    m.lecteurArchive.fichiers = await jeuFictif({ objets: Object.fromEntries(CATEGORIES_EXPORT.map((c) => [c, 9])) as Manifeste['objets'] })
    expect(await analyserJeuDonnees(m.deps)(entree)).toEqual({ ok: false, erreur: { code: 'chargement_refuse', raison: 'manifeste_invalide' } })
    expect(m.remplacementReferentiel.enAttente).toBe(0)
  })

  it('refuse une archive trop grosse sans la lire', async () => {
    const m = await monterJeuDonnees()
    const trop = new Uint8Array(48 * 1024 * 1024 + 1)
    expect(await analyserJeuDonnees(m.deps)({ nom: 'gros.zip', octets: trop })).toEqual({ ok: false, erreur: { code: 'chargement_refuse', raison: 'trop_gros' } })
    expect(m.lecteurArchive.appels).toBe(0)
  })

  it('un jeu d\'un modèle plus ancien est préparé en migration', async () => {
    const m = await monterJeuDonnees()
    m.lecteurArchive.fichiers = await jeuFictif({ versionModele: 1 })
    const r = await analyserJeuDonnees(m.deps)(entree)
    expect(r.ok).toBe(true)
    expect(m.remplacementReferentiel.appels.filter((a) => a.startsWith('preparer'))).toEqual(['preparer:identique', 'preparer:a_migrer'])
    m.remplacementReferentiel.migrationImpossible = true
    expect(await analyserJeuDonnees(m.deps)(entree)).toEqual({ ok: false, erreur: { code: 'chargement_refuse', raison: 'migration_impossible' } })
  })

  it('refuse un fichier hors liste et un identifiant incohérent', async () => {
    const m = await monterJeuDonnees()
    m.lecteurArchive.fichiers = [
      ...(await jeuFictif({}, [{ ...fichierObjet('initiatives', objets.initiative({ id: 'INI-103' })), chemin: 'initiatives/INI-104.md' }])),
      { chemin: 'cadre-export-2026-12-01/scripts/x.sh', contenu: Uint8Array.from([1]) },
    ]
    const r = await analyserJeuDonnees(m.deps)(entree)
    if (!r.ok) throw new Error('aperçu attendu')
    expect(r.valeur.valide).toBe(false)
    expect(m.journalChargement.traces[0]?.rejets).toMatchObject({ hors_liste: 1, id_incoherent: 1 })
  })

  it('journalise sans contenu : effectifs, empreinte, raison, jamais le nom ni un chemin', async () => {
    const m = await monterJeuDonnees()
    await analyserJeuDonnees(m.deps)(entree)
    m.lecteurArchive.refus = 'archive_invalide'
    await analyserJeuDonnees(m.deps)(entree)
    expect(m.journalChargement.traces.map((t) => [t.etape, t.raison])).toEqual([['analyse', null], ['refus', 'archive_invalide']])
    const [analyse] = m.journalChargement.traces
    expect(analyse).toMatchObject({ utilisateur: 'ana.b', octets: 4, sauvegarde: false })
    expect(analyse?.sha256).toMatch(/^[0-9a-f]{64}$/)
    expect(analyse?.avant?.initiative).toBe(1)
    expect(analyse?.apres?.initiative).toBe(2)
    expect(JSON.stringify(m.journalChargement.traces)).not.toMatch(/jeu-demo|INI-|\.md/)
  })

  it('refuse les autres rôles sans rien lire, et valide l\'entrée', async () => {
    for (const role of ['decideur', 'porteur', 'lecteur'] as const) {
      const m = await monterJeuDonnees([role])
      expect(await analyserJeuDonnees(m.deps)(entree)).toEqual({ ok: false, erreur: { code: 'non_autorise', usecase: 'analyserJeuDonnees' } })
      expect(m.journal.refus_).toHaveLength(1)
      expect(m.lecteurArchive.appels).toBe(0)
    }
    const m = await monterJeuDonnees()
    const r = await analyserJeuDonnees(m.deps)({ nom: '../evasion', octets: ZIP })
    expect(r).toMatchObject({ ok: false, erreur: { code: 'validation' } })
  })
})
