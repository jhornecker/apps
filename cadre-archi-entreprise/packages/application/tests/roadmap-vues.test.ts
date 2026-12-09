import { describe, expect, it } from 'vitest'
import { montantsInitiative, contexteMontants, Exercice, IniId, type CampagneId, type ExerciceId, type Result } from '@cadre/domaine'
import { lireRoadmapVues, ParametragePortefeuillesMemoire, type EntreeRoadmapVues } from '../src/index.ts'
import { monde, objets, type Monde } from './outils.ts'

// UX-E12-F03 : la Roadmap en lecture seule lit les dates des initiatives (aucune composition, aucun scénario).

const EXE = 'EXE-2027' as ExerciceId
const T1 = 'EXE-2027-T1' as CampagneId
const PARAM = new ParametragePortefeuillesMemoire({ portefeuilles: [{ code: 'digital', libelle: 'Digital' }, { code: 'finance', libelle: 'Finance' }, { code: 'data', libelle: 'Data' }] })
const PARAM_EQ = new ParametragePortefeuillesMemoire({
  portefeuilles: [{ code: 'digital', libelle: 'Digital' }, { code: 'finance', libelle: 'Finance' }, { code: 'data', libelle: 'Data' }],
  equipes: [{ code: 'socle', libelle: 'Socle', portefeuille: 'digital', personnes: 2 }, { code: 'securite', libelle: 'Sécurité', portefeuille: null, personnes: 1 }],
})
const sous = (montant: number) => [{ libelle: null, montant, nature: 'capex' as const, source: 'interne' as const }]
const ini = (id: string, portefeuille: string | null, surcharge: object = {}) => objets.initiative({ id, titre: `Initiative ${id}`, portefeuille, origine: 'metier', ...surcharge })
const lot = (initiative: string, n: number, surcharge: object = {}) => ({ id: `${initiative}-L${String(n)}`, titre: `Lot ${String(n)}`, statut: 'a_planifier', ...surcharge })
const avec = (m: Monde, extensions: readonly ('budget' | 'capacite')[] = []) => ({ ...m.deps, portefeuilles: PARAM, extensions: ['architecture', ...extensions] as never })
const lire = async (m: Monde, entree: EntreeRoadmapVues = {}, extensions: readonly ('budget' | 'capacite')[] = []) => {
  const r: Result<Awaited<ReturnType<ReturnType<typeof lireRoadmapVues>>> extends Result<infer V, unknown> ? V : never, unknown> = await lireRoadmapVues(avec(m, extensions))(entree)
  if (!r.ok) throw new Error(`lecture attendue : ${JSON.stringify(r.erreur)}`)
  return r.valeur
}

/** Sans Budget : INI-009 attend INI-041 (3 trimestres de retard) ; INI-060 est à dater, avec un lot daté ; INI-070 est abandonnée. */
const jeuSimple = async (m: Monde) =>
  m.poser(
    ini('INI-009', 'digital', { demarrage: '2027-T3', dureeTrimestres: 2, priorite: 'p1', liens: [{ type: 'depend_de', cible: 'INI-041' }], lots: [lot('INI-009', 1, { dureeTrimestres: 1, equipe: 'Socle' }), lot('INI-009', 2, { demarrage: '2027-T2', equipe: 'socle' })] }),
    ini('INI-012', 'digital', { demarrage: '2027-T1', dureeTrimestres: 3, priorite: 'p2' }),
    ini('INI-041', 'finance', { demarrage: '2027-T2', dureeTrimestres: 5, priorite: 'p1' }),
    ini('INI-043', 'finance', { demarrage: '2027-T1', dureeTrimestres: 4, priorite: 'p3' }),
    ini('INI-060', 'data', { dateSouhaitee: '2027-T2', priorite: 'p2', lots: [lot('INI-060', 1, { demarrage: '2027-T3' })] }),
    ini('INI-070', 'data', { demarrage: '2027-T1', statut: 'abandonnee' }),
  )

