import { describe, expect, it } from 'vitest'
import {
  alertesScenario, elireScenario, erreursScenario, idScenarioReference, lotDeInitiative, lotsAPlacer, lotsDuPortefeuille, placementsParLot, placementsSouhaites, recaleInitiative, dureeDesLots, tailleApresChangementDeLots, resteADecouper, decalerInitiative,
  periodeEstimee, placementVersPremierLot, placementsModifiables, sansPlacements, scenariosElus, trimestreDeDate, consoliderInitiative, statutsDirects, verifierTransition,
  Scenario, type InitiativeScenario, type DecisionId, type IniId, type LotIniId,
} from '../src/index.ts'
import { SCENARIO } from './fixtures/exemples.ts'

const ini = (id: string, extra: Partial<InitiativeScenario> = {}): InitiativeScenario => ({ id: id as IniId, statut: 'en_instruction', portefeuille: 'digital', dateSouhaitee: null, lots: [], ...extra })
const lot = (id: string, statut: 'a_planifier' | 'planifie' | 'en_cours' | 'livre' | 'abandonne' = 'a_planifier') => ({ id: id as LotIniId, titre: `Lot ${id}`, statut, livrables: null, dureeTrimestres: null, liens: [], taille: null, chargeJh: null, confiance: null, livreLe: null, demarrage: null, equipe: null })
const scenario = (extra: Record<string, unknown> = {}): Scenario => Scenario.parse({ ...SCENARIO, ...extra })
const AUJOURDHUI = '2026-11-30'

const INITIATIVES = [
  ini('INI-009', { dateSouhaitee: '2027-T3', lots: [lot('INI-009-L1'), lot('INI-009-L2'), lot('INI-009-L3', 'livre'), lot('INI-009-L4', 'abandonne')] }),
  ini('INI-012', { dateSouhaitee: '2027-T1' }),
  ini('INI-020', { portefeuille: 'finance', dateSouhaitee: '2027-T2' }),
  ini('INI-021', { statut: 'cloturee', dateSouhaitee: '2027-T2' }),
  ini('INI-022', { dateSouhaitee: null }),
]

describe('schéma du scénario', () => {
  it('l’exemple de la spec est valide et un lot ne se place qu’une fois', () => {
    expect(scenario().placements).toHaveLength(3)
    const double = scenario({ placements: [{ lot: 'INI-009-L1', debut: '2027-T1', duree: 1 }, { lot: 'INI-009-L1', debut: '2027-T2', duree: 1 }] })
    expect(erreursScenario(double)).toEqual([{ code: 'validation', chemin: 'placements', detail: 'placement_en_double' }])
    expect(erreursScenario(scenario())).toEqual([])
  })

  it('refuse un trimestre ou une durée invalides, un statut inconnu et un portefeuille hors motif', () => {
    for (const faux of [{ placements: [{ lot: 'INI-009-L1', debut: '2027-T5', duree: 1 }] }, { placements: [{ lot: 'INI-009-L1', debut: '2027-T1', duree: 0 }] }, { placements: [{ lot: 'XXX', debut: '2027-T1', duree: 1 }] }, { statut: 'valide' }, { portefeuille: '../x' }]) {
      expect(Scenario.safeParse({ ...SCENARIO, ...faux }).success, JSON.stringify(faux)).toBe(false)
    }
  })
})

describe('cycle de vie', () => {
  it('brouillon → soumis → élu → archive, archive final', () => {
    expect(verifierTransition('scenario', 'brouillon', 'soumis').ok).toBe(true)
    expect(verifierTransition('scenario', 'soumis', 'elu').ok).toBe(true)
    expect(verifierTransition('scenario', 'elu', 'archive').ok).toBe(true)
    expect(verifierTransition('scenario', 'archive', 'brouillon').ok).toBe(false)
    expect(verifierTransition('scenario', 'elu', 'brouillon').ok).toBe(false)
  })

  it('l’élection ne se choisit jamais d’un clic, et l’élu ne se désigne pas non plus', () => {
    expect(statutsDirects('scenario', 'brouillon')).toEqual(['soumis', 'archive'])
    expect(statutsDirects('scenario', 'soumis')).toEqual(['brouillon', 'archive'])
    expect(statutsDirects('scenario', 'elu')).toEqual([])
    expect(placementsModifiables('brouillon') && placementsModifiables('soumis')).toBe(true)
    expect(placementsModifiables('elu') || placementsModifiables('archive')).toBe(false)
  })
})

