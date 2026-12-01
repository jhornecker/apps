import { describe, expect, it } from 'vitest'
import {
  absorber, besoinParTrimestre, calculerCapacite, capaciteParTrimestre, chargerLots, confianceMoyenne, fractionTrimestre, GabaritSquad, PARAMETRES_CAF_PAR_DEFAUT,
  proposerNouvellesSquads, suiteDeTrimestres, type EntreeCalculCapacite, type InitiativeCapacite, type Trimestre,
} from '../src/index.ts'

const P = PARAMETRES_CAF_PAR_DEFAUT
const DIGITAL = GabaritSquad.parse({ code: 'squad_digital', nominal: { lead: 1, dev: 3, qa: 1 }, coutAnnuel: 880000, coutExtensionPersonneAn: 100000 })
const T = suiteDeTrimestres('2027-T1', 8)
const JH_DEV = 44 // 1 dev par trimestre : 55 j × 0,8

const ini = (id: string, charge: number | null, extra: Partial<InitiativeCapacite> = {}): InitiativeCapacite => ({
  id, titre: `Initiative ${id}`, statut: 'en_instruction', priorite: 'p2', rang: null, taille: null, chargeJh: charge, confiance: 'moyenne', accompagnementPct: null, lots: [], ...extra,
})
const entree = (initiatives: InitiativeCapacite[], placements: EntreeCalculCapacite['placements'], extra: Partial<EntreeCalculCapacite> = {}): EntreeCalculCapacite => ({
  portefeuille: 'digital', trimestres: T, parametres: P, gabarits: [DIGITAL], enveloppe: 2, squads: [], prets: [], initiatives, accompagnementDefaut: null, placements, scenarioElu: false, ...extra,
})

describe('chargerLots : tailles et charges (RG-CAP-06)', () => {
  it('une initiative sans lot a un lot implicite chiffré par sa taille', () => {
    const l = chargerLots([ini('INI-001', null, { taille: 'M' })], P, null)
    expect(l).toMatchObject([{ cle: 'INI-001', implicite: true, chargeJh: 150, origineCharge: 'initiative' }])
  })
  it('un lot sans taille propre reçoit la part de l’initiative quand aucun lot n’a la sienne, sans double compte', () => {
    const lots = [{ id: 'INI-001-L1', titre: 'a', statut: 'a_planifier' as const, taille: null, chargeJh: null, confiance: null }, { id: 'INI-001-L2', titre: 'b', statut: 'a_planifier' as const, taille: null, chargeJh: null, confiance: null }, { id: 'INI-001-L3', titre: 'c', statut: 'abandonne' as const, taille: null, chargeJh: null, confiance: null }]
    const l = chargerLots([ini('INI-001', null, { taille: 'L', lots })], P, null)
    expect(l.map((x) => [x.cle, x.chargeJh, x.origineCharge])).toEqual([['INI-001-L1', 200, 'repartie'], ['INI-001-L2', 200, 'repartie']])
  })
  it('si un lot a sa propre taille, les autres sont non chiffrés (exclus et comptés)', () => {
    const lots = [{ id: 'INI-001-L1', titre: 'a', statut: 'a_planifier' as const, taille: 'S' as const, chargeJh: null, confiance: 'haute' as const }, { id: 'INI-001-L2', titre: 'b', statut: 'a_planifier' as const, taille: null, chargeJh: null, confiance: null }]
    const l = chargerLots([ini('INI-001', null, { taille: 'XL', lots })], P, null)
    expect(l.map((x) => [x.cle, x.chargeJh])).toEqual([['INI-001-L1', 60], ['INI-001-L2', null]])
    expect(l[0]?.confiance).toBe('haute')
    expect(l[1]?.confiance).toBe('moyenne')
  })
  it('l’accompagnement de l’initiative l’emporte sur le défaut du portefeuille, 0 sans défaut', () => {
    expect(chargerLots([ini('INI-001', 10, { accompagnementPct: 40 })], P, 20)[0]?.accompagnementPct).toBe(40)
    expect(chargerLots([ini('INI-001', 10)], P, 20)[0]?.accompagnementPct).toBe(20)
    expect(chargerLots([ini('INI-001', 10)], P, null)[0]?.accompagnementPct).toBe(0)
  })
  it('une initiative abandonnée sans lot est écartée', () => {
    expect(chargerLots([ini('INI-001', 10, { statut: 'abandonnee' })], P, null)).toEqual([])
  })
})

