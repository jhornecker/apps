import { describe, expect, it } from 'vitest'
import type { ExerciceId, IniId } from '@cadre/domaine'
import {
  definirAnnotationArbitrage, definirDemarrage, definirRunInitiative, definirSousEnveloppes, definirStatutBudget, definirTransversesInitiative, lireMontantsInitiative, listerMontantsExercice,
  ParametragePortefeuillesMemoire,
} from '../src/index.ts'
import { monde, objets } from './outils.ts'

const EXE = 'EXE-2027' as ExerciceId
const INI = 'INI-001' as IniId
const BUDGET = ['architecture', 'budget'] as const

// UX-E34 : le TJ interne de Data (750) vient du Paramétrage, plus de l'exercice ; mêmes chiffres qu'avant la conversion.
const PTF = new ParametragePortefeuillesMemoire({ portefeuilles: [{ code: 'data', libelle: 'Data', tjmInterne: 750 }] })
const avec = (roles: Parameters<typeof monde>[0] = ['architecte'], id = 'a.durand', extensions: readonly ('architecture' | 'capacite' | 'budget')[] = BUDGET) => {
  const m = monde(roles, id)
  return { m, deps: { ...m.deps, extensions, portefeuilles: PTF } }
}
const lireIni = async (m: ReturnType<typeof monde>, id = INI) => {
  const r = await m.depot.lire(id)
  return r.ok && r.valeur.type === 'initiative' ? r.valeur : null
}

describe('extension Budget inactive', () => {
  it('chaque commande et requête répond extension_inactive, sans écrire', async () => {
    const m = monde()
    await m.poser(objets.exercice(), objets.initiative())
    const attendu = { ok: false, erreur: { code: 'extension_inactive', extension: 'budget' } }
    expect(await definirSousEnveloppes(m.deps)({ id: INI, sousEnveloppes: [{ montant: 10 }] })).toEqual(attendu)
    expect(await definirRunInitiative(m.deps)({ id: INI, run: null })).toEqual(attendu)
    expect(await definirStatutBudget(m.deps)({ id: INI, statut: 'engagee' })).toEqual(attendu)
    expect(await definirTransversesInitiative(m.deps)({ id: INI, transversesPct: {} })).toEqual(attendu)
    expect(await lireMontantsInitiative(m.deps)({ id: INI, exercice: EXE })).toEqual(attendu)
    expect(await listerMontantsExercice(m.deps)({ exercice: EXE })).toEqual(attendu)
    expect((await lireIni(m))?.sousEnveloppes ?? []).toEqual([])
  })
  it('definirDemarrage ne requiert plus l\'extension (UX-E12-F01) : la date est celle de l\'initiative', async () => {
    const m = monde()
    await m.poser(objets.exercice(), objets.initiative())
    expect(await definirDemarrage(m.deps)({ id: INI, demarrage: '2027-T1' })).toMatchObject({ ok: true, valeur: { demarrage: '2027-T1' } })
    expect((await lireIni(m))?.demarrage).toBe('2027-T1')
  })
})

