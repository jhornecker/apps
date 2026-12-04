import { describe, expect, it } from 'vitest'
import {
  AGE_ALERTE_JOURS, ageJours, alertesRestauration, arbitrageBudgetaire, BudgetCliche, Cliche, comparerBudget, construireCliche, dernierSnapshot, estActable, estRestaurable,
  Exercice, Initiative, ordreSnapshots, photographierBudget, planRestauration, referenceActe, snapshotAvantRestauration, snapshotsActes,
  type ClicheBudget, type ClicheId, type DecisionLue, type InitiativeCourante, type LigneAPhotographier, type LigneHistorique, type SnapshotsActes,
} from '../src/index.ts'
import { composerRoadmap } from '../src/index.ts'
import { EXERCICE, INITIATIVE } from './fixtures/exemples.ts'

const exe = (extra: Record<string, unknown> = {}): Exercice => Exercice.parse({ ...EXERCICE, ...extra })
const ini = (id: string, extra: Record<string, unknown> = {}): Initiative =>
  Initiative.parse({ ...INITIATIVE, id, titre: `Initiative ${id}`, portefeuille: 'data', statutBudget: 'qualifiee', sousEnveloppes: [{ montant: 100_000 }], ...extra })
const ligne = (i: Initiative, build = 100_000, extra: Partial<LigneAPhotographier['montants']> = {}): LigneAPhotographier => ({
  initiative: i, montants: { dansLaCampagne: i.statutBudget !== null && i.sousEnveloppes.length > 0, coutTotalDemande: 115_000, coutTotalAlloue: 115_000, buildExercice: build, runExercice: 0, ...extra },
})
const PF = (data: number | null, digital: number | null) => [
  { portefeuille: 'data', enveloppe: data, tj: null, capaciteEtp: null },
  { portefeuille: 'digital', enveloppe: digital, tj: null, capaciteEtp: null },
]
const photo = (e: Exercice, lignes: LigneAPhotographier[]): BudgetCliche => photographierBudget(e, lignes)

describe('RG-SNP-01 : photographier', () => {
  it('garde les initiatives de la campagne, triées par ID (INI-009 avant INI-010), portefeuilles par code, build hors non_retenue', () => {
    const e = exe({ portefeuilles: [...PF(600_000, 900_000)].reverse() })
    const b = photo(e, [
      ligne(ini('INI-010'), 50_000),
      ligne(ini('INI-009'), 100_000),
      ligne(ini('INI-011', { statutBudget: 'non_retenue' }), 70_000),
      ligne(ini('INI-012', { statutBudget: null })),
      ligne(ini('INI-013', { sousEnveloppes: [] })),
    ])
    expect(BudgetCliche.safeParse(b).success).toBe(true)
    expect(b.initiatives.map((i) => i.id)).toEqual(['INI-009', 'INI-010', 'INI-011'])
    expect(b.portefeuilles.map((p) => p.portefeuille)).toEqual(['data', 'digital'])
    expect(b.buildExercice).toBe(150_000)
    expect(b).toMatchObject({ exercice: 'EXE-2027', enveloppe: 7_200_000, fraisStructure: 1_500_000, runExistant: 2_600_000 })
  })
  it('arrondit les montants calculés à l\'euro et copie les valeurs (aucun partage de référence)', () => {
    const i = ini('INI-009', { run: { annuel: 45_000 } })
    const b = photo(exe(), [ligne(i, 332_000.6, { coutTotalDemande: 664_000.4, coutTotalAlloue: 664_000.5, runExercice: -10.4 })])
    expect(b.initiatives[0]?.calcule).toEqual({ coutTotalDemande: 664_000, coutTotalAlloue: 664_001, buildExercice: 332_001, runExercice: -10 })
    expect(b.initiatives[0]?.run).not.toBe(i.run)
  })
})

