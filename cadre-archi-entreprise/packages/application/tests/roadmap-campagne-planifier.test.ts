import { describe, expect, it } from 'vitest'
import { RoadmapBudget, RoadmapCampagne, RoadmapCapacitaire, type CampagneId, type ExerciceId, type Result } from '@cadre/domaine'
import { appliquerLissageCampagne, lireRoadmapBudget, lireRoadmapCampagne, lireRoadmapCapacitaire, ParametragePortefeuillesMemoire, proposerLissageCampagne } from '../src/index.ts'
import { monde, objets, type Monde } from './outils.ts'

// UX-E04-F18 (LLD V18-1 à V18-9) : les trois lectures de la Roadmap par campagne et le lissage limité à la campagne. Exemple fictif de la maquette : 1 ETP sur un trimestre = 60 K€
// (TJ 1 000 €, 240 jours productifs par an), capacité Digital 16 ETP ; T1 retient INI-001 (600 K€) et INI-006 (450 K€) sur Digital : 17,5 ETP en T1.
const EXE = 'EXE-2027' as ExerciceId
const T1 = 'EXE-2027-T1' as CampagneId
const A = 'EXE-2027-A' as CampagneId
// Capacité staffée : Digital 16 ETP (deux équipes), Data 10 (LLD exercice-budgetaire § 2.2).
const PTF = new ParametragePortefeuillesMemoire({
  // UX-E34 : TJ interne de 1 000 € pour les deux portefeuilles (venait de l'exercice), mêmes chiffres qu'avant la conversion.
  portefeuilles: [{ code: 'digital', libelle: 'Digital', tjmInterne: 1000 }, { code: 'data', libelle: 'Data', tjmInterne: 1000 }],
  equipes: [
    { code: 'dig_a', libelle: 'Digital A', portefeuille: 'digital', personnes: 10 }, { code: 'dig_b', libelle: 'Digital B', portefeuille: 'digital', personnes: 6 },
    { code: 'dat', libelle: 'Data', portefeuille: 'data', personnes: 10 },
  ],
})
const deps = (m: Monde) => ({ ...m.deps, extensions: ['architecture', 'budget', 'capacite'] as const, portefeuilles: PTF })
const ok = <T>(r: Result<T, unknown>): T => {
  if (!r.ok) throw new Error(`échec inattendu : ${JSON.stringify(r.erreur)}`)
  return r.valeur
}
const sous = (montant: number) => [{ libelle: null, montant, nature: 'capex' as const, source: 'interne' as const }]
const ini = (id: string, surcharge: object = {}) =>
  objets.initiative({ id, titre: `Initiative ${id}`, portefeuille: 'digital', statut: 'en_instruction', statutBudget: 'qualifiee', priorite: 'p2', dureeTrimestres: 1, demarrage: '2027-T1', ...surcharge })
const monter = async (roles: Parameters<typeof monde>[0] = ['architecte']) => {
  const m = monde(roles)
  await m.poser(
    objets.exercice({
      enveloppe: 12_000_000, joursProductifsEtpAn: 240,
      portefeuilles: [{ portefeuille: 'digital', enveloppe: 6_000_000 }, { portefeuille: 'data', enveloppe: 3_000_000 }],
      campagnes: [{ periode: 'annuelle', portefeuilles: [], etat: 'en_cours' }, { periode: 't1', portefeuilles: ['digital'], etat: 'en_cours' }],
    }),
    ini('INI-001', { priorite: 'p1', sousEnveloppes: sous(600_000), campagneRetenue: T1 }),
    ini('INI-006', { sousEnveloppes: sous(450_000), campagneRetenue: T1 }),
    ini('INI-015', { priorite: 'p1', sousEnveloppes: sous(300_000), demarrage: null, dateSouhaitee: '2027-T2' }),
    ini('INI-012', { portefeuille: 'data', sousEnveloppes: sous(300_000), demarrage: '2027-T2', dureeTrimestres: 2 }),
  )
  return m
}

