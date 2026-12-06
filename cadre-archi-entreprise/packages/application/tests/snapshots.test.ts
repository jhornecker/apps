import { describe, expect, it } from 'vitest'
import type { ExerciceId, IniId, InstanceId, Result } from '@cadre/domaine'
import {
  acterSnapshot, comparerSnapshot, creerCliche, creerExercice, definirDemarrage, definirParametresPortefeuilleExercice, definirSousEnveloppes, lireCliche, listerArbitragesBudgetaires,
  listerCliches, listerSnapshots, ParametragePortefeuillesMemoire, previsualiserActe, prendreSnapshot, redigerBrouillonDecision,
} from '../src/index.ts'
import { monde, objets, type Monde } from './outils.ts'

const EXE = 'EXE-2027' as ExerciceId
const BUDGET = ['architecture', 'budget'] as const
const PTF = new ParametragePortefeuillesMemoire({ portefeuilles: ['digital', 'data'].map((code) => ({ code, libelle: code })) })
const deps = (m: Monde) => ({ ...m.deps, extensions: BUDGET, portefeuilles: PTF })
const sous = (montant: number) => [{ montant, nature: 'capex' as const, source: 'interne' as const }]
const ini = (id: string, montant: number, surcharge: object = {}) =>
  objets.initiative({ id, portefeuille: 'digital', statut: 'en_instruction', statutBudget: 'qualifiee', sousEnveloppes: sous(montant), demarrage: '2027-T1', titre: `Initiative ${id}`, ...surcharge })

const jeu = async (roles: Parameters<typeof monde>[0] = ['architecte'], id = 'a.durand') => {
  const m = monde(roles, id)
  await m.poser(
    objets.exercice({ portefeuilles: [{ portefeuille: 'data', enveloppe: 600_000, tj: null, capaciteEtp: null }, { portefeuille: 'digital', enveloppe: 900_000, tj: null, capaciteEtp: null }] }),
    ini('INI-001', 480_000), ini('INI-002', 300_000), ini('INI-003', 200_000, { portefeuille: 'data' }),
    objets.revue({ id: 'INS-01', typeInstance: 'comite_portefeuille', organe: null, titre: 'Comité portefeuille de janvier', date: '2027-01-12' }),
  )
  return m
}
const apres = (m: Monde, secondes = 60): void => m.horloge.avancer(secondes)
const ok = <T>(r: Result<T, unknown>): T => {
  if (!r.ok) throw new Error(`échec inattendu : ${JSON.stringify(r.erreur)}`)
  return r.valeur
}
const prendre = async (m: Monde, nom = 'Avant le comité') => ok(await prendreSnapshot(deps(m))({ exercice: EXE, nom }))

describe('prendreSnapshot', () => {
  it('fige la campagne en cliché manuel : enveloppes, initiatives de la campagne, montants calculés', async () => {
    const m = await jeu()
    const r = await prendre(m)
    expect(r).toMatchObject({ id: 'CLI-2026-01', nom: 'Avant le comité', nature: 'manuel', officiel: false, auteur: 'a.durand', nbInitiatives: 3, acte: null, actable: true, ageJours: 0 })
    const c = await m.deps.cliches.lire('CLI-2026-01')
    expect(c?.budget).toMatchObject({ exercice: EXE, enveloppe: 7_200_000, buildExercice: 980_000 })
    expect(c?.budget?.initiatives.map((i) => i.id)).toEqual(['INI-001', 'INI-002', 'INI-003'])
    expect(c?.horodatage).toBe(m.horloge.maintenant())
    expect(c?.portefeuilles).toBeDefined()
  })

  it('refuse un nom vide ou trop long, un exercice inconnu ou clos, le lecteur, l’extension inactive', async () => {
    const m = await jeu()
    for (const nom of ['', '   ', 'x'.repeat(501)]) expect(await prendreSnapshot(deps(m))({ exercice: EXE, nom })).toMatchObject({ ok: false, erreur: { code: 'validation', detail: 'motif_requis' } })
    expect(await prendreSnapshot(deps(m))({ exercice: 'EXE-2030', nom: 'x' })).toEqual({ ok: false, erreur: { code: 'objet_introuvable', id: 'EXE-2030' } })
    expect(await prendreSnapshot({ ...m.deps, portefeuilles: PTF })({ exercice: EXE, nom: 'x' })).toEqual({ ok: false, erreur: { code: 'extension_inactive', extension: 'budget' } })
    expect(await prendreSnapshot(deps(monde(['lecteur'])))({ exercice: EXE, nom: 'x' })).toMatchObject({ ok: false, erreur: { code: 'non_autorise' } })
    await m.poser(objets.exercice({ statut: 'clos' }))
    expect(await prendreSnapshot(deps(m))({ exercice: EXE, nom: 'x' })).toMatchObject({ ok: false, erreur: { code: 'etat_incompatible' } })
    expect(await m.deps.cliches.lister()).toEqual([])
  })
})

