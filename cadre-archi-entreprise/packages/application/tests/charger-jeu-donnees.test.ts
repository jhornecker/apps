import { describe, expect, it } from 'vitest'
import { chargementEnCours, chargerJeuDonnees, type Index } from '../src/index.ts'
import { enEcriture } from '../src/commandes/verrou.ts'
import { sha256Hex } from '../src/commandes/jeu-donnees/sha256.ts'
import { jeuFictif, monterJeuDonnees, ZIP } from './jeu-donnees-outils.ts'

const entree = { nom: 'jeu-demo.zip', octets: ZIP, sauvegarde: true }
const ids = async (m: Awaited<ReturnType<typeof monterJeuDonnees>>, type: 'initiative' | 'application' = 'initiative') => (await m.depot.lister(type)).map((o) => o.id).sort()

describe('chargerJeuDonnees (LLD chargement-jeu-donnees § 5)', () => {
  it('remplace tout le référentiel, sans fusion, rend la sauvegarde et trace', async () => {
    const m = await monterJeuDonnees()
    const r = await chargerJeuDonnees(m.deps)(entree)
    if (!r.ok) throw new Error('chargement attendu')
    expect(r.valeur).toMatchObject({ charges: 3, supprimes: 1 })
    expect(r.valeur.sauvegarde?.nom).toBe('cadre-export-2026-12-13-avant-chargement.zip')
    expect(await ids(m)).toEqual(['INI-101', 'INI-102'])
    expect(await ids(m, 'application')).toEqual(['APP-101'])
    expect((await m.index.lister('initiative')).map((o) => o.id).sort()).toEqual(['INI-101', 'INI-102'])
    expect(m.journalExport.traces).toMatchObject([{ nature: 'avant_chargement', utilisateur: 'ana.b' }])
    expect(m.journalChargement.traces.at(-1)).toMatchObject({ etape: 'charge', sauvegarde: true, raison: null })
    expect(JSON.stringify(m.journalChargement.traces)).not.toMatch(/jeu-demo|INI-|\.md/)
    expect(m.cachesVides()).toBe(1)
    expect(m.remplacementReferentiel.appels).toContain('confirmer')
  })

  it('monte la sauvegarde avant toute écriture, sous le verrou', async () => {
    const m = await monterJeuDonnees()
    const ordre: string[] = []
    let ecriture: Promise<void> = Promise.resolve()
    m.exportReferentiel.pendant = async () => {
      ordre.push('sauvegarde')
      ecriture = enEcriture(async () => { ordre.push('ecriture') })
      expect(await ids(m)).toEqual(['INI-001'])
    }
    const r = await chargerJeuDonnees(m.deps)(entree)
    await ecriture
    expect(r.ok).toBe(true)
    expect(ordre).toEqual(['sauvegarde', 'ecriture'])
    expect(m.exportReferentiel.appels).toEqual(['instantane', 'archiver'])
  })

  it('sans sauvegarde demandée : rien n\'est exporté', async () => {
    const m = await monterJeuDonnees()
    const r = await chargerJeuDonnees(m.deps)({ ...entree, sauvegarde: false })
    expect(r).toMatchObject({ ok: true, valeur: { sauvegarde: null } })
    expect(m.exportReferentiel.appels).toEqual([])
    expect(m.journalExport.traces).toEqual([])
  })

  it('refuse sans détruire quand la sauvegarde demandée est impossible', async () => {
    const m = await monterJeuDonnees()
    expect(await chargerJeuDonnees({ ...m.deps, exportReferentiel: undefined })(entree)).toEqual({ ok: false, erreur: { code: 'chargement_refuse', raison: 'sauvegarde_impossible' } })
    m.exportReferentiel.trop = true
    expect(await chargerJeuDonnees(m.deps)(entree)).toEqual({ ok: false, erreur: { code: 'chargement_refuse', raison: 'sauvegarde_impossible' } })
    expect(await ids(m)).toEqual(['INI-001'])
    expect(m.remplacementReferentiel.appels).not.toContain('echanger')
    expect(m.remplacementReferentiel.enAttente).toBe(0)
  })

  it('un jeu invalide n\'écrit rien et dit le nombre de rejets', async () => {
    const m = await monterJeuDonnees()
    m.lecteurArchive.fichiers = await jeuFictif({}, [{ chemin: 'initiatives/INI-999.md', contenu: Uint8Array.from([123]) }])
    const r = await chargerJeuDonnees(m.deps)(entree)
    expect(r).toEqual({ ok: false, erreur: { code: 'chargement_refuse', raison: 'jeu_invalide', rejetes: 1 } })
    expect(await ids(m)).toEqual(['INI-001'])
    expect(m.exportReferentiel.appels).toEqual([])
    expect(m.remplacementReferentiel.appels).not.toContain('echanger')
    expect(m.journalChargement.traces.at(-1)).toMatchObject({ etape: 'refus', raison: 'jeu_invalide' })
  })

  it('refait l\'analyse entière à chaque chargement', async () => {
    const m = await monterJeuDonnees()
    await chargerJeuDonnees(m.deps)({ ...entree, sauvegarde: false })
    expect(m.lecteurArchive.appels).toBe(1)
    expect(m.remplacementReferentiel.appels.filter((a) => a === 'inventaire')).toHaveLength(1)
    await chargerJeuDonnees(m.deps)({ ...entree, sauvegarde: false })
    expect(m.lecteurArchive.appels).toBe(2)
  })

  it('échec d\'échange : l\'ancien reste intact, index et caches inchangés', async () => {
    const m = await monterJeuDonnees()
    m.remplacementReferentiel.echecEchange = true
    expect(await chargerJeuDonnees(m.deps)(entree)).toEqual({ ok: false, erreur: { code: 'chargement_refuse', raison: 'echec_remplacement' } })
    expect(await ids(m)).toEqual(['INI-001'])
    expect(m.cachesVides()).toBe(0)
    expect(chargementEnCours()).toBe(false)
  })

  it('échec de l\'index : l\'échange est annulé, puis l\'index reconstruit sur l\'ancien', async () => {
    const m = await monterJeuDonnees()
    const reels = m.index.reconstruire.bind(m.index)
    let appels = 0
    const index: Index = Object.assign(Object.create(m.index) as Index, {
      reconstruire: async (objets: Parameters<Index['reconstruire']>[0]) => {
        appels += 1
        if (appels === 1) throw new Error('index_en_panne')
        await reels(objets)
      },
    })
    const r = await chargerJeuDonnees({ ...m.deps, index })(entree)
    expect(r).toEqual({ ok: false, erreur: { code: 'chargement_refuse', raison: 'echec_remplacement' } })
    expect(appels).toBe(2)
    expect(m.remplacementReferentiel.appels).toContain('annuler')
    expect(m.remplacementReferentiel.appels).not.toContain('confirmer')
    expect(await ids(m)).toEqual(['INI-001'])
    expect(m.cachesVides()).toBe(0)
    expect(chargementEnCours()).toBe(false)
  })

  it('délai dépassé avant l\'échange : rien n\'est écrit', async () => {
    const m = await monterJeuDonnees()
    m.exportReferentiel.pendant = async () => { m.horloge.avancer(121) }
    expect(await chargerJeuDonnees(m.deps)(entree)).toEqual({ ok: false, erreur: { code: 'chargement_refuse', raison: 'delai' } })
    expect(await ids(m)).toEqual(['INI-001'])
    expect(m.remplacementReferentiel.appels).not.toContain('echanger')
    expect(m.remplacementReferentiel.enAttente).toBe(0)
  })

  it('un seul chargement à la fois, la garde se lève ensuite', async () => {
    const m = await monterJeuDonnees()
    let liberer: () => void = () => undefined
    m.remplacementReferentiel.pendantEchange = () => new Promise<void>((r) => { liberer = r })
    const premier = chargerJeuDonnees(m.deps)({ ...entree, sauvegarde: false })
    while (!chargementEnCours()) await sha256Hex(ZIP)
    expect(await chargerJeuDonnees(m.deps)(entree)).toEqual({ ok: false, erreur: { code: 'chargement_refuse', raison: 'en_cours' } })
    m.remplacementReferentiel.pendantEchange = undefined
    liberer()
    expect((await premier).ok).toBe(true)
    expect(chargementEnCours()).toBe(false)
    expect((await chargerJeuDonnees(m.deps)({ ...entree, sauvegarde: false })).ok).toBe(true)
  })

  it('refuse les autres rôles, journalise le refus, ne lit rien', async () => {
    for (const role of ['decideur', 'porteur', 'lecteur'] as const) {
      const m = await monterJeuDonnees([role])
      expect(await chargerJeuDonnees(m.deps)(entree)).toEqual({ ok: false, erreur: { code: 'non_autorise', usecase: 'chargerJeuDonnees' } })
      expect(m.journal.refus_).toHaveLength(1)
      expect(m.lecteurArchive.appels).toBe(0)
      expect(await ids(m)).toEqual(['INI-001'])
    }
  })

  it('indisponible sans les ports', async () => {
    const m = await monterJeuDonnees()
    expect(await chargerJeuDonnees({ ...m.deps, remplacementReferentiel: undefined })(entree)).toEqual({ ok: false, erreur: { code: 'chargement_refuse', raison: 'indisponible' } })
  })
})