describe('lireRoadmapCampagne par campagne (V18-2, V18-4)', () => {
  it('période : ses seuls portefeuilles, en-tête de pilotage, blocs retenus puis projetés (à placer au trimestre souhaité)', async () => {
    const m = await monter(['lecteur'])
    const r = RoadmapCampagne.parse(ok(await lireRoadmapCampagne(deps(m))({ exercice: EXE, campagne: T1 })))
    expect(r.campagne).toEqual({ campagne: T1, nature: 'periode', trimestres: ['2027-T1'], portefeuilles: ['digital'] })
    expect(r.bandes.map((b) => b.portefeuille)).toEqual(['digital'])
    const [digital] = r.bandes
    expect(digital?.blocs.map((b) => [b.initiative, b.retenue, b.datee, b.debut])).toEqual([['INI-001', true, true, '2027-T1'], ['INI-006', true, true, '2027-T1'], ['INI-015', false, false, '2027-T2']])
    expect(digital?.entete).toMatchObject({ initiatives: 3, enveloppe: 6_000_000, engage: 1_050_000, projete: 300_000 })
    expect(digital?.entete?.atterrissage).toBeGreaterThanOrEqual(1_050_000)
  })

  it('annuelle : tous les portefeuilles ; sans campagne : sortie F09 (ni en-tête ni campagne)', async () => {
    const m = await monter()
    const a = ok(await lireRoadmapCampagne(deps(m))({ exercice: EXE, campagne: A }))
    expect(a.campagne).toMatchObject({ nature: 'annuelle', trimestres: ['2027-T1', '2027-T2', '2027-T3', '2027-T4'], portefeuilles: [] })
    expect(a.bandes.map((b) => [b.portefeuille, b.entete?.engage ?? null])).toEqual([['digital', 1_050_000], ['data', 0]])
    const sans = ok(await lireRoadmapCampagne(deps(m))({ exercice: EXE }))
    expect(sans.campagne).toBeNull()
    expect(sans.bandes.every((b) => b.entete === null)).toBe(true)
  })

  it('refus : campagne d’un autre exercice, campagne non ouverte', async () => {
    const m = await monter()
    for (const lire of [lireRoadmapCampagne, lireRoadmapBudget, lireRoadmapCapacitaire]) {
      expect(await lire(deps(m))({ exercice: EXE, campagne: 'EXE-2028-T1' })).toMatchObject({ ok: false, erreur: { code: 'validation', chemin: 'campagne', detail: 'campagne_hors_exercice' } })
      expect(await lire(deps(m))({ exercice: EXE, campagne: 'EXE-2027-T3' })).toMatchObject({ ok: false, erreur: { code: 'objet_introuvable' } })
    }
  })
})

