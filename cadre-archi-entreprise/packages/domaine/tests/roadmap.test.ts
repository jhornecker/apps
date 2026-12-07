import { describe, expect, it } from 'vitest'
import {
  adherencesParInitiative, barresDeBande, correspondances, fenetreDe, initiativeDeLot, margeDependance,
  niveauxNonTenus, noeudsRoadmap, type DependanceCalculee, type InfoInitiative,
} from '../src/index.ts'

const F = fenetreDe(2027)
const infos = new Map<string, InfoInitiative>([
  ['INI-009', { titre: 'Portail', portefeuille: 'digital', origine: 'metier' }],
  ['INI-012', { titre: 'Référentiel client', portefeuille: 'digital', origine: 'modernisation' }],
  ['INI-041', { titre: 'Migration ERP', portefeuille: 'finance', origine: 'technique' }],
  ['INI-043', { titre: 'IFRS 17', portefeuille: 'finance', origine: 'reglementaire' }],
  ['INI-019', { titre: 'Data commerciale', portefeuille: 'data', origine: 'metier' }],
  ['INI-053', { titre: 'Tableaux CODIR', portefeuille: 'data', origine: 'metier' }],
])

const dep = (source: string, cible: string, o: Partial<DependanceCalculee> = {}): DependanceCalculee => ({
  id: `${source}>${cible}`, source, sourceInitiative: source.slice(0, 7) as never, sourceGenre: 'implicite', cible, cibleType: 'noeud', cibleResolue: cible, cibleInitiative: cible.slice(0, 7) as never,
  nature: 'fin_debut', criticite: 'bloquante', justification: null, livrableAttendu: null, aConfirmer: false, etat: 'non_tenue', alerte: { code: 'prerequis_non_tenu', niveau: 'rouge' }, classeePar: null, cycle: null,
  entrePortefeuilles: true, ecartTrimestres: 4, dateTenable: '2028-T3', periodeSource: { debut: '2027-T3', fin: '2028-T1' }, periodeCible: { debut: '2027-T2', fin: '2028-T2' }, ...o,
})

describe('barresDeBande : agrégation par initiative et rangement', () => {
  it('une barre par initiative, du premier lot au dernier', () => {
    const r = barresDeBande([{ lot: 'INI-009-L1', debut: '2027-T1', duree: 1 }, { lot: 'INI-009-L2', debut: '2027-T3', duree: 2 }], F)
    expect(r.barres).toEqual([{ initiative: 'INI-009', debut: '2027-T1', duree: 4, fin: '2027-T4', ligne: 0, horsFenetre: false }])
    expect(r.lignes).toBe(1)
  })
  it('range sur le moins de lignes possible, déterministe', () => {
    const p = [
      { lot: 'INI-001', debut: '2027-T1' as const, duree: 2 }, { lot: 'INI-002', debut: '2027-T2' as const, duree: 2 },
      { lot: 'INI-003', debut: '2027-T3' as const, duree: 1 }, { lot: 'INI-004', debut: '2027-T4' as const, duree: 1 },
    ]
    const r = barresDeBande(p, F)
    expect(r.lignes).toBe(2)
    expect(barresDeBande(p, F)).toEqual(r)
    expect(r.barres.find((b) => b.initiative === 'INI-003')?.ligne).toBe(0)
  })
  it('une barre hors fenêtre n\'est pas rangée', () => {
    const r = barresDeBande([{ lot: 'INI-001', debut: '2031-T1', duree: 1 }], F)
    expect(r.barres[0]).toMatchObject({ horsFenetre: true, ligne: -1 })
    expect(r.lignes).toBe(0)
  })
  it('un lot implicite a l\'ID de son initiative', () => {
    expect(initiativeDeLot('INI-009')).toBe('INI-009')
    expect(initiativeDeLot('INI-009-L12')).toBe('INI-009')
  })
})

describe('margeDependance', () => {
  const tenue = { etat: 'tenue' as const, nature: 'fin_debut' as const, periodeSource: { debut: '2028-T3' as const, fin: '2028-T4' as const }, periodeCible: { debut: '2027-T3' as const, fin: '2027-T4' as const } }
  it('trimestres entre la fin de la cible et le début de la source', () => {
    expect(margeDependance(tenue)).toBe(2)
    expect(margeDependance({ ...tenue, nature: 'debut_debut' })).toBe(4)
  })
  it('null quand non tenue ou sans période', () => {
    expect(margeDependance({ ...tenue, etat: 'non_tenue' })).toBeNull()
    expect(margeDependance({ ...tenue, periodeCible: null })).toBeNull()
  })
})