describe('RG-SNP-02 : comparer', () => {
  const e0 = exe({ portefeuilles: PF(600_000, 900_000) })
  const base = photo(e0, [ligne(ini('INI-014', { priorite: 'p2' })), ligne(ini('INI-021', { coutTotalAlloue: 1_000_000 }), 900_000, { coutTotalAlloue: 1_000_000 }), ligne(ini('INI-030'))])

  it('rien n\'a changé : comparaison vide', () => {
    expect(comparerBudget(base, base)).toEqual({
      ecarts: [], apresLaPhoto: [], sortiesDeLaCampagne: [], synthese: { enveloppesModifiees: 0, initiativesModifiees: 0, buildExerciceAvant: base.buildExercice, buildExerciceApres: base.buildExercice },
    })
  })
  it('transfert Data → Digital : deux écarts de portée portefeuille, enveloppesModifiees 2', () => {
    const apres = photo(exe({ portefeuilles: PF(550_000, 950_000) }), [])
    const c = comparerBudget(photo(e0, []), apres)
    expect(c.ecarts).toEqual([
      { portee: 'portefeuille', portefeuille: 'data', champ: 'enveloppe', avant: 600_000, apres: 550_000 },
      { portee: 'portefeuille', portefeuille: 'digital', champ: 'enveloppe', avant: 900_000, apres: 950_000 },
    ])
    expect(c.synthese).toMatchObject({ enveloppesModifiees: 2, initiativesModifiees: 0 })
  })
  it('portefeuille ajouté : écart null → 200 000 ; champs de l\'exercice en premier', () => {
    const apres = photo(exe({ enveloppe: 7_000_000, portefeuilles: [...PF(600_000, 900_000), { portefeuille: 'socle', enveloppe: 200_000, tj: null, capaciteEtp: null }] }), [])
    const c = comparerBudget(photo(e0, []), apres)
    expect(c.ecarts).toEqual([
      { portee: 'exercice', champ: 'enveloppe', avant: 7_200_000, apres: 7_000_000 },
      { portee: 'portefeuille', portefeuille: 'socle', champ: 'enveloppe', avant: null, apres: 200_000 },
    ])
  })
  it('réduction : coutTotalAlloue 1 000 000 → 800 000 (calculé effectif) ; priorité p2 → p1 ; ordre par ID puis champs', () => {
    const apres = photo(e0, [
      ligne(ini('INI-014', { priorite: 'p1' })),
      ligne(ini('INI-021', { coutTotalAlloue: 800_000 }), 700_000, { coutTotalAlloue: 800_000 }),
      ligne(ini('INI-030')),
    ])
    const c = comparerBudget(base, apres)
    expect(c.ecarts).toEqual([
      { portee: 'initiative', initiative: 'INI-014', titre: 'Initiative INI-014', champ: 'priorite', avant: 'p2', apres: 'p1' },
      { portee: 'initiative', initiative: 'INI-021', titre: 'Initiative INI-021', champ: 'coutTotalAlloue', avant: 1_000_000, apres: 800_000 },
      { portee: 'initiative', initiative: 'INI-021', titre: 'Initiative INI-021', champ: 'buildExercice', avant: 900_000, apres: 700_000 },
    ])
    expect(c.synthese).toMatchObject({ initiativesModifiees: 2, enveloppesModifiees: 0, buildExerciceAvant: base.buildExercice, buildExerciceApres: apres.buildExercice })
  })
  it('trois builds baissés : trois écarts buildExercice, aucun sur le démarrage', () => {
    const avant = photo(e0, ['INI-001', 'INI-002', 'INI-003'].map((id) => ligne(ini(id, { demarrage: '2027-T1' }))))
    const apres = photo(e0, ['INI-001', 'INI-002', 'INI-003'].map((id) => ligne(ini(id, { demarrage: '2027-T3' }), 60_000)))
    const c = comparerBudget(avant, apres)
    expect(c.ecarts.map((x) => (x.portee === 'initiative' ? x.champ : x.portee))).toEqual(['buildExercice', 'buildExercice', 'buildExercice'])
  })
  it('créée après la photo et sortie de la campagne', () => {
    const apres = photo(e0, [ligne(ini('INI-014', { priorite: 'p2' })), ligne(ini('INI-021', { coutTotalAlloue: 1_000_000 }), 900_000, { coutTotalAlloue: 1_000_000 }), ligne(ini('INI-031'))])
    const c = comparerBudget(base, apres)
    expect(c.apresLaPhoto).toEqual([{ id: 'INI-031', titre: 'Initiative INI-031' }])
    expect(c.sortiesDeLaCampagne).toEqual([{ id: 'INI-030', titre: 'Initiative INI-030' }])
  })
  it('invariant : comparer(x, x) est vide', () => {
    expect(comparerBudget(base, base).ecarts).toEqual([])
  })
})

