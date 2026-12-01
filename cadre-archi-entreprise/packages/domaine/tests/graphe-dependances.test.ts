import { describe, expect, it } from 'vitest'
import {
  calculerDependances, dependDe, dependancesNonTenues, detecterCycles, erreursDependances, Lien, LienLot, LotIniId, pireNiveauDependances, requisPar, resoudreCible,
  noeudsDependances, type ContexteDependances, type InitiativeDependance, type Placement,
} from '../src/index.ts'

const ini = (id: string, surcharge: Partial<InitiativeDependance> = {}): InitiativeDependance => ({
  id: id as never, titre: `Initiative ${id}`, statut: 'en_instruction', portefeuille: 'digital', origine: 'metier', lots: [], liens: [], ...surcharge,
})
const lot = (id: string, surcharge: Record<string, unknown> = {}) => ({ id: id as never, titre: `Lot ${id}`, statut: 'a_planifier' as const, livrables: null, liens: [] as never, ...surcharge })
const dep = (cible: string, surcharge: Record<string, unknown> = {}) => LienLot.parse({ type: 'depend_de', cible, ...surcharge })
const place = (debut: string, duree = 1): Placement => ({ debut: debut as never, duree })
const contexte = (placements: Record<string, Placement> = {}, surcharge: Partial<ContexteDependances> = {}): ContexteDependances => ({
  aujourdhui: '2027-02-10' as never, placements, decisions: [], derogations: [], ...surcharge,
})

describe('schéma du lien depend_de', () => {
  it('prend nature fin_debut et criticité bloquante par défaut, pour le lot comme pour l\'initiative', () => {
    expect(LienLot.parse({ type: 'depend_de', cible: 'INI-041' })).toMatchObject({ nature: 'fin_debut', criticite: 'bloquante', justification: null, livrableAttendu: null })
    expect(Lien.parse({ type: 'depend_de', cible: 'INI-041-L2' })).toMatchObject({ nature: 'fin_debut', criticite: 'bloquante' })
  })
  it('accepte un lot, une initiative ou une décision ; refuse le reste', () => {
    for (const c of ['INI-041', 'INI-041-L2', 'DEC-004', 'ADR-004']) expect(Lien.safeParse({ type: 'depend_de', cible: c }).success, c).toBe(true)
    for (const c of ['APP-001', 'INI-041-L0', '../INI-041', 'SCN-001']) expect(Lien.safeParse({ type: 'depend_de', cible: c }).success, c).toBe(false)
  })
  it('refuse une nature ou une criticité inconnue', () => {
    expect(Lien.safeParse({ type: 'depend_de', cible: 'INI-041', nature: 'fin_fin' }).success).toBe(false)
    expect(Lien.safeParse({ type: 'depend_de', cible: 'INI-041', criticite: 'rouge' }).success).toBe(false)
  })
  it('le lien deroge vise un lot ou une initiative et une dépendance facultative', () => {
    expect(Lien.parse({ type: 'deroge', cible: 'INI-009-L2' })).toMatchObject({ dependance: null })
    expect(Lien.parse({ type: 'deroge', cible: 'INI-009', dependance: 'INI-041' }).type).toBe('deroge')
    expect(Lien.safeParse({ type: 'deroge', cible: 'DEC-001' }).success).toBe(false)
  })
})

