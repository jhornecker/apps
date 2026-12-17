import { mkdtemp, mkdir, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'
import { HorlogeFixe } from '@cadre/application'
import { ETAPES_MIGRATION, migrer } from '../src/index.ts'
import { analyser } from '../src/format.ts'

// UX-E39 : la rallonge (UX-E36) devient une demande budgétaire. Données fictives.
const nettoyages: Array<() => Promise<void>> = []
afterEach(async () => {
  await Promise.all(nettoyages.splice(0).map((f) => f()))
})
const racineTemp = async (): Promise<string> => {
  const racine = await mkdtemp(join(tmpdir(), 'cadre-demandes-'))
  nettoyages.push(() => rm(racine, { recursive: true, force: true }))
  return racine
}
const RALLONGE = (statut: string, retenue: string) => `---
id: DEC-051
type: decision
type_decision: arbitrage
statut: ${statut}
titre: Rallonge de 45000 € pour INI-006
decideur: null
type_instance: comite_investissement
portefeuille: finance
liens:
  - type: decide_pour
    cible: INI-006
    bloquant: false
    requis_avant: null
rallonge:
  initiative: INI-006
  montant: 45000
  capex: 30000
  opex: 15000
  justification: Lot 2 plus lourd
  budget: 100000
  atterrissage: 145000
  ecart: 45000
  demande_le: 2026-12-10
  demande_par: a.durand
options:
  - id: O1
    titre: Accorder la rallonge de 45000 €
    effet:
      code: rallonge
      initiative: INI-006
      montant: 45000
      capex: 30000
    origine: calcul
  - id: O2
    titre: Refuser
    effet:
      code: libre
    origine: calcul
compteur_options: 2
option_retenue: ${retenue}
tags: []
cree_le: 2026-12-10
cree_par: a.durand
modifie_le: 2026-12-10
modifie_par: a.durand
---
Corps
`
const EXERCICE = (statut: string) => `---
id: EXE-2027
type: exercice
statut: ${statut}
titre: Exercice 2027
annee: 2027
tags: []
cree_le: 2026-11-01
cree_par: a.durand
modifie_le: 2026-11-01
modifie_par: a.durand
---
`
const SEULEMENT = { etapes: ETAPES_MIGRATION.filter((e) => e.code === 'demandes_budgetaires') }
const preparer = async (statut: string, retenue: string, exercice: string | null) => {
  const racine = await racineTemp()
  await mkdir(join(racine, 'decisions'), { recursive: true })
  await mkdir(join(racine, 'exercices'), { recursive: true })
  await writeFile(join(racine, 'decisions', 'DEC-051.md'), RALLONGE(statut, retenue))
  if (exercice !== null) await writeFile(join(racine, 'exercices', 'EXE-2027.md'), EXERCICE(exercice))
  return racine
}

describe('lecture tolérante d’une ancienne rallonge', () => {
  it('se lit au modèle courant : bloc demande, effet accorder, accordé = montant de l’option retenue', async () => {
    const racine = await preparer('acceptee', 'O1', null)
    const lu = analyser(await readFile(join(racine, 'decisions', 'DEC-051.md'), 'utf8'))
    if (!lu.ok || lu.valeur.type !== 'decision') throw new Error('attendu')
    expect(lu.valeur.demandeBudgetaire).toMatchObject({ motif: 'rallonge', sens: 'hausse', exercice: null, montant: 45_000, accorde: { montant: 45_000, capex: 30_000, opex: 15_000 }, situation: { budget: 100_000, atterrissage: 145_000, ecart: 45_000 } })
    expect(lu.valeur.options.map((o) => o.effet?.code)).toEqual(['accorder', 'libre'])
  })
  it('refusée : rien d’accordé', async () => {
    const racine = await preparer('acceptee', 'O2', null)
    const lu = analyser(await readFile(join(racine, 'decisions', 'DEC-051.md'), 'utf8'))
    if (!lu.ok || lu.valeur.type !== 'decision') throw new Error('attendu')
    expect(lu.valeur.demandeBudgetaire?.accorde).toBeNull()
  })
})

describe('migration : étape demandes_budgetaires', () => {
  it('à blanc : journalise sans rien écrire', async () => {
    const racine = await preparer('soumise', 'null', 'ouvert')
    const avant = await readFile(join(racine, 'decisions', 'DEC-051.md'), 'utf8')
    const r = await migrer(racine, new HorlogeFixe('2026-12-17T10:00:00.000Z'), { ...SEULEMENT, aBlanc: true })
    expect(r.entrees.map((e) => `${e.id}:${e.action}:${e.detail}`)).toEqual(['DEC-051:modifie:rallonge_vers_demande:EXE-2027'])
    expect(await readFile(join(racine, 'decisions', 'DEC-051.md'), 'utf8')).toBe(avant)
  })
  it('pose l’exercice ouvert, retire la clé rallonge, reste idempotente', async () => {
    const racine = await preparer('soumise', 'null', 'ouvert')
    await migrer(racine, new HorlogeFixe('2026-12-17T10:00:00.000Z'), SEULEMENT)
    const texte = await readFile(join(racine, 'decisions', 'DEC-051.md'), 'utf8')
    expect(texte).not.toMatch(/^rallonge:/m)
    expect(texte).not.toContain('code: rallonge')
    const lu = analyser(texte)
    if (!lu.ok || lu.valeur.type !== 'decision') throw new Error('attendu')
    expect(lu.valeur.demandeBudgetaire).toMatchObject({ motif: 'rallonge', exercice: 'EXE-2027', accorde: null })
    const seconde = await migrer(racine, new HorlogeFixe('2026-12-17T10:05:00.000Z'), SEULEMENT)
    expect(seconde.entrees).toEqual([])
  })
  it('sans exercice ouvert : « à saisir », jamais deviné', async () => {
    const racine = await preparer('soumise', 'null', 'clos')
    const r = await migrer(racine, new HorlogeFixe('2026-12-17T10:00:00.000Z'), SEULEMENT)
    expect(r.entrees.map((e) => `${e.id}:${e.action}:${e.detail}`)).toEqual(['DEC-051:modifie:rallonge_vers_demande:sans_exercice', 'DEC-051:a_saisir:exercice'])
  })
})
