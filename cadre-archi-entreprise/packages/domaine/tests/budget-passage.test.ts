import { describe, expect, it } from 'vitest'
import {
  alertesPassage, contexteMontants, etalementFige, etatPassage, Exercice, exerciceSuivant, exerciceSuivantACreer, horsExercice, montantsInitiative, Objet, parametresRecopies,
  passageExercice, reliquatsEngages, runExistantSuivant, trimestreDe, type Initiative, type LigneHorizon,
} from '../src/index.ts'
import { calcul, exercice2027, initiatives2027, sansTjm, lignesCampagne, lignesHorizon } from './fixtures/campagne-2027.ts'

// RG-PAS-01 à 09 (UX-E04-F10) sur la fixture de la démonstration, en K€ (valeurs du LLD § 4).
const e = exercice2027()
const etaler = (inis: readonly Initiative[], id = 'INI-009', build = 584_000, statut: 'engagee' | 'qualifiee' = 'engagee'): Initiative[] =>
  inis.map((i) => (i.id === id ? { ...i, statutBudget: statut, etalement: { exercice: 'EXE-2027' as never, build } } : i))
const ouvrir = (inis: readonly Initiative[], suivant = false) => {
  const lignes = lignesHorizon(e, inis)
  const passage = passageExercice(e, null, lignes, false)
  // N+1 hérite des TJM du Paramétrage (UX-E34) : les mêmes que N, donc aucun chiffre ne change.
  const n1 = calcul(Exercice.parse({ titre: 'Budget 2028', creeLe: '2027-12-01', creePar: 'a.durand', tags: [], modifieLe: '2027-12-01', modifiePar: 'a.durand', ...exerciceSuivantACreer(e, passage) }), e.tjm)
  const vue = (i: Initiative) => {
    const ctx = contexteMontants(n1, i.portefeuille, i.equipe)
    return { m: montantsInitiative(i, ctx), ctx }
  }
  return { lignes, passage, n1, vue, suivant }
}

describe('RG-PAS-01 et 02 : exercice suivant et paramètres recopiés', () => {
  it('EXE-2028, même début de mois', () => {
    expect(exerciceSuivant(e)).toEqual({ id: 'EXE-2028', annee: 2028, debutMois: 1 })
    expect(exerciceSuivant({ annee: 2027, debutMois: 7 }).debutMois).toBe(7)
  })
  it('les paramètres sont recopiés, les enveloppes sont vides', () => {
    const { n1 } = ouvrir(initiatives2027())
    expect(n1.enveloppe).toBeNull()
    expect(n1.portefeuilles.map((p) => p.enveloppe)).toEqual([null, null, null, null])
    expect(n1.portefeuilles.map((p) => p.portefeuille)).toEqual(e.portefeuilles.map((p) => p.portefeuille))
    expect(n1.fraisStructure).toBe(1_500_000)
    // Plus de TJ recopié : N+1 naît sans photo et hérite du Paramétrage.
    expect(n1.tjmFige).toBeNull()
    expect(Object.keys(parametresRecopies(e))).not.toContain('tjInterne')
    expect(n1.transverses).toEqual(e.transverses)
    expect(parametresRecopies(e).portefeuilles).toHaveLength(4)
  })
  it('état : à ouvrir, déjà ouvert (suivant avec reprise et N clos), suivant créé à la main', () => {
    const { n1 } = ouvrir(initiatives2027())
    expect(etatPassage(e, null)).toBe('a_ouvrir')
    expect(etatPassage(e, n1)).toBe('a_ouvrir')
    expect(etatPassage({ id: e.id, statut: 'clos' }, n1)).toBe('deja_ouvert')
    expect(etatPassage(e, { reprise: null })).toBe('suivant_existant')
    expect(etatPassage(e, { reprise: { ...(n1.reprise as NonNullable<typeof n1.reprise>), depuis: 'EXE-2020' as never } })).toBe('suivant_existant')
  })
})