describe('résolution de la cible (RG-DEP-02)', () => {
  const a = ini('INI-001', { lots: [lot('INI-001-L1', { livrables: 'Portail client' }), lot('INI-001-L2'), lot('INI-001-L3', { statut: 'abandonne' })] })
  const b = ini('INI-002')
  const tout = [a, b]
  it('une initiative vaut son dernier lot, même abandonné', () => expect(resoudreCible('INI-001', tout, [])).toEqual({ type: 'noeud', id: 'INI-001-L3', initiative: 'INI-001' }))
  it('une initiative sans lot est son lot implicite', () => expect(resoudreCible('INI-002', tout, [])).toEqual({ type: 'noeud', id: 'INI-002', initiative: 'INI-002' }))
  it('un lot est lui-même', () => expect(resoudreCible('INI-001-L2', tout, [])).toEqual({ type: 'noeud', id: 'INI-001-L2', initiative: 'INI-001' }))
  it('la nature livrable vise le lot qui porte le livrable (sans casse)', () => expect(resoudreCible('INI-001', tout, [], 'portail')).toMatchObject({ id: 'INI-001-L1' }))
  it('livrable introuvable : le dernier lot', () => expect(resoudreCible('INI-001', tout, [], 'inconnu')).toMatchObject({ id: 'INI-001-L3' }))
  it('une décision connue, sinon inconnue', () => {
    expect(resoudreCible('DEC-001', tout, [{ id: 'DEC-001' as never, statut: 'soumise', titre: 't' }])).toEqual({ type: 'decision', id: 'DEC-001' })
    expect(resoudreCible('DEC-009', tout, [])).toEqual({ type: 'inconnue', id: 'DEC-009' })
    expect(resoudreCible('INI-099', tout, [])).toEqual({ type: 'inconnue', id: 'INI-099' })
    expect(resoudreCible('INI-001-L9', tout, [])).toEqual({ type: 'inconnue', id: 'INI-001-L9' })
  })
})

describe('nœuds', () => {
  it('un lot par lot, le lot implicite, l\'initiative agrégée avec son statut dérivé', () => {
    const n = noeudsDependances([ini('INI-001', { lots: [lot('INI-001-L1', { statut: 'livre' }), lot('INI-001-L2', { statut: 'planifie' })] }), ini('INI-002', { statut: 'en_realisation' })])
    expect(n.map((x) => `${x.id}:${x.genre}:${x.statut}`)).toEqual(['INI-001:initiative:en_cours', 'INI-001-L1:lot:livre', 'INI-001-L2:lot:planifie', 'INI-002:implicite:en_cours'])
  })
})

describe('cycles (RG-DEP-01)', () => {
  it('rend le chemin le plus court de chaque arête qui ferme un cycle', () => {
    const c = detecterCycles([{ de: 'A', vers: 'B' }, { de: 'B', vers: 'C' }, { de: 'C', vers: 'A' }, { de: 'C', vers: 'D' }])
    expect([...c.keys()].sort()).toEqual(['A>B', 'B>C', 'C>A'])
    expect(c.get('A>B')).toEqual(['A', 'B', 'C', 'A'])
  })
  it('aucune arête hors cycle ; une boucle sur soi-même est un cycle', () => {
    expect(detecterCycles([{ de: 'A', vers: 'B' }]).size).toBe(0)
    expect(detecterCycles([{ de: 'A', vers: 'A' }]).get('A>A')).toEqual(['A', 'A'])
  })
  it('deux cycles disjoints et un résultat stable', () => {
    const a = [{ de: 'A', vers: 'B' }, { de: 'B', vers: 'A' }, { de: 'X', vers: 'Y' }, { de: 'Y', vers: 'X' }]
    expect([...detecterCycles(a).keys()].sort()).toEqual(['A>B', 'B>A', 'X>Y', 'Y>X'])
    expect([...detecterCycles(a.toReversed()).entries()].sort()).toEqual([...detecterCycles(a).entries()].sort())
  })
  it('une dépendance qui ferme un cycle est enregistrée, signalée avec son chemin et exclue des dates', () => {
    const r = calculerDependances([
      ini('INI-001', { lots: [lot('INI-001-L1', { liens: [dep('INI-002')] })] }),
      ini('INI-002', { lots: [lot('INI-002-L1', { liens: [dep('INI-001-L1')] })] }),
    ], contexte({ 'INI-001-L1': place('2027-T1'), 'INI-002-L1': place('2027-T3') }))
    expect(r.dependances).toHaveLength(2)
    for (const d of r.dependances) {
      expect(d.etat).toBe('cycle')
      expect(d.alerte).toEqual({ code: 'cycle', niveau: 'rouge' })
      expect(d.ecartTrimestres).toBeNull()
      expect(d.cycle?.[0]).toBe(d.cycle?.at(-1))
    }
    expect(r.cycles).toHaveLength(2)
  })
  it('l\'initiative agrégée ferme un cycle par chacun de ses lots', () => {
    const r = calculerDependances([
      ini('INI-001', { lots: [lot('INI-001-L1'), lot('INI-001-L2')], liens: [Lien.parse({ type: 'depend_de', cible: 'INI-002' })] }),
      ini('INI-002', { lots: [lot('INI-002-L1', { liens: [dep('INI-001')] })] }),
    ], contexte())
    expect(r.dependances.map((d) => d.etat)).toEqual(['cycle', 'cycle'])
  })
})

