import { describe, expect, it } from 'vitest'
import {
  clePaire, comparerIds, detecterAdherences, ParametrageAdherences, ParametragePortefeuilles, PARAMETRAGE_ADHERENCES_PAR_DEFAUT, pairesRelieesParDependance,
  conflitDePriorite, conflitOuvert, conflitsDePriorite, evaluerPaireInitiatives, FACTEUR_SCORE_ELEVE, scoreAdherenceEleve, filtreObligatoire, optionsDoublon, ordreMatrice, plusAdherentes, plusPetitId, poidsDe, scoresCumules, signauxActifs, type ContexteAdherences, type InitiativeAdherence, type Placement,
} from '../src/index.ts'

const touche = (cible: string, nature: 'cree' | 'modifie' | 'decommissionne' = 'modifie') => ({ type: 'touche', cible, nature }) as never
const lot = (id: string, liens: unknown[] = [], statut = 'a_planifier') => ({ id: id as never, statut: statut as never, liens: liens as never })
const ini = (id: string, surcharge: Partial<InitiativeAdherence> = {}): InitiativeAdherence => ({ id: id as never, statut: 'en_instruction', lots: [], liens: [], ...surcharge })
const place = (debut: string, duree = 1): Placement => ({ debut: debut as never, duree })
const contexte = (surcharge: Partial<ContexteAdherences> = {}): ContexteAdherences => ({
  placements: {}, parametrage: PARAMETRAGE_ADHERENCES_PAR_DEFAUT, extensions: ['architecture'], capacitesDeGap: new Map(), capacitesDApplication: new Map(),
  reliees: new Set(), qualifiees: [], ...surcharge,
})

describe('paramétrage des adhérences', () => {
  it('prend les valeurs de la spec par défaut : seuil 4, poids de la table, 2 sans recouvrement', () => {
    expect(PARAMETRAGE_ADHERENCES_PAR_DEFAUT).toMatchObject({ seuil: 4, poidsSansRecouvrement: 2, poids: [] })
    expect(poidsDe(PARAMETRAGE_ADHERENCES_PAR_DEFAUT, 'meme_application')).toBe(4)
    expect(poidsDe(PARAMETRAGE_ADHERENCES_PAR_DEFAUT, 'decommission_croisee')).toBe(5)
    expect(poidsDe(PARAMETRAGE_ADHERENCES_PAR_DEFAUT, 'meme_gap')).toBe(2)
    expect(poidsDe(PARAMETRAGE_ADHERENCES_PAR_DEFAUT, 'meme_regle_en_ecart')).toBe(2)
    expect(poidsDe(PARAMETRAGE_ADHERENCES_PAR_DEFAUT, 'meme_capacite')).toBe(1)
    expect(poidsDe(PARAMETRAGE_ADHERENCES_PAR_DEFAUT, 'meme_equipe')).toBe(3)
  })
  it('un poids paramétré l\'emporte, les autres gardent leur défaut', () => {
    const p = ParametrageAdherences.parse({ seuil: 6, poids: [{ signal: 'meme_application', poids: 7 }] })
    expect(poidsDe(p, 'meme_application')).toBe(7)
    expect(poidsDe(p, 'decommission_croisee')).toBe(5)
  })
  it('refuse un signal en double, un signal inconnu, un seuil nul', () => {
    expect(ParametrageAdherences.safeParse({ poids: [{ signal: 'meme_gap', poids: 1 }, { signal: 'meme_gap', poids: 2 }] }).success).toBe(false)
    expect(ParametrageAdherences.safeParse({ poids: [{ signal: 'meme_couleur', poids: 1 }] }).success).toBe(false)
    expect(ParametrageAdherences.safeParse({ seuil: 0 }).success).toBe(false)
  })
  it('fait partie du paramétrage des portefeuilles, avec ses défauts', () => {
    expect(ParametragePortefeuilles.parse({}).adherences.seuil).toBe(4)
  })
  it('sans l\'extension Architecture, seuls les signaux du cœur existent', () => {
    expect(signauxActifs([])).toEqual(['meme_application', 'decommission_croisee'])
    expect(signauxActifs(['architecture'])).toEqual(['meme_application', 'decommission_croisee', 'meme_gap', 'meme_regle_en_ecart', 'meme_capacite'])
  })
})