describe('comparerSnapshot', () => {
  it('compare l’état courant au snapshot : builds baissés, démarrage décalé non compté comme écart de montant', async () => {
    const m = await jeu()
    const photo = await prendre(m)
    apres(m)
    ok(await definirSousEnveloppes(deps(m))({ id: 'INI-001' as IniId, sousEnveloppes: sous(300_000) }))
    ok(await definirSousEnveloppes(deps(m))({ id: 'INI-002' as IniId, sousEnveloppes: sous(100_000) }))
    ok(await definirSousEnveloppes(deps(m))({ id: 'INI-003' as IniId, sousEnveloppes: sous(50_000) }))
    ok(await definirDemarrage(deps(m))({ id: 'INI-001' as IniId, demarrage: '2027-T3' }))
    const compare = ok(await comparerSnapshot(deps(m))({ id: photo.id }))
    expect(compare.comparaison.ecarts.filter((e) => e.portee === 'initiative' && e.champ === 'buildExercice').map((e) => e.portee === 'initiative' && e.initiative)).toEqual(['INI-001', 'INI-002', 'INI-003'])
    expect(compare.comparaison.ecarts.some((e) => e.portee === 'initiative' && (e.champ as string) === 'demarrage')).toBe(false)
  })
})

describe('RV33 : la restauration des snapshots est retirée', () => {
  it('aucun use case de restauration n’est exporté ni composé ; les résumés ne portent plus restaurable', async () => {
    const application = await import('../src/index.ts')
    for (const nom of ['restaurerSnapshot', 'preparerRestauration']) expect(nom in application).toBe(false)
    const m = await jeu()
    await prendre(m)
    const liste = ok(await listerSnapshots(deps(m))({ exercice: EXE }))
    expect(liste.snapshots.every((s) => !('restaurable' in s))).toBe(true)
  })

  it('un ancien snapshot « avant restauration » reste lisible et listé, jamais actable', async () => {
    const m = await jeu()
    const prise = await prendre(m)
    const photo = await m.deps.cliches.lire(prise.id)
    if (photo === undefined) throw new Error(prise.id)
    const ancien = { ...photo, id: 'CLI-2026-50' as typeof photo.id, nature: 'avant_restauration' as const, restaure: photo.id }
    expect((await m.deps.cliches.ajouter(ancien)).ok).toBe(true)
    const liste = ok(await listerSnapshots(deps(m))({ exercice: EXE }))
    expect(liste.snapshots.find((s) => s.id === ancien.id)).toMatchObject({ nature: 'avant_restauration', actable: false })
    expect(await acterSnapshot(deps(m))({ id: ancien.id, seance: 'INS-01', titre: 'Auto' })).toEqual({ ok: false, erreur: { code: 'snapshot_non_actable', id: ancien.id } })
  })
})