describe('besoin par trimestre', () => {
  it('répartit uniformément la charge sur la durée du placement et convertit en dev', () => {
    const lots = chargerLots([ini('INI-001', 4 * 2 * JH_DEV)], P, null)
    const b = besoinParTrimestre(lots, { 'INI-001': { debut: '2027-T2', duree: 4 } }, T, P)
    expect(b.parTrimestre.map((x) => Math.round(x.dev * 100) / 100)).toEqual([0, 2, 2, 2, 2, 0, 0, 0])
    expect(b.parTrimestre[1]?.lots).toEqual(['INI-001'])
  })
  it('sépare les lots à placer et les non chiffrés', () => {
    const lots = chargerLots([ini('INI-001', 100), ini('INI-002', null)], P, null)
    const b = besoinParTrimestre(lots, {}, T, P)
    expect(b.aPlacer.map((l) => l.cle)).toEqual(['INI-001'])
    expect(b.nonChiffres.map((l) => l.cle)).toEqual(['INI-002'])
  })
  it('la confiance moyenne pèse par la charge et ignore les lots sans confiance', () => {
    const c = confianceMoyenne([{ chargeJh: 300, confiance: 'haute' }, { chargeJh: 100, confiance: 'faible' }, { chargeJh: 50, confiance: null }, { chargeJh: null, confiance: 'haute' }])
    expect(c).toMatchObject({ moyenne: 2.5, niveau: 'haute', lotsPris: 2, sansConfiance: 1 })
    expect(confianceMoyenne([]).moyenne).toBeNull()
  })
})

describe('capacité des squads', () => {
  it('prorate un engagement sur les mois du trimestre', () => {
    expect(fractionTrimestre('2027-T3', '2027-07', '2028-06')).toBe(1)
    expect(fractionTrimestre('2027-T2', '2027-05', '2027-12')).toBeCloseTo(2 / 3)
    expect(fractionTrimestre('2027-T1', '2027-07', '2028-06')).toBe(0)
  })
  it('enveloppe + squads du scénario − squads prêtées, en personnes', () => {
    const base = { trimestres: T, parametres: P, gabarits: [DIGITAL], enveloppe: 2, squads: [], prets: [] }
    expect(capaciteParTrimestre(base)[0]).toMatchObject({ squads: 2, nominal: 10, etendue: 14 })
    const avec = capaciteParTrimestre({ ...base, squads: [{ code: 'D3', debut: '2027-07', fin: '2028-06', gabarit: null, pretePar: null, decision: null }] })
    expect(avec.map((c) => c.nominal)).toEqual([10, 10, 15, 15, 15, 15, 10, 10])
    const pret = capaciteParTrimestre({ ...base, prets: [{ debut: '2027-01', fin: '2027-06' }] })
    expect(pret.map((c) => c.squads)).toEqual([1, 1, 2, 2, 2, 2, 2, 2])
  })
  it('sans enveloppe : aucune capacité (alerte au calcul)', () => {
    expect(capaciteParTrimestre({ trimestres: T, parametres: P, gabarits: [DIGITAL], enveloppe: null, squads: [], prets: [] })[0]?.nominal).toBe(0)
  })
})

