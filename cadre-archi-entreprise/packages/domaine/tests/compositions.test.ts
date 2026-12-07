import { describe, expect, it } from 'vitest'
import { CmpId, Composition, composerRoadmap, etatRoadmap, type InitiativeScenario, type IniId, type ScnId } from '../src/index.ts'

const sc = (id: string, portefeuille: string, statut: 'brouillon' | 'soumis' | 'elu' | 'archive', placements: { lot: string; debut: string; duree: number }[] = []) =>
  ({ id: id as ScnId, titre: `Titre ${id}`, portefeuille, statut, placements: placements as never })
const INITIATIVES: InitiativeScenario[] = [
  { id: 'INI-001' as IniId, statut: 'en_instruction', portefeuille: 'digital', dateSouhaitee: '2027-T1', lots: [] },
  { id: 'INI-002' as IniId, statut: 'en_instruction', portefeuille: 'finance', dateSouhaitee: '2027-T2', lots: [] },
]
const P = [{ lot: 'INI-001', debut: '2028-T1', duree: 2 }]
const compose = (scenarios: ReturnType<typeof sc>[], selection?: { portefeuille: string; choix: string }[]) =>
  composerRoadmap({ portefeuilles: ['digital', 'finance'], scenarios, initiatives: INITIATIVES, selection: selection as never })

describe('composition par défaut (UX-E12-F01 : dates des initiatives)', () => {
  const datees: InitiativeScenario[] = INITIATIVES.map((i, k) => ({ ...i, demarrage: k === 0 ? '2027-T3' : '2028-T1', dureeTrimestres: 2 }))
  const composeDatees = (scenarios: ReturnType<typeof sc>[] = [], selection?: { portefeuille: string; choix: string }[]) =>
    composerRoadmap({ portefeuilles: ['digital', 'finance'], scenarios, initiatives: datees, selection: selection as never })

  it('sans choix : source initiatives, placements datés ; officielle sans initiative à dater, même avec un scénario élu', () => {
    const r = composeDatees([sc('SCN-001', 'digital', 'elu', P)])
    expect(r.etat).toBe('officielle')
    expect(r.portefeuilles.map((v) => v.source)).toEqual([{ type: 'initiatives' }, { type: 'initiatives' }])
    expect(r.portefeuilles[0]?.placements).toEqual([{ lot: 'INI-001', debut: '2027-T3', duree: 2 }])
    expect(r.portefeuilles[0]?.elu).toBe('SCN-001')
    expect(r.raisons).toEqual({ simules: [], nonArbitres: [] })
  })
  it('une initiative à dater : non arbitrée, portefeuille cité, aucun placement pour elle', () => {
    const r = compose([sc('SCN-002', 'finance', 'elu')])
    expect(r.etat).toBe('non_arbitree')
    expect(r.portefeuilles[1]).toMatchObject({ source: { type: 'initiatives' }, placements: [] })
    expect(r.raisons).toEqual({ simules: [], nonArbitres: ['digital', 'finance'] })
  })
  it('une initiative abandonnée sans démarrage n\'est pas « à dater »', () => {
    const r = composerRoadmap({ portefeuilles: ['digital'], scenarios: [], initiatives: [{ ...INITIATIVES[0] as InitiativeScenario, statut: 'abandonnee' }] })
    expect(r.etat).toBe('officielle')
  })
  it('aucun portefeuille : officielle (rien à dater)', () => {
    expect(composerRoadmap({ portefeuilles: [], scenarios: [], initiatives: [] }).etat).toBe('officielle')
  })
  it('choix explicite « initiatives » : identique au défaut', () => {
    expect(composeDatees([], [{ portefeuille: 'digital', choix: 'initiatives' }])).toEqual(composeDatees())
  })
})