describe('acterSnapshot', () => {
  const deuxSnapshots = async () => {
    const m = await jeu()
    const a = await prendre(m, 'Premier')
    apres(m)
    ok(await definirSousEnveloppes(deps(m))({ id: 'INI-001' as IniId, sousEnveloppes: sous(300_000) }))
    apres(m)
    const b = await prendre(m, 'Avant council du 12/01')
    return { m, a, b }
  }

  it('crée une décision d’arbitrage budgétaire acceptée, liée à la séance, avec le différentiel depuis la référence', async () => {
    const { m, a, b } = await deuxSnapshots()
    const d = ok(await acterSnapshot(deps(m))({ id: b.id, seance: 'INS-01', titre: 'Arbitrage — Avant council', corps: 'Texte' }))
    expect(d).toMatchObject({ typeDecision: 'arbitrage_budgetaire', statut: 'acceptee', titre: 'Arbitrage — Avant council', decideur: 'a.durand', typeInstance: 'comite_portefeuille', dateDecision: '2026-11-29' })
    expect(d.liens).toEqual([{ type: 'inscrit_a', cible: 'INS-01', ordre: null, dureeMin: null, issue: 'accepte' }])
    expect(d.trace).toMatchObject([{ nature: 'issue', issue: 'accepte', de: 'brouillon', vers: 'acceptee', revue: 'INS-01' }])
    expect(d.arbitrageBudgetaire).toMatchObject({ exercice: EXE, snapshot: b.id, depuis: a.id })
    expect(d.arbitrageBudgetaire?.comparaison.synthese.initiativesModifiees).toBe(1)
    const liste = ok(await listerSnapshots(deps(m))({ exercice: EXE }))
    expect(liste.snapshots.map((s) => [s.nom, s.acte?.decision ?? null, s.actable])).toEqual([['Avant council du 12/01', d.id, false], ['Premier', null, true]])
    const lignes = ok(await listerArbitragesBudgetaires(deps(m))({ exercice: EXE }))
    expect(lignes).toEqual([{ decision: d.id, titre: d.titre, statut: 'acceptee', seance: { id: 'INS-01', titre: 'Comité portefeuille de janvier', date: '2027-01-12' }, snapshot: { id: b.id, nom: 'Avant council du 12/01', officiel: false }, synthese: expect.objectContaining({ initiativesModifiees: 1 }) }])
    expect((await listerCliches(deps(m))()).ok && ok(await listerCliches(deps(m))()).find((c) => c.id === b.id)?.acte?.decision).toBe(d.id)
  })

  it('previsualiserActe : référence, décision de la référence et différentiel, sans rien écrire ; mêmes refus que acterSnapshot', async () => {
    const { m, a, b } = await deuxSnapshots()
    const avant = (await m.depot.lister('decision')).length
    const previsu = ok(await previsualiserActe(deps(m))({ id: b.id }))
    expect(previsu.snapshot).toMatchObject({ id: b.id, actable: true })
    expect(previsu.reference).toEqual({ id: a.id, nom: 'Premier', officiel: false, decision: null })
    expect(previsu.comparaison.synthese.initiativesModifiees).toBe(1)
    expect((await m.depot.lister('decision')).length).toBe(avant)
    // la prévisualisation annonce ce que l'acte écrit
    const d = ok(await acterSnapshot(deps(m))({ id: b.id, seance: 'INS-01', titre: 'Arbitrage' }))
    expect(d.arbitrageBudgetaire?.comparaison).toEqual(previsu.comparaison)
    expect(await previsualiserActe(deps(m))({ id: b.id })).toEqual({ ok: false, erreur: { code: 'snapshot_deja_acte', id: b.id, decision: d.id } })
    // la référence est désormais un snapshot acté : on cite sa décision
    apres(m)
    const c = await prendre(m, 'Suivant')
    expect(ok(await previsualiserActe(deps(m))({ id: c.id })).reference).toMatchObject({ id: b.id, decision: d.id })
    expect(await previsualiserActe(deps(m))({ id: 'CLI-2026-99' })).toMatchObject({ ok: false })
    expect(await previsualiserActe(m.deps)({ id: a.id })).toEqual({ ok: false, erreur: { code: 'extension_inactive', extension: 'budget' } })
  })

  it('un snapshot s’acte une seule fois ; un officiel, une séance inconnue, un exercice clos sont refusés', async () => {
    const { m, b } = await deuxSnapshots()
    const d = ok(await acterSnapshot(deps(m))({ id: b.id, seance: 'INS-01', titre: 'Arbitrage' }))
    expect(await acterSnapshot(deps(m))({ id: b.id, seance: 'INS-01', titre: 'Encore' })).toEqual({ ok: false, erreur: { code: 'snapshot_deja_acte', id: b.id, decision: d.id } })
    const a = await prendre(m, 'Autre')
    expect(await acterSnapshot(deps(m))({ id: a.id, seance: 'INS-99' as InstanceId, titre: 'x' })).toMatchObject({ ok: false, erreur: { code: 'objet_introuvable' } })
    expect(await acterSnapshot(deps(m))({ id: a.id, seance: 'INS-01', titre: '  ' })).toMatchObject({ ok: false, erreur: { code: 'validation' } })
    expect(await acterSnapshot(deps(monde(['lecteur'])))({ id: a.id, seance: 'INS-01', titre: 'x' })).toMatchObject({ ok: false, erreur: { code: 'non_autorise' } })
    expect(await acterSnapshot({ ...m.deps })({ id: a.id, seance: 'INS-01', titre: 'x' })).toEqual({ ok: false, erreur: { code: 'extension_inactive', extension: 'budget' } })
    await m.poser(objets.exercice({ statut: 'clos' }))
    expect(await acterSnapshot(deps(m))({ id: a.id, seance: 'INS-01', titre: 'x' })).toMatchObject({ ok: false, erreur: { code: 'etat_incompatible' } })
  })

  it('redigerBrouillonDecision refuse arbitrage_budgetaire (type réservé)', async () => {
    const m = await jeu()
    expect(await redigerBrouillonDecision(deps(m))({ typeDecision: 'arbitrage_budgetaire', titre: 'x', decideur: 'DSI' })).toMatchObject({ ok: false, erreur: { code: 'validation', chemin: 'typeDecision', detail: 'type_reserve' } })
    expect(await redigerBrouillonDecision(m.deps)({ typeDecision: 'arbitrage_budgetaire', titre: 'x', decideur: 'DSI' })).toEqual({ ok: false, erreur: { code: 'extension_inactive', extension: 'budget' } })
  })
})

