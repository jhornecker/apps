import { describe, expect, it } from 'vitest'
import {
  adherencesParInitiative, barresDeBande, correspondances, fenetreDe, initiativeDeLot, insightsCorrespondances, insightsRoadmap, margeDependance, matriceFlux, moisDansFenetre,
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

describe('moisDansFenetre : position des losanges', () => {
  it('mesure en mois depuis janvier de l\'année de départ, avec la fraction du jour', () => {
    expect(moisDansFenetre('2027-01-01', F)).toBe(0)
    expect(moisDansFenetre('2027-07-01', F)).toBe(6)
    expect(moisDansFenetre('2028-12-15', F)).toBeGreaterThan(23)
  })
  it('hors fenêtre ou mal formée : null (jamais d\'erreur)', () => {
    expect(moisDansFenetre('2026-12-31', F)).toBeNull()
    expect(moisDansFenetre('2029-01-01', F)).toBeNull()
    expect(moisDansFenetre('demain', F)).toBeNull()
  })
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

describe('matrice des flux et nœuds', () => {
  const cs = correspondances([
    dep('INI-009', 'INI-041'), dep('INI-019', 'INI-012'),
    dep('INI-053', 'INI-043', { etat: 'tenue', alerte: null, ecartTrimestres: 0 }),
    dep('INI-012', 'INI-043', { sourceInitiative: 'INI-012' as never, etat: 'tenue', alerte: null, ecartTrimestres: 0 }),
  ], infos)
  const m = matriceFlux(cs, ['digital', 'finance', 'data'])
  it('lignes = qui fournit, colonnes = qui attend ; seules les cellules non vides', () => {
    expect(m.cellules).toEqual([
      { fournit: 'digital', attend: 'data', n: 1, nonTenues: 1, tenues: 0 },
      { fournit: 'finance', attend: 'data', n: 1, nonTenues: 0, tenues: 1 },
      { fournit: 'finance', attend: 'digital', n: 2, nonTenues: 1, tenues: 1 },
    ])
  })
  it('le centre : le portefeuille qui touche le plus de correspondances (strictement)', () => {
    expect(m.centre).toBeNull()
    const sans = matriceFlux(cs.filter((c) => c.attend === 'INI-009' || c.attend === 'INI-053'), ['digital', 'finance', 'data'])
    expect(sans.centre).toEqual({ portefeuille: 'finance', attend: [], attendu: ['data', 'digital'] })
  })
  it('pas de centre en cas d\'égalité, ni sans correspondance', () => {
    expect(matriceFlux([], ['a']).centre).toBeNull()
    const un = correspondances([dep('INI-009', 'INI-041')], infos)
    expect(matriceFlux(un, ['digital', 'finance']).centre).toBeNull()
  })
  it('nœud : au moins une correspondance et une adhérence', () => {
    const a = adherencesParInitiative([{ a: 'INI-012', b: 'INI-030' }])
    expect(noeudsRoadmap(cs, a)).toEqual([{ initiative: 'INI-012', correspondances: 2, adherences: 1 }])
    expect(noeudsRoadmap(cs, new Map())).toEqual([])
  })
})

describe('insights de la roadmap', () => {
  const cs = correspondances([dep('INI-009', 'INI-041'), dep('INI-053', 'INI-043', { etat: 'tenue', alerte: null, ecartTrimestres: 0, periodeSource: { debut: '2028-T3', fin: '2028-T4' }, periodeCible: { debut: '2027-T1', fin: '2027-T4' } })], infos)
  const barres = [
    { initiative: 'INI-009', debut: '2027-T1' as const, portefeuille: 'digital' }, { initiative: 'INI-012', debut: '2027-T1' as const, portefeuille: 'digital' },
    { initiative: 'INI-041', debut: '2027-T2' as const, portefeuille: 'finance' }, { initiative: 'INI-043', debut: '2027-T1' as const, portefeuille: 'finance' },
  ]
  const r = insightsRoadmap({ fenetre: F, portefeuilles: 3, barres, correspondances: cs, infos, nonArbitres: ['data'], arbitres: ['finance', 'digital', 'rh'], adherences: new Map() })
  it('bandeau : initiatives, non tenues, non arbitrés', () => {
    expect(r.bandeau.map((i) => i.code)).toEqual(['roadmap_initiatives', 'roadmap_non_tenues', 'roadmap_non_arbitres'])
    expect(r.bandeau[0]?.params).toEqual({ n: 4, portefeuilles: 3 })
    expect(r.bandeau[1]).toMatchObject({ ton: 'alerte', params: { n: 1 } })
  })
  it('lecture : correspondance non tenue, pic de démarrages, portefeuille cohérent', () => {
    expect(r.lecture.map((i) => i.code)).toEqual(['roadmap_attend', 'roadmap_demarrages', 'roadmap_portefeuille_coherent'])
    expect(r.lecture[0]?.params).toMatchObject({ attend: 'INI-009', fournit: 'INI-041', fournitPortefeuille: 'finance', fin: '2028-T2' })
    expect(r.lecture[1]?.params).toEqual({ n: 3, trimestre: '2027-T1' })
    expect(r.lecture[2]?.params).toEqual({ portefeuille: 'rh' })
  })
  it('sans correspondance non tenue : ton ok, aucune phrase d\'attente', () => {
    const v = insightsRoadmap({ fenetre: F, portefeuilles: 1, barres: [], correspondances: [], infos, nonArbitres: [], arbitres: [], adherences: new Map() })
    expect(v.bandeau[1]).toMatchObject({ ton: 'ok', params: { n: 0 } })
    expect(v.lecture).toEqual([])
  })
  it('vue dépendances : cumul d\'écart en mois, nœud, flux tenu', () => {
    const noeuds = noeudsRoadmap(cs, adherencesParInitiative([{ a: 'INI-009', b: 'INI-030' }]))
    const flux = matriceFlux(cs, ['digital', 'finance', 'data'])
    const d = insightsCorrespondances(cs, noeuds, flux, infos)
    expect(d.bandeau.map((i) => i.code)).toEqual(['correspondances', 'correspondances_non_tenues', 'noeuds', 'flux_tenu'])
    expect(d.bandeau[1]?.params).toEqual({ n: 1, mois: 12 })
    expect(d.bandeau[3]?.params).toEqual({ fournit: 'finance', attend: 'data', mois: 6 })
    expect(d.lecture[0]).toMatchObject({ code: 'noeud', params: { initiative: 'INI-009', correspondances: 1, adherences: 1, nonTenues: 1 } })
  })
})
