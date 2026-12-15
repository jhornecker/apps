import { describe, expect, it } from 'vitest'
import {
  contexteMontants, controlerDecalages, Exercice, ligneHorizon, meilleurDecalage, montantsInitiative, Objet, proposerLissage, trimestreDe, trimestresDeLHorizon, type CapaciteParTrimestre, type Initiative, type LigneHorizon,
} from '../src/index.ts'
import { calcul, capacites2027, exercice2027, lignesCampagne, lignesHorizon, sansTjm } from './fixtures/campagne-2027.ts'

// RG-LIS-01 à 05 (UX-E04-F09). Cas construit du LLD : capacité 4, A (P1, T1, 2 T, 3 ETP), B (P2, T1, 2 T, 2 ETP) → besoin 5 / 5 / 0 / 0.
const communs = { tags: [], creeLe: '2026-11-20', creePar: 'a.durand', modifieLe: '2026-11-28', modifiePar: 'a.durand' }
const t = (i: number): string => trimestreDe(2027 * 4 + i)
// À 700 €/j et 50 jours productifs par trimestre, 1 ETP = 35 000 € de charge interne par trimestre.
const ETP = 35_000

type Spec = { id: string; prio: 'p1' | 'p2' | 'p3'; debut: number; duree: number; etp: number; deps?: string[]; statut?: 'qualifiee' | 'engagee' | 'entrant_roadmap'; ptf?: string }
const initiative = (s: Spec): Initiative =>
  Objet.parse({
    ...communs, id: s.id, type: 'initiative', statut: 'en_instruction', categorie: 'evolution', titre: `Initiative ${s.id}`, portefeuille: s.ptf ?? 'alpha', priorite: s.prio,
    sousEnveloppes: [{ libelle: null, montant: s.etp * ETP * s.duree, nature: 'capex', source: 'interne' }], statutBudget: s.statut ?? 'qualifiee',
    dateSouhaitee: t(s.debut), dureeTrimestres: s.duree, demarrage: t(s.debut), liens: (s.deps ?? []).map((cible) => ({ type: 'depend_de', cible })),
  }) as Initiative

const exercice = () => calcul(Exercice.parse({ ...sansTjm(exercice2027()), enveloppe: null, portefeuilles: [{ portefeuille: 'alpha' }, { portefeuille: 'beta' }] }))
/** Capacité staffée (équipes du Paramétrage) : `capacite` ETP pour alpha (nulle = aucune équipe), 10 pour beta. */
const capacitesAB = (capacite: number | null = 4): CapaciteParTrimestre => (p) => (p === 'alpha' ? capacite : p === 'beta' ? 10 : null)
const monter = (specs: Spec[], e = exercice()): LigneHorizon[] => {
  const inis = specs.map(initiative)
  return lignesCampagne(e, inis).map((l, k) => ligneHorizon(l, inis[k] as Initiative, contexteMontants(e, l.portefeuille, (inis[k] as Initiative).equipe)))
}
const horizon = trimestresDeLHorizon('2027-T1')
const propose = (lignes: LigneHorizon[], capacite: number | null = 4, ptf: string | null = null) => proposerLissage(lignes, exercice(), horizon, ptf, undefined, capacitesAB(capacite))
const besoin = (s: { trimestres: { besoin: number }[] } | undefined) => s?.trimestres.map((q) => q.besoin)

describe('RG-LIS-03 et 04 : cas construit', () => {
  const lignes = monter([{ id: 'INI-001', prio: 'p1', debut: 0, duree: 2, etp: 3 }, { id: 'INI-002', prio: 'p2', debut: 0, duree: 2, etp: 2 }])
  it('besoin initial 5 / 5 / 0 / 0', () => {
    expect(besoin(propose(lignes).avant[0])?.slice(0, 4)).toEqual([5, 5, 0, 0])
  })
  it('décale B de deux trimestres (k = 2 : maximum 3), la P1 ne bouge pas, plus de dépassement', () => {
    const p = propose(lignes)
    expect(p.decalages).toEqual([{ initiative: 'INI-002', de: '2027-T1', a: '2027-T3' }])
    expect(besoin(p.apres[0])?.slice(0, 4)).toEqual([3, 3, 2, 2])
    expect(p.restants).toEqual([])
  })
  it('déterministe : deux appels rendent le même résultat', () => {
    expect(propose(lignes)).toEqual(propose(lignes))
  })
  it('les montants sont conservés : le build total de l’initiative décalée ne change pas', () => {
    const avant = lignes.find((l) => l.initiative === 'INI-002')
    const m = meilleurDecalage(lignes, 'alpha')
    expect('ligne' in m && m.ligne.horizon.reduce((a, q) => a + q.build, 0)).toBeCloseTo(avant?.horizon.reduce((a, q) => a + q.build, 0) ?? 0, 4)
  })
  it('un portefeuille sans capacité renseignée n’est pas lissé', () => {
    expect(propose(monter([{ id: 'INI-001', prio: 'p2', debut: 0, duree: 2, etp: 30 }]), null).decalages).toEqual([])
  })
})

