import { describe, expect, it } from 'vitest'
import { empreinteObjet } from '../src/commandes/empreinte.ts'
import { RoadmapBudget, RoadmapCapacitaire, type ExerciceId, type IniId, type ObjetId, type Result } from '@cadre/domaine'
import {
  appliquerLissageCampagne, AssistantFactice, definirDemarrage, definirEtalement, lireExercice, lireRoadmapBudget, lireRoadmapCampagne, lireRoadmapCapacitaire, ouvrirExerciceSuivant,
  ParametragePortefeuillesMemoire, previsualiserPassageExercice, proposerLissageCampagne,
} from '../src/index.ts'
import { monde, objets, type Monde } from './outils.ts'

// Roadmap de campagne (UX-E04-F09), lissage et passage d'exercice (F10) : use cases avec adaptateurs en mémoire.
const EXE = 'EXE-2027' as ExerciceId
const SUIV = 'EXE-2028' as ExerciceId
// La capacité staffée (2 ETP sur Digital) se déduit des équipes du Paramétrage (LLD exercice-budgetaire § 2.2).
const PTF = new ParametragePortefeuillesMemoire({ portefeuilles: [{ code: 'digital', libelle: 'Digital' }], equipes: [{ code: 'dig', libelle: 'Digital', portefeuille: 'digital', personnes: 2 }] })
const TOUT = ['architecture', 'budget', 'capacite'] as const
const deps = (m: Monde, extensions: readonly ('architecture' | 'budget' | 'capacite')[] = TOUT) => ({ ...m.deps, extensions, portefeuilles: PTF })
const ok = <T>(r: Result<T, unknown>): T => {
  if (!r.ok) throw new Error(`échec inattendu : ${JSON.stringify(r.erreur)}`)
  return r.valeur
}
const sous = (montant: number) => [{ libelle: null, montant, nature: 'capex' as const, source: 'interne' as const }]
const ini = (id: string, surcharge: object = {}) =>
  objets.initiative({ id, portefeuille: 'digital', statut: 'en_instruction', statutBudget: 'qualifiee', sousEnveloppes: sous(1_000_000), demarrage: '2027-T1', dureeTrimestres: 2, titre: id, priorite: 'p2', ...surcharge })
const exercice = (surcharge: object = {}) => objets.exercice({ portefeuilles: [{ portefeuille: 'digital', enveloppe: 9_000_000, tj: 700 }], ...surcharge })
/** Trois initiatives de 1 M€ qui démarrent ensemble sur 2 ETP de capacité : un lissage est possible. */
const monter = async (roles: Parameters<typeof monde>[0] = ['architecte'], ...extra: object[]) => {
  const m = monde(roles)
  await m.poser(exercice(), ini('INI-021'), ini('INI-022'), ini('INI-023', { priorite: 'p3' }), ...(extra as never[]))
  return m
}
const lue = async (m: Monde, id: string) => {
  const r = await m.depot.lire(id as ObjetId)
  if (!r.ok) throw new Error(id)
  return r.valeur
}