describe('lireRoadmapBudget par campagne (V18-3, V18-5 à V18-7)', () => {
  it('période : retenues seules ; tableau face à la base du trimestre ; lecture sous le graphe', async () => {
    const m = await monter()
    const b = RoadmapBudget.parse(ok(await lireRoadmapBudget(deps(m))({ exercice: EXE, campagne: T1 })))
    expect(b.trimestres.map((t) => t.total).slice(0, 4)).toEqual([1_050_000, 0, 0, 0])
    expect(b.trimestres[0]?.segments.some((s) => s.genre === 'projetees')).toBe(false)
    expect(b.trimestres[0]?.infobulle.projete).toBeNull()
    const digital = b.tableauTrimestres.portefeuilles.find((l) => l.portefeuille === 'digital')
    // Base T1 de Digital : enveloppe × 3 ÷ 12 (aucun passé) = 1 500 K€.
    expect(digital?.trimestres[0]).toEqual({ montant: 1_050_000, reference: 1_500_000, depasse: false })
    expect(digital?.total).toBe(1_050_000)
    expect(b.tableauTrimestres.total).toMatchObject({ portefeuille: null, enveloppe: 9_000_000, total: 1_050_000 })
    expect(b.lecture).toEqual({ pic: { trimestre: '2027-T1', montant: 1_050_000 }, moyenne: 262_500, engageSuivant: 0, anneeSuivante: 2028 })
    // Audit L11 (M4) : l'écart de l'infobulle est `total − repère du trimestre`, le repère étant celui du graphe (base + reliquats).
    for (const [k, t] of b.trimestres.entries()) {
      expect(t.infobulle.reference).toBe(b.reperes[k] ?? null)
      if (t.infobulle.reference !== null) expect(t.infobulle.ecart).toBe(t.infobulle.total - t.infobulle.reference)
    }
    expect(b.trimestres[0]?.infobulle.ecart).toBeLessThan(0)
  })

  it('déjà engagé sur l’exercice suivant : le report des seules retenues (ni projetées ni run)', async () => {
    const m = await monter()
    await m.poser(ini('INI-006', { sousEnveloppes: sous(450_000), campagneRetenue: T1, demarrage: '2027-T4', dureeTrimestres: 2 }), ini('INI-012', { portefeuille: 'data', sousEnveloppes: sous(300_000), demarrage: '2027-T4', dureeTrimestres: 2 }))
    const a = ok(await lireRoadmapBudget(deps(m))({ exercice: EXE, campagne: A }))
    // INI-006 (retenue) : 225 K€ sur 2028-T1 ; INI-012 (projetée) : 150 K€ sur 2028-T1, non compté.
    expect(a.lecture.engageSuivant).toBe(225_000)
    expect(a.trimestres[4]?.total).toBe(375_000)
  })

  it('annuelle : projetées en segment clair, part projetée de l’infobulle, lignes marquées ; somme des segments = total', async () => {
    const m = await monter()
    const b = RoadmapBudget.parse(ok(await lireRoadmapBudget(deps(m))({ exercice: EXE, campagne: A })))
    const t2 = b.trimestres[1]
    expect(t2?.segments.filter((s) => s.genre === 'projetees').map((s) => [s.cle, s.valeur])).toEqual([['j-digital', 300_000], ['j-data', 150_000]])
    expect(t2?.infobulle.projete).toBe(450_000)
    expect(t2?.infobulle.groupes.flatMap((g) => g.lignes).every((l) => l.projetee)).toBe(true)
    for (const t of b.trimestres) expect(t.segments.reduce((a, s) => a + s.valeur, 0)).toBe(t.infobulle.total)
    expect(b.lecture.pic).toEqual({ trimestre: '2027-T1', montant: 1_050_000 })
    // T1 1 050, T2 450 (projetées), T3 150 : moyenne 412 500 ; projetées comprises.
    expect(b.lecture.moyenne).toBe(412_500)
  })
})