describe('lireRoadmapVues sans Budget : par priorité', () => {
  it('bandes P1 à P3 (vides omises), tri par démarrage ; aucune situation, aucun budget, aucun ETP', async () => {
    const m = monde(); await jeuSimple(m)
    const v = await lire(m)
    expect(v.bandes.map((b) => [b.genre, b.code, b.lignes.map((l) => l.initiative)])).toEqual([
      ['priorite', 'p1', ['INI-041', 'INI-009']], ['priorite', 'p2', ['INI-012']], ['priorite', 'p3', ['INI-043']],
    ])
    expect(v.budget).toBeNull()
    expect(v.capacitaire.etp).toBeNull()
    expect(v.bandes.flatMap((b) => b.lignes).every((l) => l.situation === null)).toBe(true)
    expect(v.fenetre.trimestres).toHaveLength(8)
    expect(v.fenetre.annee).toBe(2027)
    expect(v.fenetre.annees).toContain(2027)
  })

  it('la barre est le démarrage et la durée de l\'initiative : les lots ne la changent pas', async () => {
    const m = monde(); await jeuSimple(m)
    const l = (await lire(m)).bandes[0]?.lignes.find((x) => x.initiative === 'INI-009')
    expect(l).toMatchObject({ debut: '2027-T3', duree: 2, fin: '2027-T4', horsFenetre: false, teinte: 1 })
    expect(l?.lots.map((x) => [x.lot, x.debut, x.aLaSuite, x.suiteDe, x.avantDemarrage, x.equipe])).toEqual([
      ['INI-009-L1', '2027-T3', true, null, false, 'Socle'], ['INI-009-L2', '2027-T2', false, null, true, 'socle'],
    ])
  })

  it('à dater : sans démarrage, même avec un lot daté, avec sa date souhaitée ; absente des bandes ; l\'abandonnée n\'apparaît nulle part', async () => {
    const m = monde(); await jeuSimple(m)
    const v = await lire(m)
    expect(v.aDater).toEqual([{ initiative: 'INI-060', titre: 'Initiative INI-060', portefeuille: 'data', priorite: 'p2', dateSouhaitee: '2027-T2', situation: null }])
    expect(JSON.stringify(v.bandes)).not.toMatch(/INI-060|INI-070/)
  })

  it('une ligne hors de la fenêtre reste rendue et marquée', async () => {
    const m = monde(); await jeuSimple(m)
    const l = (await lire(m, { annee: 2030 })).bandes.flatMap((b) => b.lignes).find((x) => x.initiative === 'INI-009')
    expect(l?.horsFenetre).toBe(true)
    expect(l?.lots.every((x) => x.horsFenetre)).toBe(true)
  })

  it('badge de dépendance : nombre et niveau de la dépendance non tenue ; classée par une dérogation, il disparaît', async () => {
    const m = monde(); await jeuSimple(m)
    expect((await lire(m)).bandes[0]?.lignes.find((x) => x.initiative === 'INI-009')?.dependances).toEqual({ nombre: 1, niveau: 'rouge' })
    expect((await lire(m)).bandes[0]?.lignes.find((x) => x.initiative === 'INI-041')?.dependances).toBeNull()
    await m.poser(objets.adr({ id: 'DEC-001', typeDecision: 'derogation', statut: 'acceptee', decideur: 'comite_portefeuille', portefeuille: 'digital', liens: [{ type: 'deroge', cible: 'INI-009', dependance: 'INI-041' }] }))
    expect((await lire(m)).bandes[0]?.lignes.find((x) => x.initiative === 'INI-009')?.dependances).toBeNull()
  })

  it('métro par lot : un point par lot (l\'initiative sans lot est son point), rang dans le trimestre, pire alerte où le point attend', async () => {
    const m = monde(); await jeuSimple(m)
    const { metro } = await lire(m)
    expect(metro.bandes.map((b) => b.portefeuille)).toEqual(['digital', 'finance'])
    const noeuds = metro.bandes.flatMap((b) => b.noeuds)
    expect(noeuds.map((n) => [n.noeud, n.lot, n.debut, n.fin, n.rang])).toEqual([
      ['INI-009-L1', 'INI-009-L1', '2027-T3', '2027-T3', 0], ['INI-009-L2', 'INI-009-L2', '2027-T2', '2027-T2', 0],
      ['INI-012', null, '2027-T1', '2027-T3', 0], ['INI-041', null, '2027-T2', '2028-T2', 0], ['INI-043', null, '2027-T1', '2027-T4', 0],
    ])
    expect(noeuds.find((n) => n.noeud === 'INI-009-L2')?.avantDemarrage).toBe(true)
    expect(noeuds.find((n) => n.noeud === 'INI-009-L1')?.nonTenu).toBe('rouge')
    expect(noeuds.find((n) => n.noeud === 'INI-041')?.nonTenu).toBeNull()
    expect(JSON.stringify(metro)).not.toMatch(/INI-060|INI-070/)
  })

  it('métro par lot : une dépendance de l\'initiative est rattachée à son premier lot placé, la cible initiative est son dernier lot', async () => {
    const m = monde(); await jeuSimple(m)
    const { metro } = await lire(m)
    expect(metro.liens).toHaveLength(1)
    expect(metro.liens[0]).toMatchObject({ attend: 'INI-009-L1', fournit: 'INI-041', cible: 'INI-041', etat: 'non_tenue', niveau: 'rouge', classee: false, nature: 'fin_debut' })
  })

  it('métro par lot : une cible sans point (initiative non datée) laisse le lien sans `fournit`, une dérogation le classe', async () => {
    const m = monde(); await jeuSimple(m)
    await m.poser(ini('INI-081', 'digital', { demarrage: '2027-T1', liens: [{ type: 'depend_de', cible: 'INI-060' }] }))
    const l = (await lire(m)).metro.liens.find((x) => x.attend === 'INI-081')
    expect(l).toMatchObject({ fournit: null, cible: 'INI-060' })
    await m.poser(objets.adr({ id: 'DEC-001', typeDecision: 'derogation', statut: 'acceptee', decideur: 'comite_portefeuille', portefeuille: 'digital', liens: [{ type: 'deroge', cible: 'INI-009', dependance: 'INI-041' }] }))
    expect((await lire(m)).metro.liens.find((x) => x.attend === 'INI-009-L1')).toMatchObject({ classee: true })
  })

  it('métro par lot : deux points du même portefeuille au même trimestre ont des rangs successifs', async () => {
    const m = monde(); await jeuSimple(m)
    await m.poser(ini('INI-082', 'digital', { demarrage: '2027-T1', dureeTrimestres: 1 }))
    const noeuds = (await lire(m)).metro.bandes.flatMap((b) => b.noeuds).filter((n) => n.debut === '2027-T1' && n.initiative !== 'INI-043')
    expect(noeuds.map((n) => [n.noeud, n.rang])).toEqual([['INI-012', 0], ['INI-082', 1]])
  })

  it('capacitaire par équipe : texte libre reconnu par son libellé, charge et capacité en ETP, niveau servi', async () => {
    const m = monde(); await jeuSimple(m)
    const r = await lireRoadmapVues({ ...avec(m), portefeuilles: PARAM_EQ })({})
    if (!r.ok) throw new Error('lecture attendue')
    const c = r.valeur.capacitaire
    const digital = c.groupes.find((g) => g.portefeuille === 'digital')
    expect(digital?.capacite).toBe(2)
    const socle = digital?.equipes.find((e) => e.equipe === 'socle')
    expect(socle).toMatchObject({ libelle: 'Socle', personnes: 2 })
    expect(socle?.trimestres).toHaveLength(8)
    expect(socle?.trimestres.some((t) => t.charge > 0)).toBe(true)
    expect(socle?.trimestres.every((t) => t.capacite === 2)).toBe(true)
    expect(c.groupes.at(-1)).toMatchObject({ portefeuille: null })
    expect(c.nonReconnues).toEqual([])
  })

  it('capacitaire : un texte libre inconnu est « non reconnu » ; une initiative sans équipe va dans « sans équipe »', async () => {
    const m = monde()
    await m.poser(
      ini('INI-020', 'digital', { demarrage: '2027-T1', dureeTrimestres: 2, lots: [lot('INI-020', 1, { equipe: 'Facturation' })] }),
      ini('INI-021', 'digital', { demarrage: '2027-T2', dureeTrimestres: 1, lots: [lot('INI-021', 1)] }),
    )
    const r = await lireRoadmapVues({ ...avec(m), portefeuilles: PARAM_EQ })({})
    if (!r.ok) throw new Error('lecture attendue')
    expect(r.valeur.capacitaire.nonReconnues.map((n) => n.texte)).toEqual(['Facturation'])
    expect(r.valeur.capacitaire.sansEquipe?.some((t) => t.charge > 0)).toBe(true)
  })

  it('initiative sans portefeuille : dans sa bande de priorité', async () => {
    const m = monde(); await m.poser(ini('INI-080', null, { demarrage: '2027-T1', priorite: 'p3' }))
    expect((await lire(m)).bandes.map((b) => [b.code, b.lignes.map((l) => [l.initiative, l.portefeuille])])).toEqual([['p3', [['INI-080', null]]]])
  })

  it('la lecture ne dépend que des dates des initiatives', async () => {
    const m = monde(); await jeuSimple(m)
    expect((await lire(m)).bandes.flatMap((b) => b.lignes)).toHaveLength(4)
  })

  it('référentiel vide : rien ne plante, année du jour ; entrée invalide : validation', async () => {
    const m = monde()
    const v = await lire(m)
    expect(v.bandes).toEqual([])
    expect(v.fenetre.annee).toBe(2026)
    expect(await lireRoadmapVues(avec(m))({ annee: 1 })).toMatchObject({ ok: false, erreur: { code: 'validation' } })
    expect(await lireRoadmapVues(avec(m))({ selection: [] } as never)).toMatchObject({ ok: false, erreur: { code: 'validation' } })
  })

  it('tout rôle reconnu lit', async () => {
    for (const role of ['architecte', 'decideur', 'porteur', 'lecteur'] as const) {
      const m = monde([role]); await jeuSimple(m)
      expect((await lireRoadmapVues(avec(m))()).ok).toBe(true)
    }
  })
})