describe('commandes de chiffrage', () => {
  it('définit les sous-enveloppes, les remplace et les efface', async () => {
    const { m, deps } = avec()
    await m.poser(objets.initiative())
    const a = await definirSousEnveloppes(deps)({ id: INI, sousEnveloppes: [{ montant: 480_000, nature: 'capex', source: 'interne' }, { montant: 160_000, nature: 'opex', source: 'externe' }] })
    expect(a.ok && a.valeur.sousEnveloppes).toHaveLength(2)
    expect((await lireIni(m))?.sousEnveloppes).toHaveLength(2)
    const b = await definirSousEnveloppes(deps)({ id: INI, sousEnveloppes: [] })
    expect(b.ok && b.valeur.sousEnveloppes).toEqual([])
  })

  it('refuse un montant négatif ou décimal, trop de lignes, un champ inconnu', async () => {
    const { m, deps } = avec()
    await m.poser(objets.initiative())
    for (const sousEnveloppes of [[{ montant: -1 }], [{ montant: 1.5 }], Array.from({ length: 21 }, () => ({ montant: 1 }))]) {
      const r = await definirSousEnveloppes(deps)({ id: INI, sousEnveloppes })
      expect(r.ok === false && r.erreur.code).toBe('validation')
    }
    expect((await definirSousEnveloppes(deps)({ id: INI, sousEnveloppes: [], inconnu: 1 } as never)).ok).toBe(false)
  })

  it('run : valeur, négatif accepté, null efface', async () => {
    const { m, deps } = avec()
    await m.poser(objets.initiative())
    const a = await definirRunInitiative(deps)({ id: INI, run: { annuel: -20_000, debut: 'livraison', nature: 'tma' } })
    expect(a.ok && a.valeur.run?.annuel).toBe(-20_000)
    const b = await definirRunInitiative(deps)({ id: INI, run: null })
    expect(b.ok && b.valeur.run).toBeNull()
    expect((await definirRunInitiative(deps)({ id: INI, run: { annuel: 1.5, debut: 'livraison', nature: 'tma' } })).ok).toBe(false)
    expect((await lireIni(m))?.run).toBeNull()
  })

  it('démarrage : trimestre, durée facultative, null = à placer', async () => {
    const { m, deps } = avec()
    await m.poser(objets.initiative({ dureeTrimestres: 2 }))
    const a = await definirDemarrage(deps)({ id: INI, demarrage: '2027-T2' })
    expect(a.ok && [a.valeur.demarrage, a.valeur.dureeTrimestres]).toEqual(['2027-T2', 2])
    const b = await definirDemarrage(deps)({ id: INI, demarrage: '2027-T3', dureeTrimestres: 4 })
    expect(b.ok && [b.valeur.demarrage, b.valeur.dureeTrimestres]).toEqual(['2027-T3', 4])
    const c = await definirDemarrage(deps)({ id: INI, demarrage: null })
    expect(c.ok && c.valeur.demarrage).toBeNull()
    expect((await definirDemarrage(deps)({ id: INI, demarrage: '2027-T5' as never })).ok).toBe(false)
    expect((await lireIni(m))?.demarrage).toBeNull()
  })

  it('statut budget : décideur ou architecte, alerte de cohérence non bloquante', async () => {
    const { m, deps } = avec(['decideur'], 'd.martin')
    await m.poser(objets.initiative({ statut: 'brouillon', validation: 'idee' }))
    const a = await definirStatutBudget(deps)({ id: INI, statut: 'engagee' })
    expect(a.ok && a.valeur.initiative.statutBudget).toBe('engagee')
    expect(a.ok && a.valeur.alertes).toEqual([{ code: 'statut_budget_incoherent', statut: 'engagee' }])
    const b = await definirStatutBudget(deps)({ id: INI, statut: null })
    expect(b.ok && b.valeur.initiative.statutBudget).toBeNull()
    expect(b.ok && b.valeur.alertes).toEqual([])
    expect((await definirStatutBudget(deps)({ id: INI, statut: 'inconnu' as never })).ok).toBe(false)
  })

  it('transverses : table remplacée, codes et % validés', async () => {
    const { m, deps } = avec()
    await m.poser(objets.initiative())
    const a = await definirTransversesInitiative(deps)({ id: INI, transversesPct: { pmo: 4 } })
    expect(a.ok && a.valeur.transversesPct).toEqual({ pmo: 4 })
    const b = await definirTransversesInitiative(deps)({ id: INI, transversesPct: {} })
    expect(b.ok && b.valeur.transversesPct).toEqual({})
    expect((await definirTransversesInitiative(deps)({ id: INI, transversesPct: { pmo: 101 } })).ok).toBe(false)
    expect((await definirTransversesInitiative(deps)({ id: INI, transversesPct: { '../x': 1 } })).ok).toBe(false)
    expect((await lireIni(m))?.transversesPct).toEqual({})
  })

  it('refuse : initiative introuvable, finale, ou modifiée depuis la lecture', async () => {
    const { m, deps } = avec()
    await m.poser(objets.initiative(), objets.initiative({ id: 'INI-002', statut: 'cloturee' }))
    expect(await definirSousEnveloppes(deps)({ id: 'INI-099' as IniId, sousEnveloppes: [] })).toMatchObject({ ok: false, erreur: { code: 'objet_introuvable' } })
    expect(await definirSousEnveloppes(deps)({ id: 'INI-002' as IniId, sousEnveloppes: [] })).toMatchObject({ ok: false, erreur: { code: 'etat_incompatible' } })
    expect(await definirSousEnveloppes(deps)({ id: INI, empreinte: 'perimee', sousEnveloppes: [] })).toEqual({ ok: false, erreur: { code: 'conflit_modification', id: INI } })
  })

  it('rôles : lecteur refusé partout, porteur seulement sur ses initiatives, décideur sans saisie de chiffrage', async () => {
    const l = avec(['lecteur'])
    await l.m.poser(objets.initiative())
    expect(await definirSousEnveloppes(l.deps)({ id: INI, sousEnveloppes: [] })).toEqual({ ok: false, erreur: { code: 'non_autorise', usecase: 'definirSousEnveloppes' } })
    expect(await definirStatutBudget(l.deps)({ id: INI, statut: 'engagee' })).toMatchObject({ ok: false, erreur: { code: 'non_autorise' } })

    const p = avec(['porteur'], 'p.leroy')
    await p.m.poser(objets.initiative({ porteur: 'autre.personne' }), objets.initiative({ id: 'INI-002', porteur: 'p.leroy' }))
    expect(await definirRunInitiative(p.deps)({ id: INI, run: null })).toEqual({ ok: false, erreur: { code: 'non_autorise', usecase: 'definirRunInitiative' } })
    expect((await definirRunInitiative(p.deps)({ id: 'INI-002' as IniId, run: null })).ok).toBe(true)
    expect(await definirStatutBudget(p.deps)({ id: 'INI-002' as IniId, statut: 'engagee' })).toMatchObject({ ok: false, erreur: { code: 'non_autorise' } })
  })
})