describe('lireRoadmapCapacitaire par campagne (V18-7, V18-8)', () => {
  it('T1 : Digital 17,5 ETP contre 16 (arrondi au demi-ETP, dépassement de 1,5) ; lecture en ETP', async () => {
    const m = await monter()
    const c = RoadmapCapacitaire.parse(ok(await lireRoadmapCapacitaire(deps(m))({ exercice: EXE, campagne: T1 })))
    const digital = c.series.find((s) => s.portefeuille === 'digital')
    expect(digital?.trimestres[0]).toMatchObject({ besoin: 17.5, arrondi: 17.5, depasse: true, excedent: 1.5, projete: null, depasseAvecProjetees: true })
    expect(digital?.trimestres[1]).toMatchObject({ depasse: false, excedent: -16 })
    expect(digital?.capaciteEtp).toBe(16)
    expect(c.series.find((s) => s.portefeuille === 'data')?.trimestres[1]?.besoin).toBe(0)
    expect(c.lecture).toEqual({ pic: { trimestre: '2027-T1', besoin: 17.5 }, moyenne: 4.5, engageSuivant: 0, anneeSuivante: 2028 })
    expect(c.barres[0]?.infobulle).toMatchObject({ total: 17.5, reference: 26, ecart: -8.5, projete: null })
    expect(c.campagne?.campagne).toBe(T1)
  })

  it('annuelle (F18 Q2) : projetées à part (segment clair, part de l’infobulle, `projete` de la série) ; pic et moyenne avec elles', async () => {
    const m = await monter()
    const c = RoadmapCapacitaire.parse(ok(await lireRoadmapCapacitaire(deps(m))({ exercice: EXE, campagne: A })))
    const data = c.series.find((s) => s.portefeuille === 'data')
    // INI-012, projetée sur Data : 150 K€ par trimestre = 2,5 ETP en T2 et T3, hors besoin des retenues.
    expect(data?.trimestres[1]).toMatchObject({ besoin: 0, projete: 2.5, depasse: false, depasseAvecProjetees: false })
    expect(c.series.find((s) => s.portefeuille === 'digital')?.trimestres[0]).toMatchObject({ besoin: 17.5, projete: 0, depasse: true })
    const t2 = c.barres[1]
    expect(t2?.segments.filter((s) => s.genre === 'projetees').map((s) => [s.cle, s.valeur])).toEqual([['j-digital', 0], ['j-data', 2.5]])
    expect(t2?.infobulle).toMatchObject({ total: 2.5, projete: 2.5 })
    for (const b of c.barres) expect(b.segments.reduce((a, s) => a + s.valeur, 0)).toBeCloseTo(b.infobulle.total, 6)
    // T1 17,5 ; T2 2,5 ; T3 2,5 ; T4 0 : moyenne 5,625 → 6 (demi-ETP supérieur).
    expect(c.lecture).toMatchObject({ pic: { trimestre: '2027-T1', besoin: 17.5 }, moyenne: 6 })
  })

  it('surcharge seulement avec les projetées : `depasseAvecProjetees` sans `depasse`', async () => {
    const m = await monter()
    await m.poser(ini('INI-012', { portefeuille: 'data', sousEnveloppes: sous(660_000), demarrage: '2027-T2', dureeTrimestres: 1 }))
    const c = ok(await lireRoadmapCapacitaire(deps(m))({ exercice: EXE, campagne: A }))
    expect(c.series.find((s) => s.portefeuille === 'data')?.trimestres[1]).toMatchObject({ besoin: 0, projete: 11, depasse: false, depasseAvecProjetees: true })
  })
})

describe('lissage limité à la campagne (F18 Q3, audit L11 M3)', () => {
  // INI-020 : projetée P3 datée en T1 sur Digital (600 K€ = 10 ETP), hors de la campagne T1.
  const monterLissage = async () => {
    const m = await monter()
    await m.poser(ini('INI-020', { priorite: 'p3', sousEnveloppes: sous(600_000) }))
    return m
  }
  it('sans campagne : le plus gros gain (INI-020) ; avec T1 : la charge des retenues et ses seules retenues (INI-006)', async () => {
    const m = await monterLissage()
    const sans = ok(await proposerLissageCampagne(deps(m))({ exercice: EXE }))
    expect(sans.proposition.decalages.map((d) => d.initiative)).toContain('INI-020')
    const t1 = ok(await proposerLissageCampagne(deps(m))({ exercice: EXE, campagne: T1 }))
    expect(t1.proposition.decalages.map((d) => d.initiative)).toEqual(['INI-006'])
    expect(t1.proposition.avant.map((s) => s.portefeuille)).toEqual(['digital'])
    expect(await proposerLissageCampagne(deps(m))({ exercice: EXE, campagne: 'EXE-2027-T2' })).toMatchObject({ ok: false, erreur: { code: 'objet_introuvable' } })
  })
  it('à l’application, le périmètre est revalidé : une initiative hors de la campagne est refusée (`hors_campagne`)', async () => {
    const m = await monterLissage()
    const lue = await m.depot.lire('INI-020' as never)
    if (!lue.ok) throw new Error('INI-020')
    const { empreinteObjet } = await import('../src/commandes/empreinte.ts')
    const r = ok(await appliquerLissageCampagne(deps(m))({ exercice: EXE, campagne: T1, decalages: [{ initiative: 'INI-020', empreinte: empreinteObjet(lue.valeur), de: '2027-T1', a: '2027-T2' }] }))
    expect(r).toEqual({ appliquees: [], refusees: [{ initiative: 'INI-020', code: 'hors_campagne' }] })
  })
})