describe('ordre et clés des ID', () => {
  it('compare les ID numériquement', () => {
    expect(comparerIds('INI-009', 'INI-010')).toBeLessThan(0)
    expect(plusPetitId('INI-010', 'INI-009')).toBe('INI-009')
    expect(clePaire('INI-010', 'INI-009')).toBe('INI-009|INI-010')
  })
})

describe('meme_application (RG-ADH-01)', () => {
  const a = ini('INI-001', { lots: [lot('INI-001-L1', [touche('APP-001')])] })
  const b = ini('INI-002', { lots: [lot('INI-002-L1', [touche('APP-001')])] })

  it('pèse 4 avec recouvrement des périodes et la paire est proposée au seuil 4', () => {
    const r = detecterAdherences([a, b], contexte({ placements: { 'INI-001-L1': place('2027-T1', 2), 'INI-002-L1': place('2027-T2', 2) } }))
    expect(r).toHaveLength(1)
    expect(r[0]).toMatchObject({ a: 'INI-001', b: 'INI-002', lotA: 'INI-001-L1', lotB: 'INI-002-L1', score: 4, etat: 'proposee', qualification: null })
    expect(r[0]?.signaux).toEqual([{ code: 'meme_application', poids: 4, elements: ['APP-001'] }])
  })
  it('pèse 2 sans recouvrement : sous le seuil, non proposée', () => {
    expect(detecterAdherences([a, b], contexte({ placements: { 'INI-001-L1': place('2027-T1'), 'INI-002-L1': place('2027-T4') } }))).toEqual([])
  })
  it('pèse 2 quand une période manque (recouvrement non démontré)', () => {
    expect(detecterAdherences([a, b], contexte({ placements: { 'INI-001-L1': place('2027-T1') } }))).toEqual([])
    const bas = ParametrageAdherences.parse({ seuil: 2 })
    expect(detecterAdherences([a, b], contexte({ parametrage: bas }))[0]?.score).toBe(2)
  })
  it('le seuil paramétré s\'applique : relevé à 5, la paire à 4 n\'est plus proposée', () => {
    const r = detecterAdherences([a, b], contexte({ parametrage: ParametrageAdherences.parse({ seuil: 5 }), placements: { 'INI-001-L1': place('2027-T1'), 'INI-002-L1': place('2027-T1') } }))
    expect(r).toEqual([])
  })
  it('un poids paramétré change le score', () => {
    const p = ParametrageAdherences.parse({ poids: [{ signal: 'meme_application', poids: 9 }] })
    expect(detecterAdherences([a, b], contexte({ parametrage: p, placements: { 'INI-001-L1': place('2027-T1'), 'INI-002-L1': place('2027-T1') } }))[0]?.score).toBe(9)
  })
  it('un poids à 0 neutralise le signal : le score reste sous le seuil, mais la paire qualifiée garde son signal et un score nul', () => {
    const p = ParametrageAdherences.parse({ seuil: 1, poids: [{ signal: 'meme_application', poids: 0 }], poidsSansRecouvrement: 0 })
    expect(detecterAdherences([a, b], contexte({ parametrage: p }))).toEqual([])
    const q = [{ a: 'INI-001' as never, b: 'INI-002' as never, qualification: 'voisinage' as const, signaux: ['meme_application' as const] }]
    const [r] = detecterAdherences([a, b], contexte({ parametrage: p, qualifiees: q }))
    expect(r?.signaux).toHaveLength(1)
    expect(r?.score).toBe(0)
  })
  it('compte une seule fois le signal, quel que soit le nombre d\'applications communes', () => {
    const c = ini('INI-001', { lots: [lot('INI-001-L1', [touche('APP-001'), touche('APP-002')])] })
    const d = ini('INI-002', { lots: [lot('INI-002-L1', [touche('APP-002'), touche('APP-001')])] })
    const r = detecterAdherences([c, d], contexte({ placements: { 'INI-001-L1': place('2027-T1'), 'INI-002-L1': place('2027-T1') } }))
    expect(r[0]?.score).toBe(4)
    expect(r[0]?.signaux[0]?.elements).toEqual(['APP-001', 'APP-002'])
  })
})