describe('RG-PAS-03 : run existant', () => {
  it('reconduit + bascule : INI-001 (30) et INI-009 (120) basculent, les « à placer » non', () => {
    const run = runExistantSuivant(e, lignesHorizon())
    expect(run.reconduit).toBe(2_600_000)
    expect(run.bascule.find((b) => b.initiative === 'INI-001')?.annuel).toBe(30_000)
    expect(run.bascule.find((b) => b.initiative === 'INI-009')?.annuel).toBe(120_000)
    expect(run.bascule.find((b) => b.initiative === 'INI-002')).toBeUndefined()
    expect(run.runExistantSuivant).toBe(run.reconduit + run.bascule.reduce((a, b) => a + b.annuel, 0))
    expect(run.parNature.reduce((a, n) => a + n.annuel, 0)).toBe(run.bascule.reduce((a, b) => a + b.annuel, 0))
  })
  it('un décommissionnement (run négatif) réduit le run existant, jamais sous zéro', () => {
    const inis = initiatives2027().map((i) => (i.id === 'INI-014' ? { ...i, run: { annuel: -9_000_000, debut: 'demarrage' as const, nature: 'licences' as const } } : i))
    expect(runExistantSuivant(e, lignesHorizon(e, inis)).runExistantSuivant).toBe(0)
  })
  it('run existant nul : reconduit 0', () => {
    const sans = calcul(Exercice.parse({ ...sansTjm(e), runExistant: null }), e.tjm)
    expect(runExistantSuivant(sans, lignesHorizon(sans)).reconduit).toBe(0)
  })
})

describe('RG-PAS-04, 05 et 07 : INI-009 étalée à 584 puis engagée', () => {
  const inis = etaler(initiatives2027())
  const { passage, vue } = ouvrir(inis)
  it('aperçu : engagé reconduit 146, tout dans l’exercice suivant', () => {
    expect(passage.engagesReconduits).toEqual([{ initiative: 'INI-009', titre: 'Plateforme data (lakehouse)', portefeuille: 'data', resteAFaire: 146_000, partSuivant: 146_000, auDela: 0 }])
    expect(passage.projetes).toEqual([])
  })
  it('vue de 2028 : part antérieure 584, build 146, report 0, reliquat engagé, run 0, total 146', () => {
    const { m } = vue(inis.find((i) => i.id === 'INI-009') as Initiative)
    expect([m.partAnterieure, m.buildExercice, m.report, m.reliquatEngage, m.runExercice, m.totalExercice]).toEqual([584_000, 146_000, 0, true, 0, 146_000])
    expect(m.etalee).toBe(true)
  })
  it('l’étalement de 2027 n’agit pas encore vu de 2026 (comportement de F06 conservé)', () => {
    const e26 = calcul(Exercice.parse({ ...sansTjm(e), id: 'EXE-2026', annee: 2026 }), e.tjm)
    const m = montantsInitiative(inis.find((i) => i.id === 'INI-009') as Initiative, contexteMontants(e26, 'data', null))
    const sans = montantsInitiative({ ...(inis.find((i) => i.id === 'INI-009') as Initiative), etalement: null }, contexteMontants(e26, 'data', null))
    expect(m.phasage).toEqual(sans.phasage)
  })
  it('vue de 2027 inchangée : build 584, report 146', () => {
    const m = montantsInitiative(inis.find((i) => i.id === 'INI-009') as Initiative, contexteMontants(e, 'data', null))
    expect([m.buildExercice, m.report]).toEqual([584_000, 146_000])
  })
  it('INI-009 non étalée, engagée : rien à reconduire, hors exercice en 2028', () => {
    const sans = etaler(initiatives2027(), 'INI-009', 730_000)
    const o = ouvrir(sans.map((i) => (i.id === 'INI-009' ? { ...i, etalement: null } : i)))
    expect(o.passage.engagesReconduits).toEqual([])
    const i9 = sans.find((i) => i.id === 'INI-009') as Initiative
    const { m, ctx } = o.vue({ ...i9, etalement: null })
    expect(horsExercice(m, ctx.trimestres)).toBe(true)
  })
  it('INI-001 (livrée en 2027, run au global) est hors exercice en 2028 ; une initiative encore en cours ne l’est pas', () => {
    const o = ouvrir(initiatives2027())
    const i1 = o.vue(initiatives2027().find((i) => i.id === 'INI-001') as Initiative)
    expect(horsExercice(i1.m, i1.ctx.trimestres)).toBe(true)
    expect(i1.m.runExercice).toBe(0)
    const i2 = o.vue(initiatives2027().find((i) => i.id === 'INI-002') as Initiative)
    expect(horsExercice(i2.m, i2.ctx.trimestres)).toBe(false)
  })
  it('exercice ouvert sans passage : les runs antérieurs comptent comme avant, reliquats 895 inchangés (F01)', () => {
    const l = initiatives2027().map((i) => ({ ...montantsInitiative(i, contexteMontants(e, i.portefeuille, i.equipe)), portefeuille: i.portefeuille }))
    expect(reliquatsEngages(l).total).toBe(895_000)
    expect(contexteMontants(e, 'data', null).runAnterieurAuGlobal).toBeUndefined()
  })
})