describe('lectures de montants', () => {
  const peupler = async (extensions: readonly ('architecture' | 'capacite' | 'budget')[] = BUDGET) => {
    const { m, deps } = avec(['lecteur'], 'l.petit', extensions)
    await m.poser(
      objets.exercice({ portefeuilles: [{ portefeuille: 'data', enveloppe: 600_000 }] }),
      objets.initiative({
        id: 'INI-001', portefeuille: 'data', statutBudget: 'qualifiee', demarrage: '2027-T1', dureeTrimestres: 4,
        sousEnveloppes: [{ montant: 480_000, nature: 'capex', source: 'interne' }, { montant: 160_000, nature: 'opex', source: 'externe' }],
      }),
      objets.initiative({ id: 'INI-002', portefeuille: 'digital', statutBudget: 'qualifiee', demarrage: '2027-T1', dureeTrimestres: 2, sousEnveloppes: [{ montant: 100_000, nature: 'opex', source: 'externe' }] }),
      objets.initiative({ id: 'INI-003', portefeuille: 'data', statutBudget: null, sousEnveloppes: [{ montant: 5 }] }),
      objets.initiative({ id: 'INI-004', portefeuille: 'data', statutBudget: 'qualifiee', sousEnveloppes: [] }),
    )
    return deps
  }

  it('montants d’une initiative : accompagnement 15 % en plus, TJ du portefeuille, euros arrondis', async () => {
    const deps = await peupler()
    const r = await lireMontantsInitiative(deps)({ id: INI, exercice: EXE })
    expect(r.ok).toBe(true)
    if (!r.ok) return
    const m = r.valeur.montants
    expect(m.accompagnement.demande).toBe(24_000)
    expect(m.coutTotalDemande).toBe(664_000)
    expect(m.compositionExercice.chargeInterneEuros).toBe(504_000)
    expect(Number.isInteger(m.buildExercice)).toBe(true)
    expect(m.trimestresExercice[0]?.chargeInterneEtp).toBeUndefined()
    expect(r.valeur.empreinte).toMatch(/^[0-9a-f]+$/)
  })

  it('composition de l\'exercice : 480 interne + 160 externe, moitié dans l\'exercice, rend 252 000 interne et 80 000 externe', async () => {
    const { m, deps } = avec(['lecteur'], 'l.petit')
    await m.poser(
      objets.exercice({ portefeuilles: [{ portefeuille: 'data', enveloppe: 600_000 }] }),
      objets.initiative({
        id: 'INI-001', portefeuille: 'data', statutBudget: 'qualifiee', demarrage: '2027-T3', dureeTrimestres: 4,
        sousEnveloppes: [{ montant: 480_000, nature: 'capex', source: 'interne' }, { montant: 160_000, nature: 'opex', source: 'externe' }],
      }),
    )
    const r = await lireMontantsInitiative(deps)({ id: INI, exercice: EXE })
    expect(r.ok).toBe(true)
    if (!r.ok) return
    const c = r.valeur.montants.compositionExercice
    expect(c.chargeInterneEuros).toBe(252_000)
    expect(c.externe).toBe(80_000)
  })

  it('affichage annoncé : huit trimestres, run hors exercice, bornes, pic de charge, transverses regroupées', async () => {
    const { m, deps } = avec(['architecte'], 'a.durand', ['architecture', 'capacite', 'budget'])
    await m.poser(
      objets.exercice({ portefeuilles: [{ portefeuille: 'data', enveloppe: 600_000 }] }),
      objets.initiative({
        id: 'INI-001', portefeuille: 'data', statutBudget: 'qualifiee', demarrage: '2027-T3', dureeTrimestres: 4, transversesPct: { securite: 5 },
        run: { annuel: 40_000, debut: 'livraison', nature: 'licences' },
        sousEnveloppes: [{ montant: 480_000, nature: 'capex', source: 'interne' }, { montant: 160_000, nature: 'opex', source: 'externe' }],
      }),
    )
    const r = await lireMontantsInitiative(deps)({ id: INI, exercice: EXE })
    expect(r.ok).toBe(true)
    if (!r.ok) return
    const c = r.valeur.complements
    expect(c.phasage.trimestres.map((q) => [q.trimestre, q.dansExercice])).toEqual([
      ['2027-T1', true], ['2027-T2', true], ['2027-T3', true], ['2027-T4', true], ['2028-T1', false], ['2028-T2', false], ['2028-T3', false], ['2028-T4', false],
    ])
    // 664 000 sur 4 T = 166 000 par trimestre ; le run (10 000 par trimestre) démarre en 2028-T3, hors exercice
    expect(c.phasage.parTrimestre).toBe(166_000)
    expect(c.phasage.trimestres.map((q) => q.build)).toEqual([0, 0, 166_000, 166_000, 166_000, 166_000, 0, 0])
    expect(c.phasage.trimestres.map((q) => q.run)).toEqual([0, 0, 0, 0, 0, 0, 10_000, 10_000])
    expect(c.phasage.bornes).toEqual({ exercice: { debut: '2027-T3', fin: '2027-T4' }, report: { debut: '2028-T1', fin: '2028-T2' } })
    expect(c.chargeExercice.jh).toBeCloseTo(336, 0)
    expect(c.chargeExercice.pic.jh).toBeCloseTo(168, 0)
    expect(c.chargeExercice.pic.etp).toBeGreaterThan(0)
    // sécurité surchargée : sa ligne ; architecture seule ; les autres fonctions regroupées
    expect(c.transversesAffichees.map((g) => g.codes)).toEqual([['architecture'], ['securite'], ['devops', 'production', 'data', 'pmo']])
    expect(c.transversesAffichees[1]?.surcharge).toBe(true)
    expect(c.totalTransverses.pourcentage).toBe(c.transverses.reduce((s, l) => s + l.pourcentage, 0))
    expect(c.droits).toEqual({ chiffrer: true, statuer: true })
  })

  it('droits annoncés : le porteur chiffre ses initiatives sans fixer le statut ; le lecteur ne saisit rien', async () => {
    const porteur = avec(['porteur'], 'p.martin', BUDGET)
    await porteur.m.poser(objets.exercice(), objets.initiative({ id: 'INI-001', porteur: 'p.martin', statut: 'brouillon' }), objets.initiative({ id: 'INI-002', porteur: 'autre.personne', statut: 'brouillon' }))
    const sien = await lireMontantsInitiative(porteur.deps)({ id: 'INI-001' as IniId, exercice: EXE })
    const autre = await lireMontantsInitiative(porteur.deps)({ id: 'INI-002' as IniId, exercice: EXE })
    expect(sien.ok && sien.valeur.complements.droits).toEqual({ chiffrer: true, statuer: false })
    expect(autre.ok && autre.valeur.complements.droits).toEqual({ chiffrer: false, statuer: false })
    const lecteur = avec(['lecteur'], 'l.petit', BUDGET)
    await lecteur.m.poser(objets.exercice(), objets.initiative({ id: 'INI-001' }))
    const lu = await lireMontantsInitiative(lecteur.deps)({ id: INI, exercice: EXE })
    expect(lu.ok && lu.valeur.complements.droits).toEqual({ chiffrer: false, statuer: false })
  })

  it('exercice clos : les droits de chiffrage et de statut sont fermés, même pour l’architecte', async () => {
    const { m, deps } = avec()
    await m.poser(objets.exercice({ statut: 'clos' }), objets.initiative({ id: 'INI-001', statut: 'brouillon' }))
    const lu = await lireMontantsInitiative(deps)({ id: INI, exercice: EXE })
    expect(lu.ok && lu.valeur.complements.droits).toEqual({ chiffrer: false, statuer: false })
  })

  it('les ETP sortent avec l’extension Capacité', async () => {
    const deps = await peupler(['architecture', 'capacite', 'budget'])
    const r = await lireMontantsInitiative(deps)({ id: INI, exercice: EXE })
    expect(r.ok && r.valeur.montants.trimestresExercice[0]?.chargeInterneEtp).toBeGreaterThan(0)
  })

  it('introuvables : exercice, initiative, id invalide', async () => {
    const deps = await peupler()
    expect(await lireMontantsInitiative(deps)({ id: INI, exercice: 'EXE-2099' as ExerciceId })).toMatchObject({ ok: false, erreur: { code: 'objet_introuvable' } })
    expect(await lireMontantsInitiative(deps)({ id: 'INI-099' as IniId, exercice: EXE })).toMatchObject({ ok: false, erreur: { code: 'objet_introuvable' } })
    expect(await lireMontantsInitiative(deps)({ id: INI, exercice: 'n’importe quoi' as ExerciceId })).toMatchObject({ ok: false, erreur: { code: 'validation' } })
  })

  it('liste de la campagne : sans statut ni sous-enveloppe exclus, ordre des ID, agrégats, filtre portefeuille', async () => {
    const deps = await peupler()
    const r = await listerMontantsExercice(deps)({ exercice: EXE })
    expect(r.ok && r.valeur.lignes.map((l) => l.id)).toEqual(['INI-001', 'INI-002'])
    expect(r.ok && r.valeur.agregats.length).toBeGreaterThan(0)
    const data = await listerMontantsExercice(deps)({ exercice: EXE, portefeuille: 'data' })
    expect(data.ok && data.valeur.lignes).toHaveLength(1)
    expect(data.ok && data.valeur.lignes[0]?.portefeuille).toBe('data')
  })
})

