import { describe, expect, it } from 'vitest'
import {
  agendaInstance, ajouterJours, alertesDecision, echeancesInstances, Decision, DecisionId, EXTENSIONS_PAR_DEFAUT, Instance, InstanceId, instanceDeDecision, instanceParDefaut, objetVisible,
  prochaineSeance, seanceConvient, schemaIdDuType, typeDepuisId, TypeDecision, typesDecisionDisponibles, typesInstanceDisponibles,
} from '../src/index.ts'
import { ADR, REVUE } from './fixtures/exemples.ts'

const seance = (id: string, date: string, extra: Record<string, unknown> = {}) =>
  Instance.parse({ ...REVUE, id, date, statut: 'planifiee', typeInstance: 'revue_architecture', portefeuille: null, ...extra })
const decision = (extra: Record<string, unknown> = {}) => Decision.parse({ ...ADR, ...extra })

describe('ID de décision et d’instance', () => {
  it.each(['DEC-001', 'DEC-1234', 'ADR-034'])('accepte l’ID de décision %s', (id) => {
    expect(DecisionId.safeParse(id).success).toBe(true)
    expect(typeDepuisId(id)).toBe('decision')
  })
  it.each(['INS-01', 'INS-123', 'REV-2026-12'])('accepte l’ID d’instance %s', (id) => {
    expect(InstanceId.safeParse(id).success).toBe(true)
    expect(typeDepuisId(id)).toBe('instance')
  })
  it.each(['DEC-1', 'DEC-001/../x', 'ADR-01', 'INS-1', 'REV-26-01', 'DEC-001.md'])('refuse %s', (id) => {
    expect(DecisionId.safeParse(id).success || InstanceId.safeParse(id).success).toBe(false)
  })
  it('le schéma d’ID d’un type est celui de son type', () => {
    expect(schemaIdDuType('decision').safeParse('ADR-001').success).toBe(true)
    expect(schemaIdDuType('instance').safeParse('ADR-001').success).toBe(false)
  })
})

describe('schéma de décision', () => {
  it('porte le type de décision et accepte les six types (arbitrage_budgetaire exige son différentiel)', () => {
    for (const t of TypeDecision.options.filter((x) => x !== 'arbitrage_budgetaire')) expect(Decision.safeParse({ ...ADR, typeDecision: t }).success).toBe(true)
    expect(TypeDecision.options).toHaveLength(6)
  })
  it('arbitrageBudgetaire non nul ⇔ type arbitrage_budgetaire', () => {
    const arbitrage = {
      exercice: 'EXE-2027', snapshot: 'CLI-2026-02', depuis: null,
      comparaison: { ecarts: [], apresLaPhoto: [], sortiesDeLaCampagne: [], synthese: { enveloppesModifiees: 0, initiativesModifiees: 0, buildExerciceAvant: 0, buildExerciceApres: 0 } },
    }
    expect(Decision.safeParse({ ...ADR, typeDecision: 'arbitrage_budgetaire' }).success).toBe(false)
    expect(Decision.safeParse({ ...ADR, typeDecision: 'arbitrage_budgetaire', arbitrageBudgetaire: arbitrage }).success).toBe(true)
    expect(Decision.safeParse({ ...ADR, arbitrageBudgetaire: arbitrage }).success).toBe(false)
  })
  it('refuse un type de décision inconnu et l’ancien statut du MVP', () => {
    expect(Decision.safeParse({ ...ADR, typeDecision: 'avis' }).success).toBe(false)
    expect(Decision.safeParse({ ...ADR, statut: 'propose' }).success).toBe(false)
  })
  it('le champ `type` reste le discriminant : `typeDecision` est requis', () => {
    expect(Decision.safeParse({ ...ADR, typeDecision: undefined }).success).toBe(false)
  })
})