describe('contrôle des natures (RG-DEP-04, trimestres)', () => {
  const deux = (nature: string, criticite = 'bloquante', cible: Record<string, unknown> = {}, source: Record<string, unknown> = {}) => [
    ini('INI-001', { lots: [lot('INI-001-L1', { statut: 'planifie', liens: [dep('INI-002-L1', { nature, criticite, livrableAttendu: nature === 'livrable' ? 'x' : null })], ...source })] }),
    ini('INI-002', { lots: [lot('INI-002-L1', { statut: 'planifie', livrables: 'x', ...cible })] }),
  ]
  const d1 = (r: ReturnType<typeof calculerDependances>) => { const d = r.dependances[0]; if (d === undefined) throw new Error('dépendance attendue'); return d }
  it('fin_debut : début de la source strictement après la fin de la cible', () => {
    // Cible 2027-T3 (1 trimestre) ; source au trimestre suivant : tenue.
    expect(d1(calculerDependances(deux('fin_debut'), contexte({ 'INI-001-L1': place('2027-T4'), 'INI-002-L1': place('2027-T3') }))).etat).toBe('tenue')
    // Même trimestre : non tenue, écart d'un trimestre, date tenable T4.
    const r = d1(calculerDependances(deux('fin_debut'), contexte({ 'INI-001-L1': place('2027-T3'), 'INI-002-L1': place('2027-T3') })))
    expect(r).toMatchObject({ etat: 'non_tenue', ecartTrimestres: 1, dateTenable: '2027-T4', alerte: { code: 'prerequis_non_tenu', niveau: 'rouge' } })
  })
  it('souhaitable : orange', () => {
    expect(d1(calculerDependances(deux('fin_debut', 'souhaitable'), contexte({ 'INI-001-L1': place('2027-T3'), 'INI-002-L1': place('2027-T3') }))).alerte).toEqual({ code: 'prerequis_non_tenu', niveau: 'orange' })
  })
  it('debut_debut : début de la source ≥ début de la cible', () => {
    expect(d1(calculerDependances(deux('debut_debut'), contexte({ 'INI-001-L1': place('2027-T3'), 'INI-002-L1': place('2027-T3', 3) }))).etat).toBe('tenue')
    expect(d1(calculerDependances(deux('debut_debut'), contexte({ 'INI-001-L1': place('2027-T2'), 'INI-002-L1': place('2027-T3') }))).etat).toBe('non_tenue')
  })
  it('livrable : fin_debut sur le lot qui porte le livrable', () => {
    expect(d1(calculerDependances(deux('livrable'), contexte({ 'INI-001-L1': place('2027-T3'), 'INI-002-L1': place('2027-T3') }))).etat).toBe('non_tenue')
    expect(d1(calculerDependances(deux('livrable'), contexte({ 'INI-001-L1': place('2027-T4'), 'INI-002-L1': place('2027-T3') }))).etat).toBe('tenue')
  })
  it('une source sans période n\'est pas contrôlée sur les dates ; sans période de part et d\'autre : non évaluée', () => {
    expect(d1(calculerDependances(deux('fin_debut'), contexte({ 'INI-002-L1': place('2027-T3') }))).etat).toBe('non_evaluee')
    expect(d1(calculerDependances(deux('fin_debut'), contexte())).etat).toBe('non_evaluee')
  })
  it('une cible livrée tient toujours', () => {
    expect(d1(calculerDependances(deux('fin_debut', 'bloquante', { statut: 'livre' }), contexte({ 'INI-001-L1': place('2027-T1'), 'INI-002-L1': place('2027-T3') }))).etat).toBe('tenue')
  })
  it('une source livrée ou abandonnée n\'a aucune alerte de prérequis', () => {
    expect(d1(calculerDependances(deux('fin_debut', 'bloquante', {}, { statut: 'livre' }), contexte({ 'INI-001-L1': place('2027-T3'), 'INI-002-L1': place('2027-T3') }))).alerte).toBeNull()
  })
  it('une source en cours dont la cible n\'est pas livrée est non tenue même sans période (RG-DEP-04)', () => {
    expect(d1(calculerDependances(deux('fin_debut', 'bloquante', {}, { statut: 'en_cours' }), contexte())).etat).toBe('non_tenue')
    expect(d1(calculerDependances(deux('debut_debut', 'bloquante', { statut: 'en_cours' }, { statut: 'en_cours' }), contexte())).etat).toBe('non_evaluee')
  })
  it('en retard : la cible n\'est pas livrée alors que sa fin est passée ; l\'alerte remplace « non tenu »', () => {
    // Aujourd'hui : 2027-T1. Cible finie en 2026-T4 sans être livrée : sa fin effective est le trimestre courant ; la source en 2027-T1 est intenable.
    const r = d1(calculerDependances(deux('fin_debut'), contexte({ 'INI-001-L1': place('2027-T1'), 'INI-002-L1': place('2026-T4') })))
    expect(r).toMatchObject({ etat: 'en_retard', alerte: { code: 'prerequis_en_retard', niveau: 'rouge' }, dateTenable: '2027-T2', ecartTrimestres: 1 })
    // Source loin : la cible en retard n'empêche rien pour l'instant.
    expect(d1(calculerDependances(deux('fin_debut'), contexte({ 'INI-001-L1': place('2027-T4'), 'INI-002-L1': place('2026-T4') }))).etat).toBe('tenue')
  })
  it('la nature debut_debut est en retard si la cible n\'a pas démarré alors que son début est passé', () => {
    const r = d1(calculerDependances(deux('debut_debut'), contexte({ 'INI-001-L1': place('2027-T1'), 'INI-002-L1': place('2026-T4') })))
    expect(r.etat).toBe('tenue')
    expect(d1(calculerDependances(deux('debut_debut', 'bloquante', {}, { statut: 'en_cours' }), contexte({ 'INI-001-L1': place('2026-T3'), 'INI-002-L1': place('2026-T4') }))).etat).toBe('en_retard')
  })
})