describe('exercice clos : le chiffrage ne s’écrit plus (UX-E04-F07)', () => {
  const clos = async () => {
    const { m, deps } = avec()
    await m.poser(objets.exercice({ statut: 'clos' }), objets.initiative({ id: 'INI-001', statut: 'brouillon', sousEnveloppes: [{ montant: 100_000, nature: 'capex', source: 'interne' }] }))
    return { m, deps }
  }
  const refus = { ok: false, erreur: { code: 'etat_incompatible' } }

  it.each([
    ['definirSousEnveloppes', (d: ReturnType<typeof avec>['deps']) => definirSousEnveloppes(d)({ id: INI, exercice: EXE, sousEnveloppes: [{ montant: 5 }] })],
    ['definirRunInitiative', (d: ReturnType<typeof avec>['deps']) => definirRunInitiative(d)({ id: INI, exercice: EXE, run: null })],
    ['definirTransversesInitiative', (d: ReturnType<typeof avec>['deps']) => definirTransversesInitiative(d)({ id: INI, exercice: EXE, transversesPct: { securite: 10 } })],
    ['definirAnnotationArbitrage', (d: ReturnType<typeof avec>['deps']) => definirAnnotationArbitrage(d)({ id: INI, exercice: EXE, annotation: 'Note' })],
  ])('%s : etat_incompatible, rien n’est écrit', async (_nom, appeler) => {
    const { m, deps } = await clos()
    expect(await appeler(deps)).toMatchObject(refus)
    const i = await lireIni(m)
    expect(i?.sousEnveloppes).toEqual([{ montant: 100_000, nature: 'capex', source: 'interne', libelle: null }])
    expect(i?.run ?? null).toBeNull()
    expect(i?.annotationArbitrage ?? null).toBeNull()
    expect(i?.transversesPct ?? {}).toEqual({})
  })

  it.each([
    ['definirSousEnveloppes', (d: ReturnType<typeof avec>['deps']) => definirSousEnveloppes(d)({ id: INI, sousEnveloppes: [{ montant: 5 }] })],
    ['definirRunInitiative', (d: ReturnType<typeof avec>['deps']) => definirRunInitiative(d)({ id: INI, run: null })],
    ['definirTransversesInitiative', (d: ReturnType<typeof avec>['deps']) => definirTransversesInitiative(d)({ id: INI, transversesPct: { securite: 10 } })],
    ['definirAnnotationArbitrage', (d: ReturnType<typeof avec>['deps']) => definirAnnotationArbitrage(d)({ id: INI, annotation: 'Note' })],
    ['definirStatutBudget', (d: ReturnType<typeof avec>['deps']) => definirStatutBudget(d)({ id: INI, statut: 'engagee' })],
  ])('%s sans exercice, quand tous les exercices sont clos : etat_incompatible, rien n’est écrit', async (_nom, appeler) => {
    const { m, deps } = await clos()
    expect(await appeler(deps)).toMatchObject(refus)
    const i = await lireIni(m)
    expect(i?.sousEnveloppes).toEqual([{ montant: 100_000, nature: 'capex', source: 'interne', libelle: null }])
    expect(i?.annotationArbitrage ?? null).toBeNull()
    expect(i?.transversesPct ?? {}).toEqual({})
  })

  it('définirDémarrage : permis sur un exercice clos, sauf si l’étalement de cet exercice en serait modifié', async () => {
    const { m, deps } = avec()
    await m.poser(objets.exercice({ statut: 'clos' }), objets.initiative({ id: 'INI-001', statut: 'brouillon', demarrage: '2027-T1', dureeTrimestres: 4, etalement: { exercice: EXE, build: 1000 } }))
    expect(await definirDemarrage(deps)({ id: INI, demarrage: '2027-T1', dureeTrimestres: 6 })).toMatchObject(refus)
    expect((await lireIni(m))?.etalement).toEqual({ exercice: EXE, build: 1000 })
    const libre = avec()
    await libre.m.poser(objets.exercice({ statut: 'clos' }), objets.initiative({ id: 'INI-001', statut: 'brouillon' }))
    expect((await definirDemarrage(libre.deps)({ id: INI, demarrage: '2027-T2' })).ok).toBe(true)
  })

  it('exercice ouvert ou non désigné : l’écriture passe ; exercice inconnu : objet_introuvable', async () => {
    const { m, deps } = avec()
    await m.poser(objets.exercice(), objets.initiative({ id: 'INI-001', statut: 'brouillon' }))
    expect((await definirSousEnveloppes(deps)({ id: INI, exercice: EXE, sousEnveloppes: [{ montant: 5 }] })).ok).toBe(true)
    expect((await definirRunInitiative(deps)({ id: INI, run: null })).ok).toBe(true)
    expect(await definirAnnotationArbitrage(deps)({ id: INI, exercice: 'EXE-2099' as ExerciceId, annotation: 'x' })).toMatchObject({ ok: false, erreur: { code: 'objet_introuvable' } })
  })
})