describe('instance par défaut', () => {
  it.each([
    ['arbitrage', 'comite_portefeuille'], ['derogation', 'comite_portefeuille'],
    ['porte', 'comite_dsi'], ['avis_architecture', 'revue_architecture'], ['adr', 'revue_architecture'],
  ] as const)('%s → %s', (type, instance) => {
    expect(instanceParDefaut(type)).toBe(instance)
  })
  it('l’instance explicite l’emporte', () => {
    expect(instanceDeDecision({ typeDecision: 'adr', typeInstance: 'comite_dsi' })).toBe('comite_dsi')
    expect(instanceDeDecision({ typeDecision: 'adr', typeInstance: null })).toBe('revue_architecture')
  })
})

describe('extension Architecture (RG-DEC-02)', () => {
  it('active : tous les types existent', () => {
    expect(typesDecisionDisponibles(EXTENSIONS_PAR_DEFAUT)).toContain('adr')
    expect(typesInstanceDisponibles(EXTENSIONS_PAR_DEFAUT)).toContain('revue_architecture')
  })
  it('inactive : ni adr ni revue_architecture, le reste demeure', () => {
    expect(typesDecisionDisponibles([])).toEqual(['arbitrage', 'derogation', 'porte', 'avis_architecture'])
    expect(typesInstanceDisponibles([])).toEqual(['comite_portefeuille', 'comite_dsi'])
  })
  it('inactive : les objets réservés sont invisibles, les autres restent visibles', () => {
    expect(objetVisible({ type: 'decision', typeDecision: 'adr' }, [])).toBe(false)
    expect(objetVisible({ type: 'instance', typeInstance: 'revue_architecture' }, [])).toBe(false)
    expect(objetVisible({ type: 'decision', typeDecision: 'arbitrage' }, [])).toBe(true)
    expect(objetVisible({ type: 'instance', typeInstance: 'comite_dsi' }, [])).toBe(true)
    expect(objetVisible({ type: 'initiative' }, [])).toBe(true)
    expect(objetVisible({ type: 'decision', typeDecision: 'adr' }, ['architecture'])).toBe(true)
  })
  it('arbitrage_budgetaire : réservé à l\'extension Budget (invisible et indisponible sans elle), comité de portefeuille par défaut', () => {
    expect(typesDecisionDisponibles(EXTENSIONS_PAR_DEFAUT)).not.toContain('arbitrage_budgetaire')
    expect(typesDecisionDisponibles(['architecture', 'budget'])).toContain('arbitrage_budgetaire')
    expect(typesDecisionDisponibles(['budget'])).toEqual(['arbitrage', 'derogation', 'porte', 'avis_architecture', 'arbitrage_budgetaire'])
    expect(objetVisible({ type: 'decision', typeDecision: 'arbitrage_budgetaire' }, ['architecture'])).toBe(false)
    expect(objetVisible({ type: 'decision', typeDecision: 'arbitrage_budgetaire' }, [])).toBe(false)
    expect(objetVisible({ type: 'decision', typeDecision: 'arbitrage_budgetaire' }, ['budget'])).toBe(true)
    expect(objetVisible({ type: 'decision', typeDecision: 'arbitrage_budgetaire' }, ['architecture', 'budget'])).toBe(true)
    expect(instanceParDefaut('arbitrage_budgetaire')).toBe('comite_portefeuille')
  })
})