describe('listerSnapshots et clichés', () => {
  it('ordre du plus récent au plus ancien, dernier, compteur de modifications depuis', async () => {
    const m = await jeu()
    await prendre(m, 'Un')
    apres(m)
    ok(await definirSousEnveloppes(deps(m))({ id: 'INI-001' as IniId, sousEnveloppes: sous(300_000) }))
    apres(m)
    const deux = await prendre(m, 'Deux')
    apres(m)
    ok(await definirSousEnveloppes(deps(m))({ id: 'INI-002' as IniId, sousEnveloppes: sous(100_000) }))
    ok(await definirParametresPortefeuilleExercice(deps(m))({ id: EXE, portefeuille: 'data', enveloppe: 550_000 }))
    const liste = ok(await listerSnapshots(deps(m))({ exercice: EXE }))
    expect(liste.snapshots.map((s) => s.nom)).toEqual(['Deux', 'Un'])
    expect(liste.dernier).toBe(deux.id)
    expect(liste.depuisDernierSnapshot).toBe(2)
    expect(await listerSnapshots(deps(m))({ exercice: 'EXE-2030' })).toEqual({ ok: false, erreur: { code: 'objet_introuvable', id: 'EXE-2030' } })
    expect(await listerSnapshots(m.deps)({ exercice: EXE })).toEqual({ ok: false, erreur: { code: 'extension_inactive', extension: 'budget' } })
  })

  it('creerCliche reste un cliché de roadmap seul ; le résumé est enrichi ; sans l’extension, aucune notion de snapshot', async () => {
    const m = await jeu()
    const manuel = await prendre(m)
    const roadmap = ok(await creerCliche(deps(m))({ motif: 'Roadmap' }))
    expect(roadmap).toMatchObject({ budget: null, nature: 'manuel', officiel: false, restaure: null })
    const liste = ok(await listerCliches(deps(m))())
    expect(liste.find((c) => c.id === manuel.id)).toMatchObject({ nature: 'manuel', officiel: false, exercice: EXE, acte: null, horodatage: expect.any(String) })
    expect(liste.find((c) => c.id === roadmap.id)?.exercice).toBeNull()
    const sans = ok(await listerCliches(m.deps)())
    expect(sans.every((c) => c.exercice === null && c.acte === null && !c.officiel)).toBe(true)
    const lu = ok(await lireCliche(m.deps)({ id: manuel.id }))
    expect(lu.budget).toBeNull()
    expect(ok(await lireCliche(deps(m))({ id: manuel.id })).budget).not.toBeNull()
  })

  it('creerExercice prend le snapshot d’ouverture officiel, non actable', async () => {
    const m = await jeu()
    const ex = ok(await creerExercice(deps(m))({ annee: 2028, titre: 'Budget 2028' }))
    const liste = ok(await listerSnapshots(deps(m))({ exercice: ex.id }))
    expect(liste.snapshots).toMatchObject([{ nom: 'Budget 2028', nature: 'ouverture_exercice', officiel: true, actable: false }])
    const sans = await creerExercice({ ...deps(m), cliches: undefined })({ annee: 2029, titre: 'Budget 2029' })
    expect(sans.ok).toBe(true)
  })
})