describe('absorption nominal → extension → nouvelle squad (RG-CAP-01 à 03)', () => {
  const caps = capaciteParTrimestre({ trimestres: T, parametres: P, gabarits: [DIGITAL], enveloppe: 2, squads: [], prets: [] }) // 10 nominal, 14 étendue
  it('classe chaque trimestre : nominal, étendu, ne rentre pas', () => {
    const l = absorber([0, 10, 10.1, 14, 14.5], caps)
    expect(l.slice(0, 5).map((x) => x.etat)).toEqual(['nominal', 'nominal', 'etendu', 'etendu', 'ne_rentre_pas'])
    expect(l[2]?.renfort).toBeCloseTo(0.1)
    expect(l[4]).toMatchObject({ excedent: 0.5 })
    expect(l[0]?.inoccupee).toBe(10)
  })
  it('une nouvelle squad n’est proposée que si l’excédent occupe 70 % de sa capacité nominale sur 12 mois', () => {
    // 6 dev d'excédent sur 4 trimestres, une squad nominale de 5 : 100 % d'occupation, une seule squad tient le seuil
    expect(proposerNouvellesSquads([6, 6, 6, 6, 0, 0, 0, 0], T, P, 5, 7)).toMatchObject([{ debut: '2027-T1', debutMois: '2027-01', finMois: '2027-12', nombre: 1 }])
    // pic d'un trimestre : 25 % seulement, aucune squad
    expect(proposerNouvellesSquads([6, 0, 0, 0, 0, 0, 0, 0], T, P, 5, 7)).toEqual([])
    // seuil à la limite : 3 trimestres pleins sur 4 = 75 %
    expect(proposerNouvellesSquads([5, 5, 5, 0, 0, 0, 0, 0], T, P, 5, 7)).toHaveLength(1)
    // 2 trimestres sur 4 = 50 % : refusé
    expect(proposerNouvellesSquads([5, 5, 0, 0, 0, 0, 0, 0], T, P, 5, 7)).toEqual([])
  })
  it('M3 : un pic soutenu en fin de fenêtre est proposé, l’occupation étant calculée sur les seuls trimestres connus', () => {
    const P2 = { ...P, engagementMinMois: 12 }
    // 20 dev d'excédent aux 2 derniers trimestres (nominal 5, étendu 7) : avant correction, `[]` (occupation 0,5 par construction)
    expect(proposerNouvellesSquads([0, 0, 0, 0, 0, 0, 20, 20], T, P2, 5, 7)).toMatchObject([{ debut: T[6], debutMois: '2028-07', finMois: '2029-06', nombre: 5, occupation: 0.8 }])
    // même excédent en milieu de fenêtre (résultat inchangé)
    expect(proposerNouvellesSquads([0, 0, 20, 20, 20, 20, 0, 0], T, P2, 5, 7)).toMatchObject([{ debut: T[2], nombre: 5, occupation: 0.8 }])
    // dernier trimestre seul, sous le seuil de la capacité nominale : aucune squad
    expect(proposerNouvellesSquads([0, 0, 0, 0, 0, 0, 0, 1], T, P2, 5, 7)).toEqual([])
  })
  it('propose plusieurs squads quand le besoin le justifie', () => {
    const r = proposerNouvellesSquads([10, 10, 10, 10, 0, 0, 0, 0], T, P, 5, 7)
    expect(r.reduce((s, n) => s + n.nombre, 0)).toBe(2)
  })
})