describe('lots à placer, bac et placements souhaités', () => {
  it('liste les lots non clos des initiatives du portefeuille, lot implicite compris', () => {
    expect(lotsDuPortefeuille(INITIATIVES, 'digital').map((l) => l.cle)).toEqual(['INI-009-L1', 'INI-009-L2', 'INI-012', 'INI-022'])
  })

  it('le bac est ce que le scénario n’a pas placé', () => {
    expect(lotsAPlacer(scenario(), INITIATIVES).map((l) => l.cle)).toEqual(['INI-022'])
    expect(lotsAPlacer(scenario({ placements: [] }), INITIATIVES)).toHaveLength(4)
  })

  it('« depuis les dates souhaitées » met les lots à la suite à partir du trimestre souhaité, et laisse sans date au bac', () => {
    expect(placementsSouhaites(INITIATIVES, 'digital')).toEqual([
      { lot: 'INI-009-L1', debut: '2027-T3', duree: 1 },
      { lot: 'INI-009-L2', debut: '2027-T4', duree: 1 },
      { lot: 'INI-012', debut: '2027-T1', duree: 1 },
    ])
    expect(placementsSouhaites(INITIATIVES, 'inconnu')).toEqual([])
  })

  it('les lots se suivent à partir de la date souhaitée, chacun pour sa durée (un trimestre sans taille) ; l\'initiative sans lot garde la sienne', () => {
    const lots = [{ ...lot('INI-050-L1'), dureeTrimestres: 3 }, lot('INI-050-L2')]
    const placements = placementsSouhaites([ini('INI-050', { dateSouhaitee: '2027-T1', dureeTrimestres: 2, lots }), ini('INI-051', { dateSouhaitee: '2027-T2', dureeTrimestres: 2 })], 'digital')
    expect(placements.map((p) => [p.lot, p.debut, p.duree])).toEqual([['INI-050-L1', '2027-T1', 3], ['INI-050-L2', '2027-T4', 1], ['INI-051', '2027-T2', 2]])
  })

  it('durée d\'une initiative à lots : la somme de ses lots (un trimestre sans taille, un lot abandonné ne compte plus)', () => {
    expect(dureeDesLots([])).toBeNull()
    expect(dureeDesLots([{ statut: 'a_planifier', dureeTrimestres: 2 }, { statut: 'en_cours', dureeTrimestres: null }, { statut: 'abandonne', dureeTrimestres: 5 }])).toBe(3)
    expect(dureeDesLots([{ statut: 'abandonne', dureeTrimestres: 5 }])).toBeNull()
  })

  it('recalage : dans un scénario où l\'initiative est placée, ses lots se suivent depuis son plus ancien placement ; un lot ajouté se place à la suite', () => {
    const lots = [{ ...lot('INI-050-L1'), dureeTrimestres: 2 }, { ...lot('INI-050-L2'), dureeTrimestres: 4 }]
    const initiative = ini('INI-050', { lots })
    const scenario = { placements: [{ lot: 'INI-050-L1' as LotIniId, debut: '2027-T2', duree: 2 }, { lot: 'INI-099' as LotIniId, debut: '2027-T1', duree: 1 }] }
    const r = recaleInitiative(scenario, initiative)
    expect(r.placements.map((p) => [p.lot, p.debut, p.duree])).toEqual([['INI-099', '2027-T1', 1], ['INI-050-L1', '2027-T2', 2], ['INI-050-L2', '2027-T4', 4]])
    expect(recaleInitiative(r, initiative), 'idempotent : même objet').toBe(r)
    expect(recaleInitiative({ placements: [{ lot: 'INI-099' as LotIniId, debut: '2027-T1', duree: 1 }] }, initiative), 'aucun lot placé : rien ne change').toEqual({ placements: [{ lot: 'INI-099', debut: '2027-T1', duree: 1 }] })
  })

  it('une date souhaitée d’un format inconnu laisse le lot au bac', () => {
    expect(placementsSouhaites([ini('INI-030', { dateSouhaitee: '2027' })], 'digital')).toEqual([])
  })
})

describe('consolidation alimentée par les placements', () => {
  it('donne enfin une période à l’initiative (L4-E01-F03)', () => {
    const s = scenario()
    const conso = consoliderInitiative({ id: 'INI-009' as IniId, statut: 'en_instruction', lots: [lot('INI-009-L1'), lot('INI-009-L2')] }, { placements: placementsParLot(s) })
    expect(conso.periode).toEqual({ debut: '2027-T3', fin: '2028-T1' })
  })
})