/** Avec Budget : INI-001 retenue au T1, INI-006 projetée, INI-015 non retenue, INI-016 non chiffrée, INI-012 (Data) à dater. */
const jeuBudget = async (m: Monde, exercice: object = {}) =>
  m.poser(
    objets.exercice({
      enveloppe: 12_000_000, joursProductifsEtpAn: 240,
      portefeuilles: [{ portefeuille: 'data', enveloppe: 3_000_000, tj: 1000, capaciteEtp: 10 }, { portefeuille: 'digital', enveloppe: 6_000_000, tj: 1000, capaciteEtp: 16 }],
      campagnes: [{ periode: 'annuelle', portefeuilles: [], etat: 'en_cours' }], ...exercice,
    }),
    ini('INI-001', 'digital', { demarrage: '2027-T1', dureeTrimestres: 2, statutBudget: 'qualifiee', sousEnveloppes: sous(600_000), campagneRetenue: T1, lots: [lot('INI-001', 1, { equipe: 'Socle' })] }),
    ini('INI-006', 'digital', { demarrage: '2027-T3', dureeTrimestres: 4, statutBudget: 'qualifiee', sousEnveloppes: sous(450_000) }),
    ini('INI-015', 'data', { demarrage: '2027-T2', statutBudget: 'non_retenue', sousEnveloppes: sous(300_000) }),
    ini('INI-016', null, { demarrage: '2027-T2', statutBudget: 'qualifiee', sousEnveloppes: sous(100_000) }),
    ini('INI-012', 'data', { dateSouhaitee: '2027-T4', statutBudget: 'qualifiee', sousEnveloppes: sous(300_000) }),
  )