describe('RG-SNP-04 : plan de restauration', () => {
  const e0 = exe({ portefeuilles: PF(600_000, 900_000) })
  const courante = (i: Initiative): InitiativeCourante => i
  const avant = photo(e0, ['INI-001', 'INI-002', 'INI-003'].map((id) => ligne(ini(id, { demarrage: '2027-T1', etalement: { exercice: 'EXE-2027', build: 100_000 } }))))

  it('trois builds baissés puis restaurés : les trois étalements remis, le démarrage décalé gardé (jamais dans le plan)', () => {
    const maintenant = ['INI-001', 'INI-002', 'INI-003'].map((id) => ini(id, { demarrage: '2027-T3', etalement: { exercice: 'EXE-2027', build: 60_000 } }))
    const plan = planRestauration(avant, e0, maintenant.map(courante))
    expect(plan.exercice).toBeNull()
    expect(plan.initiatives).toHaveLength(3)
    for (const p of plan.initiatives) {
      expect(Object.keys(p.champs)).toEqual(['etalement'])
      expect(p.champs.etalement).toEqual({ exercice: 'EXE-2027', build: 100_000 })
    }
    const toutesLesCles = new Set(plan.initiatives.flatMap((p) => Object.keys(p.champs)))
    for (const interdite of ['demarrage', 'dureeTrimestres', 'rang', 'transversesPct', 'lots']) expect(toutesLesCles.has(interdite)).toBe(false)
  })
  it('rien n\'a changé : exercice null, aucune initiative', () => {
    const maintenant = ['INI-001', 'INI-002', 'INI-003'].map((id) => ini(id, { demarrage: '2027-T1', etalement: { exercice: 'EXE-2027', build: 100_000 } }))
    const plan = planRestauration(avant, e0, maintenant.map(courante))
    expect(plan).toMatchObject({ exercice: null, initiatives: [], ignorees: [], prioritesConservees: [], apresLaPhoto: [] })
  })
  it('idempotent : appliquer le plan puis recalculer ne donne plus rien à écrire', () => {
    const maintenant = [ini('INI-001', { priorite: 'p1', coutTotalAlloue: 5, statutBudget: 'engagee', run: { annuel: 3 } }), ini('INI-002'), ini('INI-003')]
    const plan = planRestauration(avant, exe({ portefeuilles: PF(1, 2), enveloppe: 3 }), maintenant.map(courante))
    expect(plan.initiatives.length).toBeGreaterThan(0)
    const appliquees = maintenant.map((i) => {
      const p = plan.initiatives.find((x) => x.id === i.id)
      return p === undefined ? i : Initiative.parse({ ...i, ...p.champs })
    })
    const exercice = plan.exercice === null ? e0 : exe({ ...plan.exercice })
    const second = planRestauration(avant, exercice, appliquees.map(courante))
    expect(second.initiatives).toEqual([])
    expect(second.exercice).toBeNull()
  })
  it('transfert : enveloppes restaurées ; portefeuille ajouté depuis laissé en l\'état ; photo plus riche : ligne recréée', () => {
    const courant = exe({ enveloppe: 1, portefeuilles: [...PF(550_000, 950_000), { portefeuille: 'socle', enveloppe: 200_000, tj: 650, capaciteEtp: null }] })
    const plan = planRestauration(avant, courant, [])
    expect(plan.exercice?.enveloppe).toBe(7_200_000)
    expect(plan.exercice?.portefeuilles).toEqual([
      { portefeuille: 'data', enveloppe: 600_000, tj: null, capaciteEtp: null },
      { portefeuille: 'digital', enveloppe: 900_000, tj: null, capaciteEtp: null },
      { portefeuille: 'socle', enveloppe: 200_000, tj: 650, capaciteEtp: null },
    ])
    const recree = planRestauration(avant, exe({ portefeuilles: [] }), [])
    expect(recree.exercice?.portefeuilles.map((p) => p.portefeuille)).toEqual(['data', 'digital'])
  })
  it('priorité restaurée (non classée) ; P1 classée conservée mais ses montants restaurés', () => {
    const b = photo(e0, [ligne(ini('INI-014', { priorite: 'p2' })), ligne(ini('INI-020', { priorite: 'p2', coutTotalAlloue: 700_000 }))])
    const plan = planRestauration(b, e0, [courante(ini('INI-014', { priorite: 'p1' })), courante(ini('INI-020', { priorite: 'p1', rang: 2, coutTotalAlloue: 800_000 }))])
    expect(plan.initiatives).toEqual([
      { id: 'INI-014', champs: { priorite: 'p2' } },
      { id: 'INI-020', champs: { coutTotalAlloue: 700_000 } },
    ])
    expect(plan.prioritesConservees).toEqual(['INI-020'])
  })
  it('initiative finale ou introuvable : ignorée, rien d\'écrit ; absente de la photo : « après la photo »', () => {
    const b = photo(e0, [ligne(ini('INI-008')), ligne(ini('INI-099'))])
    const plan = planRestauration(b, e0, [courante(ini('INI-008', { statut: 'abandonnee', coutTotalAlloue: 1 })), courante(ini('INI-031'))])
    expect(plan.initiatives).toEqual([])
    expect(plan.ignorees).toEqual([{ id: 'INI-008', raison: 'etat_final' }, { id: 'INI-099', raison: 'introuvable' }])
    expect(plan.apresLaPhoto).toEqual([{ id: 'INI-031', titre: 'Initiative INI-031' }])
  })
  it('une initiative sortie de la campagne depuis revient (A4-8)', () => {
    const b = photo(e0, [ligne(ini('INI-005'))])
    const plan = planRestauration(b, e0, [courante(ini('INI-005', { statutBudget: null, sousEnveloppes: [] }))])
    expect(plan.initiatives[0]?.champs).toMatchObject({ statutBudget: 'qualifiee', sousEnveloppes: [{ montant: 100_000 }] })
  })
})