describe('agenda et prochaine séance', () => {
  const s1 = seance('INS-01', '2026-12-10')
  const s2 = seance('INS-02', '2026-12-03')
  const passee = seance('INS-03', '2026-11-01')
  const validee = seance('INS-04', '2026-12-01', { statut: 'ordre_du_jour_valide' })
  const dsi = seance('INS-05', '2026-12-02', { typeInstance: 'comite_dsi' })
  const pfA = seance('INS-06', '2026-12-04', { typeInstance: 'comite_portefeuille', portefeuille: 'dig' })
  const pfB = seance('INS-07', '2026-12-02', { typeInstance: 'comite_portefeuille', portefeuille: 'ope' })
  const toutes = [s1, s2, passee, validee, dsi, pfA, pfB]

  it('l’agenda d’une instance est trié par date puis par ID', () => {
    expect(agendaInstance(toutes, { typeInstance: 'revue_architecture' }).map((s) => s.id)).toEqual(['INS-03', 'INS-04', 'INS-02', 'INS-01'])
  })
  it('la prochaine séance est la première planifiée à venir de l’instance de la décision', () => {
    expect(prochaineSeance(decision(), toutes, '2026-11-30')?.id).toBe('INS-02')
    expect(prochaineSeance(decision({ typeDecision: 'porte', typeInstance: null }), toutes, '2026-11-30')?.id).toBe('INS-05')
  })
  it('une séance du jour compte, une séance passée ou à l’ordre du jour validé non', () => {
    expect(prochaineSeance(decision(), toutes, '2026-12-03')?.id).toBe('INS-02')
    expect(prochaineSeance(decision(), toutes, '2026-12-04')?.id).toBe('INS-01')
  })
  it('le portefeuille de la décision restreint les comités de portefeuille', () => {
    const d = decision({ typeDecision: 'arbitrage', typeInstance: null, portefeuille: 'dig' })
    expect(prochaineSeance(d, toutes, '2026-11-30')?.id).toBe('INS-06')
    expect(seanceConvient(d, pfB)).toBe(false)
    expect(prochaineSeance(decision({ typeDecision: 'arbitrage', typeInstance: null, portefeuille: null }), toutes, '2026-11-30')?.id).toBe('INS-07')
  })
  it('aucune séance : null', () => {
    expect(prochaineSeance(decision(), [passee], '2026-11-30')).toBeNull()
  })
})

describe('alertes de décision', () => {
  const ctx = (seances: ReturnType<typeof seance>[], portefeuilles: string[] = ['dig']) => ({ seances, portefeuilles, aujourdhui: '2026-11-30' })
  it('soumise sans inscription et sans séance prévue : aucune_seance_prevue', () => {
    expect(alertesDecision(decision({ liens: [] }), ctx([]))).toEqual(['aucune_seance_prevue'])
  })
  it('inscrite, ou séance à venir, ou brouillon : pas d’alerte', () => {
    expect(alertesDecision(decision(), ctx([]))).toEqual([])
    expect(alertesDecision(decision({ liens: [] }), ctx([seance('INS-01', '2026-12-10')]))).toEqual([])
    expect(alertesDecision(decision({ liens: [], statut: 'brouillon' }), ctx([]))).toEqual([])
  })
  it('portefeuille inconnu : signalé', () => {
    expect(alertesDecision(decision({ portefeuille: 'fantome' }), ctx([]))).toEqual(['portefeuille_inconnu'])
  })
})

describe('échéances des instances', () => {
  it('ajouterJours franchit les fins de mois et d\'année', () => {
    expect(ajouterJours('2026-11-29', 30)).toBe('2026-12-29')
    expect(ajouterJours('2026-12-20', 30)).toBe('2027-01-19')
    expect(ajouterJours('2028-02-28', 1)).toBe('2028-02-29')
  })
  it('garde les séances à tenir de la fenêtre [aujourd\'hui, +30 j], triées', () => {
    const toutes = [
      seance('INS-05', '2026-12-29'), seance('INS-04', '2026-12-30'), seance('INS-03', '2026-11-28'), seance('INS-02', '2026-11-29', { statut: 'ordre_du_jour_valide' }),
      seance('INS-01', '2026-12-01', { statut: 'close' }), seance('INS-06', '2026-12-01', { statut: 'tenue' }), seance('INS-07', '2026-12-03'),
    ]
    expect(echeancesInstances(toutes, '2026-11-29').map((s) => s.id)).toEqual(['INS-02', 'INS-07', 'INS-05'])
    expect(echeancesInstances(toutes, '2026-11-29', 7).map((s) => s.id)).toEqual(['INS-02', 'INS-07'])
  })
})