describe('lireRoadmapVues avec Budget : un exercice', () => {
  it('exercice par défaut, horizon de huit trimestres, bandes par portefeuille dans l\'ordre de l\'exercice, situation de chaque ligne', async () => {
    const m = monde(); await jeuBudget(m)
    const v = await lire(m, {}, ['budget'])
    expect(v.budget).toMatchObject({ exercice: EXE, annee: 2027, nonRetenues: false, nonRetenuesMasquees: 1 })
    expect(v.budget?.exercices).toEqual([{ id: EXE, annee: 2027, statut: 'ouvert' }])
    expect(v.fenetre.trimestres).toEqual(['2027-T1', '2027-T2', '2027-T3', '2027-T4', '2028-T1', '2028-T2', '2028-T3', '2028-T4'])
    expect(v.fenetre.annees).toEqual([])
    expect(v.bandes.map((b) => [b.genre, b.code, b.lignes.map((l) => [l.initiative, l.situation, l.teinte])])).toEqual([
      ['portefeuille', 'digital', [['INI-001', 'retenue', 2], ['INI-006', 'projetee', 2]]], ['portefeuille', null, [['INI-016', 'projetee', 0]]],
    ])
    expect(v.aDater.map((a) => [a.initiative, a.situation, a.dateSouhaitee])).toEqual([['INI-012', 'projetee', '2027-T4']])
  })

  it('les non retenues se montrent sur demande, et ne sont plus comptées comme masquées', async () => {
    const m = monde(); await jeuBudget(m)
    const v = await lire(m, { nonRetenues: true }, ['budget'])
    expect(v.budget).toMatchObject({ nonRetenues: true, nonRetenuesMasquees: 0 })
    expect(v.bandes.find((b) => b.code === 'data')?.lignes.map((l) => [l.initiative, l.situation])).toEqual([['INI-015', 'non_retenue']])
  })

  it('une initiative sans sous-enveloppes est « non retenue » (RG-RMP-07) : masquée par défaut, visible sur demande', async () => {
    const m = monde(); await jeuBudget(m)
    await m.poser(ini('INI-020', 'digital', { demarrage: '2027-T2', statutBudget: 'qualifiee' }))
    const lignes = (v: Awaited<ReturnType<typeof lire>>) => v.bandes.flatMap((b) => b.lignes).filter((l) => l.initiative === 'INI-020').map((l) => l.situation)
    expect(lignes(await lire(m, {}, ['budget']))).toEqual([])
    expect(lignes(await lire(m, { nonRetenues: true }, ['budget']))).toEqual(['non_retenue'])
  })

  it('même début que la grille de la campagne (debutEffectif) pour une initiative datée', async () => {
    const m = monde(); await jeuBudget(m)
    const v = await lire(m, {}, ['budget'])
    const exercice = Exercice.parse((await m.index.lire(EXE)))
    const i = await m.index.lire(IniId.parse('INI-006'))
    if (i?.type !== 'initiative') throw new Error('initiative attendue')
    const montants = montantsInitiative(i, contexteMontants(exercice, i.portefeuille))
    const l = v.bandes.flatMap((b) => b.lignes).find((x) => x.initiative === 'INI-006')
    expect(l?.debut).toBe(montants.debutEffectif)
  })

  it('exercice demandé, exercice inconnu : objet introuvable', async () => {
    const m = monde(); await jeuBudget(m)
    await m.poser(objets.exercice({ id: 'EXE-2026', annee: 2026, statut: 'clos' }))
    const v = await lire(m, { exercice: 'EXE-2026' as ExerciceId }, ['budget'])
    expect(v.budget?.exercice).toBe('EXE-2026')
    expect(v.fenetre.trimestres[0]).toBe('2026-T1')
    expect(v.budget?.exercices.map((e) => e.id)).toEqual([EXE, 'EXE-2026'])
    expect(await lireRoadmapVues(avec(m, ['budget']))({ exercice: 'EXE-2030' as ExerciceId })).toMatchObject({ ok: false, erreur: { code: 'objet_introuvable' } })
  })

  it('Budget actif sans exercice : se lit comme sans Budget (par priorité, budget nul)', async () => {
    const m = monde(); await jeuSimple(m)
    const v = await lire(m, {}, ['budget'])
    expect(v.budget).toBeNull()
    expect(v.bandes.map((b) => b.genre)).toEqual(['priorite', 'priorite', 'priorite'])
  })

  it('Capacitaire : ETP annoncés avec la campagne annuelle ouverte ; campagne nulle sans annuelle ; nuls sans Capacité', async () => {
    const m = monde(); await jeuBudget(m)
    expect((await lire(m, {}, ['budget', 'capacite'])).capacitaire.etp).toEqual({ exercice: EXE, campagne: 'EXE-2027-A' })
    expect((await lire(m, {}, ['budget'])).capacitaire.etp).toBeNull()
    const m2 = monde(); await jeuBudget(m2, { campagnes: [] })
    expect((await lire(m2, {}, ['budget', 'capacite'])).capacitaire.etp).toEqual({ exercice: EXE, campagne: null })
  })

  it('exercice demandé sans l\'extension Budget : ignoré, aucune trace', async () => {
    const m = monde(); await jeuBudget(m)
    const v = await lire(m, { exercice: EXE })
    expect(v.budget).toBeNull()
    expect(v.bandes.every((b) => b.genre === 'priorite')).toBe(true)
  })
})
