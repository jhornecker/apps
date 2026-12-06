import { describe, expect, it } from 'vitest'
import { RoadmapBudget, RoadmapCampagne, RoadmapCapacitaire, type CampagneId, type ExerciceId, type Result } from '@cadre/domaine'
import { lireRoadmapBudget, lireRoadmapCampagne, lireRoadmapCapacitaire, ParametragePortefeuillesMemoire } from '../src/index.ts'
import { monde, objets, type Monde } from './outils.ts'

// UX-E04-F18 (LLD V18-1 à V18-8) : les trois lectures de la Roadmap par campagne. Exemple fictif de la maquette : 1 ETP sur un trimestre = 60 K€
// (TJ 1 000 €, 240 jours productifs par an), capacité Digital 16 ETP ; T1 retient INI-001 (600 K€) et INI-006 (450 K€) sur Digital : 17,5 ETP en T1.
const EXE = 'EXE-2027' as ExerciceId
const T1 = 'EXE-2027-T1' as CampagneId
const A = 'EXE-2027-A' as CampagneId
const PTF = new ParametragePortefeuillesMemoire({ portefeuilles: [{ code: 'digital', libelle: 'Digital' }, { code: 'data', libelle: 'Data' }] })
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
      portefeuilles: [{ portefeuille: 'digital', enveloppe: 6_000_000, tj: 1000, capaciteEtp: 16 }, { portefeuille: 'data', enveloppe: 3_000_000, tj: 1000, capaciteEtp: 10 }],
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
    expect(b.lecture).toEqual({ pic: { trimestre: '2027-T1', montant: 1_050_000 }, moyenne: 262_500, engageSuivant: 0 })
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
  })
})

describe('lireRoadmapCapacitaire par campagne (V18-7, V18-8)', () => {
  it('T1 : Digital 17,5 ETP contre 16 (arrondi au demi-ETP, dépassement) ; lecture en ETP', async () => {
    const m = await monter()
    const c = RoadmapCapacitaire.parse(ok(await lireRoadmapCapacitaire(deps(m))({ exercice: EXE, campagne: T1 })))
    const digital = c.series.find((s) => s.portefeuille === 'digital')
    expect(digital?.trimestres[0]).toMatchObject({ besoin: 17.5, arrondi: 17.5, depasse: true })
    expect(digital?.capaciteEtp).toBe(16)
    expect(c.series.find((s) => s.portefeuille === 'data')?.trimestres[1]?.besoin).toBe(0)
    expect(c.lecture).toEqual({ pic: { trimestre: '2027-T1', besoin: 17.5 }, moyenne: 4.5, engageSuivant: 0 })
    expect(c.campagne?.campagne).toBe(T1)
  })
})