describe('correspondances : dépendances entre portefeuilles (RG-DEP-06)', () => {
  const deps = [
    dep('INI-009', 'INI-041'),
    dep('INI-009-L1', 'INI-041-L1', { sourceInitiative: 'INI-009' as never, cibleInitiative: 'INI-041' as never, etat: 'tenue', alerte: null, ecartTrimestres: 0 }),
    dep('INI-019', 'INI-012', { alerte: { code: 'prerequis_non_tenu', niveau: 'orange' }, criticite: 'souhaitable', ecartTrimestres: 1, dateTenable: '2028-T1' }),
    dep('INI-053', 'INI-043', { etat: 'tenue', alerte: null, ecartTrimestres: 0, periodeSource: { debut: '2028-T3', fin: '2028-T4' }, periodeCible: { debut: '2027-T1', fin: '2027-T4' } }),
    dep('INI-012', 'INI-009', { entrePortefeuilles: false }),
    dep('INI-012', 'DEC-001', { cibleInitiative: null, cibleResolue: null, entrePortefeuilles: false }),
  ]
  const cs = correspondances(deps, infos)

  it('ne garde que les dépendances entre portefeuilles, regroupées par couple d\'initiatives', () => {
    expect(cs.map((c) => c.cle)).toEqual(['INI-041>INI-009', 'INI-012>INI-019', 'INI-043>INI-053'])
  })
  it('la plus grave porte l\'état : non tenue d\'abord, rouge d\'abord', () => {
    expect(cs[0]).toMatchObject({ fournit: 'INI-041', attend: 'INI-009', etat: 'non_tenue', niveau: 'rouge', ecartTrimestres: 4, ecartMois: 12, dateTenable: '2028-T3', fournitPortefeuille: 'finance', attendPortefeuille: 'digital' })
    expect(cs[1]).toMatchObject({ etat: 'non_tenue', niveau: 'orange', ecartMois: 3 })
  })
  it('une correspondance tenue porte sa marge en mois et aucun écart', () => {
    expect(cs[2]).toMatchObject({ etat: 'tenue', niveau: null, ecartTrimestres: 0, margeTrimestres: 2, margeMois: 6, dateTenable: null })
  })
  it('une dérogation acceptée classe la correspondance sans la supprimer', () => {
    const c = correspondances([dep('INI-009', 'INI-041', { classeePar: 'DEC-010' as never })], infos)
    expect(c[0]).toMatchObject({ etat: 'classee', niveau: null, decision: 'DEC-010' })
    expect(niveauxNonTenus(c).size).toBe(0)
  })
  it('un état indéterminé est à surveiller', () => {
    expect(correspondances([dep('INI-009', 'INI-041', { etat: 'en_attente', alerte: null, ecartTrimestres: null })], infos)[0]).toMatchObject({ etat: 'a_surveiller', ecartMois: null })
  })
  it('le badge ⛓ : pire niveau non tenu par initiative qui attend', () => {
    const m = niveauxNonTenus(cs)
    expect(m.get('INI-009')).toBe('rouge')
    expect(m.get('INI-019')).toBe('orange')
    expect(m.has('INI-053')).toBe(false)
  })
  it('aucune dépendance : aucune correspondance, rien ne plante', () => {
    expect(correspondances([], infos)).toEqual([])
  })
})

describe('nœuds de la roadmap', () => {
  const cs = correspondances([
    dep('INI-009', 'INI-041'), dep('INI-019', 'INI-012'),
    dep('INI-053', 'INI-043', { etat: 'tenue', alerte: null, ecartTrimestres: 0 }),
    dep('INI-012', 'INI-043', { sourceInitiative: 'INI-012' as never, etat: 'tenue', alerte: null, ecartTrimestres: 0 }),
  ], infos)
  it('nœud : au moins une correspondance et une adhérence', () => {
    const a = adherencesParInitiative([{ a: 'INI-012', b: 'INI-030' }])
    expect(noeudsRoadmap(cs, a)).toEqual([{ initiative: 'INI-012', correspondances: 2, adherences: 1 }])
    expect(noeudsRoadmap(cs, new Map())).toEqual([])
  })
})