describe('orpheline, décision, initiative agrégée (RG-DEP-03, RG-DEP-05)', () => {
  const src = (liens: unknown[], statut = 'planifie') => ini('INI-001', { lots: [lot('INI-001-L1', { statut, liens: liens as never })] })
  it('cible abandonnée, introuvable ou initiative abandonnée : orpheline, même pour une source à planifier', () => {
    const cas = [
      [ini('INI-002', { lots: [lot('INI-002-L1', { statut: 'abandonne' })] }), 'INI-002-L1'],
      [ini('INI-002', { statut: 'abandonnee' }), 'INI-002'],
      [ini('INI-002', { lots: [lot('INI-002-L1')], statut: 'abandonnee' }), 'INI-002-L1'],
      [ini('INI-003'), 'INI-099'],
    ] as const
    for (const [cible, ref] of cas) {
      const r = calculerDependances([src([dep(ref)], 'a_planifier'), cible], contexte())
      expect(r.dependances[0]).toMatchObject({ etat: 'orpheline', alerte: { code: 'dependance_orpheline', niveau: 'rouge' } })
    }
  })
  it('décision : acceptée tient ; refusée ou dépréciée est orpheline ; remplacée tient', () => {
    const etat = (statut: string) => calculerDependances([src([dep('DEC-001')])], contexte({}, { decisions: [{ id: 'DEC-001' as never, statut, titre: 't' }] })).dependances[0]?.etat
    expect(etat('acceptee')).toBe('tenue')
    expect(etat('remplacee')).toBe('tenue')
    expect(etat('rejetee')).toBe('orpheline')
    expect(etat('depreciee')).toBe('orpheline')
  })
  it('décision non acceptée : alerte à moins d\'un trimestre du début de la source, ou source démarrée', () => {
    const r = (statutSource: string, debut?: string) => calculerDependances([src([dep('DEC-001', { criticite: 'souhaitable' })], statutSource)], contexte(debut === undefined ? {} : { 'INI-001-L1': place(debut) }, { decisions: [{ id: 'DEC-001' as never, statut: 'soumise', titre: 't' }] })).dependances[0]
    // Aujourd'hui : 2027-T1 ; dans la fenêtre : T1 ou T2.
    expect(r('planifie', '2027-T2')).toMatchObject({ etat: 'decision_non_tranchee', alerte: { code: 'decision_non_tranchee', niveau: 'orange' } })
    expect(r('planifie', '2027-T3')?.etat).toBe('en_attente')
    expect(r('planifie', '2027-T3')?.alerte).toBeNull()
    expect(r('en_cours')?.etat).toBe('decision_non_tranchee')
    expect(r('planifie')?.etat).toBe('en_attente')
  })
  it('l\'initiative agrégée est contrôlée sur le début le plus tôt de ses lots actifs', () => {
    const r = calculerDependances([
      ini('INI-001', { lots: [lot('INI-001-L1', { statut: 'planifie' }), lot('INI-001-L2', { statut: 'planifie' })], liens: [Lien.parse({ type: 'depend_de', cible: 'INI-002' })] }),
      ini('INI-002'),
    ], contexte({ 'INI-001-L1': place('2027-T4'), 'INI-001-L2': place('2027-T2'), 'INI-002': place('2027-T2') }))
    expect(r.dependances[0]).toMatchObject({ sourceGenre: 'initiative', etat: 'non_tenue', ecartTrimestres: 1 })
  })
})

