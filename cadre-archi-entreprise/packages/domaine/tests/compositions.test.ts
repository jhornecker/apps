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

describe('composition par défaut (RG-SCN-03)', () => {
  it('tous élus : officielle, chaque portefeuille affiche son élu', () => {
    const r = compose([sc('SCN-001', 'digital', 'elu', P), sc('SCN-002', 'finance', 'elu'), sc('SCN-003', 'digital', 'brouillon')])
    expect(r.etat).toBe('officielle')
    expect(r.portefeuilles.map((v) => v.source)).toEqual([{ type: 'scenario', id: 'SCN-001', statut: 'elu', titre: 'Titre SCN-001' }, { type: 'scenario', id: 'SCN-002', statut: 'elu', titre: 'Titre SCN-002' }])
    expect(r.portefeuilles[0]?.placements).toEqual(P)
    expect(r.raisons).toEqual({ simules: [], nonArbitres: [] })
  })
  it('portefeuille sans élu : dates souhaitées, non arbitrée, portefeuille cité', () => {
    const r = compose([sc('SCN-001', 'digital', 'elu', P), sc('SCN-002', 'finance', 'soumis')])
    expect(r.etat).toBe('non_arbitree')
    expect(r.portefeuilles[1]).toMatchObject({ source: { type: 'souhaite' }, elu: null, placements: [{ lot: 'INI-002', debut: '2027-T2', duree: 1 }] })
    expect(r.raisons).toEqual({ simules: [], nonArbitres: ['finance'] })
  })
  it('aucun scénario du tout : non arbitrée ; aucun portefeuille : officielle (rien à arbitrer)', () => {
    expect(compose([]).etat).toBe('non_arbitree')
    expect(composerRoadmap({ portefeuilles: [], scenarios: [], initiatives: [] }).etat).toBe('officielle')
  })
})

describe('simulation : changer un sélecteur', () => {
  const base = [sc('SCN-001', 'digital', 'elu', P), sc('SCN-002', 'finance', 'elu'), sc('SCN-003', 'digital', 'brouillon', [{ lot: 'INI-001', debut: '2029-T1', duree: 1 }]), sc('SCN-004', 'finance', 'archive')]

  it('un scénario non élu choisi : simulée ; il fournit ses placements ; rien n\'est modifié', () => {
    const r = compose(base, [{ portefeuille: 'digital', choix: 'SCN-003' }])
    expect(r.etat).toBe('simulee')
    expect(r.raisons.simules).toEqual(['digital'])
    expect(r.portefeuilles[0]?.placements).toEqual([{ lot: 'INI-001', debut: '2029-T1', duree: 1 }])
    expect(r.portefeuilles[0]?.elu).toBe('SCN-001')
    expect(base[0]?.statut).toBe('elu')
  })
  it('choisir l\'élu explicitement reste officielle', () => {
    expect(compose(base, [{ portefeuille: 'digital', choix: 'SCN-001' }]).etat).toBe('officielle')
  })
  it('« souhaite » alors qu\'un élu existe : simulée ; sans élu : simplement non arbitrée', () => {
    expect(compose(base, [{ portefeuille: 'finance', choix: 'souhaite' }]).etat).toBe('simulee')
    const sans = compose([sc('SCN-001', 'digital', 'elu')], [{ portefeuille: 'finance', choix: 'souhaite' }])
    expect(sans.etat).toBe('non_arbitree')
  })
  it('simulée l\'emporte sur non arbitrée, et les deux raisons sont rendues', () => {
    const r = compose([sc('SCN-001', 'digital', 'elu'), sc('SCN-003', 'digital', 'brouillon')], [{ portefeuille: 'digital', choix: 'SCN-003' }])
    expect(r.etat).toBe('simulee')
    expect(r.raisons).toEqual({ simules: ['digital'], nonArbitres: ['finance'] })
  })
  it('un brouillon choisi pour un portefeuille sans élu : simulée', () => {
    expect(compose([sc('SCN-002', 'finance', 'brouillon'), sc('SCN-001', 'digital', 'elu')], [{ portefeuille: 'finance', choix: 'SCN-002' }]).etat).toBe('simulee')
  })
  it('choix inutilisable (inconnu, archivé, autre portefeuille) : défaut affiché + alerte, jamais d\'erreur', () => {
    for (const choix of ['SCN-099', 'SCN-004', 'SCN-002']) {
      const r = compose(base, [{ portefeuille: 'digital', choix }])
      expect(r.portefeuilles[0], choix).toMatchObject({ alerte: 'choix_invalide', source: { id: 'SCN-001' } })
      expect(r.etat, choix).toBe('officielle')
    }
  })
  it('plusieurs élus : le plus petit ID est affiché', () => {
    const r = compose([sc('SCN-007', 'digital', 'elu'), sc('SCN-002', 'digital', 'elu'), sc('SCN-009', 'finance', 'elu')])
    expect(r.portefeuilles[0]?.elu).toBe('SCN-002')
  })
})

describe('état seul, composition enregistrée', () => {
  it('etatRoadmap ne dépend que de ce qui est affiché', () => {
    expect(etatRoadmap([{ portefeuille: 'a', source: { type: 'souhaite' }, elu: null }]).etat).toBe('non_arbitree')
    expect(etatRoadmap([{ portefeuille: 'a', source: { type: 'scenario', id: 'SCN-001' as ScnId, statut: 'elu', titre: 'x' }, elu: 'SCN-001' as ScnId }]).etat).toBe('officielle')
  })
  it('schéma : ID, titre, tableau de sélection ; rien d\'autre', () => {
    const ok = { id: 'CMP-2026-01', titre: 'Comité DSI', auteur: 'a.durand', date: '2026-12-01', selection: [{ portefeuille: 'digital', choix: 'SCN-001' }, { portefeuille: 'finance', choix: 'souhaite' }] }
    expect(Composition.safeParse(ok).success).toBe(true)
    for (const faux of [{ id: 'CMP-26-1' }, { titre: ' ' }, { selection: [{ portefeuille: '../x', choix: 'souhaite' }] }, { selection: [{ portefeuille: 'a', choix: 'INI-001' }] }, { etat: 'officielle' }]) {
      expect(Composition.safeParse({ ...ok, ...faux }).success, JSON.stringify(faux)).toBe(false)
    }
    expect(CmpId.safeParse('CMP-2026-12').success).toBe(true)
    expect(CmpId.safeParse('CMP-2026-1/..').success).toBe(false)
  })
})
