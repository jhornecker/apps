import { describe, expect, it } from 'vitest'
import {
  AnneeExercice, CLES_BUDGET_INITIATIVE, EXTENSIONS, Etp, Exercice, ExerciceId, FONCTIONS_TRANSVERSES_PAR_DEFAUT, Initiative, MontantEuros, objetVisible, Pourcentage,
  RunInitiative, SousEnveloppe, TRANSITIONS, exerciceDeTrimestre, masquerBudget, rangDansExercice, sansBudgetVide, trimestresDeExercice, typeDepuisId, verifierTransition,
} from '../src/index.ts'
import { EXERCICE, INITIATIVE } from './fixtures/exemples.ts'

const sans = <T extends Record<string, unknown>>(objet: T, ...cles: string[]): Record<string, unknown> =>
  Object.fromEntries(Object.entries(objet).filter(([nom]) => !cles.includes(nom)))

describe('ID d’exercice', () => {
  it('accepte EXE-AAAA seulement', () => {
    expect(ExerciceId.safeParse('EXE-2027').success).toBe(true)
    for (const mauvais of ['EXE-27', 'EXE-20277', 'EXE-2027/..', '../EXE-2027', 'exe-2027', 'EXE-2027.md']) expect(ExerciceId.safeParse(mauvais).success, mauvais).toBe(false)
    expect(typeDepuisId('EXE-2027')).toBe('exercice')
  })
})

describe('schéma Exercice', () => {
  it('pose les défauts de la spec', () => {
    const e = Exercice.parse(sans(EXERCICE, 'debutMois', 'joursProductifsEtpAn'))
    expect(e).toMatchObject({ debutMois: 1, tjmFige: null, joursProductifsEtpAn: 210, accompagnementExternePct: 15, plafondMonteeChargePct: 20, coutIntegrationEtpJours: 20, portefeuilles: [] })
    expect(e.transverses.map((t) => [t.code, t.pourcentage])).toEqual(FONCTIONS_TRANSVERSES_PAR_DEFAUT.map((f) => [f.code, f.pourcentage]))
    expect(e.transverses.every((t) => t.active && t.capaciteEtp === null && t.libelle === null)).toBe(true)
  })

  it('les valeurs par défaut ne sont pas partagées entre deux lectures', () => {
    const a = Exercice.parse(EXERCICE)
    const b = Exercice.parse(EXERCICE)
    expect(a.transverses).not.toBe(b.transverses)
  })

  it('une enveloppe, des frais ou un run absents valent nul', () => {
    const e = Exercice.parse(sans(EXERCICE, 'enveloppe', 'fraisStructure', 'runExistant'))
    expect([e.enveloppe, e.fraisStructure, e.runExistant]).toEqual([null, null, null])
  })

  it('refuse un run existant par portefeuille (le run existant est global, V1-4)', () => {
    expect(Exercice.safeParse({ ...EXERCICE, portefeuilles: [{ portefeuille: 'digital', runExistant: 100 }] }).success).toBe(false)
  })

  it('refuse un code de portefeuille ou de fonction en double', () => {
    const ligne = { portefeuille: 'digital' }
    const r1 = Exercice.safeParse({ ...EXERCICE, portefeuilles: [ligne, ligne] })
    expect(r1.error?.issues.map((i) => i.message)).toContain('code_en_double')
    const r2 = Exercice.safeParse({ ...EXERCICE, transverses: [{ code: 'pmo', pourcentage: 2 }, { code: 'pmo', pourcentage: 3 }] })
    expect(r2.error?.issues.map((i) => i.message)).toContain('code_en_double')
  })

  it('refuse une année différente de celle de l’ID', () => {
    const r = Exercice.safeParse({ ...EXERCICE, annee: 2028 })
    expect(r.error?.issues.map((i) => i.message)).toContain('annee_incoherente')
  })

  it('refuse un début de mois hors 1, 4, 7, 10, un statut inconnu et une clé inconnue', () => {
    expect(Exercice.safeParse({ ...EXERCICE, debutMois: 2 }).success).toBe(false)
    for (const mois of [1, 4, 7, 10]) expect(Exercice.safeParse({ ...EXERCICE, debutMois: mois }).success).toBe(true)
    expect(Exercice.safeParse({ ...EXERCICE, statut: 'en_preparation' }).success).toBe(false)
    expect(Exercice.safeParse({ ...EXERCICE, inconnu: 1 }).success).toBe(false)
  })

  it('refuse un montant décimal ou négatif, un pourcentage hors 0 à 100, un ETP à trois décimales', () => {
    expect(MontantEuros.safeParse(1.5).success).toBe(false)
    expect(MontantEuros.safeParse(-1).success).toBe(false)
    expect(Pourcentage.safeParse(101).success).toBe(false)
    expect(Etp.safeParse(12.34).success).toBe(true)
    expect(Etp.safeParse(0.1).success).toBe(true)
    expect(Etp.safeParse(12.345).success).toBe(false)
    expect(AnneeExercice.safeParse(1999).success).toBe(false)
    expect(Exercice.safeParse({ ...EXERCICE, enveloppe: -5 }).success).toBe(false)
  })
})