describe('RG-LIS-01 : jamais une P1, jamais un reliquat, jamais un « à placer »', () => {
  it('fixture : FIN n’a que INI-102 (reliquat) et INI-006 (P1) → aucun décalage, aucun_candidat', () => {
    const e = exercice2027()
    const p = proposerLissage(lignesHorizon(), e, horizon, 'finance', undefined, capacites2027())
    expect(p.decalages).toEqual([])
    expect(p.restants).toEqual([{ portefeuille: 'finance', trimestres: ['2027-T1', '2027-T2'], raison: 'aucun_candidat' }])
  })
  it('seule une P1 en dépassement : aucun candidat', () => {
    const p = propose(monter([{ id: 'INI-001', prio: 'p1', debut: 0, duree: 2, etp: 6 }]))
    expect(p.decalages).toEqual([])
    expect(p.restants[0]?.raison).toBe('aucun_candidat')
  })
  it('un reliquat (engagé, démarré avant l’exercice) n’est pas décalé', () => {
    const p = propose(monter([{ id: 'INI-001', prio: 'p2', debut: -1, duree: 3, etp: 6, statut: 'engagee' }]))
    expect(p.decalages).toEqual([])
  })
})

describe('RG-LIS-02 : dépendances et horizon', () => {
  it('C (P3) dépend de B : k = 2 interdit (C ne commencerait plus après la fin de B), k = 1 sans gain → aucun_gain', () => {
    const lignes = monter([
      { id: 'INI-001', prio: 'p1', debut: 0, duree: 2, etp: 3 }, { id: 'INI-002', prio: 'p2', debut: 0, duree: 2, etp: 2 }, { id: 'INI-003', prio: 'p3', debut: 2, duree: 1, etp: 0.1, deps: ['INI-002'] },
    ])
    const p = propose(lignes)
    expect(p.decalages).toEqual([])
    expect(p.restants[0]?.raison).toBe('aucun_gain')
  })
  it('un décalage hors de l’horizon de huit trimestres est refusé', () => {
    const lignes = monter([{ id: 'INI-001', prio: 'p1', debut: 0, duree: 2, etp: 3 }, { id: 'INI-002', prio: 'p2', debut: 0, duree: 8, etp: 2 }])
    expect(propose(lignes).decalages).toEqual([])
  })
  it('B ne peut pas démarrer avant la fin de sa propre dépendance', () => {
    const lignes = monter([
      { id: 'INI-001', prio: 'p1', debut: 0, duree: 1, etp: 3 }, { id: 'INI-002', prio: 'p2', debut: 0, duree: 1, etp: 2, deps: [] }, { id: 'INI-003', prio: 'p3', debut: 1, duree: 2, etp: 1, deps: ['INI-002'] },
    ])
    const d = propose(lignes).decalages
    for (const x of d) expect(x.initiative).not.toBe('INI-003')
  })
})

describe('RG-LIS-05 : contrôle à l’application', () => {
  const lignes = monter([{ id: 'INI-001', prio: 'p1', debut: 0, duree: 2, etp: 3 }, { id: 'INI-002', prio: 'p2', debut: 0, duree: 2, etp: 2 }, { id: 'INI-003', prio: 'p3', debut: 0, duree: 1, etp: 1 }])
  it('un décalage valide passe', () => {
    expect(controlerDecalages([{ initiative: 'INI-002' as never, de: '2027-T1', a: '2027-T3' }], lignes)).toEqual({ valides: [{ initiative: 'INI-002', de: '2027-T1', a: '2027-T3' }], refuses: [] })
  })
  it('B passée P1 entre-temps : refusé (priorite_p1), les autres ne sont pas bloqués', () => {
    const l = lignes.map((x) => (x.initiative === 'INI-002' ? { ...x, priorite: 'p1' as const } : x))
    const r = controlerDecalages([{ initiative: 'INI-002' as never, de: '2027-T1', a: '2027-T3' }, { initiative: 'INI-003' as never, de: '2027-T1', a: '2027-T2' }], l)
    expect(r.refuses).toEqual([{ initiative: 'INI-002', code: 'priorite_p1' }])
    expect(r.valides.map((d) => d.initiative)).toEqual(['INI-003'])
  })
  it('démarrage modifié depuis la proposition, introuvable, reliquat, décalage vers l’arrière, hors horizon', () => {
    const r = controlerDecalages([
      { initiative: 'INI-002' as never, de: '2027-T2', a: '2027-T3' }, { initiative: 'INI-099' as never, de: '2027-T1', a: '2027-T2' },
      { initiative: 'INI-003' as never, de: '2027-T1', a: '2027-T1' }, { initiative: 'INI-001' as never, de: '2027-T1', a: '2027-T2' },
    ], lignes)
    expect(Object.fromEntries(r.refuses.map((x) => [x.initiative, x.code]))).toEqual({ 'INI-002': 'demarrage_modifie', 'INI-099': 'initiative_introuvable', 'INI-003': 'decalage_invalide', 'INI-001': 'priorite_p1' })
    expect(controlerDecalages([{ initiative: 'INI-002' as never, de: '2027-T1', a: '2029-T1' }], lignes).refuses[0]?.code).toBe('hors_horizon')
  })
  it('une dépendance rompue par les décalages appliqués ensemble est refusée', () => {
    const l = monter([{ id: 'INI-001', prio: 'p2', debut: 0, duree: 1, etp: 1 }, { id: 'INI-002', prio: 'p2', debut: 1, duree: 1, etp: 1, deps: ['INI-001'] }])
    const r = controlerDecalages([{ initiative: 'INI-001' as never, de: '2027-T1', a: '2027-T3' }], l)
    expect(r.refuses).toEqual([{ initiative: 'INI-001', code: 'dependance_non_tenue' }])
  })
})