describe('RG-PAS-06 : étalement figé et réduction en 2028', () => {
  it('un étalement d’un exercice antérieur est figé, celui de l’exercice courant non', () => {
    expect(etalementFige({ exercice: 'EXE-2027' }, 'EXE-2028')).toBe(true)
    expect(etalementFige({ exercice: 'EXE-2028' }, 'EXE-2028')).toBe(false)
    expect(etalementFige(null, 'EXE-2028')).toBe(false)
  })
  it('réduire INI-009 étalée de 730 à 700 : part antérieure 584 inchangée, build 2028 116', () => {
    const inis = etaler(initiatives2027())
    const { vue } = ouvrir(inis)
    const i9 = { ...(inis.find((i) => i.id === 'INI-009') as Initiative), coutTotalAlloue: 700_000 }
    const { m } = vue(i9)
    expect([m.partAnterieure, m.buildExercice, m.report]).toEqual([584_000, 116_000, 0])
  })
})

describe('RG-PAS-09 : alertes', () => {
  it('enveloppes à saisir toujours ; à placer restantes ; cliché de clôture déjà présent', () => {
    expect(alertesPassage(lignesHorizon(), false)).toEqual(['enveloppes_a_saisir', 'a_placer_restantes'])
    expect(alertesPassage(lignesHorizon(), true)).toEqual(['enveloppes_a_saisir', 'a_placer_restantes', 'snapshot_cloture_existant'])
    const tout = lignesHorizon().filter((l) => l.montants.reliquatEngage || l.montants.provisoire === false)
    expect(alertesPassage(tout, false)).toEqual(['enveloppes_a_saisir'])
  })
  it('non retenues listées dans l’aperçu', () => {
    const inis = initiatives2027().map((i) => (i.id === 'INI-004' ? { ...i, statutBudget: 'non_retenue' as const } : i))
    expect(passageExercice(e, null, lignesHorizon(e, inis), false).nonRetenues).toEqual([{ initiative: 'INI-004', titre: 'Portail partenaires' }])
  })
})

// --- Propriétés de la reconduction : rien n'est perdu ni créé au passage (génération à graine fixe) ---

const generateur = (graine: number) => {
  let x = graine
  return (n: number): number => {
    x = (x * 1_664_525 + 1_013_904_223) % 4_294_967_296
    return Math.floor((x / 4_294_967_296) * n)
  }
}
const communs = { tags: [], creeLe: '2026-11-20', creePar: 'a.durand', modifieLe: '2026-11-28', modifiePar: 'a.durand' }