describe('decommission_croisee', () => {
  const placements = { 'INI-001': place('2027-T1'), 'INI-002': place('2027-T1') }
  it('s\'ajoute à meme_application : 5 + 4', () => {
    const a = ini('INI-001', { liens: [touche('APP-001', 'decommissionne')] })
    const b = ini('INI-002', { liens: [touche('APP-001', 'modifie')] })
    const r = detecterAdherences([a, b], contexte({ placements }))
    expect(r[0]?.signaux.map((s) => s.code)).toEqual(['meme_application', 'decommission_croisee'])
    expect(r[0]?.score).toBe(9)
  })
  it('vaut aussi quand l\'autre crée l\'application, dans l\'autre sens', () => {
    const a = ini('INI-001', { liens: [touche('APP-001', 'cree')] })
    const b = ini('INI-002', { liens: [touche('APP-001', 'decommissionne')] })
    expect(detecterAdherences([a, b], contexte({ placements }))[0]?.signaux.map((s) => s.code)).toContain('decommission_croisee')
  })
  it('ne vaut pas quand les deux décommissionnent la même application', () => {
    const a = ini('INI-001', { liens: [touche('APP-001', 'decommissionne')] })
    const b = ini('INI-002', { liens: [touche('APP-001', 'decommissionne')] })
    expect(detecterAdherences([a, b], contexte({ placements }))[0]?.signaux.map((s) => s.code)).toEqual(['meme_application'])
  })
})

describe('niveau des lots remonté à l\'initiative', () => {
  it('le score d\'une paire est celui de sa meilleure paire de lots, et toutes les paires au seuil sont rendues', () => {
    const a = ini('INI-001', { lots: [lot('INI-001-L1', [touche('APP-001')]), lot('INI-001-L2', [touche('APP-002', 'decommissionne')])] })
    const b = ini('INI-002', { lots: [lot('INI-002-L1', [touche('APP-001')]), lot('INI-002-L2', [touche('APP-002')])] })
    const placements = { 'INI-001-L1': place('2027-T1'), 'INI-002-L1': place('2027-T1'), 'INI-001-L2': place('2027-T1'), 'INI-002-L2': place('2027-T1') }
    const [r] = detecterAdherences([a, b], contexte({ placements }))
    expect(r).toMatchObject({ lotA: 'INI-001-L2', lotB: 'INI-002-L2', score: 9 })
    expect(r?.parLots.map((p) => [p.a, p.b, p.score])).toEqual([['INI-001-L1', 'INI-002-L1', 4], ['INI-001-L2', 'INI-002-L2', 9]])
  })
  it('un lot abandonné ne compte pas ; une initiative dont tous les lots sont abandonnés n\'a aucun signal du cœur', () => {
    const a = ini('INI-001', { lots: [lot('INI-001-L1', [touche('APP-001')], 'abandonne')] })
    const b = ini('INI-002', { lots: [lot('INI-002-L1', [touche('APP-001')])] })
    expect(detecterAdherences([a, b], contexte({ parametrage: ParametrageAdherences.parse({ seuil: 1 }) }))).toEqual([])
  })
  it('un touche d\'initiative vaut pour tous ses lots (union avec ceux du lot)', () => {
    const a = ini('INI-001', { liens: [touche('APP-001')], lots: [lot('INI-001-L1'), lot('INI-001-L2')] })
    const b = ini('INI-002', { lots: [lot('INI-002-L1', [touche('APP-001')])] })
    const placements = { 'INI-001-L1': place('2027-T1'), 'INI-001-L2': place('2027-T3'), 'INI-002-L1': place('2027-T1') }
    const [r] = detecterAdherences([a, b], contexte({ placements }))
    expect(r).toMatchObject({ lotA: 'INI-001-L1', lotB: 'INI-002-L1', score: 4 })
  })
  it('une initiative sans lot est son propre lot implicite', () => {
    const a = ini('INI-001', { liens: [touche('APP-001')] })
    const b = ini('INI-002', { liens: [touche('APP-001')] })
    expect(detecterAdherences([a, b], contexte({ placements: { 'INI-001': place('2027-T1'), 'INI-002': place('2027-T1') } }))[0]).toMatchObject({ lotA: 'INI-001', lotB: 'INI-002' })
  })
  it('une initiative ne forme jamais de paire avec elle-même', () => {
    const a = ini('INI-001', { lots: [lot('INI-001-L1', [touche('APP-001')]), lot('INI-001-L2', [touche('APP-001')])] })
    expect(detecterAdherences([a], contexte())).toEqual([])
  })
})