describe('cycle de vie de l’exercice', () => {
  it('ouvert → clos, clos est final', () => {
    expect(TRANSITIONS.exercice).toEqual({ ouvert: ['clos'], clos: [] })
    expect(verifierTransition('exercice', 'ouvert', 'clos').ok).toBe(true)
    expect(verifierTransition('exercice', 'clos', 'ouvert').ok).toBe(false)
  })
})

describe('trimestres d’exercice', () => {
  it('début en janvier : les quatre trimestres de l’année', () => {
    expect(trimestresDeExercice(2027, 1)).toEqual(['2027-T1', '2027-T2', '2027-T3', '2027-T4'])
  })
  it.each([[4, ['2027-T2', '2027-T3', '2027-T4', '2028-T1']], [7, ['2027-T3', '2027-T4', '2028-T1', '2028-T2']], [10, ['2027-T4', '2028-T1', '2028-T2', '2028-T3']]] as const)(
    'début au mois %i',
    (mois, attendus) => {
      expect(trimestresDeExercice(2027, mois)).toEqual(attendus)
    },
  )
  it('exerciceDeTrimestre et rangDansExercice sont l’inverse de trimestresDeExercice', () => {
    for (const mois of [1, 4, 7, 10] as const) {
      trimestresDeExercice(2027, mois).forEach((t, i) => {
        expect(exerciceDeTrimestre(t, mois)).toBe(2027)
        expect(rangDansExercice(t, mois)).toBe(i + 1)
      })
    }
    expect(exerciceDeTrimestre('2026-T4', 4)).toBe(2026)
    expect(exerciceDeTrimestre('2027-T1', 4)).toBe(2026)
    expect(rangDansExercice('2027-T1', 4)).toBe(4)
  })
})

describe('extension Budget', () => {
  it('est déclarée, et l’exercice n’est visible qu’avec elle', () => {
    expect(EXTENSIONS).toContain('budget')
    expect(objetVisible({ type: 'exercice' }, ['architecture'])).toBe(false)
    expect(objetVisible({ type: 'exercice' }, ['budget'])).toBe(true)
    expect(objetVisible({ type: 'initiative' }, ['architecture'])).toBe(true)
  })
})

describe('initiative et clés budget', () => {
  const budget = {
    sousEnveloppes: [{ libelle: null, montant: 415_000, nature: 'capex', source: 'interne' }, { libelle: 'Licences', montant: 30_000, nature: 'opex', source: 'externe' }],
    coutTotalAlloue: 400_000,
    run: { annuel: 20_000, debut: 'demarrage', nature: 'licences' },
    demarrage: '2027-T2',
    etalement: { exercice: 'EXE-2027', build: 200_000 },
    statutBudget: 'qualifiee',
    transversesPct: { architecture: 4, securite_donnees: 2 },
  }

  it('sans clés budget : valide, valeurs vides par défaut (aucune migration)', () => {
    const i = Initiative.parse(INITIATIVE)
    expect(i.sousEnveloppes).toEqual([])
    expect([i.coutTotalAlloue, i.run, i.demarrage, i.etalement, i.statutBudget]).toEqual([null, null, null, null, null])
    expect(i.transversesPct).toEqual({})
  })

  it('avec les sept clés budget : valide et conservées', () => {
    const i = Initiative.parse({ ...INITIATIVE, ...budget })
    expect(i.sousEnveloppes).toHaveLength(2)
    expect(i.run).toEqual({ annuel: 20_000, debut: 'demarrage', nature: 'licences' })
    expect(i.demarrage).toBe('2027-T2')
    expect(i.statutBudget).toBe('qualifiee')
    expect(i.transversesPct).toEqual({ architecture: 4, securite_donnees: 2 })
  })

  it('refuse des valeurs invalides', () => {
    for (const faux of [
      { sousEnveloppes: [{ montant: -1 }] }, { sousEnveloppes: [{ montant: 10, nature: 'autre' }] }, { sousEnveloppes: [{ montant: 10, source: 'regie' }] },
      { run: { annuel: 1.5 } }, { run: { annuel: 1, nature: 'x' } }, { demarrage: '2027-T5' }, { statutBudget: 'engage' },
      { transversesPct: { Architecture: 4 } }, { transversesPct: { architecture: 101 } }, { etalement: { exercice: 'EXE-27', build: 1 } }, { coutTotalAlloue: -1 },
    ]) {
      expect(Initiative.safeParse({ ...INITIATIVE, ...faux }).success, JSON.stringify(faux)).toBe(false)
    }
  })

  it('un run négatif (décommissionnement) est accepté', () => {
    expect(RunInitiative.parse({ annuel: -50_000 })).toEqual({ annuel: -50_000, debut: 'livraison', nature: 'autre' })
    expect(SousEnveloppe.parse({ montant: 10 })).toEqual({ libelle: null, montant: 10, nature: 'capex', source: 'interne' })
  })

  it('les onze clés sont exactement celles du schéma (UX-E04-F12 : campagneRetenue ; F14 : resteAFaire ; UX-E12-F01 : demarrage en sort)', () => {
    expect([...CLES_BUDGET_INITIATIVE].sort()).toEqual(['annotationArbitrage', 'campagneRetenue', 'consomme', 'coutTotalAlloue', 'etalement', 'modulation', 'resteAFaire', 'run', 'sousEnveloppes', 'statutBudget', 'transversesPct'])
    const cles = Object.keys(Initiative.shape)
    for (const c of CLES_BUDGET_INITIATIVE) expect(cles).toContain(c)
  })
})