describe('dérogation (RG-DEP-04)', () => {
  const base = () => [
    ini('INI-001', { lots: [lot('INI-001-L1', { statut: 'planifie', liens: [dep('INI-002-L1')] }), lot('INI-001-L2', { statut: 'planifie', liens: [dep('INI-002-L1')] })] }),
    ini('INI-002', { lots: [lot('INI-002-L1', { statut: 'planifie' })] }),
  ]
  const placements = { 'INI-001-L1': place('2027-T3'), 'INI-001-L2': place('2027-T3'), 'INI-002-L1': place('2027-T3') }
  const derog = (surcharge: Record<string, unknown>) => ({ decision: 'DEC-010' as never, statut: 'acceptee', source: 'INI-001-L1', dependance: null, ...surcharge })
  it('une dérogation acceptée classe l\'alerte du lot cité seulement ; l\'alerte reste listée', () => {
    const r = calculerDependances(base(), contexte(placements, { derogations: [derog({})] }))
    expect(r.dependances.map((d) => [d.source, d.classeePar])).toEqual([['INI-001-L1', 'DEC-010'], ['INI-001-L2', null]])
    expect(r.dependances[0]?.alerte).not.toBeNull()
    expect(pireNiveauDependances([r.dependances[0] as never])).toBeNull()
    expect(pireNiveauDependances(r.dependances)).toBe('rouge')
    expect(dependancesNonTenues(r).map((d) => d.source)).toEqual(['INI-001-L1', 'INI-001-L2'])
  })
  it('une dérogation non acceptée, ou d\'une autre dépendance, ne classe rien', () => {
    expect(calculerDependances(base(), contexte(placements, { derogations: [derog({ statut: 'brouillon' })] })).dependances[0]?.classeePar).toBeNull()
    expect(calculerDependances(base(), contexte(placements, { derogations: [derog({ dependance: 'INI-003' })] })).dependances[0]?.classeePar).toBeNull()
    expect(calculerDependances(base(), contexte(placements, { derogations: [derog({ dependance: 'INI-002-L1' })] })).dependances[0]?.classeePar).toBe('DEC-010')
  })
})