describe('RG-SNP-03, 05, 06, 12 : restauration', () => {
  const cliche = (extra: Record<string, unknown> = {}) => ({ date: '2027-01-01', horodatage: '2027-01-01T08:00:00.000Z' as string | null, ...extra })
  const l = (auteur: string, objet: string, champ: string, instant: string, typeObjet: 'initiative' | 'exercice' = 'initiative'): LigneHistorique => ({
    instant, auteur, horsApplication: false, objet: objet as LigneHistorique['objet'], typeObjet, champ, cle: null, avant: 1, apres: 2, note: null,
  })

  it('officiel et cliché sans budget : non restaurables', () => {
    expect(estRestaurable({ budget: null, officiel: false })).toBe(false)
    expect(estRestaurable({ budget: photo(exe(), []), officiel: true })).toBe(false)
    expect(estRestaurable({ budget: photo(exe(), []), officiel: false })).toBe(true)
  })
  it('âge en jours entiers, jamais négatif ; alerte au-delà de 7 jours seulement', () => {
    expect(ageJours({ date: '2027-01-01' }, '2027-01-11')).toBe(10)
    expect(ageJours({ date: '2027-01-11' }, '2027-01-01')).toBe(0)
    expect(AGE_ALERTE_JOURS).toBe(7)
    expect(alertesRestauration(cliche({ date: '2027-01-04' }), '2027-01-11', [], 'u')).toEqual([])
    expect(alertesRestauration(cliche({ date: '2027-01-01' }), '2027-01-11', [], 'u')).toEqual([{ code: 'photo_ancienne', jours: 10 }])
  })
  it('modifié par d\'autres : lignes postérieures, champs couverts, autre auteur', () => {
    const lignes = [
      l('c.lemaire', 'INI-021', 'coutTotalAlloue', '2027-01-02T10:00:00.000Z'),
      l('c.lemaire', 'EXE-2027', 'enveloppe', '2027-01-03T10:00:00.000Z', 'exercice'),
      l('j.hornecker', 'INI-030', 'priorite', '2027-01-03T10:00:00.000Z'),
      l('c.lemaire', 'INI-040', 'demarrage', '2027-01-03T10:00:00.000Z'),
      l('c.lemaire', 'INI-050', 'priorite', '2026-12-31T10:00:00.000Z'),
    ]
    expect(alertesRestauration(cliche(), '2027-01-05', lignes, 'j.hornecker')).toEqual([
      { code: 'modifie_par_d_autres', nombre: 2, auteurs: ['c.lemaire'], objets: ['EXE-2027', 'INI-021'] },
    ])
  })
  it('cliché d\'avant (sans horodatage) : postérieur au jour de la date', () => {
    const lignes = [l('c.lemaire', 'INI-021', 'priorite', '2027-01-01T23:00:00.000Z'), l('c.lemaire', 'INI-022', 'priorite', '2027-01-02T00:00:00.000Z')]
    expect(alertesRestauration(cliche({ horodatage: null }), '2027-01-03', lignes, 'u')).toMatchObject([{ nombre: 1, objets: ['INI-022'] }])
  })
  it('snapshot automatique : attributs et motif du snapshot restauré', () => {
    expect(snapshotAvantRestauration({ id: 'CLI-2027-03' as ClicheId, motif: 'Avant council' })).toEqual({ nature: 'avant_restauration', officiel: false, restaure: 'CLI-2027-03', motif: 'Avant council' })
  })
})

