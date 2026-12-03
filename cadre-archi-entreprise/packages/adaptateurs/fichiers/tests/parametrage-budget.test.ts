import { mkdtemp, mkdir, readdir, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'
import { ParametresBudget } from '@cadre/domaine'
import { ParametragePortefeuillesFichiers } from '../src/index.ts'

const nettoyages: Array<() => Promise<void>> = []
afterEach(async () => {
  await Promise.all(nettoyages.splice(0).map((f) => f()))
})

const VALIDE = `origines: [metier, technique]
portefeuilles:
  - code: digital
    libelle: Digital
    plafond_p1: 5
`

const racine = async (contenu: string): Promise<string> => {
  const r = await mkdtemp(join(tmpdir(), 'cadre-budget-'))
  nettoyages.push(() => rm(r, { recursive: true, force: true }))
  await mkdir(join(r, 'parametrage'), { recursive: true })
  await writeFile(join(r, 'parametrage', 'portefeuilles.yaml'), contenu)
  return r
}

const BUDGET = ParametresBudget.parse({ debutExerciceMois: 4, enveloppesGlobales: [{ exercice: 2027, capex: 5_000_000, revex: 800_000 }], seuilStafferTrimestres: 4, coefficientProjet: 2 })
const ENV = [{ code: 'digital', coutJourSquad: 650, enveloppes: [{ exercice: 2027, capex: 2_000_000, opex: null }] }]

describe('ParametragePortefeuillesFichiers : budget (UX-E03)', () => {
  it('réécrit la partie budget, omet les champs vides, garde le reste et historise l\'ancienne version', async () => {
    const r = await racine(`# commentaire\n${VALIDE}`)
    const p = new ParametragePortefeuillesFichiers(r)
    expect(await p.definirBudget({ budget: BUDGET, portefeuilles: ENV }, 'a.durand', '2026-12-03T10:00:00.000Z')).toBe(true)
    const texte = await readFile(join(r, 'parametrage', 'portefeuilles.yaml'), 'utf8')
    expect(texte).toContain('# commentaire')
    expect(texte).toContain('debut_exercice_mois: 4')
    expect(texte).not.toContain('opex')
    expect(texte).not.toContain('null')
    const etat = await p.lire()
    expect(etat).toMatchObject({
      erreur: null,
      parametrage: {
        budget: { debutExerciceMois: 4, coutJourSquad: 700, coefficientProjet: 2, seuilStafferTrimestres: 4, enveloppesGlobales: [{ exercice: 2027, capex: 5_000_000, opex: null, revex: 800_000 }] },
        portefeuilles: [{ code: 'digital', coutJourSquad: 650, plafondP1: 5, enveloppes: [{ exercice: 2027, capex: 2_000_000, opex: null }] }],
      },
    })
    const historique = await readdir(join(r, '_historique', 'PARAMETRAGE-PORTEFEUILLES'))
    expect(historique).toEqual(['2026-12-03T10-00-00-000Z-a.durand.yaml'])
    expect(await readFile(join(r, '_historique', 'PARAMETRAGE-PORTEFEUILLES', historique[0] ?? ''), 'utf8')).toBe(`# commentaire\n${VALIDE}`)
  })

  it('retire la clé budget et les champs du portefeuille au retour au défaut ; un portefeuille inconnu n\'écrit rien', async () => {
    const r = await racine(VALIDE)
    const p = new ParametragePortefeuillesFichiers(r)
    await p.definirBudget({ budget: BUDGET, portefeuilles: ENV }, 'u', '2026-12-03T10:00:00.000Z')
    expect(await p.definirBudget({ budget: ParametresBudget.parse({}), portefeuilles: [{ code: 'digital', coutJourSquad: null, enveloppes: [] }] }, 'u', '2026-12-03T11:00:00.000Z')).toBe(true)
    const texte = await readFile(join(r, 'parametrage', 'portefeuilles.yaml'), 'utf8')
    expect(texte).not.toMatch(/budget|cout_jour_squad|coefficient_projet|enveloppes/)
    expect(await p.definirBudget({ budget: BUDGET, portefeuilles: [{ code: 'zzz', coutJourSquad: 1, enveloppes: [] }] }, 'u', '2026-12-03T12:00:00.000Z')).toBe(false)
    expect(await readFile(join(r, 'parametrage', 'portefeuilles.yaml'), 'utf8')).toBe(texte)
  })

  it("lit l'ancienne clé cout_jh et la remplace à la réécriture", async () => {
    const r = await racine(`${VALIDE}budget:\n  cout_jh: 320\n`)
    const p = new ParametragePortefeuillesFichiers(r)
    expect((await p.lire()).parametrage.budget.coutJourSquad).toBe(320)
    await p.definirBudget({ budget: ParametresBudget.parse({ coutJourSquad: 320 }), portefeuilles: [] }, 'u', '2026-12-03T10:00:00.000Z')
    const texte = await readFile(join(r, 'parametrage', 'portefeuilles.yaml'), 'utf8')
    expect(texte).toContain('cout_jour_squad: 320')
    expect(texte).not.toContain('cout_jh')
  })

  it('un fichier invalide n\'est jamais écrasé', async () => {
    const r = await racine('portefeuilles: [oups')
    await expect(new ParametragePortefeuillesFichiers(r).definirBudget({ budget: BUDGET, portefeuilles: [] }, 'u', '2026-12-03T10:00:00.000Z')).rejects.toThrow()
    expect(await readFile(join(r, 'parametrage', 'portefeuilles.yaml'), 'utf8')).toBe('portefeuilles: [oups')
  })
})