describe('signaux de l\'extension Architecture', () => {
  const vise = (g: string) => ({ type: 'vise', cible: g, niveau: 'reduit' }) as never
  const ecart = (r: string) => ({ type: 'evaluee_sur', cible: r, evaluation: 'ecart' }) as never
  const conforme = (r: string) => ({ type: 'evaluee_sur', cible: r, evaluation: 'conforme' }) as never
  const a = ini('INI-001', { liens: [vise('G-01'), ecart('REG-SAAS-02'), touche('APP-001')] })
  const b = ini('INI-002', { liens: [vise('G-01'), ecart('REG-SAAS-02')] })

  it('meme_gap (2) et meme_regle_en_ecart (2) : 4, proposée', () => {
    const [r] = detecterAdherences([a, b], contexte())
    expect(r?.signaux).toEqual([{ code: 'meme_gap', poids: 2, elements: ['G-01'] }, { code: 'meme_regle_en_ecart', poids: 2, elements: ['REG-SAAS-02'] }])
    expect(r).toMatchObject({ score: 4, etat: 'proposee', lotA: null })
  })
  it('une règle conforme d\'un côté n\'est pas un écart', () => {
    const c = ini('INI-002', { liens: [conforme('REG-SAAS-02')] })
    expect(detecterAdherences([a, c], contexte())).toEqual([])
  })
  it('meme_capacite (1) par les gaps visés ou les applications touchées', () => {
    const x = ini('INI-001', { liens: [vise('G-01')] })
    const y = ini('INI-002', { liens: [touche('APP-009')] })
    const c = contexte({ parametrage: ParametrageAdherences.parse({ seuil: 1 }), capacitesDeGap: new Map([['G-01', ['CAP-10']]]), capacitesDApplication: new Map([['APP-009', ['CAP-10']]]) })
    expect(detecterAdherences([x, y], c)[0]?.signaux).toEqual([{ code: 'meme_capacite', poids: 1, elements: ['CAP-10'] }])
  })
  it('extension inactive : aucun signal d\'architecture, aucune trace', () => {
    expect(detecterAdherences([a, b], contexte({ extensions: [] }))).toEqual([])
    const c = contexte({ extensions: [], parametrage: ParametrageAdherences.parse({ seuil: 1 }) })
    expect(detecterAdherences([a, b], c)).toEqual([])
  })
  it('meme_equipe n\'est jamais produit (aucune squad avant l\'extension Capacité)', () => {
    const tout = detecterAdherences([a, b], contexte({ extensions: ['architecture'] }))
    expect(tout.flatMap((r) => r.signaux.map((s) => s.code))).not.toContain('meme_equipe')
  })
})