describe('contrôle entre portefeuilles (RG-DEP-06)', () => {
  it('signale l\'inter-portefeuille, l\'écart et la date tenable sur la composition affichée', () => {
    const r = calculerDependances([
      ini('INI-001', { portefeuille: 'digital', lots: [lot('INI-001-L1', { statut: 'planifie', liens: [dep('INI-041')] })] }),
      ini('INI-041', { portefeuille: 'finance' }),
    ], contexte({ 'INI-001-L1': place('2027-T2'), 'INI-041': place('2027-T2', 3) }))
    expect(r.dependances[0]).toMatchObject({ entrePortefeuilles: true, ecartTrimestres: 3, dateTenable: '2028-T1', etat: 'non_tenue' })
  })
  it('mêmes portefeuilles, ou portefeuille inconnu : pas d\'inter-portefeuille', () => {
    const r = (a: string | null, b: string | null) => calculerDependances([
      ini('INI-001', { portefeuille: a, lots: [lot('INI-001-L1', { liens: [dep('INI-041')] })] }), ini('INI-041', { portefeuille: b }),
    ], contexte()).dependances[0]?.entrePortefeuilles
    expect(r('digital', 'digital')).toBe(false)
    expect(r('digital', null)).toBe(false)
  })
  it('tenue : écart nul, date tenable = début de la source', () => {
    const r = calculerDependances([
      ini('INI-001', { lots: [lot('INI-001-L1', { statut: 'planifie', liens: [dep('INI-041')] })] }), ini('INI-041'),
    ], contexte({ 'INI-001-L1': place('2027-T4'), 'INI-041': place('2027-T2') }))
    expect(r.dependances[0]).toMatchObject({ etat: 'tenue', ecartTrimestres: 0, dateTenable: '2027-T4' })
  })
})

describe('lectures', () => {
  const r = calculerDependances([
    ini('INI-001', { lots: [lot('INI-001-L1', { statut: 'planifie', liens: [dep('INI-002')] }), lot('INI-001-L2', { statut: 'planifie', liens: [dep('INI-001-L1', { criticite: 'souhaitable' })] })] }),
    ini('INI-002', { lots: [lot('INI-002-L1', { statut: 'planifie' })] }),
  ], contexte({ 'INI-001-L1': place('2027-T3'), 'INI-001-L2': place('2027-T3'), 'INI-002-L1': place('2027-T3') }))
  it('dépend de et requis par', () => {
    expect(dependDe(r, ['INI-001-L1']).map((d) => d.cible)).toEqual(['INI-002'])
    expect(requisPar(r, ['INI-002-L1']).map((d) => d.source)).toEqual(['INI-001-L1'])
    expect(requisPar(r, ['INI-001-L1']).map((d) => d.source)).toEqual(['INI-001-L2'])
  })
  it('non tenues : rouge d\'abord, puis début de la source, puis ID', () => {
    expect(dependancesNonTenues(r).map((d) => `${d.source}:${d.alerte?.niveau}`)).toEqual(['INI-001-L1:rouge', 'INI-001-L2:orange'])
  })
})

describe('auto-dépendance résolue', () => {
  it('un lot qui dépend de sa propre initiative dont il est le dernier lot', () => {
    const t = [ini('INI-001', { lots: [lot('INI-001-L1', { liens: [dep('INI-001')] })] })]
    expect(erreursDependances(t)).toEqual([{ code: 'lien_vers_soi_meme', lien: 'depend_de', cible: 'INI-001' }])
  })
  it('un lot qui dépend de son initiative dont il n\'est pas le dernier lot : permis', () => {
    expect(erreursDependances([ini('INI-001', { lots: [lot('INI-001-L1', { liens: [dep('INI-001')] }), lot('INI-001-L2')] })])).toEqual([])
  })
  it('une initiative qui dépend de l\'un de ses lots', () => {
    const t = [ini('INI-001', { lots: [lot('INI-001-L1')], liens: [Lien.parse({ type: 'depend_de', cible: 'INI-001-L1' })] })]
    expect(erreursDependances(t)).toHaveLength(1)
  })
  it('ne contrôle que l\'initiative demandée', () => {
    const t = [ini('INI-001', { lots: [lot('INI-001-L1', { liens: [dep('INI-001')] })] }), ini('INI-002')]
    expect(erreursDependances(t, 'INI-002' as never)).toEqual([])
  })
})

describe('LotIniId', () => { it('est exporté', () => expect(LotIniId.safeParse('INI-001-L1').success).toBe(true)) })