describe('masquerBudget', () => {
  it('retire les clés budget d’une initiative (y compris imbriquée) sans modifier l’entrée', () => {
    const entree = { ...Initiative.parse({ ...INITIATIVE, demarrage: '2027-T2', statutBudget: 'engagee' }) }
    const copie = JSON.parse(JSON.stringify(entree)) as unknown
    const sortie = masquerBudget({ objet: entree, liste: [entree] }) as { objet: Record<string, unknown>; liste: Record<string, unknown>[] }
    for (const c of CLES_BUDGET_INITIATIVE) {
      expect(sortie.objet).not.toHaveProperty(c)
      expect(sortie.liste[0]).not.toHaveProperty(c)
    }
    expect(sortie.objet['titre']).toBe(entree.titre)
    expect(JSON.parse(JSON.stringify(entree))).toEqual(copie)
  })

  it('retire le montant des revues d’engagement et des décisions de revue, la durée reste (UX-E21, § 2.10)', () => {
    const ligne = { montant: 40_000, dureeTrimestres: 2 }
    const sortie = masquerBudget({
      type: 'initiative',
      revues: [{ id: 'INI-001-E1', budgetPropose: { avantVu: ligne, ecart: ligne }, instantane: { volet: { avant: ligne, demande: { ecart: ligne }, accorde: { ecart: ligne }, apres: ligne } } }],
      decision: { type: 'decision', options: [{ id: 'O2', demande: { ecart: ligne } }], liens: [{ type: 'franchit', cible: 'INI-001', revue: 'INI-001-E1', ...ligne }] },
    })
    const texte = JSON.stringify(sortie)
    expect(texte).not.toContain('40000')
    expect(texte.match(/"dureeTrimestres":2/g)).toHaveLength(8)
    expect(texte.match(/"montant":null/g)).toHaveLength(8)
  })

  it('ne touche pas un objet d’un autre type qui porte une clé homonyme', () => {
    const autre = { type: 'decision', id: 'DEC-001', run: 1, demarrage: 'x' }
    expect(masquerBudget(autre)).toEqual(autre)
  })
})

describe('sansBudgetVide', () => {
  it('omet les clés budget vides d’une initiative', () => {
    const sortie = sansBudgetVide(Initiative.parse(INITIATIVE)) as Record<string, unknown>
    for (const c of CLES_BUDGET_INITIATIVE) expect(sortie).not.toHaveProperty(c)
    expect(sortie['titre']).toBe(INITIATIVE.titre)
  })

  it('garde les clés renseignées, retire les autres', () => {
    const sortie = sansBudgetVide(Initiative.parse({ ...INITIATIVE, demarrage: '2027-T2', coutTotalAlloue: 0, transversesPct: { pmo: 0 } })) as Record<string, unknown>
    expect(sortie['demarrage']).toBe('2027-T2')
    expect(sortie['coutTotalAlloue']).toBe(0)
    expect(sortie['transversesPct']).toEqual({ pmo: 0 })
    for (const c of ['sousEnveloppes', 'run', 'etalement', 'statutBudget']) expect(sortie).not.toHaveProperty(c)
  })

  it('ne retire rien d’un exercice : ses valeurs nulles restent écrites', () => {
    const e = Exercice.parse(sans(EXERCICE, 'enveloppe'))
    expect(sansBudgetVide(e)).toEqual(e)
  })
})

describe('annotation d’arbitrage (UX-E04-F07)', () => {
  it('bornée à 500 caractères, nulle par défaut, vide refusée', async () => {
    const { AnnotationArbitrage } = await import('../src/index.ts')
    expect(AnnotationArbitrage.safeParse('x'.repeat(500)).success).toBe(true)
    expect(AnnotationArbitrage.safeParse('x'.repeat(501)).success).toBe(false)
    expect(AnnotationArbitrage.safeParse('   ').success).toBe(false)
    expect(AnnotationArbitrage.parse('  note  ')).toBe('note')
  })
})