// --- Propriétés : invariants sur des campagnes tirées au sort (générateur à graine fixe, reproductible) ---

const generateur = (graine: number) => {
  let x = graine
  return (n: number): number => {
    x = (x * 1_664_525 + 1_013_904_223) % 4_294_967_296
    return Math.floor((x / 4_294_967_296) * n)
  }
}

describe('propriétés du lissage (200 campagnes tirées au sort)', () => {
  const cas = Array.from({ length: 200 }, (_, g) => {
    const alea = generateur(g + 1)
    const n = 2 + alea(6)
    const specs: Spec[] = []
    for (let k = 0; k < n; k++) {
      const debut = alea(4)
      const duree = 1 + alea(3)
      const dep = k > 0 && alea(3) === 0 ? specs[alea(k)] : undefined
      const depsOk = dep !== undefined && dep.debut + dep.duree <= debut ? [dep.id] : []
      specs.push({ id: `INI-${String(k + 1).padStart(3, '0')}`, prio: (['p1', 'p2', 'p3'] as const)[alea(3)] ?? 'p3', debut, duree, etp: 1 + alea(4), deps: depsOk, ptf: alea(5) === 0 ? 'beta' : 'alpha' })
    }
    return { specs, capacite: 3 + alea(4) }
  })
  it('jamais une P1, jamais hors horizon, jamais d’aggravation, build total conservé, déterminisme, dépendances tenues', () => {
    for (const c of cas) {
      const lignes = monter(c.specs)
      const p = propose(lignes, c.capacite)
      expect(propose(lignes, c.capacite)).toEqual(p)
      for (const d of p.decalages) {
        const l = lignes.find((x) => x.initiative === d.initiative)
        expect(l?.priorite).not.toBe('p1')
        expect(d.a > d.de).toBe(true)
        const apres = controlerDecalages(p.decalages, lignes)
        expect(apres.refuses).toEqual([])
      }
      p.avant.forEach((s, k) => {
        const apres = p.apres[k]
        expect(Math.max(0, ...(apres?.trimestres.map((q) => q.besoin) ?? []))).toBeLessThanOrEqual(Math.max(0, ...s.trimestres.map((q) => q.besoin)) + 1e-9)
      })
      for (const d of p.decalages) {
        const l = lignes.find((x) => x.initiative === d.initiative)
        const m = montantsInitiative({ ...(l?.source as Initiative), demarrage: d.a }, (l as LigneHorizon).ctx)
        expect(m.coutTotalAlloue).toBeCloseTo(l?.montants.coutTotalAlloue ?? -1, 6)
        expect(m.finEffective && m.finEffective <= '2028-T4').toBe(true)
      }
      for (const r of p.restants) expect(r.trimestres.length).toBeGreaterThan(0)
    }
  })
})

describe('couverture de la propriété', () => {
  it('le tirage au sort produit des décalages et des restants (le test de propriété n’est pas vide)', () => {
    let decales = 0
    let restants = 0
    for (let g = 0; g < 200; g++) {
      const alea = generateur(g + 1)
      const n = 2 + alea(6)
      const specs: Spec[] = []
      for (let k = 0; k < n; k++) specs.push({ id: `INI-${String(k + 1).padStart(3, '0')}`, prio: (['p1', 'p2', 'p3'] as const)[alea(3)] ?? 'p3', debut: alea(4), duree: 1 + alea(3), etp: 1 + alea(4) })
      const p = propose(monter(specs), 3 + alea(4))
      decales += p.decalages.length
      restants += p.restants.length
    }
    expect(decales).toBeGreaterThan(20)
    expect(restants).toBeGreaterThan(5)
  })
})
