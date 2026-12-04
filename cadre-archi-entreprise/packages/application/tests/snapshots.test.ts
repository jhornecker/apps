import { describe, expect, it } from 'vitest'
import type { ExerciceId, IniId, InstanceId, Objet, ObjetId, Result } from '@cadre/domaine'
import {
  acterSnapshot, comparerSnapshot, creerCliche, creerExercice, definirDemarrage, definirParametresPortefeuilleExercice, definirSousEnveloppes, IdentiteMemoire, lireCliche, listerArbitragesBudgetaires,
  listerCliches, listerSnapshots, ParametragePortefeuillesMemoire, preparerRestauration, previsualiserActe, prendreSnapshot, redigerBrouillonDecision, restaurerSnapshot, type DepotObjets, type ErreurStockage,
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
const initiative = async (m: Monde, id: string) => {
  const r = await m.depot.lire(id as ObjetId)
  if (!r.ok || r.valeur.type !== 'initiative') throw new Error(id)
  return r.valeur
}
const comme = (m: Monde, utilisateur: string) => ({ ...deps(m), identite: IdentiteMemoire.avecRoles(utilisateur, 'architecte') })
const prendre = async (m: Monde, nom = 'Avant le comité') => ok(await prendreSnapshot(deps(m))({ exercice: EXE, nom }))

describe('prendreSnapshot', () => {
  it('fige la campagne en cliché manuel : enveloppes, initiatives de la campagne, montants calculés', async () => {
    const m = await jeu()
    const r = await prendre(m)
    expect(r).toMatchObject({ id: 'CLI-2026-01', nom: 'Avant le comité', nature: 'manuel', officiel: false, auteur: 'a.durand', nbInitiatives: 3, acte: null, restaurable: true, actable: true, ageJours: 0 })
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

describe('restaurerSnapshot', () => {
  const troisBuildsBaisses = async (m: Monde) => {
    apres(m)
    ok(await definirSousEnveloppes(deps(m))({ id: 'INI-001' as IniId, sousEnveloppes: sous(300_000) }))
    apres(m)
    ok(await definirSousEnveloppes(deps(m))({ id: 'INI-002' as IniId, sousEnveloppes: sous(100_000) }))
    apres(m)
    ok(await definirSousEnveloppes(deps(m))({ id: 'INI-003' as IniId, sousEnveloppes: sous(50_000) }))
    apres(m)
    ok(await definirDemarrage(deps(m))({ id: 'INI-001' as IniId, demarrage: '2027-T3' }))
    apres(m)
  }

  it('remet les montants, garde les démarrages décalés, prend un snapshot automatique avant d’écrire', async () => {
    const m = await jeu()
    const photo = await prendre(m)
    await troisBuildsBaisses(m)
    const compare = ok(await comparerSnapshot(deps(m))({ id: photo.id }))
    expect(compare.comparaison.ecarts.filter((e) => e.portee === 'initiative' && e.champ === 'buildExercice').map((e) => e.portee === 'initiative' && e.initiative)).toEqual(['INI-001', 'INI-002', 'INI-003'])
    expect(compare.comparaison.ecarts.some((e) => e.portee === 'initiative' && (e.champ as string) === 'demarrage')).toBe(false)
    const previsu = ok(await preparerRestauration(deps(m))({ id: photo.id }))
    expect(previsu).toMatchObject({ enveloppes: 0, initiatives: 3, ignorees: [], prioritesConservees: [], alertes: [] })

    const r = ok(await restaurerSnapshot(deps(m))({ id: photo.id }))
    expect(r.ecrits).toEqual(['INI-001', 'INI-002', 'INI-003'])
    expect(r.auto).toBe('CLI-2026-02')
    expect((await initiative(m, 'INI-001')).sousEnveloppes[0]?.montant).toBe(480_000)
    expect((await initiative(m, 'INI-001')).demarrage).toBe('2027-T3')
    const auto = await m.deps.cliches.lire('CLI-2026-02')
    expect(auto).toMatchObject({ nature: 'avant_restauration', restaure: photo.id, motif: 'Avant le comité', officiel: false })
    // le snapshot automatique est la photo de l'état d'avant (300 000 pour INI-001)
    expect(auto?.budget?.initiatives[0]?.sousEnveloppes[0]?.montant).toBe(300_000)
    // chaque écriture est historisée avec la note de la restauration
    expect((await m.depot.versions('INI-001' as ObjetId)).at(-1)?.note).toEqual({ action: 'restaurerSnapshot', motif: null, snapshot: photo.id })
    // idempotent : restaurer deux fois n'écrit rien la seconde
    expect(ok(await restaurerSnapshot(deps(m))({ id: photo.id })).ecrits).toEqual([])
  })

  it('restaure les enveloppes (transfert) sans toucher au portefeuille ajouté depuis', async () => {
    const m = await jeu()
    const photo = await prendre(m)
    apres(m)
    ok(await definirParametresPortefeuilleExercice(deps(m))({ id: EXE, portefeuille: 'data', enveloppe: 550_000 }))
    const r = ok(await restaurerSnapshot(deps(m))({ id: photo.id }))
    expect(r.ecrits).toEqual([EXE])
    const e = await m.depot.lire(EXE as ObjetId)
    expect(e.ok && e.valeur.type === 'exercice' && e.valeur.portefeuilles.find((p) => p.portefeuille === 'data')?.enveloppe).toBe(600_000)
  })

  it('refuse un officiel, un cliché sans budget, un exercice clos, l’extension inactive, le lecteur', async () => {
    const m = await jeu()
    const exercice = ok(await creerExercice({ ...deps(m) })({ annee: 2028, titre: 'Budget 2028' }))
    expect(exercice.id).toBe('EXE-2028')
    const officiel = (await m.deps.cliches.lister()).find((c) => c.officiel)
    expect(officiel).toMatchObject({ nature: 'ouverture_exercice', motif: 'Budget 2028' })
    expect(await restaurerSnapshot(deps(m))({ id: officiel?.id ?? '' })).toEqual({ ok: false, erreur: { code: 'snapshot_officiel_non_restaurable', id: officiel?.id } })
    ok(await creerCliche(deps(m))({ motif: 'Roadmap seule' }))
    const sansBudget = (await m.deps.cliches.lister()).find((c) => c.budget === null)
    expect(await restaurerSnapshot(deps(m))({ id: sansBudget?.id ?? '' })).toEqual({ ok: false, erreur: { code: 'snapshot_sans_budget', id: sansBudget?.id } })
    expect(await restaurerSnapshot(deps(m))({ id: 'CLI-2026-99' })).toEqual({ ok: false, erreur: { code: 'objet_introuvable', id: 'CLI-2026-99' } })
    expect(await restaurerSnapshot(deps(m))({ id: 'pas un id' })).toMatchObject({ ok: false, erreur: { code: 'validation' } })
    const photo = await prendre(m)
    expect(await restaurerSnapshot(deps(monde(['lecteur'])))({ id: photo.id })).toMatchObject({ ok: false, erreur: { code: 'non_autorise' } })
    expect(await restaurerSnapshot({ ...m.deps })({ id: photo.id })).toEqual({ ok: false, erreur: { code: 'extension_inactive', extension: 'budget' } })
    await m.poser(objets.exercice({ statut: 'clos' }))
    expect(await restaurerSnapshot(deps(m))({ id: photo.id })).toMatchObject({ ok: false, erreur: { code: 'etat_incompatible' } })
  })

  it('alerte (sans bloquer) : photo de 10 jours, modifié par d’autres', async () => {
    const m = await jeu()
    const photo = await prendre(m)
    apres(m)
    ok(await definirSousEnveloppes(comme(m, 'c.lemaire'))({ id: 'INI-001' as IniId, sousEnveloppes: sous(300_000) }))
    apres(m)
    ok(await definirSousEnveloppes(comme(m, 'c.lemaire'))({ id: 'INI-002' as IniId, sousEnveloppes: sous(100_000) }))
    apres(m, 10 * 86_400)
    const r = ok(await restaurerSnapshot(deps(m))({ id: photo.id }))
    expect(r.alertes).toEqual([
      { code: 'photo_ancienne', jours: 10 },
      { code: 'modifie_par_d_autres', nombre: 2, auteurs: ['c.lemaire'], objets: ['INI-001', 'INI-002'] },
    ])
    expect(r.ecrits).toEqual(['INI-001', 'INI-002'])
  })

  it('conserve la priorité d’une P1 classée, ignore une initiative abandonnée, laisse celle créée après', async () => {
    const m = await jeu()
    await m.poser(ini('INI-002', 300_000, { priorite: 'p2' }))
    const photo = await prendre(m)
    apres(m)
    await m.poser(ini('INI-002', 150_000, { priorite: 'p1', rang: 2 }), ini('INI-003', 100_000, { portefeuille: 'data', statut: 'abandonnee' }), ini('INI-031', 90_000))
    const r = ok(await restaurerSnapshot(deps(m))({ id: photo.id }))
    expect(r.prioritesConservees).toEqual(['INI-002'])
    expect(r.ignorees).toEqual([{ id: 'INI-003', raison: 'etat_final' }])
    expect(r.apresLaPhoto).toEqual([{ id: 'INI-031', titre: 'Initiative INI-031' }])
    const i2 = await initiative(m, 'INI-002')
    expect([i2.priorite, i2.rang, i2.sousEnveloppes[0]?.montant]).toEqual(['p1', 2, 300_000])
    expect((await initiative(m, 'INI-031')).sousEnveloppes[0]?.montant).toBe(90_000)
  })

  it('un échec en cours rend restauration_partielle, avec le snapshot automatique', async () => {
    const m = await jeu()
    const photo = await prendre(m)
    apres(m)
    ok(await definirSousEnveloppes(deps(m))({ id: 'INI-001' as IniId, sousEnveloppes: sous(300_000) }))
    ok(await definirSousEnveloppes(deps(m))({ id: 'INI-002' as IniId, sousEnveloppes: sous(100_000) }))
    const cassant: DepotObjets = {
      lire: (id) => m.depot.lire(id),
      lister: (t) => m.depot.lister(t),
      ecrire: async (o: Objet, a, n): Promise<Result<Objet, ErreurStockage>> => (o.id === 'INI-002' ? { ok: false, erreur: { code: 'chemin_hors_racine', id: o.id } } : m.depot.ecrire(o, a, n)),
      supprimer: (id, a) => m.depot.supprimer(id, a),
      enregistrerModificationExterne: (id) => (id === undefined ? Promise.resolve(false) : m.depot.enregistrerModificationExterne()),
      versions: (id) => m.depot.versions(id),
      lireVersion: (id, ref) => m.depot.lireVersion(id, ref),
    }
    const r = await restaurerSnapshot({ ...deps(m), depot: cassant })({ id: photo.id })
    expect(r).toEqual({ ok: false, erreur: { code: 'restauration_partielle', snapshot: photo.id, auto: 'CLI-2026-02', ecrits: ['INI-001'], echec: 'INI-002' } })
    expect((await m.deps.cliches.lire('CLI-2026-02'))?.nature).toBe('avant_restauration')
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

  it('un snapshot s’acte une seule fois ; un automatique, un officiel, une séance inconnue, un exercice clos sont refusés', async () => {
    const { m, b } = await deuxSnapshots()
    const d = ok(await acterSnapshot(deps(m))({ id: b.id, seance: 'INS-01', titre: 'Arbitrage' }))
    expect(await acterSnapshot(deps(m))({ id: b.id, seance: 'INS-01', titre: 'Encore' })).toEqual({ ok: false, erreur: { code: 'snapshot_deja_acte', id: b.id, decision: d.id } })
    apres(m)
    const restauration = ok(await restaurerSnapshot(deps(m))({ id: b.id }))
    expect(await acterSnapshot(deps(m))({ id: restauration.auto, seance: 'INS-01', titre: 'Auto' })).toEqual({ ok: false, erreur: { code: 'snapshot_non_actable', id: restauration.auto } })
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

  it('creerExercice prend le snapshot d’ouverture officiel, non restaurable, non actable', async () => {
    const m = await jeu()
    const ex = ok(await creerExercice(deps(m))({ annee: 2028, titre: 'Budget 2028' }))
    const liste = ok(await listerSnapshots(deps(m))({ exercice: ex.id }))
    expect(liste.snapshots).toMatchObject([{ nom: 'Budget 2028', nature: 'ouverture_exercice', officiel: true, restaurable: false, actable: false }])
    const sans = await creerExercice({ ...deps(m), cliches: undefined })({ annee: 2029, titre: 'Budget 2029' })
    expect(sans.ok).toBe(true)
  })
})