describe('lectures de la Roadmap de campagne', () => {
  it('frise, budget et capacité : huit trimestres, tout rôle', async () => {
    for (const roles of [['lecteur'], ['porteur'], ['architecte']] as const) {
      const m = await monter(roles)
      expect(ok(await lireRoadmapCampagne(deps(m))({ exercice: EXE })).trimestres).toHaveLength(8)
      expect(ok(await lireRoadmapBudget(deps(m))({ exercice: EXE })).trimestres).toHaveLength(8)
      expect(ok(await lireRoadmapCapacitaire(deps(m))({ exercice: EXE })).total.trimestres).toHaveLength(8)
    }
  })

  it('Capacité inactive : aucun ETP, la vue capacitaire est refusée ; Budget inactif : tout est refusé', async () => {
    const m = await monter()
    expect(await lireRoadmapCapacitaire(deps(m, ['architecture', 'budget']))({ exercice: EXE })).toMatchObject({ ok: false, erreur: { code: 'extension_inactive' } })
    expect(JSON.stringify(ok(await lireRoadmapBudget(deps(m, ['architecture', 'budget']))({ exercice: EXE })))).not.toMatch(/Etp"|"etp|Etp[A-Z]/)
    for (const lire of [lireRoadmapCampagne, lireRoadmapBudget, lireRoadmapCapacitaire]) expect(await lire(deps(m, ['architecture']))({ exercice: EXE })).toMatchObject({ ok: false, erreur: { code: 'extension_inactive' } })
  })

  it('L6 (RG-PAR-08) : segments, infobulle et légende cohérents sur les huit trimestres, pour les deux vues', async () => {
    const m = monde(['architecte'])
    const ptf = {
      portefeuilles: [{ code: 'socle', libelle: 'Socle' }, { code: 'digital', libelle: 'Digital' }, { code: 'finance', libelle: 'Finance' }, { code: 'data', libelle: 'Data' }],
      equipes: ['socle', 'digital', 'finance', 'data'].map((p) => ({ code: `eq_${p}`, libelle: p, portefeuille: p, personnes: 3 })),
    }
    const ex = objets.exercice({ portefeuilles: ['socle', 'digital', 'finance', 'data'].map((p) => ({ portefeuille: p, enveloppe: 4_000_000, tj: 700 })) })
    await m.poser(
      ex, ini('INI-031', { portefeuille: 'socle', titre: 'Socle', sousEnveloppes: sous(1_234_567), dureeTrimestres: 4 }),
      ini('INI-032', { portefeuille: 'digital', titre: 'Digital', sousEnveloppes: sous(777_777), run: { annuel: 90_000, debut: 'livraison', nature: 'hebergement' } }),
      ini('INI-033', { portefeuille: 'finance', titre: 'Finance', sousEnveloppes: sous(333_333), demarrage: '2027-T3', run: { annuel: 28_333, debut: 'livraison', nature: 'licences' } }),
    )
    const d = { ...m.deps, extensions: TOUT, portefeuilles: new ParametragePortefeuillesMemoire(ptf) }
    const budget = RoadmapBudget.parse(ok(await lireRoadmapBudget(d)({ exercice: EXE })))
    const capa = RoadmapCapacitaire.parse(ok(await lireRoadmapCapacitaire(d)({ exercice: EXE })))
    expect(budget.legende.map((e) => e.portefeuille)).toEqual(['socle', 'digital', 'finance', 'data'])
    expect(capa.barres).toHaveLength(8)
    expect(budget.trimestres.some((t) => t.infobulle.total > 0 && t.infobulle.global.some((x) => x.lignes.length > 0))).toBe(true)
    for (const t of budget.trimestres) {
      const groupes = t.infobulle.groupes
      expect(groupes.map((g) => g.portefeuille).sort()).toEqual(['data', 'digital', 'finance', 'socle'])
      for (const g of groupes) expect(g.lignes.reduce((a, l) => a + l.valeur, 0)).toBe(g.valeur)
      const run = t.infobulle.global.find((x) => x.cle === 'run_induit')
      expect(run?.lignes.reduce((a, l) => a + l.valeur, 0)).toBe(run?.valeur)
      expect(groupes.reduce((a, g) => a + g.valeur, 0) + (run?.valeur ?? 0)).toBe(t.infobulle.total)
      expect(t.segments.reduce((a, x) => a + x.valeur, 0)).toBe(t.infobulle.total)
    }
    for (const b of capa.barres) {
      expect(b.segments.reduce((a, x) => a + x.valeur, 0)).toBeCloseTo(b.infobulle.total, 6)
      expect(b.infobulle.groupes.reduce((a, g) => a + g.valeur, 0)).toBeCloseTo(b.infobulle.total, 6)
    }
  })

  it('campagne invalide, exercice inconnu, entrée invalide', async () => {
    const m = await monter()
    expect(await lireRoadmapCampagne(deps(m))({ exercice: EXE, campagne: 'T1' })).toMatchObject({ ok: false, erreur: { code: 'validation', chemin: 'campagne' } })
    expect(await lireRoadmapCampagne(deps(m))({ exercice: 'EXE-2099' })).toMatchObject({ ok: false, erreur: { code: 'objet_introuvable' } })
    expect(await lireRoadmapBudget(deps(m))({ exercice: 'x' })).toMatchObject({ ok: false })
  })

  it('droits.lisser : architecte et exercice ouvert seulement', async () => {
    const m = await monter()
    expect(ok(await lireRoadmapCapacitaire(deps(m))({ exercice: EXE })).droits.lisser).toBe(true)
    const l = await monter(['lecteur'])
    expect(ok(await lireRoadmapCapacitaire(deps(l))({ exercice: EXE })).droits.lisser).toBe(false)
    await m.poser(exercice({ statut: 'clos' }))
    expect(ok(await lireRoadmapCapacitaire(deps(m))({ exercice: EXE })).droits.lisser).toBe(false)
  })
})