describe('propriétés de la reconduction (300 campagnes tirées au sort)', () => {
  it('le coût se retrouve à l’euro près, le reste à faire passe tel quel, le run n’est jamais compté deux fois', () => {
    for (let g = 0; g < 300; g++) {
      const alea = generateur(g + 7)
      const n = 1 + alea(6)
      const inis: Initiative[] = Array.from({ length: n }, (_, k) => {
        const debut = alea(8) - 2
        const duree = 1 + alea(8)
        const montant = (1 + alea(50)) * 10_000
        const etale = alea(2) === 0 && debut >= 0 && debut <= 3
        const i = Objet.parse({
          ...communs, id: `INI-${String(k + 1).padStart(3, '0')}`, type: 'initiative', statut: 'en_instruction', categorie: 'evolution', titre: 'T', portefeuille: 'digital', priorite: 'p2',
          sousEnveloppes: [{ libelle: null, montant, nature: 'capex', source: alea(2) === 0 ? 'interne' : 'externe' }], statutBudget: (['engagee', 'qualifiee'] as const)[alea(2)],
          run: alea(2) === 0 ? null : { annuel: (alea(40) - 10) * 1000, debut: (['livraison', 'demarrage'] as const)[alea(2)], nature: 'licences' },
          dateSouhaitee: trimestreDe(2027 * 4 + debut), dureeTrimestres: duree, demarrage: trimestreDe(2027 * 4 + debut),
        }) as Initiative
        if (!etale) return i
        const m = montantsInitiative(i, contexteMontants(e, 'digital', null))
        return m.plafondBuildExercice > 2 ? { ...i, etalement: { exercice: 'EXE-2027' as never, build: Math.round(m.plafondBuildExercice / 2) } } : i
      })
      const lignes: LigneHorizon[] = lignesHorizon(e, inis)
      const passage = passageExercice(e, null, lignes, false)
      const n1 = calcul(Exercice.parse({ titre: 'B', ...communs, ...exerciceSuivantACreer(e, passage) }), e.tjm)
      const basculees = new Set(passage.run.bascule.map((b) => b.initiative))
      for (const i of inis) {
        const m27 = montantsInitiative(i, contexteMontants(e, 'digital', null))
        const m28 = montantsInitiative(i, contexteMontants(n1, 'digital', null))
        // le coût se retrouve : antérieur + exercice + report = alloué, dans les deux exercices
        expect(m27.partAnterieure + m27.buildExercice + m27.report).toBeCloseTo(m27.coutTotalAlloue, 4)
        expect(m28.partAnterieure + m28.buildExercice + m28.report).toBeCloseTo(m28.coutTotalAlloue, 4)
        // ce qui était à faire en 2027 est exactement ce qui reste à faire vu de 2028
        expect(m28.partAnterieure).toBeCloseTo(m27.partAnterieure + m27.buildExercice, 4)
        expect(m28.buildExercice + m28.report).toBeCloseTo(m27.report, 4)
        // le run basculé n'est plus compté dans l'initiative (jamais deux fois)
        if (basculees.has(i.id) && m27.debutRun !== null) expect(m28.runExercice).toBe(0)
        // reconduction : engagée et démarrée avant 2028 = reliquat engagé de 2028, pour son reste à faire
        if (i.statutBudget === 'engagee' && (m27.debutEffectif ?? '9999-T1') < '2028-T1') expect(m28.reliquatEngage).toBe(true)
      }
      const reste = passage.engagesReconduits.reduce((a, x) => a + x.resteAFaire, 0)
      const attendu = lignes.filter((l) => (l.montants.reliquatEngage || l.montants.statutBudget === 'engagee') && l.montants.report > 0.5 && (l.montants.reliquatEngage || estDateeLigne(l))).reduce((a, l) => a + Math.round(l.montants.report), 0)
      expect(Math.abs(reste - attendu)).toBeLessThanOrEqual(passage.engagesReconduits.length)
      expect(passage.run.runExistantSuivant).toBe(Math.max(0, passage.run.reconduit + passage.run.bascule.reduce((a, b) => a + b.annuel, 0)))
      expect(lignesCampagne(e, inis)).toHaveLength(n)
    }
  })
})

const estDateeLigne = (l: LigneHorizon): boolean => !l.montants.provisoire && l.montants.debutEffectif !== null