describe('choix explicite d\'un scénario ou des dates souhaitées (possible jusqu\'à L3)', () => {
  const base = [sc('SCN-001', 'digital', 'elu', P), sc('SCN-002', 'finance', 'elu'), sc('SCN-003', 'digital', 'brouillon', [{ lot: 'INI-001', debut: '2029-T1', duree: 1 }]), sc('SCN-004', 'finance', 'archive')]

  it('un scénario choisi : simulée ; il fournit ses placements ; rien n\'est modifié', () => {
    const r = compose(base, [{ portefeuille: 'digital', choix: 'SCN-003' }])
    expect(r.etat).toBe('simulee')
    expect(r.raisons.simules).toEqual(['digital'])
    expect(r.portefeuilles[0]?.source).toEqual({ type: 'scenario', id: 'SCN-003', statut: 'brouillon', titre: 'Titre SCN-003' })
    expect(r.portefeuilles[0]?.placements).toEqual([{ lot: 'INI-001', debut: '2029-T1', duree: 1 }])
    expect(r.portefeuilles[0]?.elu).toBe('SCN-001')
    expect(base[0]?.statut).toBe('elu')
  })
  it('choisir l\'élu explicitement : simulée (ce n\'est plus la référence)', () => {
    expect(compose(base, [{ portefeuille: 'digital', choix: 'SCN-001' }]).etat).toBe('simulee')
  })
  it('« souhaite » : simulée ; ses placements viennent des dates souhaitées', () => {
    const r = compose(base, [{ portefeuille: 'finance', choix: 'souhaite' }])
    expect(r.etat).toBe('simulee')
    expect(r.portefeuilles[1]).toMatchObject({ source: { type: 'souhaite' }, placements: [{ lot: 'INI-002', debut: '2027-T2', duree: 1 }] })
  })
  it('simulée l\'emporte sur non arbitrée, et les deux raisons sont rendues', () => {
    const r = compose(base, [{ portefeuille: 'digital', choix: 'SCN-003' }])
    expect(r.raisons).toEqual({ simules: ['digital'], nonArbitres: ['digital', 'finance'] })
  })
  it('choix inutilisable (inconnu, archivé, autre portefeuille) : défaut affiché + alerte, jamais d\'erreur', () => {
    for (const choix of ['SCN-099', 'SCN-004', 'SCN-002']) {
      const r = compose(base, [{ portefeuille: 'digital', choix }])
      expect(r.portefeuilles[0], choix).toMatchObject({ alerte: 'choix_invalide', source: { type: 'initiatives' } })
    }
  })
  it('plusieurs élus : le plus petit ID est rendu comme élu', () => {
    const r = compose([sc('SCN-007', 'digital', 'elu'), sc('SCN-002', 'digital', 'elu'), sc('SCN-009', 'finance', 'elu')])
    expect(r.portefeuilles[0]?.elu).toBe('SCN-002')
  })
})

describe('état seul, composition enregistrée', () => {
  it('etatRoadmap ne dépend que de ce qui est affiché', () => {
    expect(etatRoadmap([{ portefeuille: 'a', source: { type: 'souhaite' } }], []).etat).toBe('simulee')
    expect(etatRoadmap([{ portefeuille: 'a', source: { type: 'scenario', id: 'SCN-001' as ScnId, statut: 'elu', titre: 'x' } }], []).etat).toBe('simulee')
    expect(etatRoadmap([{ portefeuille: 'a', source: { type: 'initiatives' } }], [{ statut: 'en_instruction', portefeuille: 'a', demarrage: null }]).etat).toBe('non_arbitree')
    expect(etatRoadmap([{ portefeuille: 'a', source: { type: 'initiatives' } }], [{ statut: 'en_instruction', portefeuille: 'a', demarrage: '2027-T1' }]).etat).toBe('officielle')
  })
  it('schéma : ID, titre, tableau de sélection ; rien d\'autre', () => {
    const ok = { id: 'CMP-2026-01', titre: 'Comité DSI', auteur: 'a.durand', date: '2026-12-01', selection: [{ portefeuille: 'digital', choix: 'SCN-001' }, { portefeuille: 'finance', choix: 'souhaite' }, { portefeuille: 'rh', choix: 'initiatives' }] }
    expect(Composition.safeParse(ok).success).toBe(true)
    for (const faux of [{ id: 'CMP-26-1' }, { titre: ' ' }, { selection: [{ portefeuille: '../x', choix: 'souhaite' }] }, { selection: [{ portefeuille: 'a', choix: 'INI-001' }] }, { etat: 'officielle' }]) {
      expect(Composition.safeParse({ ...ok, ...faux }).success, JSON.stringify(faux)).toBe(false)
    }
    expect(CmpId.safeParse('CMP-2026-12').success).toBe(true)
    expect(CmpId.safeParse('CMP-2026-1/..').success).toBe(false)
  })
})
