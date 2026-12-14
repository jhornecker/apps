import { mkdtemp, mkdir, readFile, rm, readdir, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'
import { HorlogeFixe } from '@cadre/application'
import { analyser } from '../src/format.ts'
import { ETAPES_MIGRATION, migrer } from '../src/index.ts'

const nettoyages: Array<() => Promise<void>> = []
afterEach(async () => {
  await Promise.all(nettoyages.splice(0).map((f) => f()))
})
const horloge = () => new HorlogeFixe('2026-11-30T10:00:00.000Z')
const SEULEMENT = { etapes: ETAPES_MIGRATION.filter((e) => e.code === 'calendrier_initiative') }

const entete = (id: string, extra: string): string => `---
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
portefeuille: digital
origine: metier
lots: []
compteur_lots: 0
${extra}---
Corps de ${id}
`

const referentiel = async (fichiers: Record<string, string>): Promise<string> => {
  const racine = await mkdtemp(join(tmpdir(), 'cadre-migration-cal-'))
  nettoyages.push(() => rm(racine, { recursive: true, force: true }))
  await mkdir(join(racine, 'initiatives'), { recursive: true })
  for (const [nom, contenu] of Object.entries(fichiers)) await writeFile(join(racine, 'initiatives', nom), contenu)
  return racine
}
const lire = (racine: string, id: string): Promise<string> => readFile(join(racine, 'initiatives', `${id}.md`), 'utf8')
const objet = async (racine: string, id: string) => {
  const lu = analyser(await lire(racine, id))
  if (!lu.ok || lu.valeur.type !== 'initiative') throw new Error('initiative illisible')
  return lu.valeur
}
const journal = (r: Awaited<ReturnType<typeof migrer>>, id: string) => r.entrees.filter((e) => e.id === id).map((e) => `${e.action}:${e.detail}`)

describe('migration : étape calendrier_initiative (UX-E20, LLD § 3)', () => {
  it('échéance et début connus, durée nulle : la durée devient le nombre de trimestres du début à l’échéance', async () => {
    const racine = await referentiel({ 'INI-001.md': entete('INI-001', 'echeance: 2027-T4\ndate_souhaitee: 2027-T2\n') })
    const r = await migrer(racine, horloge(), SEULEMENT)
    expect(journal(r, 'INI-001')).toEqual(['modifie:echeance_vers_duree:3'])
    const i = await objet(racine, 'INI-001')
    expect(i).toMatchObject({ dateSouhaitee: '2027-T2', dureeTrimestres: 3 })
    expect(await lire(racine, 'INI-001')).not.toMatch(/^echeance:/m)
  })
  it('une échéance donnée par une date : son trimestre sert (démarrage prioritaire sur la date souhaitée)', async () => {
    const racine = await referentiel({ 'INI-001.md': entete('INI-001', 'echeance: 2027-09-30\ndemarrage: 2027-T1\n') })
    await migrer(racine, horloge(), SEULEMENT)
    expect(await objet(racine, 'INI-001')).toMatchObject({ demarrage: '2027-T1', dureeTrimestres: 3 })
  })
  it('échéance avant le début, ou durée de plus de 40 trimestres : « à saisir », rien d’inventé', async () => {
    const racine = await referentiel({ 'INI-001.md': entete('INI-001', 'echeance: 2026-T1\ndate_souhaitee: 2027-T2\n'), 'INI-002.md': entete('INI-002', 'echeance: 2040-T1\ndate_souhaitee: 2027-T2\n') })
    const r = await migrer(racine, horloge(), SEULEMENT)
    expect(journal(r, 'INI-001')).toEqual(['a_saisir:calendrier'])
    expect(journal(r, 'INI-002')).toEqual(['a_saisir:calendrier'])
    expect((await objet(racine, 'INI-001')).dureeTrimestres).toBeNull()
  })
  it('échéance sans début ni durée : le trimestre devient la date souhaitée, durée 1, à saisir', async () => {
    const racine = await referentiel({ 'INI-001.md': entete('INI-001', 'echeance: 2027-T3\n'), 'INI-002.md': entete('INI-002', 'echeance: 2027\n') })
    const r = await migrer(racine, horloge(), SEULEMENT)
    expect(journal(r, 'INI-001')).toEqual(['a_saisir:calendrier'])
    expect(await objet(racine, 'INI-001')).toMatchObject({ dateSouhaitee: '2027-T3', dureeTrimestres: 1 })
    expect(journal(r, 'INI-002')).toEqual(['a_saisir:calendrier'])
    expect(await objet(racine, 'INI-002')).toMatchObject({ dateSouhaitee: null, dureeTrimestres: null })
  })
  it('échéance et durée sans début : le début se retrouve (fin − durée + 1)', async () => {
    const racine = await referentiel({ 'INI-001.md': entete('INI-001', 'echeance: 2027-T4\nduree_trimestres: 3\n') })
    const r = await migrer(racine, horloge(), SEULEMENT)
    expect(journal(r, 'INI-001')).toEqual(['modifie:echeance_vers_debut'])
    expect(await objet(racine, 'INI-001')).toMatchObject({ dateSouhaitee: '2027-T2', dureeTrimestres: 3 })
  })
  it('échéance avec début et durée : retirée ; ignorée avec un avertissement si elle diffère de la fin calculée', async () => {
    const racine = await referentiel({
      'INI-001.md': entete('INI-001', 'echeance: 2027-T3\ndate_souhaitee: 2027-T2\nduree_trimestres: 2\n'),
      'INI-002.md': entete('INI-002', 'echeance: 2028-T1\ndate_souhaitee: 2027-T2\nduree_trimestres: 2\n'),
    })
    const r = await migrer(racine, horloge(), SEULEMENT)
    expect(journal(r, 'INI-001')).toEqual(['modifie:echeance_retiree'])
    expect(journal(r, 'INI-002')).toEqual(['ignore:echeance_redondante'])
    expect(await objet(racine, 'INI-002')).toMatchObject({ dateSouhaitee: '2027-T2', dureeTrimestres: 2 })
  })
  it('coût de valeur sans sous-enveloppe : sous-enveloppe par défaut (capex, interne) et run', async () => {
    const racine = await referentiel({ 'INI-001.md': entete('INI-001', 'valeur:\n  cout:\n    build: 687000\n    run_annuel: 90000\n    devise: EUR\n  nature: []\n  valeur_attendue: null\n  horizon_mois: null\n') })
    const r = await migrer(racine, horloge(), SEULEMENT)
    expect(journal(r, 'INI-001')).toEqual(['modifie:cout_vers_sous_enveloppe', 'modifie:cout_vers_run'])
    const i = await objet(racine, 'INI-001')
    expect(i.sousEnveloppes).toEqual([{ libelle: null, montant: 687000, nature: 'capex', source: 'interne' }])
    expect(i.run).toEqual({ annuel: 90000, debut: 'livraison', nature: 'autre' })
    expect(i.valeur.cout).toBeNull()
    expect(await lire(racine, 'INI-001')).not.toContain('cout')
  })
  it('coût de valeur et sous-enveloppes : le budget fait foi ; écart signalé seulement s’il y en a un', async () => {
    const budget = 'sous_enveloppes:\n  - libelle: null\n    montant: 500000\n    nature: capex\n    source: interne\nrun:\n  annuel: 80000\n  debut: livraison\n  nature: autre\n'
    const cout = (build: number, run: number) => `valeur:\n  cout:\n    build: ${String(build)}\n    run_annuel: ${String(run)}\n    devise: EUR\n  nature: []\n  valeur_attendue: null\n  horizon_mois: null\n`
    const racine = await referentiel({ 'INI-001.md': entete('INI-001', budget + cout(500000, 80000)), 'INI-002.md': entete('INI-002', budget + cout(420000, 80000)) })
    const r = await migrer(racine, horloge(), SEULEMENT)
    expect(journal(r, 'INI-001')).toEqual(['modifie:cout_retire'])
    expect(journal(r, 'INI-002')).toEqual(['ignore:cout_valeur_different'])
    expect((await objet(racine, 'INI-002')).sousEnveloppes[0]?.montant).toBe(500000)
  })
  it('devise autre que l’euro : montants gardés tels quels, à saisir', async () => {
    const racine = await referentiel({ 'INI-001.md': entete('INI-001', 'valeur:\n  cout:\n    build: 1000\n    run_annuel: 0\n    devise: USD\n  nature: []\n  valeur_attendue: null\n  horizon_mois: null\n') })
    const r = await migrer(racine, horloge(), SEULEMENT)
    expect(journal(r, 'INI-001')).toEqual(['modifie:cout_vers_sous_enveloppe', 'a_saisir:devise'])
    expect((await objet(racine, 'INI-001')).sousEnveloppes[0]?.montant).toBe(1000)
  })
  it('taille, charge et accompagnement de l’initiative sont retirés ; ceux des lots restent', async () => {
    const lot = 'lots:\n  - id: INI-001-L1\n    titre: Socle\n    statut: a_planifier\n    livrables: null\n    duree_trimestres: 2\n    liens: []\n    taille: M\n    charge_jh: 100\n'
    const racine = await referentiel({ 'INI-001.md': entete('INI-001', 'taille: L\ncharge_jh: 300\naccompagnement_pct: 20\nconfiance: haute\n').replace('lots: []\n', lot) })
    const r = await migrer(racine, horloge(), SEULEMENT)
    expect(journal(r, 'INI-001')).toEqual(['ignore:champ_calcule:taille,chargeJh,accompagnementPct'])
    const texte = await lire(racine, 'INI-001')
    expect(texte).not.toMatch(/^taille:|^charge_jh:|^accompagnement_pct:/m)
    expect(texte).toContain('confiance: haute')
    expect((await objet(racine, 'INI-001')).lots[0]).toMatchObject({ taille: 'M', chargeJh: 100 })
  })
  it('idempotente : un second passage ne touche à rien et tout est ignoré', async () => {
    const racine = await referentiel({ 'INI-001.md': entete('INI-001', 'echeance: 2027-T4\ndate_souhaitee: 2027-T2\n') })
    await migrer(racine, horloge(), SEULEMENT)
    const apres = await lire(racine, 'INI-001')
    const historique = await readdir(join(racine, '_historique')).catch(() => [])
    const r = await migrer(racine, horloge(), SEULEMENT)
    expect(journal(r, 'INI-001')).toEqual(['ignore:deja_migree'])
    expect(await lire(racine, 'INI-001')).toBe(apres)
    expect(await readdir(join(racine, '_historique')).catch(() => [])).toEqual(historique)
  })
  it('à blanc : même journal, aucun fichier écrit', async () => {
    const racine = await referentiel({ 'INI-001.md': entete('INI-001', 'echeance: 2027-T4\ndate_souhaitee: 2027-T2\n') })
    const avant = await lire(racine, 'INI-001')
    const r = await migrer(racine, horloge(), { ...SEULEMENT, aBlanc: true })
    expect(journal(r, 'INI-001')).toEqual(['modifie:echeance_vers_duree:3'])
    expect(await lire(racine, 'INI-001')).toBe(avant)
    expect(r.fichierJournal).toBeNull()
  })
  it('un fichier illisible est signalé et laissé intact', async () => {
    const racine = await referentiel({ 'INI-001.md': 'pas d’en-tête', 'INI-003.md': '---\nid: INI-003\ntype: initiative\nstatut: invalide\necheance: 2027-T1\n---\n', 'INI-002.md': entete('INI-002', 'echeance: 2027-T4\ndate_souhaitee: 2027-T2\n') })
    const r = await migrer(racine, horloge(), SEULEMENT)
    expect(journal(r, 'INI-001')).toEqual(['erreur:en_tete_illisible'])
    expect(journal(r, 'INI-003')).toEqual(['erreur:schema_invalide'])
    expect(await lire(racine, 'INI-001')).toBe('pas d’en-tête')
    expect(journal(r, 'INI-002')).toEqual(['modifie:echeance_vers_duree:3'])
  })
  it('la chaîne complète lit et migre un fichier d’avant sans rien perdre (l’étape calendrier passe en premier)', async () => {
    const racine = await referentiel({ 'INI-001.md': entete('INI-001', 'echeance: 2027-T4\ndate_souhaitee: 2027-T2\n') })
    const r = await migrer(racine, horloge())
    expect(r.entrees.find((e) => e.id === 'INI-001' && e.etape === 'calendrier_initiative')).toMatchObject({ action: 'modifie', detail: 'echeance_vers_duree:3' })
    expect(await objet(racine, 'INI-001')).toMatchObject({ dateSouhaitee: '2027-T2', dureeTrimestres: 3 })
  })
})