describe('alertes (jamais bloquantes)', () => {
  const contexte = { aujourdhui: AUJOURDHUI, horizonMois: 24 } as const

  it('aucune alerte sur un scénario cohérent', () => {
    expect(alertesScenario(scenario(), INITIATIVES, contexte)).toEqual([])
  })

  it('lot inconnu, hors portefeuille, abandonné, hors horizon', () => {
    const s = scenario({
      placements: [
        { lot: 'INI-999-L1', debut: '2027-T1', duree: 1 },
        { lot: 'INI-020', debut: '2027-T1', duree: 1 },
        { lot: 'INI-009-L4', debut: '2027-T1', duree: 1 },
        { lot: 'INI-012', debut: '2028-T4', duree: 2 },
      ],
    })
    expect(alertesScenario(s, INITIATIVES, contexte)).toEqual([
      { code: 'lot_inconnu', lot: 'INI-999-L1' },
      { code: 'lot_hors_portefeuille', lot: 'INI-020' },
      { code: 'lot_abandonne', lot: 'INI-009-L4' },
      { code: 'hors_horizon', lot: 'INI-012' },
    ])
  })

  it('l’horizon se compte en trimestres à partir du trimestre courant, bornes comprises', () => {
    expect(trimestreDeDate('2026-11-30')).toBe('2026-T4')
    const limite = scenario({ placements: [{ lot: 'INI-012', debut: '2028-T3', duree: 1 }] })
    expect(alertesScenario(limite, INITIATIVES, contexte)).toEqual([])
    const dessus = scenario({ placements: [{ lot: 'INI-012', debut: '2028-T4', duree: 1 }] })
    expect(alertesScenario(dessus, INITIATIVES, contexte)).toEqual([{ code: 'hors_horizon', lot: 'INI-012' }])
  })
})

describe('élection (RG-SCN-01)', () => {
  const D = 'DEC-014' as DecisionId
  const autres = [scenario({ id: 'SCN-DIG-A', statut: 'elu' }), scenario({ id: 'SCN-FIN-A', statut: 'elu', portefeuille: 'finance' }), scenario({ id: 'SCN-DIG-C', statut: 'archive' })]

  it('le scénario devient élu par la décision, l’ancien élu du portefeuille passe en archive, les autres portefeuilles sont intacts', () => {
    const effet = elireScenario(scenario({ statut: 'soumis' }), [...autres, scenario({ statut: 'soumis' })], D)
    expect(effet.ok && effet.valeur.elu).toMatchObject({ id: 'SCN-DIG-B', statut: 'elu', eluPar: 'DEC-014' })
    expect(effet.ok && effet.valeur.archives.map((s) => [s.id, s.statut])).toEqual([['SCN-DIG-A', 'archive']])
  })

  it('un scénario archivé ou déjà élu ne s’élit pas', () => {
    expect(elireScenario(scenario({ statut: 'archive' }), [], D)).toEqual({ ok: false, erreur: { code: 'etat_incompatible', id: 'SCN-DIG-B', statut: 'archive' } })
    expect(elireScenario(scenario({ statut: 'elu' }), [], D).ok).toBe(false)
  })

  it('un brouillon peut être élu (hypothèse prudente)', () => {
    expect(elireScenario(scenario(), [], D).ok).toBe(true)
  })

  it('repère les élus d’un portefeuille', () => {
    expect(scenariosElus(autres, 'digital')).toEqual(['SCN-DIG-A'])
    expect(scenariosElus([...autres, scenario({ id: 'SCN-DIG-D', statut: 'elu' })], 'digital')).toHaveLength(2)
    expect(scenariosElus(autres, 'data')).toEqual([])
  })
})

describe('cohérence avec les lots et les initiatives', () => {
  it('retire les placements d’une initiative qui change de portefeuille, sans toucher aux autres', () => {
    const s = sansPlacements(scenario(), (l) => lotDeInitiative(l, 'INI-009' as IniId))
    expect(s.placements.map((p) => p.lot)).toEqual(['INI-012'])
    const intact = scenario()
    expect(sansPlacements(intact, () => false)).toBe(intact)
  })

  it('« INI-009 » ne retire pas les lots de « INI-0091 »', () => {
    expect(lotDeInitiative('INI-0091-L1', 'INI-009' as IniId)).toBe(false)
    expect(lotDeInitiative('INI-009-L12', 'INI-009' as IniId)).toBe(true)
    expect(lotDeInitiative('INI-009', 'INI-009' as IniId)).toBe(true)
  })

  it('le premier lot reprend le placement du lot implicite (RG-LOT-02)', () => {
    const s = scenario({ placements: [{ lot: 'INI-012', debut: '2027-T1', duree: 4 }] })
    expect(placementVersPremierLot(s, 'INI-012' as IniId, 'INI-012-L1' as LotIniId).placements).toEqual([{ lot: 'INI-012-L1', debut: '2027-T1', duree: 4 }])
    expect(placementVersPremierLot(s, 'INI-077' as IniId, 'INI-077-L1' as LotIniId)).toBe(s)
  })

  it('l’ID de la référence dérive du code du portefeuille et reste un ID valide', () => {
    expect(idScenarioReference('digital')).toBe('SCN-DIGITAL-REF')
    expect(idScenarioReference('ma_dsi')).toBe('SCN-MA-DSI-REF')
    expect(idScenarioReference('a_b')).not.toBe(idScenarioReference('ab'))
  })
})