describe('calculerCapacite : verdict, propositions, recrutement, coût', () => {
  const placer = (cle: string, debut: Trimestre, duree: number) => ({ [cle]: { debut, duree } })
  it('ça rentre en nominal', () => {
    const v = calculerCapacite(entree([ini('INI-001', 8 * JH_DEV * 2)], placer('INI-001', '2027-T1', 2)))
    expect(v.verdict).toBe('nominal')
    expect(v.propositions).toEqual([])
    expect(v.recrutement).toMatchObject({ totalSquads: 0, renforts: [] })
    expect(v.cout.total.nouvelles).toBe(0)
    expect(v.cout.total.existantes).toBe(2 * 880000 * 2) // deux squads, huit trimestres = deux ans
  })
  it('ça rentre en étendu : renfort sur les trimestres concernés, coût d’extension', () => {
    const v = calculerCapacite(entree([ini('INI-001', 12 * JH_DEV * 2)], placer('INI-001', '2027-T1', 2)))
    expect(v.verdict).toBe('etendu')
    expect(v.trimestres.slice(0, 2).map((t) => [t.etat, t.renfort])).toEqual([['etendu', 2], ['etendu', 2]])
    expect(v.recrutement.renforts).toEqual([{ trimestre: '2027-T1', profil: 'dev', personnes: 2 }, { trimestre: '2027-T2', profil: 'dev', personnes: 2 }])
    expect(v.cout.total.extensions).toBe(Math.round((2 * 100000) / 4) * 2)
  })
  it('un pic court ne rentre pas : pas de squad, on propose de décaler les moins prioritaires, nommées', () => {
    const v = calculerCapacite(entree(
      [ini('INI-001', 8 * JH_DEV, { priorite: 'p1', rang: 1 }), ini('INI-002', 8 * JH_DEV, { priorite: 'p3' }), ini('INI-003', 8 * JH_DEV, { priorite: 'p2' })],
      { ...placer('INI-001', '2027-T1', 1), ...placer('INI-002', '2027-T1', 1), ...placer('INI-003', '2027-T1', 1) },
    ))
    expect(v.verdict).toBe('ne_rentre_pas')
    expect(v.nouvellesSquads).toEqual([])
    expect(v.propositions.map((p) => p.type)).toEqual(['decaler'])
    expect(v.propositions[0]?.cibles.map((c) => c.initiative)).toEqual(['INI-002', 'INI-003']) // la P1 n'est jamais nommée avant les autres ; on s'arrête quand l'excédent est libéré
  })
  it('une charge soutenue appelle une nouvelle squad, engagée 12 mois et coûtée sur toute la durée', () => {
    const v = calculerCapacite(entree([ini('INI-001', 20 * JH_DEV * 4)], placer('INI-001', '2027-T1', 4)))
    expect(v.nouvellesSquads).toMatchObject([{ debut: '2027-T1', nombre: 1, finMois: '2027-12' }])
    expect(v.propositions.map((p) => p.type)).toEqual(['ajouter_squad'])
    expect(v.recrutement).toMatchObject({ totalSquads: 1, squads: [{ annee: 2027, nombre: 1 }] })
    expect(v.cout.engagementNouvelles).toBe(880000)
    expect(v.cout.total.nouvelles).toBe(880000)
  })
  it('propose d’abord d’allonger les initiatives en cours dans la tolérance, avant la squad', () => {
    const v = calculerCapacite(entree(
      [ini('INI-001', 20 * JH_DEV * 4, { lots: [{ id: 'INI-001-L1', titre: 'a', statut: 'en_cours', taille: null, chargeJh: 20 * JH_DEV * 4, confiance: null }] })],
      placer('INI-001-L1', '2027-T1', 4),
    ))
    expect(v.propositions.map((p) => p.type)).toEqual(['allonger', 'ajouter_squad'])
    expect(v.propositions[0]?.cibles).toEqual([{ initiative: 'INI-001', titre: 'Initiative INI-001', lots: ['INI-001-L1'] }])
  })
  it('un lot sans taille est exclu et compté ; un lot sans placement est « à placer » (alertes, jamais un refus)', () => {
    const v = calculerCapacite(entree([ini('INI-001', null), ini('INI-002', 100)], {}))
    expect(v.nonChiffres).toEqual([{ cle: 'INI-001', initiative: 'INI-001' }])
    expect(v.aPlacer).toEqual([{ cle: 'INI-002', initiative: 'INI-002' }])
    expect(v.alertes.map((a) => a.code)).toEqual(expect.arrayContaining(['non_chiffres', 'a_placer']))
    expect(v.verdict).toBe('nominal')
  })
  it('le % d’accompagnement réduit le recrutement et le coût, jamais le verdict', () => {
    const sans = calculerCapacite(entree([ini('INI-001', 12 * JH_DEV * 2)], placer('INI-001', '2027-T1', 2)))
    const avec = calculerCapacite(entree([ini('INI-001', 12 * JH_DEV * 2, { accompagnementPct: 50 })], placer('INI-001', '2027-T1', 2)))
    expect(avec.verdict).toBe(sans.verdict)
    expect(avec.trimestres[0]?.etat).toBe('etendu')
    expect(avec.recrutement.renforts).toEqual([]) // 6 dev internes sur 10 de nominal
    expect(avec.cout.total.extensions).toBe(0)
    expect(sans.cout.total.extensions).toBeGreaterThan(0)
  })
  it('un portefeuille sans enveloppe ni gabarit lève des alertes et ne plante pas', () => {
    const v = calculerCapacite(entree([ini('INI-001', 100)], placer('INI-001', '2027-T1', 1), { enveloppe: null, gabarits: [] }))
    expect(v.alertes.map((a) => a.code)).toEqual(expect.arrayContaining(['gabarit_manquant', 'enveloppe_manquante']))
    expect(v.verdict).toBe('ne_rentre_pas')
  })
  it('squads du scénario : proposées si le scénario n’est pas élu, engagées sinon ; engagement court et emprunt non tracé signalés', () => {
    const squads = [{ code: 'D3', debut: '2027-07' as const, fin: '2027-09' as const, gabarit: null, pretePar: null, decision: null }, { code: 'E1', debut: '2027-01' as const, fin: '2027-12' as const, gabarit: null, pretePar: 'finance', decision: null }]
    const non = calculerCapacite(entree([], {}, { squads }))
    expect(non.squads.map((s) => s.etat)).toEqual(['proposee', 'proposee'])
    expect(non.alertes.map((a) => `${a.code}:${a.objet}`)).toEqual(expect.arrayContaining(['engagement_court:D3', 'emprunt_non_trace:E1']))
    const elu = calculerCapacite(entree([], {}, { squads, scenarioElu: true }))
    expect(elu.squads.map((s) => s.etat)).toEqual(['engagee', 'engagee'])
    expect(elu.squads[0]?.finEffective).toBe('2028-06')
    // la squad empruntée est comptée chez le prêteur : aucun coût pour l'emprunteur
    expect(non.cout.total.nouvelles).toBe(880000)
  })
  it('une squad libérable est signalée quand son engagement minimum est passé et qu’elle est inoccupée', () => {
    const squads = [{ code: 'D3', debut: '2027-01' as const, fin: '2028-12' as const, gabarit: null, pretePar: null, decision: null }]
    const v = calculerCapacite(entree([], {}, { squads }))
    expect(v.squads[0]?.liberable).toBe('2028-T1')
    expect(v.alertes.map((a) => a.code)).toContain('squad_liberable')
  })
})

