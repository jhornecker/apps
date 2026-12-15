import { mkdtemp, mkdir, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'
import { HorlogeFixe } from '@cadre/application'
import { tjmDeLExercice, tjmDesNiveaux, tjmInterne } from '@cadre/domaine'
import { ETAPES_MIGRATION, ParametragePortefeuillesFichiers, migrer } from '../src/index.ts'
import { analyser } from '../src/format.ts'

// LLD tjm-parametrage § 9 : le TJ interne de l'exercice et le TJ par portefeuille passent au Paramétrage (étape `tjm_parametrage`).
const nettoyages: Array<() => Promise<void>> = []
afterEach(async () => {
  await Promise.all(nettoyages.splice(0).map((f) => f()))
})

const ligne = (portefeuille: string, tj: number | null) => `  - portefeuille: ${portefeuille}\n    enveloppe: null\n    tj: ${tj === null ? 'null' : String(tj)}\n`
const exercice = (annee: number, statut: 'ouvert' | 'clos', tjInterne: number | null, lignes: string): string => `---
id: EXE-${String(annee)}
type: exercice
statut: ${statut}
annee: ${String(annee)}
titre: Budget ${String(annee)}
${tjInterne === null ? '' : `tj_interne: ${String(tjInterne)}\n`}portefeuilles:
${lignes}tags: []
cree_le: 2026-11-20
cree_par: a.durand
modifie_le: 2026-11-28
modifie_par: a.durand
---
Corps
`
const PARAMETRAGE = `# Commentaire gardé
origines: [metier]
portefeuilles:
  - { code: digital, libelle: Digital }
  - { code: socle_technique, libelle: Socle }
  - { code: data, libelle: Data }
`
const SEULEMENT = { etapes: ETAPES_MIGRATION.filter((e) => e.code === 'tjm_parametrage') }
const horloge = new HorlogeFixe('2026-12-10T10:00:00.000Z')

const racineAvec = async (fichiers: Record<string, string>, parametrage: string | null = PARAMETRAGE): Promise<string> => {
  const racine = await mkdtemp(join(tmpdir(), 'cadre-tjm-'))
  nettoyages.push(() => rm(racine, { recursive: true, force: true }))
  await mkdir(join(racine, 'exercices'), { recursive: true })
  if (parametrage !== null) {
    await mkdir(join(racine, 'parametrage'), { recursive: true })
    await writeFile(join(racine, 'parametrage', 'portefeuilles.yaml'), parametrage)
  }
  for (const [nom, contenu] of Object.entries(fichiers)) await writeFile(join(racine, 'exercices', `${nom}.md`), contenu)
  return racine
}
const SCENARIO = {
  // Référence (ouvert le plus récent) : global 650, digital 700, inconnu 500 (portefeuille hors Paramétrage : il se résoudrait au global, l'exercice est donc figé).
  'EXE-2028': exercice(2028, 'ouvert', 650, ligne('digital', 700) + ligne('socle_technique', null) + ligne('inconnu', 500)),
  // Ouvert, mêmes valeurs résolues que la référence : hérite.
  'EXE-2027': exercice(2027, 'ouvert', 650, ligne('digital', 700) + ligne('data', 650)),
  // Ouvert qui diffère : figé.
  'EXE-2026': exercice(2026, 'ouvert', 600, ligne('digital', null)),
  // Clos : figé.
  'EXE-2025': exercice(2025, 'clos', 600, ligne('digital', 620)),
}
const lireExercice = async (racine: string, id: string) => {
  const texte = await readFile(join(racine, 'exercices', `${id}.md`), 'utf8')
  const lu = analyser(texte)
  if (!lu.ok || lu.valeur.type !== 'exercice') throw new Error('exercice illisible')
  return { texte, exercice: lu.valeur }
}

describe('migration : étape tjm_parametrage', () => {
  it('à blanc : annonce les conversions, n\'écrit rien', async () => {
    const racine = await racineAvec(SCENARIO)
    const avant = await readFile(join(racine, 'parametrage', 'portefeuilles.yaml'), 'utf8')
    const r = await migrer(racine, horloge, { ...SEULEMENT, aBlanc: true })
    expect(r.entrees).toEqual([
      { etape: 'tjm_parametrage', id: 'parametrage', action: 'modifie', detail: 'tjm_global' },
      { etape: 'tjm_parametrage', id: 'parametrage', action: 'a_saisir', detail: 'tjm_externe' },
      { etape: 'tjm_parametrage', id: 'parametrage', action: 'modifie', detail: 'tjm_portefeuille:digital' },
      { etape: 'tjm_parametrage', id: 'parametrage', action: 'a_saisir', detail: 'tjm_portefeuille:inconnu portefeuille_inconnu' },
      { etape: 'tjm_parametrage', id: 'EXE-2028', action: 'a_saisir', detail: 'tjm_fige_ecart' },
      { etape: 'tjm_parametrage', id: 'EXE-2027', action: 'modifie', detail: 'tjm_herite' },
      { etape: 'tjm_parametrage', id: 'EXE-2026', action: 'a_saisir', detail: 'tjm_fige_ecart' },
      { etape: 'tjm_parametrage', id: 'EXE-2025', action: 'modifie', detail: 'tjm_fige' },
    ])
    expect(r.fichierJournal).toBeNull()
    expect(await readFile(join(racine, 'parametrage', 'portefeuilles.yaml'), 'utf8')).toBe(avant)
    expect((await readFile(join(racine, 'exercices', 'EXE-2028.md'), 'utf8'))).toContain('tj_interne: 650')
  })

  it('convertit : global, surcharge de portefeuille, exercices (hérite, figé, clos), TJM externe vide, aucune équipe créée', async () => {
    const racine = await racineAvec(SCENARIO)
    const blanc = await migrer(racine, horloge, { ...SEULEMENT, aBlanc: true })
    const r = await migrer(racine, horloge, SEULEMENT)
    expect(r.entrees).toEqual(blanc.entrees)
    expect(r.resume).toMatchObject({ modifie: 4, a_saisir: 4, erreur: 0 })
    const texteParam = await readFile(join(racine, 'parametrage', 'portefeuilles.yaml'), 'utf8')
    expect(texteParam).toContain('# Commentaire gardé')
    const param = (await new ParametragePortefeuillesFichiers(racine).lire()).parametrage
    expect(param.tjm).toEqual({ interne: 650, externe: null })
    expect(param.portefeuilles.map((p) => [p.code, p.tjmInterne, p.tjmExterne])).toEqual([['digital', 700, null], ['socle_technique', null, null], ['data', null, null]])
    expect(param.equipes).toEqual([])

    const hereditaire = await lireExercice(racine, 'EXE-2027')
    expect(hereditaire.texte).not.toMatch(/tj_interne|\btj:|tjm_fige/)
    expect(hereditaire.exercice.tjmFige).toBeNull()
    const reference = await lireExercice(racine, 'EXE-2028')
    expect(reference.texte).not.toMatch(/tj_interne|\btj:/)
    expect(reference.exercice.tjmFige).toMatchObject({ raison: 'conversion', global: { interne: 650 }, portefeuilles: { digital: { interne: 700 }, inconnu: { interne: 500 } } })
    const ecart = await lireExercice(racine, 'EXE-2026')
    expect(ecart.texte).not.toMatch(/tj_interne|\btj:/)
    expect(ecart.exercice.tjmFige).toMatchObject({ raison: 'conversion', global: { interne: 600, externe: null }, portefeuilles: {}, equipes: {} })
    const clos = await lireExercice(racine, 'EXE-2025')
    expect(clos.exercice.tjmFige).toMatchObject({ raison: 'conversion', global: { interne: 600 }, portefeuilles: { digital: { interne: 620, externe: null } } })
  })

  it('aucun chiffre ne change : chaque portefeuille de chaque exercice se résout au même TJ interne qu\'avant', async () => {
    const racine = await racineAvec(SCENARIO)
    await migrer(racine, horloge, SEULEMENT)
    const niveaux = tjmDesNiveaux((await new ParametragePortefeuillesFichiers(racine).lire()).parametrage)
    const avant: Record<string, Record<string, number>> = {
      'EXE-2028': { digital: 700, socle_technique: 650, data: 650, inconnu: 500 },
      'EXE-2027': { digital: 700, socle_technique: 650, data: 650 },
      'EXE-2026': { digital: 600, socle_technique: 600, data: 600 },
      'EXE-2025': { digital: 620, socle_technique: 600, data: 600 },
    }
    for (const [id, valeurs] of Object.entries(avant)) {
      const { exercice: e } = await lireExercice(racine, id)
      const courant = tjmDeLExercice(e, niveaux)
      for (const [code, valeur] of Object.entries(valeurs)) expect(tjmInterne(courant, { portefeuille: code }).valeur, `${id} ${code}`).toBe(valeur)
    }
  })

  it('une initiative sans portefeuille dont l\'équipe est rattachée à un portefeuille surchargé changerait de TJ (Q2) : l\'exercice ouvert est figé', async () => {
    const parametrage = `${PARAMETRAGE}equipes:\n  - { code: eq_digital, libelle: Équipe Digital, portefeuille: digital, personnes: 3 }\n`
    const exercices = { 'EXE-2028': exercice(2028, 'ouvert', 650, ligne('digital', 700)) }
    // Sans initiative : l'exercice hérite (même valeurs résolues par portefeuille).
    const sans = await racineAvec(exercices, parametrage)
    expect((await migrer(sans, horloge, SEULEMENT)).entrees).toContainEqual({ etape: 'tjm_parametrage', id: 'EXE-2028', action: 'modifie', detail: 'tjm_herite' })
    // Avec l'initiative : 650 (global) avant, 700 (portefeuille de l'équipe) après : figé, journal a_saisir.
    const racine = await racineAvec(exercices, parametrage)
    await mkdir(join(racine, 'initiatives'), { recursive: true })
    await writeFile(join(racine, 'initiatives', 'INI-001.md'), '---\nid: INI-001\ntype: initiative\nportefeuille: null\nequipe: eq_digital\n---\nCorps\n')
    const r = await migrer(racine, horloge, SEULEMENT)
    expect(r.entrees).toContainEqual({ etape: 'tjm_parametrage', id: 'EXE-2028', action: 'a_saisir', detail: 'tjm_fige_ecart' })
    const fige = (await lireExercice(racine, 'EXE-2028')).exercice
    expect(fige.tjmFige).toMatchObject({ raison: 'conversion', global: { interne: 650 } })
    const niveaux = tjmDeLExercice(fige, tjmDesNiveaux((await new ParametragePortefeuillesFichiers(racine).lire()).parametrage))
    expect(tjmInterne(niveaux, { portefeuille: null, equipe: 'eq_digital' }).valeur).toBe(650)
  })

  it('idempotente : un second passage ne trouve rien à convertir et ne change aucun fichier', async () => {
    const racine = await racineAvec(SCENARIO)
    await migrer(racine, horloge, SEULEMENT)
    const fichiers = ['EXE-2028', 'EXE-2027', 'EXE-2026', 'EXE-2025']
    const apres = await Promise.all(fichiers.map((f) => readFile(join(racine, 'exercices', `${f}.md`), 'utf8')))
    const param = await readFile(join(racine, 'parametrage', 'portefeuilles.yaml'), 'utf8')
    const second = await migrer(racine, horloge, SEULEMENT)
    expect(second.entrees).toEqual(fichiers.map((id) => ({ etape: 'tjm_parametrage', id, action: 'ignore', detail: 'deja_migre' })))
    expect(await Promise.all(fichiers.map((f) => readFile(join(racine, 'exercices', `${f}.md`), 'utf8')))).toEqual(apres)
    expect(await readFile(join(racine, 'parametrage', 'portefeuilles.yaml'), 'utf8')).toBe(param)
  })

  it('sans exercice ouvert : le global vient de l\'exercice clos le plus récent', async () => {
    const racine = await racineAvec({ 'EXE-2026': exercice(2026, 'clos', 640, ligne('digital', null)), 'EXE-2025': exercice(2025, 'clos', 600, ligne('digital', null)) })
    await migrer(racine, horloge, SEULEMENT)
    expect((await new ParametragePortefeuillesFichiers(racine).lire()).parametrage.tjm).toEqual({ interne: 640, externe: null })
    expect((await lireExercice(racine, 'EXE-2025')).exercice.tjmFige).toMatchObject({ raison: 'conversion', global: { interne: 600 } })
  })

  it('un Paramétrage déjà converti (clé tjm) garde son global et ses surcharges ; l\'ouvert qui diffère est figé', async () => {
    const racine = await racineAvec({ 'EXE-2027': exercice(2027, 'ouvert', 650, ligne('digital', null)) }, `${PARAMETRAGE}tjm: { interne: 600, externe: 780 }\n`)
    const r = await migrer(racine, horloge, SEULEMENT)
    expect(r.entrees).toEqual([{ etape: 'tjm_parametrage', id: 'EXE-2027', action: 'a_saisir', detail: 'tjm_fige_ecart' }])
    expect((await new ParametragePortefeuillesFichiers(racine).lire()).parametrage.tjm).toEqual({ interne: 600, externe: 780 })
    expect((await lireExercice(racine, 'EXE-2027')).exercice.tjmFige).toMatchObject({ global: { interne: 650 }, raison: 'conversion' })
  })

  it('sans fichier de Paramétrage : il est créé avec le global', async () => {
    const racine = await racineAvec({ 'EXE-2027': exercice(2027, 'ouvert', 720, ligne('digital', null)) }, null)
    const r = await migrer(racine, horloge, SEULEMENT)
    expect(r.entrees.map((e) => e.detail)).toEqual(['tjm_global', 'tjm_externe', 'tjm_herite'])
    expect((await new ParametragePortefeuillesFichiers(racine).lire()).parametrage.tjm).toEqual({ interne: 720, externe: null })
  })

  it('Paramétrage illisible : rien n\'est touché (parametrage_invalide)', async () => {
    const racine = await racineAvec(SCENARIO, 'portefeuilles: [\n')
    const avant = await readFile(join(racine, 'exercices', 'EXE-2028.md'), 'utf8')
    const r = await migrer(racine, horloge, SEULEMENT)
    expect(r.entrees.every((e) => e.action === 'erreur' && e.detail === 'parametrage_invalide')).toBe(true)
    expect(r.entrees).toHaveLength(4)
    expect(await readFile(join(racine, 'exercices', 'EXE-2028.md'), 'utf8')).toBe(avant)
    expect(await readFile(join(racine, 'parametrage', 'portefeuilles.yaml'), 'utf8')).toBe('portefeuilles: [\n')
  })

  it('aucun exercice : rien n\'est écrit (700 par défaut) ; signalé seulement quand un Paramétrage existe', async () => {
    const avecFichier = await racineAvec({})
    expect((await migrer(avecFichier, horloge, SEULEMENT)).entrees).toEqual([{ etape: 'tjm_parametrage', id: 'parametrage', action: 'ignore', detail: 'tjm_defaut' }])
    const sansFichier = await racineAvec({}, null)
    expect((await migrer(sansFichier, horloge, SEULEMENT)).entrees).toEqual([])
    expect(await readFile(join(avecFichier, 'parametrage', 'portefeuilles.yaml'), 'utf8')).toBe(PARAMETRAGE)
  })

  it('après une autre étape qui réécrit l\'exercice (photo « conversion » déjà posée par la lecture tolérante), la conversion aboutit quand même', async () => {
    const racine = await racineAvec({ 'EXE-2027': exercice(2027, 'ouvert', 650, ligne('digital', 700)), 'EXE-2026': exercice(2026, 'clos', 600, ligne('digital', null)) })
    // Réécriture par le dépôt (comme le ferait `capacite_equipes`) : les anciennes clés disparaissent, la photo les remplace.
    for (const id of ['EXE-2027', 'EXE-2026']) {
      const { DepotFichiers } = await import('../src/index.ts')
      const { exercice: e } = await lireExercice(racine, id)
      expect((await new DepotFichiers(racine, horloge).ecrire(e, 'test')).ok).toBe(true)
      expect(await readFile(join(racine, 'exercices', `${id}.md`), 'utf8')).not.toMatch(/tj_interne/)
    }
    const r = await migrer(racine, horloge, SEULEMENT)
    expect(r.entrees.map((e) => e.detail)).toEqual(['tjm_global', 'tjm_externe', 'tjm_portefeuille:digital', 'tjm_herite', 'deja_migre'])
    const param = (await new ParametragePortefeuillesFichiers(racine).lire()).parametrage
    expect(param.tjm.interne).toBe(650)
    expect(param.portefeuilles[0]?.tjmInterne).toBe(700)
    expect((await lireExercice(racine, 'EXE-2027')).exercice.tjmFige).toBeNull()
    expect((await lireExercice(racine, 'EXE-2026')).exercice.tjmFige).toMatchObject({ raison: 'conversion', global: { interne: 600 } })
  })
})