describe('paires déjà reliées (RG-ADH-02)', () => {
  const a = ini('INI-001', { liens: [touche('APP-001')] })
  const b = ini('INI-002', { liens: [touche('APP-001')] })
  const placements = { 'INI-001': place('2027-T1'), 'INI-002': place('2027-T1') }

  it('une paire reliée par depend_de, dans un sens ou l\'autre, n\'est pas proposée', () => {
    expect(detecterAdherences([a, b], contexte({ placements, reliees: pairesRelieesParDependance([{ sourceInitiative: 'INI-002', cibleInitiative: 'INI-001' }]) }))).toEqual([])
    expect(detecterAdherences([a, b], contexte({ placements, reliees: pairesRelieesParDependance([{ sourceInitiative: 'INI-001', cibleInitiative: 'INI-002' }]) }))).toEqual([])
  })
  it('les dépendances vers une décision ou vers soi ne relient aucune paire', () => {
    expect(pairesRelieesParDependance([{ sourceInitiative: 'INI-001', cibleInitiative: null }, { sourceInitiative: 'INI-001', cibleInitiative: 'INI-001' }]).size).toBe(0)
  })
  it('une paire qualifiée sans nouveau signal est qualifiée, non proposée', () => {
    const q = [{ a: 'INI-001' as never, b: 'INI-002' as never, qualification: 'voisinage' as const, signaux: ['meme_application' as const] }]
    const [r] = detecterAdherences([a, b], contexte({ placements, qualifiees: q }))
    expect(r).toMatchObject({ etat: 'qualifiee', qualification: 'voisinage', nouveauxSignaux: [] })
  })
  it('un nouveau signal la remet à requalifier avec ce seul signal', () => {
    const a2 = ini('INI-001', { liens: [touche('APP-001', 'decommissionne')] })
    const b2 = ini('INI-002', { liens: [touche('APP-001', 'modifie')] })
    const q = [{ a: 'INI-001' as never, b: 'INI-002' as never, qualification: 'voisinage' as const, signaux: ['meme_application' as const] }]
    const [r] = detecterAdherences([a2, b2], contexte({ placements, qualifiees: q }))
    expect(r).toMatchObject({ etat: 'a_requalifier', qualification: 'voisinage', nouveauxSignaux: ['decommission_croisee'] })
  })
  it('une paire qualifiée reste visible même quand plus aucun signal ne la porte', () => {
    const q = [{ a: 'INI-001' as never, b: 'INI-002' as never, qualification: 'conflit' as const, signaux: ['meme_application' as const] }]
    const [r] = detecterAdherences([ini('INI-001'), ini('INI-002')], contexte({ qualifiees: q }))
    expect(r).toMatchObject({ etat: 'qualifiee', score: 0, signaux: [], lotA: null })
  })
})

describe('initiatives finales', () => {
  it('une initiative clôturée ou abandonnée n\'est jamais proposée', () => {
    const a = ini('INI-001', { statut: 'cloturee', liens: [touche('APP-001')] })
    const b = ini('INI-002', { liens: [touche('APP-001')] })
    const c = contexte({ placements: { 'INI-001': place('2027-T1'), 'INI-002': place('2027-T1') } })
    expect(detecterAdherences([a, b], c)).toEqual([])
    expect(detecterAdherences([ini('INI-001', { statut: 'abandonnee', liens: [touche('APP-001')] }), b], c)).toEqual([])
  })
  it('sa qualification posée reste affichée, sans requalification', () => {
    const a = ini('INI-001', { statut: 'cloturee', liens: [touche('APP-001', 'decommissionne')] })
    const b = ini('INI-002', { liens: [touche('APP-001')] })
    const q = [{ a: 'INI-001' as never, b: 'INI-002' as never, qualification: 'doublon' as const, signaux: [] }]
    const [r] = detecterAdherences([a, b], contexte({ qualifiees: q, placements: { 'INI-001': place('2027-T1'), 'INI-002': place('2027-T1') } }))
    expect(r).toMatchObject({ etat: 'qualifiee', nouveauxSignaux: [] })
  })
})