describe('propriétés du moteur', () => {
  const graine = (s: number) => () => {
    s |= 0
    s = (s + 0x6d2b79f5) | 0
    let t = Math.imul(s ^ (s >>> 15), 1 | s)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
  const tirer = (seed: number) => {
    const r = graine(seed)
    const n = 1 + Math.floor(r() * 8)
    const initiatives: InitiativeCapacite[] = []
    const placements: Record<string, { debut: Trimestre; duree: number }> = {}
    for (let i = 0; i < n; i++) {
      const id = `INI-${String(i + 1).padStart(3, '0')}`
      initiatives.push(ini(id, r() < 0.15 ? null : Math.round(r() * 3000), { priorite: (['p1', 'p2', 'p3'] as const)[Math.floor(r() * 3)] ?? 'p2' }))
      if (r() < 0.9) placements[id] = { debut: T[Math.floor(r() * 6)] ?? '2027-T1', duree: 1 + Math.floor(r() * 4) }
    }
    return { initiatives, placements, enveloppe: Math.floor(r() * 4) }
  }
  const GRAINES = Array.from({ length: 60 }, (_, i) => i + 1)

  it('déterminisme : l’ordre des initiatives ne change pas le résultat', () => {
    for (const s of GRAINES) {
      const { initiatives, placements, enveloppe } = tirer(s)
      const a = calculerCapacite(entree(initiatives, placements, { enveloppe }))
      const b = calculerCapacite(entree([...initiatives].reverse(), placements, { enveloppe }))
      expect(JSON.stringify(b)).toBe(JSON.stringify(a))
      expect(JSON.stringify(calculerCapacite(entree(initiatives, placements, { enveloppe })))).toBe(JSON.stringify(a))
    }
  })
  it('conservation : la charge répartie sur les trimestres égale celle des lots placés dans la fenêtre', () => {
    for (const s of GRAINES) {
      const { initiatives, placements } = tirer(s)
      const lots = chargerLots(initiatives, P, null)
      const b = besoinParTrimestre(lots, placements, suiteDeTrimestres('2027-T1', 20), P)
      const attendu = lots.filter((l) => l.chargeJh !== null && placements[l.cle] !== undefined).reduce((t, l) => t + (l.chargeJh ?? 0), 0)
      expect(b.parTrimestre.reduce((t, x) => t + x.jh, 0)).toBeCloseTo(attendu, 6)
    }
  })
  it('monotonie : une squad de plus n’aggrave jamais le verdict, une charge doublée ne l’améliore jamais', () => {
    const rang = { nominal: 0, etendu: 1, ne_rentre_pas: 2 } as const
    for (const s of GRAINES) {
      const { initiatives, placements, enveloppe } = tirer(s)
      const base = calculerCapacite(entree(initiatives, placements, { enveloppe }))
      const plus = calculerCapacite(entree(initiatives, placements, { enveloppe: enveloppe + 1 }))
      expect(rang[plus.verdict]).toBeLessThanOrEqual(rang[base.verdict])
      base.trimestres.forEach((t, i) => expect(rang[plus.trimestres[i]?.etat ?? 'ne_rentre_pas']).toBeLessThanOrEqual(rang[t.etat]))
      const double = calculerCapacite(entree(initiatives.map((i) => ({ ...i, chargeJh: i.chargeJh === null ? null : i.chargeJh * 2 })), placements, { enveloppe }))
      expect(rang[double.verdict]).toBeGreaterThanOrEqual(rang[base.verdict])
    }
  })
  it('cohérence : l’état de chaque trimestre découle du besoin et de la capacité ; l’excédent n’existe que s’il ne rentre pas', () => {
    for (const s of GRAINES) {
      const { initiatives, placements, enveloppe } = tirer(s)
      const v = calculerCapacite(entree(initiatives, placements, { enveloppe }))
      for (const t of v.trimestres) {
        if (t.etat === 'nominal') expect(t.besoin).toBeLessThanOrEqual(t.capaciteNominale + 0.011)
        if (t.etat === 'etendu') expect(t.excedent).toBe(0)
        if (t.etat === 'ne_rentre_pas') expect(t.excedent).toBeGreaterThan(0)
      }
    }
  })
})