describe('proposerLissageCampagne et appliquerLissageCampagne', () => {
  it('la proposition n’écrit rien ; sans assistant, pas de commentaire', async () => {
    const m = await monter()
    const avant = await Promise.all(['INI-021', 'INI-022', 'INI-023'].map((i) => lue(m, i)))
    const r = ok(await proposerLissageCampagne(deps(m))({ exercice: EXE }))
    expect(r).toMatchObject({ commentaire: null, genereParAssistant: false })
    expect(r.proposition.decalages.length).toBeGreaterThan(0)
    expect(await Promise.all(['INI-021', 'INI-022', 'INI-023'].map((i) => lue(m, i)))).toEqual(avant)
  })

  it('l’assistant commente sans toucher à la proposition ; sortie invalide ou indisponible : commentaire nul', async () => {
    const m = await monter()
    const sans = ok(await proposerLissageCampagne(deps(m))({ exercice: EXE }))
    const comme = ok(await proposerLissageCampagne({ ...deps(m), assistant: new AssistantFactice([JSON.stringify({ commentaire: 'Décaler deux projets.' })]) })({ exercice: EXE }))
    expect(comme).toMatchObject({ commentaire: 'Décaler deux projets.', genereParAssistant: true })
    expect(comme.proposition).toEqual(sans.proposition)
    for (const sortie of ['pas du json', JSON.stringify({ commentaire: 'x'.repeat(1300) }), JSON.stringify({ autre: 1 })]) {
      const r = ok(await proposerLissageCampagne({ ...deps(m), assistant: new AssistantFactice([sortie]) })({ exercice: EXE }))
      expect(r.commentaire, sortie.slice(0, 20)).toBeNull()
      expect(r.proposition).toEqual(sans.proposition)
    }
    expect(ok(await proposerLissageCampagne({ ...deps(m), assistant: new AssistantFactice() })({ exercice: EXE })).commentaire).toBeNull()
  })

  it('rôles, extensions, exercice clos', async () => {
    for (const roles of [['lecteur'], ['porteur'], ['decideur']] as const) {
      const m = await monter(roles)
      expect(await proposerLissageCampagne(deps(m))({ exercice: EXE })).toMatchObject({ ok: false, erreur: { code: 'non_autorise' } })
    }
    const m = await monter()
    expect(await proposerLissageCampagne(deps(m, ['architecture', 'budget']))({ exercice: EXE })).toMatchObject({ ok: false, erreur: { code: 'extension_inactive' } })
    await m.poser(exercice({ statut: 'clos' }))
    expect(await proposerLissageCampagne(deps(m))({ exercice: EXE })).toMatchObject({ ok: false, erreur: { code: 'etat_incompatible' } })
  })

  it('applique la proposition : démarrages décalés, historique, rien pour les autres ; rejeu refusé (plus daté à `de`)', async () => {
    const m = await monter()
    const p = ok(await proposerLissageCampagne(deps(m))({ exercice: EXE }))
    const decalages = p.proposition.decalages.map((d) => ({ initiative: d.initiative, empreinte: p.empreintes[d.initiative] ?? '', de: d.de, a: d.a }))
    const r = ok(await appliquerLissageCampagne(deps(m))({ exercice: EXE, decalages }))
    expect([...r.appliquees].sort()).toEqual(decalages.map((d) => d.initiative).sort())
    expect(r.refusees).toEqual([])
    for (const d of decalages) expect(await lue(m, d.initiative)).toMatchObject({ demarrage: d.a })
    const rejeu = ok(await appliquerLissageCampagne(deps(m))({ exercice: EXE, decalages }))
    expect(rejeu.appliquees).toEqual([])
    expect(rejeu.refusees).toHaveLength(decalages.length)
  })

  it('résultat partiel : empreinte périmée refusée (conflit_modification), les autres appliquées', async () => {
    const m = await monter()
    const p = ok(await proposerLissageCampagne(deps(m))({ exercice: EXE }))
    expect(p.proposition.decalages.length).toBeGreaterThan(1)
    const [premier, ...reste] = p.proposition.decalages.map((d) => ({ initiative: d.initiative, empreinte: p.empreintes[d.initiative] ?? '', de: d.de, a: d.a }))
    const r = ok(await appliquerLissageCampagne(deps(m))({ exercice: EXE, decalages: [{ ...(premier as NonNullable<typeof premier>), empreinte: 'périmée' }, ...reste] }))
    expect(r.refusees).toEqual([{ initiative: premier?.initiative, code: 'conflit_modification' }])
    expect(r.appliquees).toHaveLength(reste.length)
    expect(await lue(m, premier?.initiative ?? '')).toMatchObject({ demarrage: '2027-T1' })
  })

  it('un décalage refusé par conflit entraîne le refus des décalages qui en dépendaient (dependance_non_tenue), rien d\'incohérent n\'est écrit', async () => {
    // INI-B (T1 et T2) précède INI-A (T3) : décaler B en T3 n'est permis que si A passe en T5 en même temps.
    const m = monde(['architecte'])
    await m.poser(exercice(), ini('INI-040', { demarrage: '2027-T1', dureeTrimestres: 2 }), ini('INI-041', { demarrage: '2027-T3', dureeTrimestres: 1, liens: [{ type: 'depend_de', cible: 'INI-040' }] }))
    const decalage = async (id: string, a: string) => {
      const o = await lue(m, id)
      return { initiative: id, empreinte: empreinteObjet(o), de: (o as { demarrage: string }).demarrage, a }
    }
    const ensemble = ok(await appliquerLissageCampagne(deps(m))({ exercice: EXE, decalages: [await decalage('INI-040', '2027-T3'), await decalage('INI-041', '2028-T1')] }))
    expect(ensemble.refusees).toEqual([])
    expect([...ensemble.appliquees].sort()).toEqual(['INI-040', 'INI-041'])
    // Même demande, mais l'aval (INI-041) est en conflit : INI-040 seule casserait la dépendance, elle est refusée aussi.
    const m2 = monde(['architecte'])
    await m2.poser(exercice(), ini('INI-040', { demarrage: '2027-T1', dureeTrimestres: 2 }), ini('INI-041', { demarrage: '2027-T3', dureeTrimestres: 1, liens: [{ type: 'depend_de', cible: 'INI-040' }] }))
    const o40 = await lue(m2, 'INI-040')
    const r = ok(await appliquerLissageCampagne(deps(m2))({
      exercice: EXE,
      decalages: [
        { initiative: 'INI-040', empreinte: empreinteObjet(o40), de: '2027-T1', a: '2027-T3' },
        { initiative: 'INI-041', empreinte: 'périmée', de: '2027-T3', a: '2028-T1' },
      ],
    }))
    expect(r.appliquees).toEqual([])
    expect([...r.refusees].sort((a, b) => a.initiative.localeCompare(b.initiative))).toEqual([
      { initiative: 'INI-040', code: 'dependance_non_tenue' }, { initiative: 'INI-041', code: 'conflit_modification' },
    ])
    expect(await lue(m2, 'INI-040')).toMatchObject({ demarrage: '2027-T1' })
  })

  it('une initiative P1 n’est jamais déplacée, même si le client le demande', async () => {
    const m = await monter(['architecte'], ini('INI-024', { priorite: 'p1' }))
    const p = ok(await proposerLissageCampagne(deps(m))({ exercice: EXE }))
    expect(p.proposition.decalages.map((d) => d.initiative)).not.toContain('INI-024')
    const r = ok(await appliquerLissageCampagne(deps(m))({ exercice: EXE, decalages: [{ initiative: 'INI-024', empreinte: 'x', de: '2027-T1', a: '2027-T2' }] }))
    expect(r.appliquees).toEqual([])
    expect(r.refusees).toHaveLength(1)
    expect(await lue(m, 'INI-024')).toMatchObject({ demarrage: '2027-T1' })
  })

  it('exercice clos : rien n’est appliqué ; rôles et extensions refusés', async () => {
    const m = await monter()
    const entree = { exercice: EXE, decalages: [{ initiative: 'INI-021', empreinte: 'x', de: '2027-T1', a: '2027-T2' }] }
    expect(await appliquerLissageCampagne(deps(m, ['architecture', 'budget']))(entree)).toMatchObject({ ok: false, erreur: { code: 'extension_inactive' } })
    await m.poser(exercice({ statut: 'clos' }))
    expect(await appliquerLissageCampagne(deps(m))(entree)).toMatchObject({ ok: false, erreur: { code: 'etat_incompatible' } })
    expect(await lue(m, 'INI-021')).toMatchObject({ demarrage: '2027-T1' })
    const l = await monter(['porteur'])
    expect(await appliquerLissageCampagne(deps(l))(entree)).toMatchObject({ ok: false, erreur: { code: 'non_autorise' } })
    expect(await appliquerLissageCampagne(deps(m))({ ...entree, decalages: [] })).toMatchObject({ ok: false, erreur: { code: 'validation' } })
  })
})