describe('déterminisme (RG-ADH-03) et recalcul limité', () => {
  const tout = [
    ini('INI-003', { liens: [touche('APP-001'), touche('APP-002')] }),
    ini('INI-001', { liens: [touche('APP-001')] }),
    ini('INI-010', { liens: [touche('APP-002', 'decommissionne')] }),
    ini('INI-002', { liens: [touche('APP-002')] }),
  ]
  const placements = Object.fromEntries(tout.map((i) => [i.id, place('2027-T1')]))

  it('mêmes données, mêmes paires, dans le même ordre, quel que soit l\'ordre d\'entrée', () => {
    const r1 = detecterAdherences(tout, contexte({ placements }))
    const r2 = detecterAdherences([...tout].reverse(), contexte({ placements }))
    expect(r2).toEqual(r1)
    expect(detecterAdherences(tout, contexte({ placements }))).toEqual(r1)
    expect(r1.map((r) => `${r.a}|${r.b}`)).toEqual(['INI-001|INI-003', 'INI-002|INI-003', 'INI-002|INI-010', 'INI-003|INI-010'])
  })
  it('parmi limite le calcul aux paires de l\'initiative, identiques à celles du calcul complet', () => {
    const complet = detecterAdherences(tout, contexte({ placements }))
    const limite = detecterAdherences(tout, contexte({ placements, parmi: 'INI-003' as never }))
    expect(limite).toEqual(complet.filter((r) => r.a === 'INI-003' || r.b === 'INI-003'))
    expect(limite.length).toBeGreaterThan(0)
  })
})

describe('évaluation d\'une paire isolée (qualification)', () => {
  const a = ini('INI-001', { liens: [touche('APP-001', 'decommissionne')] })
  const b = ini('INI-002', { liens: [touche('APP-001')] })
  it('rend signaux et score quel que soit l\'état : sous le seuil, reliée, déjà qualifiée', () => {
    const c = contexte({ placements: { 'INI-001': place('2027-T1'), 'INI-002': place('2027-T1') }, reliees: new Set(['INI-001|INI-002']), parametrage: ParametrageAdherences.parse({ seuil: 50 }) })
    expect(evaluerPaireInitiatives([a, b], 'INI-001' as never, 'INI-002' as never, c)).toMatchObject({ score: 9, lotA: 'INI-001', lotB: 'INI-002' })
  })
  it('sans signal : liste vide et score nul ; initiative inconnue : null', () => {
    expect(evaluerPaireInitiatives([ini('INI-001'), ini('INI-002')], 'INI-001' as never, 'INI-002' as never, contexte())).toMatchObject({ score: 0, signaux: [], lotA: null })
    expect(evaluerPaireInitiatives([a], 'INI-001' as never, 'INI-002' as never, contexte())).toBeNull()
  })
})

describe('options d\'un doublon', () => {
  it('fusionner la plus grande dans la plus petite, abandonner l\'une ou l\'autre', () => {
    expect(optionsDoublon({ id: 'INI-010' as never, statut: 'brouillon' }, { id: 'INI-009' as never, statut: 'en_instruction' })).toEqual([
      { code: 'fusionner', initiative: 'INI-010', vers: 'INI-009' }, { code: 'abandonner', initiative: 'INI-009', vers: null }, { code: 'abandonner', initiative: 'INI-010', vers: null },
    ])
  })
  it('une initiative finale n\'en reçoit aucune ; deux finales : aucune option', () => {
    expect(optionsDoublon({ id: 'INI-001' as never, statut: 'cloturee' }, { id: 'INI-002' as never, statut: 'brouillon' })).toEqual([{ code: 'abandonner', initiative: 'INI-002', vers: null }])
    expect(optionsDoublon({ id: 'INI-001' as never, statut: 'cloturee' }, { id: 'INI-002' as never, statut: 'abandonnee' })).toEqual([])
  })
})

