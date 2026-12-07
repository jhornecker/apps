import { cp, mkdtemp, mkdir, readdir, readFile, rm, stat, symlink, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { afterEach, describe, expect, it } from 'vitest'
import { HorlogeFixe } from '@cadre/application'
import { dossiersAMigrer, ETAPES_MIGRATION, migrer, DepotFichiers } from '../src/index.ts'

const nettoyages: Array<() => Promise<void>> = []
afterEach(async () => {
  await Promise.all(nettoyages.splice(0).map((f) => f()))
})

const SEEDS = fileURLToPath(new URL('../../../../seeds/referentiel', import.meta.url))
const horloge = () => new HorlogeFixe('2026-11-30T10:00:00.000Z')

const ENTETE = (id: string, extra: string): string => `---
id: ${id}
type: initiative
statut: brouillon
categorie: evolution
titre: Initiative ${id}
tags: []
cree_le: 2026-11-20
cree_par: a.durand
modifie_le: 2026-11-28
modifie_par: a.durand
${extra}---
Corps de ${id}
`
const COMPLETE = 'portefeuille: digital\norigine: metier\ndate_souhaitee: null\nlots: []\ncompteur_lots: 0\n'

const referentiel = async (fichiers: Record<string, string>): Promise<string> => {
  const racine = await mkdtemp(join(tmpdir(), 'cadre-migration-'))
  nettoyages.push(() => rm(racine, { recursive: true, force: true }))
  await mkdir(join(racine, 'initiatives'), { recursive: true })
  for (const [nom, contenu] of Object.entries(fichiers)) await writeFile(join(racine, 'initiatives', nom), contenu)
  return racine
}
const lire = (racine: string, nom: string): Promise<string> => readFile(join(racine, 'initiatives', nom), 'utf8')
const SEULEMENT_INITIATIVES = { etapes: ETAPES_MIGRATION.filter((e) => e.code === 'initiatives') }
const ids = (r: Awaited<ReturnType<typeof migrer>>, action: string): string[] => r.entrees.filter((e) => e.action === action).map((e) => e.id)

describe('migration : étape initiatives (L4-E01)', () => {
  it('roadmaps donne l\'origine, les clés du lot 4 sont ajoutées, le portefeuille reste à saisir', async () => {
    const racine = await referentiel({ 'INI-001.md': ENTETE('INI-001', 'roadmaps: [technique, metier]\n'), 'INI-002.md': ENTETE('INI-002', 'roadmaps: Metier\n') })
    const r = await migrer(racine, horloge())
    expect(r.entrees.filter((e) => e.action === 'modifie')).toEqual([
      { etape: 'initiatives', id: 'INI-001', action: 'modifie', detail: 'roadmaps_vers_origine:technique cles_ajoutees:portefeuille,origine,date_souhaitee,lots,compteur_lots' },
      { etape: 'initiatives', id: 'INI-002', action: 'modifie', detail: 'roadmaps_vers_origine:metier cles_ajoutees:portefeuille,origine,date_souhaitee,lots,compteur_lots' },
    ])
    expect(ids(r, 'a_saisir')).toEqual(['INI-001', 'INI-002'])
    const apres = await lire(racine, 'INI-001.md')
    expect(apres).toContain('origine: technique')
    expect(apres).toContain('portefeuille: null')
    expect(apres).toContain('compteur_lots: 0')
    expect(apres).not.toContain('roadmaps')
    expect(apres).toContain('Corps de INI-001')
  })

  it('roadmaps vide ou inexploitable : retiré, origine laissée vide', async () => {
    const racine = await referentiel({ 'INI-001.md': ENTETE('INI-001', 'roadmaps: []\n') })
    const r = await migrer(racine, horloge(), SEULEMENT_INITIATIVES)
    expect(r.entrees.find((e) => e.action === 'modifie')?.detail).toMatch(/^roadmaps_retire /)
    expect(await lire(racine, 'INI-001.md')).toContain('origine: null')
  })

  it('un fichier sans les nouvelles clés est complété avec les valeurs par défaut', async () => {
    const racine = await referentiel({ 'INI-001.md': ENTETE('INI-001', '') })
    const r = await migrer(racine, horloge(), SEULEMENT_INITIATIVES)
    expect(r.resume).toEqual({ modifie: 1, renomme: 0, ignore: 0, erreur: 0, a_saisir: 1 })
    expect(r.entrees[1]).toMatchObject({ detail: 'cles_ajoutees:portefeuille,origine,date_souhaitee,lots,compteur_lots' })
  })

  it('est idempotent : le second passage ne change rien (fichiers, historique), tout est ignoré', async () => {
    const racine = await referentiel({ 'INI-001.md': ENTETE('INI-001', 'roadmaps: [metier]\n'), 'INI-002.md': ENTETE('INI-002', COMPLETE) })
    await migrer(racine, horloge(), SEULEMENT_INITIATIVES)
    const apres1 = [await lire(racine, 'INI-001.md'), await lire(racine, 'INI-002.md')]
    const historique1 = await readdir(join(racine, '_historique', 'INI-001'))
    const r2 = await migrer(racine, horloge(), SEULEMENT_INITIATIVES)
    expect(r2.resume.modifie).toBe(0)
    expect(ids(r2, 'ignore')).toEqual(['INI-001', 'INI-002'])
    expect([await lire(racine, 'INI-001.md'), await lire(racine, 'INI-002.md')]).toEqual(apres1)
    expect(await readdir(join(racine, '_historique', 'INI-001'))).toEqual(historique1)
    expect(await readdir(join(racine, '_historique')).then((l) => l.sort())).toEqual(['INI-001'])
  })

  it('garde la version d\'origine dans l\'historique (écriture atomique du dépôt)', async () => {
    const racine = await referentiel({ 'INI-001.md': ENTETE('INI-001', 'roadmaps: [metier]\n') })
    await migrer(racine, horloge(), SEULEMENT_INITIATIVES)
    const depot = new DepotFichiers(racine, horloge())
    const versions = await depot.versions('INI-001' as never)
    expect(versions).toHaveLength(1)
    expect(versions[0]?.horsApplication).toBe(true)
    const ancienne = await depot.lireVersion('INI-001' as never, versions[0]?.ref ?? '')
    expect(ancienne.ok && ancienne.valeur.type === 'initiative' && ancienne.valeur.origine).toBe('metier')
  })

  it('à blanc : mêmes entrées, aucune écriture (fichier, historique, journal)', async () => {
    const racine = await referentiel({ 'INI-001.md': ENTETE('INI-001', 'roadmaps: [metier]\n') })
    const avant = await lire(racine, 'INI-001.md')
    const blanc = await migrer(racine, horloge(), { ...SEULEMENT_INITIATIVES, aBlanc: true })
    expect(blanc).toMatchObject({ aBlanc: true, fichierJournal: null, resume: { modifie: 1, a_saisir: 1 } })
    expect(await lire(racine, 'INI-001.md')).toBe(avant)
    expect(await readdir(racine)).toEqual(['initiatives'])
    const reel = await migrer(racine, horloge(), SEULEMENT_INITIATIVES)
    expect(reel.entrees).toEqual(blanc.entrees)
  })

  it('un fichier invalide ou illisible est signalé et laissé intact ; les autres sont migrés', async () => {
    const racine = await referentiel({
      'INI-001.md': ENTETE('INI-001', 'roadmaps: [metier]\n'),
      'INI-002.md': ENTETE('INI-002', 'categorie_inconnue: oui\n'),
      'INI-003.md': 'pas d\'en-tête',
    })
    const brut = await lire(racine, 'INI-002.md')
    const r = await migrer(racine, horloge(), SEULEMENT_INITIATIVES)
    expect(r.entrees.filter((e) => e.action === 'erreur')).toEqual([
      { etape: 'initiatives', id: 'INI-002', action: 'erreur', detail: 'schema_invalide' },
      { etape: 'initiatives', id: 'INI-003', action: 'erreur', detail: 'en_tete_illisible' },
    ])
    expect(await lire(racine, 'INI-002.md')).toBe(brut)
    expect(ids(r, 'modifie')).toEqual(['INI-001'])
  })

  it('ignore les noms hors motif et ne suit jamais un lien symbolique', async () => {
    const racine = await referentiel({ 'INI-001.md': ENTETE('INI-001', COMPLETE), 'notes.md': 'x', 'INI-1.md': 'x', '.INI-005.md': 'x' })
    const cible = join(racine, 'ailleurs.md')
    await writeFile(cible, ENTETE('INI-004', 'roadmaps: [metier]\n'))
    await symlink(cible, join(racine, 'initiatives', 'INI-004.md'))
    const r = await migrer(racine, horloge(), SEULEMENT_INITIATIVES)
    expect(r.entrees.map((e) => [e.id, e.action])).toEqual([['INI-001', 'ignore'], ['INI-004', 'erreur']])
    expect(await readFile(cible, 'utf8')).toContain('roadmaps')
  })

  it('écrit le journal dans _migrations (atomique, sans contenu d\'objet) et ne l\'écrase jamais', async () => {
    const racine = await referentiel({ 'INI-001.md': ENTETE('INI-001', 'roadmaps: [metier]\n') })
    const a = await migrer(racine, horloge(), SEULEMENT_INITIATIVES)
    const b = await migrer(racine, horloge(), SEULEMENT_INITIATIVES)
    expect(a.fichierJournal).toBe(join(racine, '_migrations', '2026-11-30T10-00-00.json'))
    expect(b.fichierJournal).toBe(join(racine, '_migrations', '2026-11-30T10-00-00-1.json'))
    const journal = JSON.parse(await readFile(a.fichierJournal ?? '', 'utf8')) as { version: number; entrees: unknown[]; resume: Record<string, number> }
    expect(journal).toMatchObject({ version: 1, aBlanc: false, resume: { modifie: 1 } })
    expect(JSON.stringify(journal)).not.toContain('Corps de')
    expect((await readdir(join(racine, '_migrations'))).sort()).toEqual(['2026-11-30T10-00-00-1.json', '2026-11-30T10-00-00.json'])
  })

  it('un référentiel sans dossier initiatives n\'est pas une erreur ; les étapes sont un tableau ordonné extensible', async () => {
    const racine = await mkdtemp(join(tmpdir(), 'cadre-migration-'))
    nettoyages.push(() => rm(racine, { recursive: true, force: true }))
    const r = await migrer(racine, horloge(), SEULEMENT_INITIATIVES)
    expect(r.entrees).toEqual([])
    expect(ETAPES_MIGRATION.map((e) => e.code)).toEqual(['initiatives', 'decisions_et_instances', 'scenarios_reference', 'validation', 'dependances', 'priorisation', 'valeur_sur_5'])
    const autre = await migrer(racine, horloge(), { aBlanc: true, etapes: [{ code: 'test', appliquer: async () => [{ etape: 'test', id: 'X', action: 'renomme', detail: 'a>b' }] }] })
    expect(autre.resume.renomme).toBe(1)
  })

  it('le jeu de démonstration (déjà au modèle du lot 4) n\'est pas modifié', async () => {
    const racine = await mkdtemp(join(tmpdir(), 'cadre-migration-'))
    nettoyages.push(() => rm(racine, { recursive: true, force: true }))
    await cp(SEEDS, racine, { recursive: true })
    const r = await migrer(racine, horloge())
    expect(r.resume.modifie).toBe(0)
    // Dix initiatives, quatre portefeuilles qui ont déjà leur scénario élu, dix initiatives au cycle de validation, dix initiatives aux dépendances déjà explicites, dix à la priorité déjà explicite, dix aux notes déjà sur 5 ou sans notes ; trois initiatives avancées sans décision de porte (le bus d’événements a ses portes tracées).
    expect(r.resume.ignore).toBe(54)
    expect(r.resume.a_saisir).toBe(5)
  })
})


const ADR_MVP = (id: string, statut: string, extra = '') => `---
id: ${id}
type: adr
statut: ${statut}
decideur: DSI
date_decision: null
genere_par: null
valide_par: null
trace:
  - date: 2026-10-01
    auteur: c.bernard
    nature: issue
    issue: accepte
    de: propose
    vers: accepte
    revue: REV-2026-09
    motif: Conforme
taches: []
titre: Choix du SaaS ${id}
tags: []
cree_le: 2026-11-20
cree_par: a.durand
modifie_le: 2026-11-28
modifie_par: a.durand
liens:
  - type: inscrit_a
    cible: REV-2026-09
    ordre: 1
    duree_min: 20
    issue: null
${extra}---
Corps de ${id}
`
const REVUE_MVP = (id: string) => `---
id: ${id}
type: revue
statut: close
instance: design_authority
date: 2026-12-03
duree_min: 90
membres: [DSI]
ordre_du_jour_valide_le: 2026-11-26
pack_envoye_le: null
actions: []
titre: Design authority ${id}
tags: []
cree_le: 2026-11-20
cree_par: a.durand
modifie_le: 2026-11-28
modifie_par: a.durand
liens: []
---
Compte rendu de ${id}
`

const referentielMvp = async (): Promise<string> => {
  const racine = await mkdtemp(join(tmpdir(), 'cadre-migration-'))
  nettoyages.push(() => rm(racine, { recursive: true, force: true }))
  await mkdir(join(racine, 'adr'), { recursive: true })
  await mkdir(join(racine, 'revues'), { recursive: true })
  await writeFile(join(racine, 'adr', 'ADR-001.md'), ADR_MVP('ADR-001', 'propose'))
  await writeFile(join(racine, 'adr', 'ADR-002.md'), ADR_MVP('ADR-002', 'accepte'))
  await writeFile(join(racine, 'revues', 'REV-2026-09.md'), REVUE_MVP('REV-2026-09'))
  return racine
}
const existe = (chemin: string): Promise<boolean> => stat(chemin).then(() => true, () => false)

describe('migration : étape decisions_et_instances (L4-E07)', () => {
  it('déplace adr/ vers decisions/ et revues/ vers instances/, ID conservés, au nouveau format', async () => {
    const racine = await referentielMvp()
    const r = await migrer(racine, horloge(), { etapes: ETAPES_MIGRATION.filter((e) => e.code === 'decisions_et_instances') })
    expect(r.entrees.filter((e) => e.action === 'erreur')).toEqual([])
    expect(ids(r, 'renomme')).toEqual(['ADR-001', 'ADR-002', 'REV-2026-09'])
    expect(ids(r, 'modifie')).toEqual(['ADR-001', 'ADR-002', 'REV-2026-09'])
    expect(await existe(join(racine, 'adr'))).toBe(false)
    expect(await existe(join(racine, 'revues'))).toBe(false)
    const adr = await readFile(join(racine, 'decisions', 'ADR-001.md'), 'utf8')
    expect(adr).toContain('type: decision')
    expect(adr).toContain('type_decision: adr')
    expect(adr).toContain('statut: soumise')
    expect(adr).toContain('de: soumise')
    expect(adr).toContain('vers: acceptee')
    expect(adr).toContain('issue: accepte') // les codes d'issue ne changent pas
    expect(adr).toContain('Corps de ADR-001')
    expect(await readFile(join(racine, 'decisions', 'ADR-002.md'), 'utf8')).toContain('statut: acceptee')
    const revue = await readFile(join(racine, 'instances', 'REV-2026-09.md'), 'utf8')
    expect(revue).toContain('type: instance')
    expect(revue).toContain('type_instance: revue_architecture')
    expect(revue).toContain('organe: design_authority')
    expect(revue).not.toMatch(/^instance:/m)
    expect(revue).toContain('Compte rendu de REV-2026-09')
  })

  it('l\'objet migré est lu par le dépôt, son historique garde l\'état d\'avant, le journal est écrit', async () => {
    const racine = await referentielMvp()
    const r = await migrer(racine, horloge())
    expect(r.fichierJournal).not.toBeNull()
    const depot = new DepotFichiers(racine, horloge())
    const lu = await depot.lire('ADR-001' as never)
    expect(lu).toMatchObject({ ok: true, valeur: { type: 'decision', typeDecision: 'adr', statut: 'soumise' } })
    expect((await depot.lister('decision')).map((o) => o.id)).toEqual(['ADR-001', 'ADR-002'])
    expect((await depot.lister('instance')).map((o) => o.id)).toEqual(['REV-2026-09'])
    const versions = await depot.versions('ADR-001' as never)
    expect(versions).toHaveLength(1)
    const ancienne = await depot.lireVersion('ADR-001' as never, versions[0]?.ref ?? '')
    expect(ancienne).toMatchObject({ ok: true, valeur: { statut: 'soumise' } }) // relue au format tolérant
    expect(await readFile(join(racine, '_historique', 'ADR-001', versions[0]?.ref + '.md'), 'utf8')).toContain('type: adr')
  })

  it('idempotent : un second passage ne trouve rien à faire', async () => {
    const racine = await referentielMvp()
    await migrer(racine, horloge())
    const second = await migrer(racine, horloge())
    expect(second.entrees).toEqual([])
    expect(second.resume).toEqual({ modifie: 0, renomme: 0, ignore: 0, erreur: 0, a_saisir: 0 })
  })

  it('à blanc : rien n\'est écrit, ni déplacé, ni journalisé ; le rapport dit ce qui serait fait', async () => {
    const racine = await referentielMvp()
    const r = await migrer(racine, horloge(), { aBlanc: true })
    expect(r.fichierJournal).toBeNull()
    expect(ids(r, 'renomme')).toEqual(['ADR-001', 'ADR-002', 'REV-2026-09'])
    expect(ids(r, 'modifie')).toEqual(['ADR-001', 'ADR-002', 'REV-2026-09'])
    expect(await readFile(join(racine, 'adr', 'ADR-001.md'), 'utf8')).toContain('type: adr')
    expect(await existe(join(racine, 'decisions'))).toBe(false)
    expect(await existe(join(racine, '_historique'))).toBe(false)
    expect(await existe(join(racine, '_migrations'))).toBe(false)
  })

  it('un fichier illisible est journalisé et laissé intact, les autres sont migrés ; la cible existante n\'est jamais écrasée', async () => {
    const racine = await referentielMvp()
    await writeFile(join(racine, 'adr', 'ADR-003.md'), 'pas un en-tête')
    await mkdir(join(racine, 'decisions'), { recursive: true })
    await writeFile(join(racine, 'decisions', 'ADR-002.md'), 'déjà là')
    const r = await migrer(racine, horloge())
    expect(r.entrees.filter((e) => e.action === 'erreur').map((e) => [e.id, e.detail])).toEqual([['ADR-002', 'cible_existante'], ['ADR-003', 'en_tete_illisible']])
    expect(await readFile(join(racine, 'adr', 'ADR-003.md'), 'utf8')).toBe('pas un en-tête')
    expect(await readFile(join(racine, 'adr', 'ADR-002.md'), 'utf8')).toContain('type: adr')
    expect(await readFile(join(racine, 'decisions', 'ADR-002.md'), 'utf8')).toBe('déjà là')
    expect(await readFile(join(racine, 'decisions', 'ADR-001.md'), 'utf8')).toContain('type: decision')
    expect(await existe(join(racine, 'adr'))).toBe(true) // pas vide : il reste des fichiers
  })

  it('un lien symbolique n\'est jamais suivi', async () => {
    const racine = await referentielMvp()
    const dehors = await mkdtemp(join(tmpdir(), 'cadre-dehors-'))
    nettoyages.push(() => rm(dehors, { recursive: true, force: true }))
    await writeFile(join(dehors, 'secret.md'), ADR_MVP('ADR-009', 'propose'))
    await symlink(join(dehors, 'secret.md'), join(racine, 'adr', 'ADR-009.md'))
    const r = await migrer(racine, horloge())
    expect(r.entrees.filter((e) => e.id === 'ADR-009')).toEqual([{ etape: 'decisions_et_instances', id: 'ADR-009', action: 'erreur', detail: 'lien_symbolique' }])
    expect(await existe(join(racine, 'decisions', 'ADR-009.md'))).toBe(false)
  })

  it('reprend après un plantage entre le déplacement et la réécriture', async () => {
    const racine = await referentielMvp()
    await mkdir(join(racine, 'decisions'), { recursive: true })
    await cp(join(racine, 'adr', 'ADR-001.md'), join(racine, 'decisions', 'ADR-001.md'))
    await rm(join(racine, 'adr', 'ADR-001.md'))
    const r = await migrer(racine, horloge())
    expect(r.entrees.find((e) => e.id === 'ADR-001')).toMatchObject({ action: 'modifie' })
    expect(await readFile(join(racine, 'decisions', 'ADR-001.md'), 'utf8')).toContain('type: decision')
  })

  it('la corbeille de l\'ancien type rejoint celle du nouveau, sans écraser', async () => {
    const racine = await referentielMvp()
    await mkdir(join(racine, '_corbeille', 'adr'), { recursive: true })
    await writeFile(join(racine, '_corbeille', 'adr', 'ADR-099.md'), ADR_MVP('ADR-099', 'brouillon'))
    const r = await migrer(racine, horloge())
    expect(r.entrees.find((e) => e.id === '_corbeille/adr')).toMatchObject({ action: 'renomme' })
    expect(await existe(join(racine, '_corbeille', 'decisions', 'ADR-099.md'))).toBe(true)
    expect(await existe(join(racine, '_corbeille', 'adr'))).toBe(false)
  })

  it('le référentiel migré garde une trace de journal sans contenu', async () => {
    const racine = await referentielMvp()
    const r = await migrer(racine, horloge())
    const journal = await readFile(r.fichierJournal ?? '', 'utf8')
    expect(journal).not.toContain('Corps de')
    expect(journal).toContain('adr_vers_decision')
    expect(journal).toContain('revue_vers_instance')
  })
})

describe('dossiersAMigrer : avertissement au démarrage', () => {
  it('signale les anciens dossiers qui contiennent encore des fichiers, pas ceux qui sont vides ou absents', async () => {
    const racine = await referentielMvp()
    expect(await dossiersAMigrer(racine)).toEqual(['adr', 'revues'])
    await migrer(racine, horloge())
    expect(await dossiersAMigrer(racine)).toEqual([])
    const vide = await mkdtemp(join(tmpdir(), 'cadre-migration-'))
    nettoyages.push(() => rm(vide, { recursive: true, force: true }))
    expect(await dossiersAMigrer(vide)).toEqual([])
  })
})


const INI_PLACEE = (id: string, portefeuille: string | null, date: string | null, extra = ''): string =>
  ENTETE(id, `portefeuille: ${portefeuille ?? 'null'}\norigine: metier\ndate_souhaitee: ${date ?? 'null'}\nlots: []\ncompteur_lots: 0\n${extra}`)
const SEULEMENT_SCENARIOS = { etapes: ETAPES_MIGRATION.filter((e) => e.code === 'scenarios_reference') }

describe('migration : étape scénarios « référence » (L4-E08)', () => {
  it('crée un scénario élu par portefeuille, placements = dates souhaitées, sans décision', async () => {
    const racine = await referentiel({
      'INI-001.md': INI_PLACEE('INI-001', 'digital', '2027-T2'), 'INI-002.md': INI_PLACEE('INI-002', 'digital', null),
      'INI-003.md': INI_PLACEE('INI-003', 'ma_dsi', '2027-T1'), 'INI-004.md': INI_PLACEE('INI-004', null, '2027-T1'),
    })
    const r = await migrer(racine, horloge(), SEULEMENT_SCENARIOS)
    expect(r.entrees.filter((e) => e.action === 'modifie').map((e) => [e.id, e.detail])).toEqual([
      ['SCN-DIGITAL-REF', 'scenario_reference_cree placements:1'],
      ['SCN-MA-DSI-REF', 'scenario_reference_cree placements:1'],
    ])
    expect(ids(r, 'a_saisir')).toEqual(['INI-002'])
    const depot = new DepotFichiers(racine, horloge())
    expect(await depot.lire('SCN-DIGITAL-REF' as never)).toMatchObject({
      ok: true, valeur: { type: 'scenario', statut: 'elu', portefeuille: 'digital', eluPar: null, placements: [{ lot: 'INI-001', debut: '2027-T2', duree: 1 }] },
    })
    expect(await readFile(join(racine, 'scenarios', 'SCN-MA-DSI-REF.md'), 'utf8')).toContain('elu_par: null')
  })

  it('les lots d\'une initiative sont placés, les lots clos et les initiatives closes non', async () => {
    const lots = 'lots:\n  - { id: INI-001-L1, titre: Un, statut: a_planifier, livrables: null, liens: [] }\n  - { id: INI-001-L2, titre: Deux, statut: livre, livrables: null, liens: [] }\ncompteur_lots: 2\n'
    const racine = await referentiel({
      'INI-001.md': ENTETE('INI-001', `portefeuille: digital\norigine: metier\ndate_souhaitee: 2027-T3\n${lots}`),
    })
    const r = await migrer(racine, horloge(), SEULEMENT_SCENARIOS)
    expect(r.entrees).toHaveLength(1)
    const depot = new DepotFichiers(racine, horloge())
    expect(await depot.lire('SCN-DIGITAL-REF' as never)).toMatchObject({ valeur: { placements: [{ lot: 'INI-001-L1', debut: '2027-T3', duree: 1 }] } })
  })

  it('idempotent : un portefeuille qui a déjà un élu, ou dont la référence existe, est ignoré ; rien n\'est écrasé', async () => {
    const racine = await referentiel({ 'INI-001.md': INI_PLACEE('INI-001', 'digital', '2027-T2') })
    await migrer(racine, horloge(), SEULEMENT_SCENARIOS)
    const avant = await readFile(join(racine, 'scenarios', 'SCN-DIGITAL-REF.md'), 'utf8')
    const second = await migrer(racine, horloge(), SEULEMENT_SCENARIOS)
    expect(second.entrees).toEqual([{ etape: 'scenarios_reference', id: 'SCN-DIGITAL-REF', action: 'ignore', detail: 'deja_un_elu' }])
    expect(await readFile(join(racine, 'scenarios', 'SCN-DIGITAL-REF.md'), 'utf8')).toBe(avant)
    // Référence archivée mais présente : aucune réécriture, même sans élu.
    await writeFile(join(racine, 'scenarios', 'SCN-DIGITAL-REF.md'), avant.replace('statut: elu', 'statut: archive'))
    const troisieme = await migrer(racine, horloge(), SEULEMENT_SCENARIOS)
    expect(troisieme.entrees).toEqual([{ etape: 'scenarios_reference', id: 'SCN-DIGITAL-REF', action: 'ignore', detail: 'reference_existante' }])
    expect(await readFile(join(racine, 'scenarios', 'SCN-DIGITAL-REF.md'), 'utf8')).toContain('statut: archive')
  })

  it('à blanc : le rapport dit ce qui serait créé, rien n\'est écrit', async () => {
    const racine = await referentiel({ 'INI-001.md': INI_PLACEE('INI-001', 'digital', '2027-T2') })
    const r = await migrer(racine, horloge(), { ...SEULEMENT_SCENARIOS, aBlanc: true })
    expect(ids(r, 'modifie')).toEqual(['SCN-DIGITAL-REF'])
    expect(await stat(join(racine, 'scenarios')).then(() => true, () => false)).toBe(false)
  })

  it('un portefeuille du paramétrage sans initiative reçoit une référence vide', async () => {
    const racine = await referentiel({})
    await mkdir(join(racine, 'parametrage'), { recursive: true })
    await writeFile(join(racine, 'parametrage', 'portefeuilles.yaml'), 'portefeuilles:\n  - code: data\n    libelle: Data\n')
    const r = await migrer(racine, horloge(), SEULEMENT_SCENARIOS)
    expect(r.entrees).toEqual([{ etape: 'scenarios_reference', id: 'SCN-DATA-REF', action: 'modifie', detail: 'scenario_reference_cree placements:0' }])
  })
})


const SEULEMENT_VALIDATION = { etapes: ETAPES_MIGRATION.filter((e) => e.code === 'validation') }
const avecStatut = (id: string, statut: string, extra = ''): string => ENTETE(id, `portefeuille: digital\norigine: metier\ndate_souhaitee: null\nlots: []\ncompteur_lots: 0\n${extra}`).replace('statut: brouillon', `statut: ${statut}`)

describe('migration : étape cycle de validation (L4-E10)', () => {
  it('le statut d\'instruction devient le cycle de validation, les portes sont vides, les initiatives avancées sont « à saisir »', async () => {
    const racine = await referentiel({
      'INI-001.md': avecStatut('INI-001', 'brouillon'), 'INI-002.md': avecStatut('INI-002', 'en_instruction'), 'INI-003.md': avecStatut('INI-003', 'en_realisation'),
      'INI-004.md': avecStatut('INI-004', 'cloturee'), 'INI-005.md': avecStatut('INI-005', 'abandonnee'), 'INI-006.md': avecStatut('INI-006', 'decidee'),
    })
    const r = await migrer(racine, horloge(), SEULEMENT_VALIDATION)
    expect(r.entrees.filter((e) => e.action === 'modifie').map((e) => [e.id, e.detail.split(' ')[0]])).toEqual([
      ['INI-001', 'statut_vers_validation:idee'], ['INI-002', 'statut_vers_validation:avant_projet'], ['INI-003', 'statut_vers_validation:en_realisation'],
      ['INI-004', 'statut_vers_validation:livree'], ['INI-005', 'statut_vers_validation:abandonnee'], ['INI-006', 'statut_vers_validation:avant_projet'],
    ])
    expect(ids(r, 'a_saisir')).toEqual(['INI-002', 'INI-003', 'INI-004', 'INI-006'])
    const depot = new DepotFichiers(racine, horloge())
    expect(await depot.lire('INI-003' as never)).toMatchObject({ ok: true, valeur: { validation: 'en_realisation', portes: { a: { decision: null, issue: null }, b: { avisArchi: null } }, complexite: null } })
    expect(await lire(racine, 'INI-003.md')).toMatch(/validation: en_realisation/)
  })

  it('idempotente : un second passage ne modifie rien ; un cycle déjà saisi n\'est jamais écrasé', async () => {
    const racine = await referentiel({ 'INI-001.md': avecStatut('INI-001', 'en_instruction') })
    await migrer(racine, horloge(), SEULEMENT_VALIDATION)
    const apres = await lire(racine, 'INI-001.md')
    const second = await migrer(racine, horloge(), SEULEMENT_VALIDATION)
    expect(second.entrees.filter((e) => e.action === 'modifie')).toEqual([])
    expect(second.entrees.find((e) => e.action === 'ignore')).toMatchObject({ id: 'INI-001', detail: 'deja_migree' })
    expect(await lire(racine, 'INI-001.md')).toBe(apres)
    // Un cycle saisi (ici ajournée) est conservé même si le statut dit autre chose.
    const saisi = await referentiel({ 'INI-002.md': avecStatut('INI-002', 'en_instruction', 'validation: ajournee\n') })
    await migrer(saisi, horloge(), SEULEMENT_VALIDATION)
    expect(await lire(saisi, 'INI-002.md')).toMatch(/validation: ajournee/)
  })

  it('à blanc : le rapport dit ce qui serait changé, rien n\'est écrit', async () => {
    const racine = await referentiel({ 'INI-001.md': avecStatut('INI-001', 'en_realisation') })
    const avant = await lire(racine, 'INI-001.md')
    const r = await migrer(racine, horloge(), { ...SEULEMENT_VALIDATION, aBlanc: true })
    expect(ids(r, 'modifie')).toEqual(['INI-001'])
    expect(await lire(racine, 'INI-001.md')).toBe(avant)
    expect(r.fichierJournal).toBeNull()
  })

  it('un fichier illisible est signalé en erreur et laissé intact', async () => {
    const racine = await referentiel({ 'INI-001.md': 'pas un en-tête\n' })
    const r = await migrer(racine, horloge(), SEULEMENT_VALIDATION)
    expect(r.entrees).toEqual([{ etape: 'validation', id: 'INI-001', action: 'erreur', detail: 'en_tete_illisible' }])
    expect(await lire(racine, 'INI-001.md')).toBe('pas un en-tête\n')
  })
})

const SEULEMENT_DEPENDANCES = { etapes: ETAPES_MIGRATION.filter((e) => e.code === 'dependances') }
const AVEC_LIENS = (id: string, liensIni = '', lots = 'lots: []\ncompteur_lots: 0'): string =>
  ENTETE(id, `portefeuille: digital\norigine: metier\ndate_souhaitee: null\nvalidation: idee\n${liensIni}${lots}\n`)

describe('migration : étape dépendances (L4-E02)', () => {
  const LOTS_ANCIENS = 'compteur_lots: 2\nlots:\n  - id: INI-001-L1\n    titre: Un\n    statut: a_planifier\n    liens:\n      - type: depend_de\n        cible: INI-002\n  - id: INI-001-L2\n    titre: Deux\n    statut: a_planifier\n    liens:\n      - type: depend_de\n        cible: INI-001-L1\n        nature: fin_debut\n        criticite: bloquante\n        justification: null\n        livrable_attendu: null'

  it('écrit les attributs explicites des liens d\'un fichier d\'avant, sans rien supprimer ni corriger', async () => {
    const racine = await referentiel({ 'INI-001.md': AVEC_LIENS('INI-001', '', LOTS_ANCIENS), 'INI-002.md': AVEC_LIENS('INI-002') })
    const r = await migrer(racine, horloge(), SEULEMENT_DEPENDANCES)
    expect(r.entrees).toEqual([
      { etape: 'dependances', id: 'INI-001', action: 'modifie', detail: 'attributs_depend_de:nature,criticite,justification,livrable_attendu' },
      { etape: 'dependances', id: 'INI-002', action: 'ignore', detail: 'deja_migree' },
    ])
    const texte = await lire(racine, 'INI-001.md')
    expect(texte).toMatch(/criticite: bloquante/)
    expect(texte.match(/type: depend_de/g)).toHaveLength(2)
  })

  it('idempotente : un second passage ne modifie rien', async () => {
    const racine = await referentiel({ 'INI-001.md': AVEC_LIENS('INI-001', '', LOTS_ANCIENS), 'INI-002.md': AVEC_LIENS('INI-002') })
    await migrer(racine, horloge(), SEULEMENT_DEPENDANCES)
    const apres = await lire(racine, 'INI-001.md')
    const second = await migrer(racine, horloge(), SEULEMENT_DEPENDANCES)
    expect(second.entrees.filter((e) => e.action === 'modifie')).toEqual([])
    expect(await lire(racine, 'INI-001.md')).toBe(apres)
  })

  it('signale « à saisir » une auto-dépendance et une cible introuvable ; une décision connue est une cible', async () => {
    const lots = 'compteur_lots: 1\nlots:\n  - id: INI-001-L1\n    titre: Un\n    statut: a_planifier\n    liens:\n      - type: depend_de\n        cible: INI-001\n      - type: depend_de\n        cible: INI-099\n      - type: depend_de\n        cible: DEC-004'
    const racine = await referentiel({ 'INI-001.md': AVEC_LIENS('INI-001', '', lots) })
    await mkdir(join(racine, 'decisions'), { recursive: true })
    await writeFile(join(racine, 'decisions', 'DEC-004.md'), '---\nid: DEC-004\ntype: decision\ntype_decision: arbitrage\nstatut: soumise\ndecideur: DSI\ntitre: x\ncree_le: 2026-01-01\ncree_par: a\nmodifie_le: 2026-01-01\nmodifie_par: a\n---\n')
    const r = await migrer(racine, horloge(), SEULEMENT_DEPENDANCES)
    expect(ids(r, 'a_saisir')).toEqual(['INI-001', 'INI-001'])
    expect(r.entrees.filter((e) => e.action === 'a_saisir').map((e) => e.detail)).toEqual(['auto_dependance', 'cible_introuvable'])
  })

  it('à blanc : le rapport dit ce qui serait changé, rien n\'est écrit ; un fichier illisible reste intact', async () => {
    const racine = await referentiel({ 'INI-001.md': AVEC_LIENS('INI-001', '', LOTS_ANCIENS), 'INI-002.md': 'pas un en-tête\n' })
    const avant = await lire(racine, 'INI-001.md')
    const r = await migrer(racine, horloge(), { ...SEULEMENT_DEPENDANCES, aBlanc: true })
    expect(ids(r, 'modifie')).toEqual(['INI-001'])
    expect(ids(r, 'erreur')).toEqual(['INI-002'])
    expect(await lire(racine, 'INI-001.md')).toBe(avant)
    expect(r.fichierJournal).toBeNull()
  })
})

const SEULEMENT_PRIORISATION = { etapes: ETAPES_MIGRATION.filter((e) => e.code === 'priorisation') }
const AVEC_PRIORITE = (id: string, extra = ''): string => ENTETE(id, `portefeuille: digital\norigine: metier\ndate_souhaitee: null\nlots: []\ncompteur_lots: 0\n${extra}`)

describe('migration : étape priorisation (L4-E05)', () => {
  it('ajoute priorité p3, rang et notes WSJF nuls, sans rien inventer ; un fichier déjà migré est ignoré', async () => {
    const racine = await referentiel({ 'INI-001.md': AVEC_PRIORITE('INI-001'), 'INI-002.md': AVEC_PRIORITE('INI-002', 'priorite: p1\nrang: 3\nwsjf: null\n') })
    const r = await migrer(racine, horloge(), SEULEMENT_PRIORISATION)
    expect(r.entrees).toEqual([
      { etape: 'priorisation', id: 'INI-001', action: 'modifie', detail: 'priorite:p3 cles_ajoutees:priorite,rang,wsjf' },
      { etape: 'priorisation', id: 'INI-002', action: 'ignore', detail: 'deja_migree' },
    ])
    const texte = await lire(racine, 'INI-001.md')
    expect(texte).toContain('priorite: p3')
    expect(texte).toContain('rang: null')
    expect(texte).toContain('Corps de INI-001')
    expect(await lire(racine, 'INI-002.md')).toContain('rang: 3')
  })

  it('idempotente, et jamais d\'écrasement d\'une priorité ou d\'un rang saisis', async () => {
    const racine = await referentiel({ 'INI-001.md': AVEC_PRIORITE('INI-001', 'priorite: p1\nrang: 2\n') })
    const premier = await migrer(racine, horloge(), SEULEMENT_PRIORISATION)
    expect(premier.entrees.filter((e) => e.action === 'modifie')).toHaveLength(1)
    expect(await lire(racine, 'INI-001.md')).toMatch(/priorite: p1[\s\S]*rang: 2/)
    const apres = await lire(racine, 'INI-001.md')
    const second = await migrer(racine, horloge(), SEULEMENT_PRIORISATION)
    expect(second.entrees.filter((e) => e.action === 'modifie')).toEqual([])
    expect(await lire(racine, 'INI-001.md')).toBe(apres)
  })

  it('signale « à saisir » un rang porté par une non-P1 ; une P1 sans rang est un état normal', async () => {
    const racine = await referentiel({
      'INI-001.md': AVEC_PRIORITE('INI-001', 'priorite: p1\nrang: null\nwsjf: null\n'),
      'INI-002.md': AVEC_PRIORITE('INI-002', 'priorite: p2\nrang: 4\nwsjf: null\n'),
      'INI-003.md': AVEC_PRIORITE('INI-003', 'priorite: p1\nrang: null\nwsjf: null\n').replace('statut: brouillon', 'statut: cloturee'),
    })
    const r = await migrer(racine, horloge(), SEULEMENT_PRIORISATION)
    expect(r.entrees.filter((e) => e.action === 'a_saisir').map((e) => [e.id, e.detail])).toEqual([['INI-002', 'rang_hors_p1']])
  })

  it('à blanc : le rapport dit ce qui serait changé, rien n\'est écrit ; un fichier illisible reste intact', async () => {
    const racine = await referentiel({ 'INI-001.md': AVEC_PRIORITE('INI-001'), 'INI-002.md': 'pas un en-tête\n' })
    const avant = await lire(racine, 'INI-001.md')
    const r = await migrer(racine, horloge(), { ...SEULEMENT_PRIORISATION, aBlanc: true })
    expect(ids(r, 'modifie')).toEqual(['INI-001'])
    expect(ids(r, 'erreur')).toEqual(['INI-002'])
    expect(await lire(racine, 'INI-001.md')).toBe(avant)
    expect(r.fichierJournal).toBeNull()
  })
})

const SEULEMENT_VALEUR = { etapes: ETAPES_MIGRATION.filter((e) => e.code === 'valeur_sur_5') }
const AVEC_WSJF = (id: string, wsjf: string): string => AVEC_PRIORITE(id, `priorite: p1\nrang: null\nwsjf:${wsjf}\n`)
const ANCIENNE = '\n  valeur_metier: 8\n  urgence: 5\n  reduction_risque: 3\n  taille: 8'

describe('migration : étape valeur_sur_5 (UX-E08-F01)', () => {
  it('8 → 5, 5 → 4, 1 à 3 inchangées, taille intacte, effet_levier ajouté ; journal lu sur l\'en-tête brut', async () => {
    const racine = await referentiel({ 'INI-001.md': AVEC_WSJF('INI-001', ANCIENNE), 'INI-002.md': AVEC_WSJF('INI-002', ' null'), 'INI-003.md': AVEC_PRIORITE('INI-003') })
    const r = await migrer(racine, horloge(), SEULEMENT_VALEUR)
    expect(r.entrees).toEqual([
      { etape: 'valeur_sur_5', id: 'INI-001', action: 'modifie', detail: 'valeur_metier:8>5 urgence:5>4 reduction_risque:3>3 effet_levier:ajoute' },
      { etape: 'valeur_sur_5', id: 'INI-002', action: 'ignore', detail: 'sans_wsjf' },
      { etape: 'valeur_sur_5', id: 'INI-003', action: 'ignore', detail: 'sans_wsjf' },
    ])
    const texte = await lire(racine, 'INI-001.md')
    expect(texte).toContain('wsjf:\n  valeur_metier: 5\n  urgence: 4\n  reduction_risque: 3\n  taille: 8\n  effet_levier: null\n')
    expect(texte).toContain('Corps de INI-001')
    expect(await lire(racine, 'INI-002.md')).toBe(AVEC_WSJF('INI-002', ' null'))
    // L'état d'avant reste dans l'historique, avec sa note 8 : la version archivée reste lisible (lecture tolérante).
    const depot = new DepotFichiers(racine, horloge())
    const [archivee] = await depot.versions('INI-001' as never)
    expect(archivee).toBeDefined()
    const lue = await depot.lireVersion('INI-001' as never, archivee?.ref ?? '')
    expect(lue.ok && lue.valeur.type === 'initiative' && lue.valeur.wsjf).toEqual({ valeurMetier: 5, urgence: 4, reductionRisque: 3, taille: 8, effetLevier: null })
  })

  it('idempotente : un second passage ne remappe rien (un 5 migré reste 5)', async () => {
    const racine = await referentiel({ 'INI-001.md': AVEC_WSJF('INI-001', ANCIENNE) })
    await migrer(racine, horloge(), SEULEMENT_VALEUR)
    const apres = await lire(racine, 'INI-001.md')
    const second = await migrer(racine, horloge(), SEULEMENT_VALEUR)
    expect(second.entrees).toEqual([{ etape: 'valeur_sur_5', id: 'INI-001', action: 'ignore', detail: 'deja_migree' }])
    expect(await lire(racine, 'INI-001.md')).toBe(apres)
    expect(apres).toContain('valeur_metier: 5')
  })

  it('à blanc : rien n\'est écrit ; une note hors de l\'ancienne échelle et un en-tête illisible sont en erreur, fichiers intacts', async () => {
    const racine = await referentiel({
      'INI-001.md': AVEC_WSJF('INI-001', ANCIENNE),
      'INI-002.md': AVEC_WSJF('INI-002', '\n  valeur_metier: 4\n  urgence: null\n  reduction_risque: null\n  taille: 3'),
      'INI-003.md': 'pas un en-tête\n',
    })
    const avant = await lire(racine, 'INI-001.md')
    const r = await migrer(racine, horloge(), { ...SEULEMENT_VALEUR, aBlanc: true })
    expect(r.entrees.map((e) => [e.id, e.action, e.detail])).toEqual([
      ['INI-001', 'modifie', 'valeur_metier:8>5 urgence:5>4 reduction_risque:3>3 effet_levier:ajoute'],
      ['INI-002', 'erreur', 'note_hors_echelle'],
      ['INI-003', 'erreur', 'en_tete_illisible'],
    ])
    expect(await lire(racine, 'INI-001.md')).toBe(avant)
    expect(r.fichierJournal).toBeNull()
    const reel = await migrer(racine, horloge(), SEULEMENT_VALEUR)
    expect(ids(reel, 'erreur')).toEqual(['INI-002', 'INI-003'])
    expect(await lire(racine, 'INI-002.md')).toContain('valeur_metier: 4\n')
  })
})