describe('RG-SNP-07, 08, 09, 10, 11 : actes, références, ordre', () => {
  const roadmap = composerRoadmap({ portefeuilles: [], initiatives: [], scenarios: [] })
  const mk = (id: string, horodatage: string | null, extra: { nature?: 'manuel' | 'ouverture_exercice' | 'avant_restauration'; officiel?: boolean; budget?: BudgetCliche; restaure?: ClicheId | null; date?: string } = {}): ClicheBudget => {
    const nature = extra.nature ?? 'manuel'
    return construireCliche({
      id: id as ClicheId, date: extra.date ?? (horodatage ?? '2027-01-01').slice(0, 10) as never, auteur: 'a.durand', motif: `Snapshot ${id}`, roadmap, initiatives: [],
      horodatage: horodatage as never, nature, officiel: extra.officiel ?? false, restaure: extra.restaure ?? (nature === 'avant_restauration' ? ('CLI-2027-01' as ClicheId) : null),
      budget: extra.budget ?? photo(exe(), [ligne(ini('INI-001'))]),
    }) as ClicheBudget
  }
  const O = mk('CLI-2027-01', '2027-01-01T08:00:00.000Z', { nature: 'ouverture_exercice', officiel: true })
  const D = mk('CLI-2027-02', '2027-01-05T08:00:00.000Z')
  const A = mk('CLI-2027-03', '2027-01-06T08:00:00.000Z', { nature: 'avant_restauration' })
  const C = mk('CLI-2027-04', '2027-01-09T08:00:00.000Z', { budget: photo(exe(), [ligne(ini('INI-001', { priorite: 'p1' })), ligne(ini('INI-002'))]) })
  const decision = (id: string, snapshot: string, statut: 'acceptee' | 'rejetee' = 'acceptee'): DecisionLue =>
    ({ id: id as DecisionLue['id'], titre: `Arbitrage ${snapshot}`, typeDecision: 'arbitrage_budgetaire', statut, arbitrageBudgetaire: arbitrageBudgetaire(mk(snapshot, '2027-01-05T08:00:00.000Z'), null) })
  const actes: SnapshotsActes = snapshotsActes([decision('DEC-001', D.id)])

  it('actes déduits des décisions arbitrage_budgetaire non rejetées', () => {
    expect([...snapshotsActes([decision('DEC-001', D.id), decision('DEC-002', C.id, 'rejetee'), { ...decision('DEC-003', C.id), typeDecision: 'arbitrage' }])]).toEqual([[D.id, { decision: 'DEC-001', titre: `Arbitrage ${D.id}` }]])
  })
  it('actable : manuel, avec budget, pas encore acté (officiel et auto exclus)', () => {
    expect(estActable(C, actes)).toBe(true)
    expect(estActable(D, actes)).toBe(false)
    expect(estActable(O, actes)).toBe(false)
    expect(estActable(A, actes)).toBe(false)
    expect(estActable({ id: C.id, budget: null, nature: 'manuel' }, actes)).toBe(false)
  })
  it('référence : le plus récent acté ou officiel avant la cible ; sans acté : l\'officiel ; sans officiel ni acté : le plus ancien ; cible seule : null', () => {
    const tous = [O, D, A, C]
    expect(referenceActe(tous, C, actes)?.id).toBe(D.id)
    expect(referenceActe(tous, C, new Map())?.id).toBe(O.id)
    expect(referenceActe([A, C], C, new Map())?.id).toBe(A.id)
    expect(referenceActe([C], C, new Map())).toBeNull()
    expect(referenceActe([O], O, new Map())).toBeNull()
  })
  it('référence : ignore un autre exercice et ce qui suit la cible', () => {
    const autre = mk('CLI-2027-09', '2027-01-02T08:00:00.000Z', { budget: { ...photo(exe(), []), exercice: 'EXE-2028' as never } })
    const apres = mk('CLI-2027-10', '2027-01-10T08:00:00.000Z')
    expect(referenceActe([autre, O, apres, C], C, new Map())?.id).toBe(O.id)
    expect(referenceActe([autre, apres, C], C, new Map())).toBeNull()
  })
  it('arbitrage budgétaire : différentiel depuis la référence ; sans référence : vide', () => {
    const a = arbitrageBudgetaire(C, D)
    expect(a).toMatchObject({ exercice: 'EXE-2027', snapshot: C.id, depuis: D.id })
    expect(a.comparaison.ecarts.length).toBeGreaterThan(0)
    expect(a.comparaison.apresLaPhoto).toEqual([{ id: 'INI-002', titre: 'Initiative INI-002' }])
    const vide = arbitrageBudgetaire(C, null)
    expect(vide).toMatchObject({ depuis: null, comparaison: { ecarts: [], synthese: { enveloppesModifiees: 0, initiativesModifiees: 0 } } })
  })
  it('ordre : du plus récent au plus ancien, horodatage à défaut date, puis ID ; dernier snapshot de l\'exercice', () => {
    expect(ordreSnapshots([O, D, A, C]).map((c) => c.id)).toEqual([C.id, A.id, D.id, O.id])
    const sansHorodatage = mk('CLI-2027-05', null, { date: '2027-01-09' })
    expect(ordreSnapshots([sansHorodatage, C]).map((c) => c.id)).toEqual([C.id, sansHorodatage.id])
    expect(dernierSnapshot([O, D, A, C], 'EXE-2027' as never)?.id).toBe(C.id)
    expect(dernierSnapshot([O], 'EXE-2028' as never)).toBeNull()
    const roadmapSeule = construireCliche({ id: 'CLI-2027-99' as ClicheId, date: '2027-02-01' as never, auteur: 'a', motif: 'x', roadmap, initiatives: [] })
    expect(dernierSnapshot([roadmapSeule], 'EXE-2027' as never)).toBeNull()
    expect(Cliche.safeParse(roadmapSeule).success).toBe(true)
  })
})