describe('taille d\'une initiative à lots', () => {
  const lotA = (duree: number | null, statut: 'a_planifier' | 'abandonne' = 'a_planifier') => ({ statut, dureeTrimestres: duree })
  it('jamais sous la somme des lots ; la somme qui grandit consomme le reste, la somme qui baisse le conserve', () => {
    expect(tailleApresChangementDeLots({ lots: [], dureeTrimestres: 2 }, { lots: [lotA(2)] }), 'premier lot de la taille de l\'initiative').toBe(2)
    expect(tailleApresChangementDeLots({ lots: [lotA(2)], dureeTrimestres: 2 }, { lots: [lotA(2), lotA(4)] })).toBe(6)
    expect(tailleApresChangementDeLots({ lots: [lotA(4), lotA(6)], dureeTrimestres: 15 }, { lots: [lotA(4), lotA(6), lotA(3)] }), 'reste 5 consommé de 3').toBe(15)
    expect(tailleApresChangementDeLots({ lots: [lotA(4), lotA(6), lotA(3)], dureeTrimestres: 15 }, { lots: [lotA(2), lotA(6), lotA(3)] }), 'somme 13 → 11, reste 2 conservé').toBe(13)
    expect(tailleApresChangementDeLots({ lots: [lotA(2), lotA(6), lotA(3)], dureeTrimestres: 13 }, { lots: [lotA(2), lotA(9), lotA(3)] })).toBe(14)
    expect(tailleApresChangementDeLots({ lots: [lotA(2)], dureeTrimestres: 2 }, { lots: [lotA(2, 'abandonne')] }), 'plus de lot actif : rien à recalculer').toBeNull()
  })
  it('reste à découper : la taille au-delà de la somme (zéro sans lot)', () => {
    expect(resteADecouper(15, [lotA(4), lotA(6)])).toBe(5)
    expect(resteADecouper(8, [lotA(4), lotA(6)])).toBe(0)
    expect(resteADecouper(5, [])).toBe(0)
    expect(resteADecouper(null, [lotA(2)])).toBe(0)
  })
  it('décaler une initiative : tous ses placements, pas ceux des autres ; même objet à zéro', () => {
    const s = { placements: [{ lot: 'INI-001-L1' as LotIniId, debut: '2027-T4', duree: 1 }, { lot: 'INI-001-L2' as LotIniId, debut: '2028-T1', duree: 2 }, { lot: 'INI-002' as LotIniId, debut: '2027-T1', duree: 1 }] }
    expect(decalerInitiative(s, 'INI-001' as IniId, -2).placements.map((p) => [p.lot, p.debut])).toEqual([['INI-001-L1', '2027-T2'], ['INI-001-L2', '2027-T3'], ['INI-002', '2027-T1']])
    expect(decalerInitiative(s, 'INI-001' as IniId, 0)).toBe(s)
    expect(decalerInitiative(s, 'INI-009' as IniId, 3)).toBe(s)
  })
})

describe('periodeEstimee : projet qu\'aucun scénario ne place', () => {
  const b = ini('INI-004', { dateSouhaitee: '2027-T1', dureeTrimestres: 2, lots: [{ ...lot('INI-004-L1'), dureeTrimestres: 1 }, lot('INI-004-L2')] })
  it('un lot, l\'initiative entière, ou un seul bloc sans lot', () => {
    expect(periodeEstimee(b, 'INI-004-L2', '2026-12-01')).toEqual({ debut: '2027-T2', fin: '2027-T2' })
    expect(periodeEstimee(b, 'INI-004', '2026-12-01')).toEqual({ debut: '2027-T1', fin: '2027-T2' })
    expect(periodeEstimee(ini('INI-009', { dureeTrimestres: 3 }), 'INI-009', '2026-12-01')).toEqual({ debut: '2026-T4', fin: '2027-T2' })
  })
  it('un format de date souhaitée inconnu retombe sur le trimestre du jour', () => {
    expect(periodeEstimee(ini('INI-009', { dateSouhaitee: 'bientôt' }), 'INI-009', '2026-12-01')).toEqual({ debut: '2026-T4', fin: '2026-T4' })
  })
})