describe('aides de la matrice (L4-E03-F03)', () => {
  it('ordonne par portefeuille (à rattacher en dernier) puis par ID numérique', () => {
    const l = [{ id: 'INI-010', portefeuille: 'digital' }, { id: 'INI-002', portefeuille: null }, { id: 'INI-009', portefeuille: 'digital' }, { id: 'INI-020', portefeuille: 'conformite' }]
    expect(ordreMatrice(l).map((i) => i.id)).toEqual(['INI-020', 'INI-009', 'INI-010', 'INI-002'])
  })
  it('exige un filtre de portefeuille au-delà de 150 initiatives, pas avant, pas avec un filtre', () => {
    expect(filtreObligatoire(150, [])).toBe(false)
    expect(filtreObligatoire(151, [])).toBe(true)
    expect(filtreObligatoire(151, ['digital'])).toBe(false)
  })
  it('cumule les scores des seules adhérences non qualifiées', () => {
    const m = scoresCumules([{ a: 'INI-001', b: 'INI-002', score: 4, etat: 'proposee' }, { a: 'INI-001', b: 'INI-003', score: 9, etat: 'qualifiee' }, { a: 'INI-002', b: 'INI-003', score: 5, etat: 'a_requalifier' }] as never)
    expect([...m]).toEqual([['INI-001', 4], ['INI-002', 9], ['INI-003', 5]])
    expect(plusAdherentes(m, 2)).toEqual([{ id: 'INI-002', score: 9 }, { id: 'INI-003', score: 5 }])
    expect(plusAdherentes(new Map([['INI-001', 0]]), 5)).toEqual([])
  })
  it('un conflit est ouvert tant que sa décision n\'est pas tranchée ; sans décision tracée, il l\'est aussi', () => {
    expect([conflitOuvert('conflit', 'brouillon'), conflitOuvert('conflit', 'soumise'), conflitOuvert('conflit', null)]).toEqual([true, true, true])
    expect([conflitOuvert('conflit', 'acceptee'), conflitOuvert('conflit', 'rejetee'), conflitOuvert('doublon', 'brouillon'), conflitOuvert(null, null)]).toEqual([false, false, false, false])
  })
})

describe('intensité des scores et conflits de priorité (lecture de la matrice)', () => {
  it('score « élevé » : à partir de 2,5 fois le seuil de proposition (au moins 1)', () => {
    expect(FACTEUR_SCORE_ELEVE).toBe(2.5)
    expect([4, 6, 9, 10, 14].map((x) => scoreAdherenceEleve(x, 4))).toEqual([false, false, false, true, true])
    expect(scoreAdherenceEleve(0, 0)).toBe(false)
    expect(scoreAdherenceEleve(3, 0)).toBe(true)
  })
  it('conflit : le projet plus prioritaire que son prérequis ; même priorité ou prérequis plus prioritaire : aucun', () => {
    const p = new Map([['INI-003', 'p1'], ['INI-001', 'p3']] as const)
    expect(conflitDePriorite(p, 'INI-003', 'INI-001')).toBe(true)
    expect(conflitDePriorite(p, 'INI-001', 'INI-003')).toBe(false)
    expect(conflitDePriorite(p, 'INI-001', 'INI-001')).toBe(false)
    expect(conflitDePriorite(new Map(), 'INI-003', 'INI-001')).toBe(false)
  })
  it('conflits : une ligne par couple, dépendances souhaitables exclues', () => {
    const initiatives = [{ id: 'INI-003', priorite: 'p1' as const }, { id: 'INI-001', priorite: 'p3' as const }, { id: 'INI-002', priorite: 'p3' as const }]
    const dep = { sourceInitiative: 'INI-003', cibleInitiative: 'INI-001', criticite: 'bloquante' }
    expect(conflitsDePriorite(initiatives, [dep, { ...dep }, { ...dep, cibleInitiative: 'INI-002', criticite: 'souhaitable' }]))
      .toEqual([{ source: 'INI-003', cible: 'INI-001', prioriteSource: 'p1', prioriteCible: 'p3' }])
    expect(conflitsDePriorite(initiatives, [])).toEqual([])
  })
})
