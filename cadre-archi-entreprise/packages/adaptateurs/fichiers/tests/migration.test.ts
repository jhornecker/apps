import { cp, mkdtemp, mkdir, readdir, readFile, rm, stat, symlink, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'
import { HorlogeFixe } from '@cadre/application'
import { analyser } from '../src/format.ts'
import { dossiersAMigrer, ETAPES_MIGRATION, migrer, DepotFichiers } from '../src/index.ts'
import { copierSeedsSuivis } from './seeds-suivis.ts'

const nettoyages: Array<() => Promise<void>> = []
afterEach(async () => {
  await Promise.all(nettoyages.splice(0).map((f) => f()))
})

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
    expect(ETAPES_MIGRATION.map((e) => e.code)).toEqual(['calendrier_initiative', 'initiatives', 'decisions_et_instances', 'decideur_personne', 'validation', 'dependances', 'valeur_sur_5', 'sans_derogation', 'enjeux_okr', 'capacite_equipes', 'options_decision', 'tjm_parametrage'])
    const autre = await migrer(racine, horloge(), { aBlanc: true, etapes: [{ code: 'test', appliquer: async () => [{ etape: 'test', id: 'X', action: 'renomme', detail: 'a>b' }] }] })
    expect(autre.resume.renomme).toBe(1)
  })

  it('le jeu de démonstration (déjà au modèle du lot 4) n\'est pas modifié', async () => {
    const racine = await mkdtemp(join(tmpdir(), 'cadre-migration-'))
    nettoyages.push(() => rm(racine, { recursive: true, force: true }))
    await copierSeedsSuivis(racine)
    // UX-E34 T5 : les seeds portent encore `tj_interne` tant qu'ils ne sont pas réécrits à l'état migré ; l'étape `tjm_parametrage` est alors exclue ici.
    // À retirer du filtre (et à compter dans les `ignore`) au lot T5.
    const r = await migrer(racine, horloge(), { etapes: ETAPES_MIGRATION.filter((e) => e.code !== 'tjm_parametrage') })
    expect(r.resume.modifie).toBe(0)
    // Dix initiatives, quatre portefeuilles qui ont déjà leur scénario élu, dix initiatives au cycle de validation, dix initiatives aux dépendances déjà explicites, dix aux notes déjà sur 5 ou sans notes ; aucun signalement pour une initiative avancée sans revue : c’est une porte « non passée » (UX-E21, J4).
    // + treize enjeux déjà au modèle OKR (étape enjeux_okr) + un exercice sans capacité saisie par portefeuille (étape capacite_equipes).
    expect(r.resume.ignore).toBe(64)
    expect(r.resume.a_saisir).toBe(2)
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

  it('un ADR du MVP qui « dérogeait » à une règle est migré, et le retrait de l\'agit_sur deroge est journalisé (rien d\'inventé)', async () => {
    const racine = await referentielMvp()
    await writeFile(join(racine, 'adr', 'ADR-003.md'), ADR_MVP('ADR-003', 'accepte', '  - type: agit_sur\n    cible: REG-SAAS-02\n    action: deroge\n'))
    const seule = { etapes: ETAPES_MIGRATION.filter((e) => e.code === 'decisions_et_instances') }
    const blanc = await migrer(racine, horloge(), { ...seule, aBlanc: true })
    expect(blanc.entrees.filter((e) => e.id === 'ADR-003').map((e) => `${e.action}:${e.detail}`)).toEqual(['renomme:adr_vers_decision', 'modifie:type:adr>decision statut:accepte', 'modifie:agit_sur_deroge_retire:REG-SAAS-02', 'a_saisir:ecart_a_relier:REG-SAAS-02'])
    const r = await migrer(racine, horloge())
    expect(r.entrees.filter((e) => e.action === 'erreur')).toEqual([])
    expect(r.entrees.filter((e) => e.id === 'ADR-003' && e.detail.includes('REG-SAAS-02')).map((e) => `${e.etape}:${e.action}:${e.detail}`)).toEqual([
      'decisions_et_instances:modifie:agit_sur_deroge_retire:REG-SAAS-02', 'decisions_et_instances:a_saisir:ecart_a_relier:REG-SAAS-02',
    ])
    const texte = await readFile(join(racine, 'decisions', 'ADR-003.md'), 'utf8')
    expect(texte).toContain('type_decision: adr')
    expect(texte).not.toMatch(/deroge/)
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
    expect(r.entrees.filter((e) => e.action === 'erreur' && e.etape === 'decisions_et_instances').map((e) => [e.id, e.detail])).toEqual([['ADR-002', 'cible_existante'], ['ADR-003', 'en_tete_illisible']])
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


const SEULEMENT_VALIDATION = { etapes: ETAPES_MIGRATION.filter((e) => e.code === 'validation') }
const avecStatut = (id: string, statut: string, extra = ''): string => ENTETE(id, `portefeuille: digital\norigine: metier\ndate_souhaitee: null\nlots: []\ncompteur_lots: 0\n${extra}`).replace('statut: brouillon', `statut: ${statut}`)

describe('migration : étape cycle de validation (L4-E10)', () => {
  it('le statut d\'instruction devient le cycle de validation ; une initiative avancée sans revue n\'est ni signalée ni inventée (porte non passée)', async () => {
    const racine = await referentiel({
      'INI-001.md': avecStatut('INI-001', 'brouillon'), 'INI-002.md': avecStatut('INI-002', 'en_instruction'), 'INI-003.md': avecStatut('INI-003', 'en_realisation'),
      'INI-004.md': avecStatut('INI-004', 'cloturee'), 'INI-005.md': avecStatut('INI-005', 'abandonnee'), 'INI-006.md': avecStatut('INI-006', 'decidee'),
    })
    const r = await migrer(racine, horloge(), SEULEMENT_VALIDATION)
    expect(r.entrees.filter((e) => e.action === 'modifie').map((e) => [e.id, e.detail.split(' ')[0]])).toEqual([
      ['INI-001', 'statut_vers_validation:idee'], ['INI-002', 'statut_vers_validation:avant_projet'], ['INI-003', 'statut_vers_validation:en_realisation'],
      ['INI-004', 'statut_vers_validation:livree'], ['INI-005', 'statut_vers_validation:abandonnee'], ['INI-006', 'statut_vers_validation:avant_projet'],
    ])
    expect(ids(r, 'a_saisir')).toEqual([])
    const depot = new DepotFichiers(racine, horloge())
    expect(await depot.lire('INI-003' as never)).toMatchObject({ ok: true, valeur: { validation: 'en_realisation', revues: [], complexite: null } })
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

const AVEC_PRIORITE = (id: string, extra = ''): string => ENTETE(id, `portefeuille: digital\norigine: metier\ndate_souhaitee: null\nlots: []\ncompteur_lots: 0\n${extra}`)

describe('rang retiré (UX-E12-L4, RG-MEN-04) : aucune migration, aucune lecture tolérante', () => {
  it('l\'étape priorisation n\'existe plus', () => {
    expect(ETAPES_MIGRATION.map((e) => e.code)).not.toContain('priorisation')
  })
  it('une initiative qui porte encore `rang:` est refusée à la lecture (le schéma strict nomme la clé) ; sans `rang` elle se lit', () => {
    const refusee = analyser(AVEC_PRIORITE('INI-001', 'priorite: p1\nrang: 2\nwsjf: null\n'))
    expect(refusee.ok).toBe(false)
    expect(!refusee.ok && refusee.erreur).toContain('rang')
    expect(analyser(AVEC_PRIORITE('INI-001', 'priorite: p1\nwsjf: null\n')).ok).toBe(true)
  })
})

const SEULEMENT_VALEUR = { etapes: ETAPES_MIGRATION.filter((e) => e.code === 'valeur_sur_5') }
const AVEC_WSJF = (id: string, wsjf: string): string => AVEC_PRIORITE(id, `priorite: p1\nwsjf:${wsjf}\n`)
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

describe('migration : étape sans_derogation (suppression de la notion de dérogation)', () => {
  const SEULEMENT_SANS_DEROGATION = { etapes: ETAPES_MIGRATION.filter((e) => e.code === 'sans_derogation') }
  const LOTS = `portefeuille: digital
origine: metier
date_souhaitee: null
lots:
  - id: INI-001-L1
    titre: Socle
    statut: planifie
    livrables: x
    liens: []
    duree_trimestres: null
  - id: INI-001-L2
    titre: Suite
    statut: a_planifier
    livrables: x
    liens:
      - type: depend_de
        cible: INI-001-L1
        nature: fin_debut
        criticite: bloquante
        justification: null
        livrable_attendu: null
        a_confirmer: false
    duree_trimestres: null
compteur_lots: 2
`
  const DEPEND_INI = `portefeuille: digital
origine: metier
date_souhaitee: null
lots: []
compteur_lots: 0
liens:
  - type: depend_de
    cible: INI-001-L1
    nature: fin_debut
    criticite: souhaitable
    justification: Déjà assumée
    livrable_attendu: null
    a_confirmer: false
`
  const decision = (id: string, typeDecision: string, statut: string, liens: string, arbitrage = 'null'): string => `---
id: ${id}
type: decision
type_decision: ${typeDecision}
statut: ${statut}
decideur: c.bernard
type_instance: null
portefeuille: digital
date_decision: null
genere_par: null
valide_par: null
trace: []
taches: []
arbitrage: ${arbitrage}
titre: Décision ${id}
tags: []
cree_le: 2026-11-20
cree_par: a.durand
modifie_le: 2026-11-28
modifie_par: a.durand
liens:
${liens}commentaires: []
pieces_jointes: []
---
Corps de ${id}
`
  const nc = (id: string, statut: string, regle: string, ini: string): string => `---
id: ${id}
type: nc
statut: ${statut}
gravite: mineure
source: instruction
responsable: null
echeance: null
titre: NC ${id}
tags: []
cree_le: 2026-11-20
cree_par: a.durand
modifie_le: 2026-11-28
modifie_par: a.durand
liens:
  - type: viole
    cible: ${regle}
  - type: concerne
    cible: ${ini}
commentaires: []
pieces_jointes: []
---
Corps de ${id}
`
  const DEROGE_LOT = '  - type: deroge\n    cible: INI-001-L2\n    dependance: INI-001-L1\n'
  const AGIT = (regle: string): string => `  - type: agit_sur\n    cible: ${regle}\n    action: deroge\n`
  const ACCEPTE = (nc: string): string => `  - type: accepte\n    cible: ${nc}\n    date_revue: 2027-06-30\n`
  const DECIDE = (ini: string): string => `  - type: decide_pour\n    cible: ${ini}\n    bloquant: false\n    requis_avant: null\n`
  const OPTIONS = '\n  nature: dependance_non_tenue\n  ecart_jours: 30\n  options:\n    - code: decaler\n      initiative: INI-001\n      jours: 30\n    - code: deroger\n      initiative: null\n      jours: null\n'

  const monter = async (): Promise<string> => {
    const racine = await referentiel({ 'INI-001.md': ENTETE('INI-001', LOTS), 'INI-002.md': ENTETE('INI-002', DEPEND_INI) })
    await mkdir(join(racine, 'decisions'), { recursive: true })
    await mkdir(join(racine, 'nc'), { recursive: true })
    await writeFile(join(racine, 'decisions', 'DEC-001.md'), decision('DEC-001', 'derogation', 'acceptee', DEROGE_LOT))
    await writeFile(join(racine, 'decisions', 'DEC-002.md'), decision('DEC-002', 'derogation', 'brouillon', '  - type: deroge\n    cible: INI-001\n    dependance: null\n'))
    await writeFile(join(racine, 'decisions', 'ADR-003.md'), decision('ADR-003', 'adr', 'acceptee', `${DECIDE('INI-001')}${AGIT('REG-A-01')}${ACCEPTE('NC-001')}`))
    await writeFile(join(racine, 'decisions', 'ADR-004.md'), decision('ADR-004', 'adr', 'brouillon', `${DECIDE('INI-001')}${AGIT('REG-B-01')}`))
    await writeFile(join(racine, 'decisions', 'DEC-005.md'), decision('DEC-005', 'arbitrage', 'soumise', `${DECIDE('INI-001')}${ACCEPTE('NC-001')}`, OPTIONS))
    await writeFile(join(racine, 'decisions', 'ADR-006.md'), decision('ADR-006', 'adr', 'soumise', DECIDE('INI-001')))
    await writeFile(join(racine, 'nc', 'NC-001.md'), nc('NC-001', 'acceptee', 'REG-A-01', 'INI-001'))
    await writeFile(join(racine, 'nc', 'NC-002.md'), nc('NC-002', 'ouverte', 'REG-B-01', 'INI-001'))
    return racine
  }
  const detail = (r: Awaited<ReturnType<typeof migrer>>, id: string): string[] => r.entrees.filter((e) => e.id === id).map((e) => `${e.action}:${e.detail}`)

  it('R1 à R6 : journal en codes et ID seulement, conversions écrites, dépendances requalifiées avant la décision', async () => {
    const racine = await monter()
    const r = await migrer(racine, horloge(), SEULEMENT_SANS_DEROGATION)
    expect(detail(r, 'INI-001')).toEqual(['modifie:dependance_requalifiee:INI-001-L2>INI-001-L1'])
    expect(detail(r, 'DEC-001')).toEqual(['modifie:derogation>arbitrage'])
    expect(detail(r, 'DEC-002')).toEqual(['modifie:derogation>arbitrage', 'a_saisir:requalifier_si_accepte'])
    expect(detail(r, 'ADR-003')).toEqual(['modifie:agit_sur_deroge_retire:REG-A-01'])
    expect(detail(r, 'ADR-004')).toEqual(['modifie:agit_sur_deroge_retire:REG-B-01', 'a_saisir:ecart_a_relier:REG-B-01:NC-002'])
    expect(detail(r, 'DEC-005')).toEqual(['modifie:option_deroger>assumer', 'a_saisir:accepte_hors_adr'])
    expect(detail(r, 'ADR-006')).toEqual([])
    expect(detail(r, 'INI-002')).toEqual([])

    const depot = new DepotFichiers(racine, horloge())
    const ini = await depot.lire('INI-001' as never)
    const lot2 = ini.ok && ini.valeur.type === 'initiative' ? ini.valeur.lots.find((l) => l.id === 'INI-001-L2') : undefined
    expect(lot2?.liens).toEqual([{ type: 'depend_de', cible: 'INI-001-L1', nature: 'fin_debut', criticite: 'souhaitable', justification: 'Écart assumé par DEC-001.', livrableAttendu: null, aConfirmer: false, assumee: null }])
    const dec1 = await depot.lire('DEC-001' as never)
    expect(dec1.ok && dec1.valeur.type === 'decision' && [dec1.valeur.typeDecision, dec1.valeur.liens]).toEqual(['arbitrage', [{ type: 'decide_pour', cible: 'INI-001', bloquant: false, requisAvant: null }]])
    const dec2 = await depot.lire('DEC-002' as never)
    expect(dec2.ok && dec2.valeur.type === 'decision' && dec2.valeur.liens.map((l) => l.type)).toEqual(['decide_pour'])
    const adr3 = await depot.lire('ADR-003' as never)
    expect(adr3.ok && adr3.valeur.type === 'decision' && adr3.valeur.liens.map((l) => l.type)).toEqual(['decide_pour', 'accepte'])
    const dec5 = await depot.lire('DEC-005' as never)
    expect(dec5.ok && dec5.valeur.type === 'decision' && dec5.valeur.arbitrage?.options.map((o) => o.code)).toEqual(['decaler', 'assumer'])
    for (const nom of ['DEC-001', 'DEC-002', 'ADR-003', 'ADR-004', 'DEC-005']) {
      const texte = await readFile(join(racine, 'decisions', `${nom}.md`), 'utf8')
      expect(texte).not.toMatch(/derog|deroge|deroger/)
    }
    // Les anciens états restent dans l'historique, lisibles par la lecture tolérante.
    expect(await depot.versions('DEC-001' as never)).toHaveLength(1)
    const journal = JSON.stringify(r.entrees)
    expect(journal).not.toContain('Corps de')
  })

  it('idempotente : un second passage n\'écrit rien (seuls les « à saisir » restent)', async () => {
    const racine = await monter()
    await migrer(racine, horloge(), SEULEMENT_SANS_DEROGATION)
    const avant = await Promise.all(['DEC-001', 'ADR-003', 'DEC-005'].map((n) => readFile(join(racine, 'decisions', `${n}.md`), 'utf8')))
    const second = await migrer(racine, horloge(), SEULEMENT_SANS_DEROGATION)
    expect(second.entrees.filter((e) => e.action !== 'a_saisir')).toEqual([])
    expect(await Promise.all(['DEC-001', 'ADR-003', 'DEC-005'].map((n) => readFile(join(racine, 'decisions', `${n}.md`), 'utf8')))).toEqual(avant)
    expect(await new DepotFichiers(racine, horloge()).versions('DEC-001' as never)).toHaveLength(1)
  })

  it('reprise après une panne entre R2 et R3 : initiatives déjà requalifiées, la décision est convertie sans erreur', async () => {
    const racine = await monter()
    const r1 = await migrer(racine, horloge(), SEULEMENT_SANS_DEROGATION)
    expect(r1.resume.erreur).toBe(0)
    // On remet la décision à l'état d'avant (panne simulée après R2) : la dépendance est déjà souhaitable.
    await writeFile(join(racine, 'decisions', 'DEC-001.md'), decision('DEC-001', 'derogation', 'acceptee', DEROGE_LOT))
    const r2 = await migrer(racine, horloge(), SEULEMENT_SANS_DEROGATION)
    expect(detail(r2, 'INI-001')).toEqual(['ignore:deja_souhaitable'])
    expect(detail(r2, 'DEC-001')).toEqual(['modifie:derogation>arbitrage'])
    const dec = await new DepotFichiers(racine, horloge()).lire('DEC-001' as never)
    expect(dec.ok && dec.valeur.type === 'decision' && dec.valeur.typeDecision).toBe('arbitrage')
  })

  it('à blanc : rien n\'est écrit, le rapport dit ce qui le serait', async () => {
    const racine = await monter()
    const avant = await readFile(join(racine, 'decisions', 'DEC-001.md'), 'utf8')
    const r = await migrer(racine, horloge(), { ...SEULEMENT_SANS_DEROGATION, aBlanc: true })
    expect(detail(r, 'DEC-001')).toEqual(['modifie:derogation>arbitrage'])
    expect(detail(r, 'INI-001')).toEqual(['modifie:dependance_requalifiee:INI-001-L2>INI-001-L1'])
    expect(await readFile(join(racine, 'decisions', 'DEC-001.md'), 'utf8')).toBe(avant)
    expect(r.fichierJournal).toBeNull()
    expect(await lire(racine, 'INI-001.md')).toBe(ENTETE('INI-001', LOTS))
  })

  it('un en-tête illisible est en erreur, fichier intact ; le référentiel de démonstration n\'a plus rien à migrer', async () => {
    const racine = await monter()
    await writeFile(join(racine, 'decisions', 'DEC-009.md'), 'pas un en-tête\n')
    const r = await migrer(racine, horloge(), SEULEMENT_SANS_DEROGATION)
    expect(detail(r, 'DEC-009')).toEqual(['erreur:en_tete_illisible'])
    expect(await readFile(join(racine, 'decisions', 'DEC-009.md'), 'utf8')).toBe('pas un en-tête\n')
  })
})

describe('migration : étape decideur_personne (UX-E21, LLD § 8.9)', () => {
  const SEULE = { etapes: ETAPES_MIGRATION.filter((e) => e.code === 'decideur_personne') }
  const seance = (id: string, extra: string): string => `---
id: ${id}
type: instance
statut: close
type_instance: comite_investissement
organe: null
portefeuille: null
date: 2026-05-21
duree_min: 60
membres: []
ordre_du_jour_valide_le: null
pack_envoye_le: null
actions: []
${extra}titre: Comité d'investissement
tags: []
cree_le: 2026-05-01
cree_par: a.durand
modifie_le: 2026-05-21
modifie_par: a.durand
liens: []
commentaires: []
pieces_jointes: []
---
`
  const decision = (id: string, decideur: string, revue: string | null): string => `---
id: ${id}
type: decision
type_decision: porte
statut: acceptee
decideur: ${decideur}
type_instance: comite_dsi
portefeuille: null
date_decision: 2026-05-21
genere_par: null
valide_par: c.bernard
trace:
  - date: 2026-05-21
    auteur: c.bernard
    nature: issue
    issue: accepte
    de: soumise
    vers: acceptee
    revue: ${revue ?? 'null'}
    motif: ''
taches: []
arbitrage: null
titre: Décision ${id}
tags: []
cree_le: 2026-05-01
cree_par: a.durand
modifie_le: 2026-05-21
modifie_par: a.durand
liens: []
commentaires: []
pieces_jointes: []
---
Corps de ${id}
`
  const monter = async (): Promise<string> => {
    const racine = await mkdtemp(join(tmpdir(), 'cadre-migration-'))
    nettoyages.push(() => rm(racine, { recursive: true, force: true }))
    await mkdir(join(racine, 'decisions'), { recursive: true })
    await mkdir(join(racine, 'instances'), { recursive: true })
    await writeFile(join(racine, 'instances', 'INS-05.md'), seance('INS-05', 'responsable: k.leroy\n'))
    await writeFile(join(racine, 'instances', 'INS-06.md'), seance('INS-06', ''))
    await writeFile(join(racine, 'decisions', 'DEC-001.md'), decision('DEC-001', 'comite_dsi', 'INS-05'))
    await writeFile(join(racine, 'decisions', 'DEC-002.md'), decision('DEC-002', 'comite_portefeuille', 'INS-06'))
    await writeFile(join(racine, 'decisions', 'DEC-003.md'), decision('DEC-003', 'comite_dsi', null))
    await writeFile(join(racine, 'decisions', 'DEC-004.md'), decision('DEC-004', 'c.bernard', 'INS-05'))
    return racine
  }
  const lireDecision = (racine: string, id: string): Promise<string> => readFile(join(racine, 'decisions', `${id}.md`), 'utf8')
  const detail = (r: Awaited<ReturnType<typeof migrer>>, id: string): string[] => r.entrees.filter((e) => e.id === id).map((e) => `${e.action}:${e.detail}`)

  it('un code d\'instance devient le responsable de la séance où la décision a été tranchée', async () => {
    const racine = await monter()
    const r = await migrer(racine, horloge(), SEULE)
    expect(detail(r, 'DEC-001')).toEqual(['modifie:decideur_vers_responsable_seance'])
    const apres = await lireDecision(racine, 'DEC-001')
    expect(apres).toContain('decideur: k.leroy')
    expect(apres).not.toContain('decideur: comite_dsi')
    expect(apres).toContain('Corps de DEC-001')
  })

  it('sans responsable de séance, ou sans séance : le décideur devient nul (« à désigner »), journalisé, le fichier reste lisible', async () => {
    const racine = await monter()
    const r = await migrer(racine, horloge(), SEULE)
    expect(detail(r, 'DEC-002')).toEqual(['modifie:decideur_a_designer'])
    expect(detail(r, 'DEC-003')).toEqual(['modifie:decideur_a_designer'])
    for (const id of ['DEC-002', 'DEC-003']) {
      const lu = analyser(await lireDecision(racine, id))
      expect(lu.ok && lu.valeur.type === 'decision' && lu.valeur.decideur).toBeNull()
    }
  })

  it('un autre texte est gardé comme texte libre', async () => {
    const racine = await monter()
    const avant = await lireDecision(racine, 'DEC-004')
    const r = await migrer(racine, horloge(), SEULE)
    expect(detail(r, 'DEC-004')).toEqual([])
    expect(await lireDecision(racine, 'DEC-004')).toBe(avant)
  })

  it('idempotente : un second passage ne réécrit rien (un décideur nul n’est plus un code d’instance)', async () => {
    const racine = await monter()
    await migrer(racine, horloge(), SEULE)
    const fichiers = await Promise.all(['DEC-001', 'DEC-002', 'DEC-003', 'DEC-004'].map((id) => lireDecision(racine, id)))
    const second = await migrer(racine, horloge(), SEULE)
    expect(second.resume.modifie).toBe(0)
    expect(detail(second, 'DEC-001')).toEqual([])
    expect(await Promise.all(['DEC-001', 'DEC-002', 'DEC-003', 'DEC-004'].map((id) => lireDecision(racine, id)))).toEqual(fichiers)
  })

  it('à blanc : rien n\'est écrit', async () => {
    const racine = await monter()
    const avant = await lireDecision(racine, 'DEC-001')
    const r = await migrer(racine, horloge(), { ...SEULE, aBlanc: true })
    expect(detail(r, 'DEC-001')).toEqual(['modifie:decideur_vers_responsable_seance'])
    expect(await lireDecision(racine, 'DEC-001')).toBe(avant)
    expect(r.fichierJournal).toBeNull()
  })
})

describe('migration : étape options_decision (UX-E29)', () => {
  const SEULE = { etapes: ETAPES_MIGRATION.filter((e) => e.code === 'options_decision') }
  const DECISION = `---
id: DEC-001
type: decision
type_decision: arbitrage
statut: brouillon
titre: Arbitrage
tags: []
cree_le: 2026-11-20
cree_par: a.durand
modifie_le: 2026-11-28
modifie_par: a.durand
liens: []
arbitrage:
  nature: dependance_non_tenue
  ecart_jours: 45
  options:
    - code: decaler
      initiative: INI-001
      jours: 45
    - code: assumer
      initiative: null
      jours: null
---
Corps
`
  const dossier = async (): Promise<string> => {
    const racine = await mkdtemp(join(tmpdir(), 'cadre-migration-'))
    nettoyages.push(() => rm(racine, { recursive: true, force: true }))
    await mkdir(join(racine, 'decisions'), { recursive: true })
    await writeFile(join(racine, 'decisions', 'DEC-001.md'), DECISION)
    return racine
  }
  it('convertit arbitrage.options en options structurées, idempotente, rien à blanc', async () => {
    const racine = await dossier()
    const blanc = await migrer(racine, horloge(), { ...SEULE, aBlanc: true })
    expect(blanc.entrees).toEqual([{ etape: 'options_decision', id: 'DEC-001', action: 'modifie', detail: 'options:2' }])
    expect(await readFile(join(racine, 'decisions', 'DEC-001.md'), 'utf8')).toBe(DECISION)
    await migrer(racine, horloge(), SEULE)
    const apres = analyser(await readFile(join(racine, 'decisions', 'DEC-001.md'), 'utf8'))
    expect(apres.ok && apres.valeur.type === 'decision' && apres.valeur.options.map((o) => [o.id, o.titre, o.effet?.code, o.origine])).toEqual([['O1', 'Décaler INI-001', 'decaler', 'calcul'], ['O2', 'Assumer l\'écart', 'assumer', 'calcul']])
    expect(apres.ok && apres.valeur.type === 'decision' && apres.valeur.arbitrage?.options).toEqual([])
    const seconde = await migrer(racine, horloge(), SEULE)
    expect(seconde.entrees).toEqual([])
  })
})