describe('ouvrirExerciceSuivant et previsualiserPassageExercice', () => {
  it('ouvre N+1 : paramètres recopiés, enveloppes vides, reprise tracée, N clos, deux clichés officiels', async () => {
    const m = await monter()
    const apercu = ok(await previsualiserPassageExercice(deps(m))({ exercice: EXE }))
    expect(apercu).toMatchObject({ depuis: EXE, suivant: SUIV, etat: 'a_ouvrir' })
    const r = ok(await ouvrirExerciceSuivant(deps(m))({ exercice: EXE, titre: 'Budget 2028' }))
    expect(r).toMatchObject({ suivant: SUIV, dejaOuvert: false })
    const n1 = await lue(m, SUIV)
    expect(n1).toMatchObject({ statut: 'ouvert', annee: 2028, enveloppe: null, reprise: { depuis: EXE } })
    expect((n1 as { portefeuilles: { enveloppe: number | null; tj: number | null }[] }).portefeuilles[0]).toEqual({ portefeuille: 'digital', enveloppe: null, enveloppeLignes: [], tj: 700 })
    expect(await lue(m, EXE)).toMatchObject({ statut: 'clos' })
    const cliches = await m.deps.cliches.lister()
    expect(cliches.filter((c) => c.nature === 'cloture_exercice' && c.officiel)).toHaveLength(1)
    expect(cliches.filter((c) => c.nature === 'ouverture_exercice' && c.officiel)).toHaveLength(1)
    const lecture = ok(await lireExercice(deps(m))({ id: SUIV }))
    expect(lecture.reprise).toMatchObject({ depuis: EXE })
    expect(ok(await lireExercice(deps(m))({ id: EXE })).peutPasser).toBe(false)
  })

  it('rejouer ne double rien : dejaOuvert, un seul exercice suivant, deux clichés', async () => {
    const m = await monter()
    ok(await ouvrirExerciceSuivant(deps(m))({ exercice: EXE, titre: 'Budget 2028' }))
    const nb = (await m.deps.cliches.lister()).length
    expect(ok(await ouvrirExerciceSuivant(deps(m))({ exercice: EXE, titre: 'Budget 2028' })).dejaOuvert).toBe(true)
    expect((await m.deps.cliches.lister()).length).toBe(nb)
    expect(ok(await previsualiserPassageExercice(deps(m))({ exercice: EXE })).etat).toBe('deja_ouvert')
  })

  it('l’exercice suivant créé à la main bloque le passage : exercice_suivant_existant, rien d’écrit', async () => {
    const m = await monter()
    await m.poser(exercice({ id: SUIV, annee: 2028 }))
    expect(await ouvrirExerciceSuivant(deps(m))({ exercice: EXE, titre: 'Budget 2028' })).toMatchObject({ ok: false, erreur: { code: 'validation', detail: 'exercice_suivant_existant' } })
    expect(await lue(m, EXE)).toMatchObject({ statut: 'ouvert' })
    expect(await m.deps.cliches.lister()).toEqual([])
  })

  it('empreinte périmée : conflit ; rôles et extensions', async () => {
    const m = await monter()
    expect(await ouvrirExerciceSuivant(deps(m))({ exercice: EXE, titre: 'T', empreinte: 'périmée' })).toMatchObject({ ok: false, erreur: { code: 'conflit_modification' } })
    for (const roles of [['lecteur'], ['porteur'], ['decideur']] as const) {
      const x = await monter(roles)
      expect(await ouvrirExerciceSuivant(deps(x))({ exercice: EXE, titre: 'T' }), roles[0]).toMatchObject({ ok: false, erreur: { code: 'non_autorise' } })
    }
    expect(await ouvrirExerciceSuivant(deps(m, ['architecture']))({ exercice: EXE, titre: 'T' })).toMatchObject({ ok: false, erreur: { code: 'extension_inactive' } })
  })

  it('F15 V15-10 : exercice déjà clos par la clôture de l’annuelle, sans suivant : N+1 créée, N non réécrit, cliché de clôture pris une seule fois', async () => {
    const m = await monter()
    await m.poser(exercice({ statut: 'clos' }))
    const avant = await lue(m, EXE)
    const apercu = ok(await previsualiserPassageExercice(deps(m))({ exercice: EXE }))
    expect(apercu.alertes).not.toContain('snapshot_cloture_existant')
    const r = ok(await ouvrirExerciceSuivant(deps(m))({ exercice: EXE, titre: 'Budget 2028' }))
    expect(r).toMatchObject({ suivant: SUIV, dejaOuvert: false })
    expect(await lue(m, EXE)).toEqual(avant)
    expect((await lue(m, SUIV)).type).toBe('exercice')
    const clotures = (await m.deps.cliches.lister()).filter((c) => c.nature === 'cloture_exercice')
    expect(clotures.map((c) => c.id)).toEqual([r.snapshotCloture])
    // Rejouer : rien de plus.
    ok(await ouvrirExerciceSuivant(deps(m))({ exercice: EXE, titre: 'Budget 2028' }))
    expect((await m.deps.cliches.lister()).filter((c) => c.nature === 'cloture_exercice')).toHaveLength(1)
  })

  it('atomicité : sans dépôt de clichés, rien n’est écrit ; si la création échoue le passage s’arrête sans clore N', async () => {
    const m = await monter()
    const r = await ouvrirExerciceSuivant({ ...deps(m), cliches: undefined })({ exercice: EXE, titre: 'T' })
    expect(r.ok).toBe(false)
    expect(await lue(m, EXE)).toMatchObject({ statut: 'ouvert' })
    expect((await m.depot.lire(SUIV as unknown as ObjetId)).ok).toBe(false)
    const titreInvalide = await ouvrirExerciceSuivant(deps(m))({ exercice: EXE, titre: ' ' })
    expect(titreInvalide).toMatchObject({ ok: false, erreur: { code: 'validation' } })
    expect(await lue(m, EXE)).toMatchObject({ statut: 'ouvert' })
  })

  it('exercice clos : tout est figé, y compris sur les composants réutilisés (démarrage, étalement)', async () => {
    const m = await monter()
    ok(await ouvrirExerciceSuivant(deps(m))({ exercice: EXE, titre: 'Budget 2028' }))
    expect(await definirDemarrage(deps(m))({ id: 'INI-021' as IniId, exercice: EXE, demarrage: '2027-T3' })).toMatchObject({ ok: false, erreur: { code: 'etat_incompatible' } })
    expect(await definirEtalement(deps(m))({ id: 'INI-021' as IniId, exercice: EXE, build: 500_000 })).toMatchObject({ ok: false, erreur: { code: 'etat_incompatible' } })
    expect(await lue(m, 'INI-021')).toMatchObject({ demarrage: '2027-T1' })
  })

  it('C1 : sans `exercice`, le serveur retrouve les exercices qui portent l\'initiative et refuse si l\'un est clos', async () => {
    const run = { annuel: 120_000, debut: 'livraison', nature: 'licences' }
    const m = await monter(['architecte'],
      ini('INI-030', { demarrage: '2027-T3', dureeTrimestres: 4, statutBudget: 'engagee' }), ini('INI-032', { demarrage: '2028-T2', dureeTrimestres: 2 }),
      ini('INI-033', { demarrage: null, dureeTrimestres: null }), ini('INI-034', { run }))
    ok(await ouvrirExerciceSuivant(deps(m))({ exercice: EXE, titre: 'Budget 2028' }))
    const id = (x: string) => x as IniId
    const refus = { ok: false, erreur: { code: 'etat_incompatible', id: EXE } }
    // INI-030 est engagée et commence dans 2027 (clos) ; refus, `exercice` fourni ou non.
    expect(await definirDemarrage(deps(m))({ id: id('INI-030'), demarrage: '2028-T2' })).toMatchObject(refus)
    expect(await definirDemarrage(deps(m))({ id: id('INI-030'), exercice: SUIV, demarrage: '2027-T3', dureeTrimestres: 2 })).toMatchObject(refus)
    // INI-034 : son run est tracé dans la reprise de 2028, ouvert : modifiable ; une fois 2028 clos, la reprise le fige.
    expect(await definirDemarrage(deps(m))({ id: id('INI-034'), demarrage: '2027-T2' })).toMatchObject({ ok: true })
    await m.poser({ ...(await lue(m, SUIV)), statut: 'clos' } as never)
    expect(await definirDemarrage(deps(m))({ id: id('INI-034'), demarrage: '2027-T3' })).toMatchObject({ ok: false, erreur: { code: 'etat_incompatible', id: SUIV } })
    expect(await lue(m, 'INI-030')).toMatchObject({ demarrage: '2027-T3', dureeTrimestres: 4 })
    expect(await lue(m, 'INI-034')).toMatchObject({ demarrage: '2027-T2' })
    // Une initiative qui n'est portée que par l'exercice ouvert, ou pas encore placée, reste modifiable sans `exercice`.
    expect(await definirDemarrage(deps(m))({ id: id('INI-032'), demarrage: '2028-T3' })).toMatchObject({ ok: true })
    expect(await definirDemarrage(deps(m))({ id: id('INI-033'), demarrage: '2028-T1', dureeTrimestres: 2 })).toMatchObject({ ok: true })
  })

  it('RG-PAS-06 : un étalement posé sur l’exercice antérieur est figé dans le suivant', async () => {
    const m = await monter(['architecte'], ini('INI-030', { demarrage: '2027-T3', dureeTrimestres: 4, etalement: { exercice: EXE, build: 500_000 } }))
    ok(await ouvrirExerciceSuivant(deps(m))({ exercice: EXE, titre: 'Budget 2028' }))
    expect(await definirEtalement(deps(m))({ id: 'INI-030' as IniId, exercice: SUIV, build: 400_000 })).toMatchObject({ ok: false, erreur: { code: 'validation', detail: 'etalement_anterieur' } })
    expect(await definirDemarrage(deps(m))({ id: 'INI-030' as IniId, exercice: SUIV, demarrage: '2028-T2' })).toMatchObject({ ok: false })
  })

  it('la campagne de N+1 exclut ce qui est hors exercice (RG-PAS-08)', async () => {
    const m = await monter(['architecte'], ini('INI-031', { demarrage: '2027-T1', dureeTrimestres: 2 }))
    ok(await ouvrirExerciceSuivant(deps(m))({ exercice: EXE, titre: 'Budget 2028' }))
    const roadmap = ok(await lireRoadmapCampagne(deps(m))({ exercice: SUIV }))
    expect(JSON.stringify(roadmap)).not.toContain('INI-031')
  })
})
