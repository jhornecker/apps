import { describe, expect, it } from 'vitest'
import type { Result } from '@cadre/domaine'
import { lireCoutValeurCampagne, lireFicheArbitrage, lireGrilleCampagne, ParametragePortefeuillesMemoire, type GrilleCampagne } from '../src/index.ts'
import { monde, objets, type Monde } from './outils.ts'

// Vue Coût × valeur de l'étape Arbitrer (UX-E08-F04, LLD docs/lld/UX-E08-F04.md) : données fictives (K€ × 1 000), notes de valeur sur 5.
const K = 1_000
const PTF = new ParametragePortefeuillesMemoire({ portefeuilles: [{ code: 'dig', libelle: 'Digital' }, { code: 'fin', libelle: 'Finance' }, { code: 'dat', libelle: 'Data' }] })
const deps = (m: Monde, extensions: readonly ('architecture' | 'budget')[] = ['architecture', 'budget']) => ({ ...m.deps, extensions, portefeuilles: PTF })
const ok = <T>(r: Result<T, unknown>): T => {
  if (!r.ok) throw new Error(`échec inattendu : ${JSON.stringify(r.erreur)}`)
  return r.valeur
}
const sous = (k: number) => [{ libelle: null, montant: k * K, nature: 'capex', source: 'interne' }]
const wsjf = (valeurMetier: number | null, urgence: number | null, reductionRisque: number | null, effetLevier: number | null) => ({ valeurMetier, urgence, reductionRisque, taille: null, effetLevier })
const ini = (id: string, portefeuille: string, cout: number, notes: ReturnType<typeof wsjf> | null, s: object = {}) =>
  objets.initiative({ id, titre: `Initiative ${id}`, portefeuille, priorite: 'p2', statut: 'en_instruction', statutBudget: 'qualifiee', sousEnveloppes: sous(cout), dateSouhaitee: '2027-T1', dureeTrimestres: 2, wsjf: notes, ...s })
const retenue = (campagne: string) => ({ statutBudget: 'engagee', demarrage: '2027-T1', campagneRetenue: campagne })

const monter = async (roles: Parameters<typeof monde>[0] = ['lecteur']) => {
  const m = monde(roles)
  await m.poser(
    objets.exercice({
      enveloppe: 20_000 * K, fraisStructure: 2_000 * K, runExistant: 4_000 * K,
      portefeuilles: [{ portefeuille: 'dig', enveloppe: 5_000 * K, tj: null, capaciteEtp: 3 }, { portefeuille: 'fin', enveloppe: 4_000 * K, tj: null, capaciteEtp: 2 }, { portefeuille: 'dat', enveloppe: 4_000 * K, tj: null, capaciteEtp: 2 }],
      campagnes: [{ periode: 'annuelle', portefeuilles: [], etat: 'en_cours' }, { periode: 't1', portefeuilles: ['dig', 'dat'], etat: 'en_cours' }],
    }),
    // Critères de la feature : coûts 210, 400, 520, 1 400, 3 100 sur T1 (dig, dat) → médiane 520.
    ini('INI-001', 'dig', 520, wsjf(3, 3, 3, 3), retenue('EXE-2027-T1')),
    ini('INI-002', 'dig', 3_100, wsjf(3, 3, 3, 2)),
    ini('INI-003', 'dat', 210, wsjf(2, 2, 1, 2), retenue('EXE-2027-T1')),
    ini('INI-004', 'dat', 1_400, wsjf(4, 4, null, null)),
    ini('INI-005', 'dig', 400, wsjf(5, 4, 4, 5)),
    ini('INI-006', 'dat', 800, null),
    ini('INI-007', 'fin', 600, wsjf(2, 2, 2, 2)),
    objets.initiative({ id: 'INI-031', portefeuille: 'dig', statut: 'en_instruction', titre: 'Sans budget', wsjf: wsjf(5, 5, 5, 5) }),
  )
  return m
}
const idsGrille = (g: GrilleCampagne) => g.blocs.flatMap((b) => b.groupes.flatMap((x) => x.lignes.map((l) => [l.initiative, l.dedans]))).toSorted((a, b) => String(a[0]).localeCompare(String(b[0])))

describe('lireCoutValeurCampagne', () => {
  it('T1 : le périmètre de la grille ; médiane basse 520 ; quadrants aux bornes ; non placée sans note ; sans budget absente', async () => {
    const m = await monter()
    const v = ok(await lireCoutValeurCampagne(deps(m))({ campagne: 'EXE-2027-T1' }))
    const g = ok(await lireGrilleCampagne(deps(m))({ campagne: 'EXE-2027-T1' }))
    expect([...v.points, ...v.nonPlacees].map((p) => [p.initiative, p.dedans]).toSorted((a, b) => String(a[0]).localeCompare(String(b[0])))).toEqual(idsGrille(g))
    expect(v).toMatchObject({ nature: 'periode', portefeuilles: ['dig', 'dat'], ordrePortefeuilles: ['dig', 'fin', 'dat'], portefeuille: null, seuilValeur: 3, medianeCout: 520 * K })
    expect(v.points.map((p) => [p.initiative, p.cout, p.valeur, p.quadrant, p.situation])).toEqual([
      ['INI-001', 520 * K, 3, 'quick_wins', 'retenue'],
      ['INI-002', 3_100 * K, 2.8, 'a_questionner', 'non_retenue'],
      ['INI-003', 210 * K, 1.8, 'petits_gains', 'retenue'],
      ['INI-004', 1_400 * K, 4, 'projets_majeurs', 'non_retenue'],
      ['INI-005', 400 * K, 4.5, 'quick_wins', 'non_retenue'],
    ])
    expect(v.points[3]).toMatchObject({ notes: { valeurMetier: 4, urgence: 4, reductionRisque: null, effetLevier: null }, comptees: 2 })
    expect(v.effectifs).toEqual({ quick_wins: 2, projets_majeurs: 1, petits_gains: 1, a_questionner: 1 })
    expect(v.nonPlacees).toEqual([{ initiative: 'INI-006', titre: 'Initiative INI-006', portefeuille: 'dat', cout: 800 * K, dedans: false, situation: 'non_retenue' }])
    expect([...v.points, ...v.nonPlacees].some((p) => p.initiative === 'INI-031' || p.initiative === 'INI-007')).toBe(false)
  })

  it('filtre « Data » : seuls les points Data restent, la médiane se recalcule ; un filtre hors de la campagne est ignoré', async () => {
    const m = await monter()
    const v = ok(await lireCoutValeurCampagne(deps(m))({ campagne: 'EXE-2027-T1', portefeuille: 'dat' }))
    expect([v.portefeuille, v.medianeCout, v.points.map((p) => [p.initiative, p.quadrant])]).toEqual(['dat', 210 * K, [['INI-003', 'petits_gains'], ['INI-004', 'projets_majeurs']]])
    expect(v.nonPlacees.map((p) => p.initiative)).toEqual(['INI-006'])
    const ignore = ok(await lireCoutValeurCampagne(deps(m))({ campagne: 'EXE-2027-T1', portefeuille: 'fin' }))
    expect([ignore.portefeuille, ignore.points.length]).toEqual([null, 5])
  })

  it('annuelle : plein si retenue ou projetée ; « projetée » pour une projetée non retenue ; tous les portefeuilles de l’exercice', async () => {
    const m = await monter()
    const v = ok(await lireCoutValeurCampagne(deps(m))({ campagne: 'EXE-2027-A' }))
    expect(v.portefeuilles).toEqual(['dig', 'fin', 'dat'])
    expect(v.points.find((p) => p.initiative === 'INI-001')).toMatchObject({ dedans: true, situation: 'retenue' })
    expect(v.points.find((p) => p.initiative === 'INI-007')).toMatchObject({ dedans: true, situation: 'projetee' })
  })

  it('campagne absente, identifiant invalide, extension inactive', async () => {
    const m = await monter()
    expect(await lireCoutValeurCampagne(deps(m))({ campagne: 'EXE-2027-T3' })).toEqual({ ok: false, erreur: { code: 'objet_introuvable', id: 'EXE-2027-T3' } })
    expect(await lireCoutValeurCampagne(deps(m))({ campagne: 'EXE-2027-X' })).toMatchObject({ ok: false, erreur: { code: 'validation' } })
    expect(await lireCoutValeurCampagne(deps(m))({ campagne: 'EXE-2027-T1', portefeuille: '../x' })).toMatchObject({ ok: false, erreur: { code: 'validation' } })
    expect(await lireCoutValeurCampagne(deps(m, ['architecture']))({ campagne: 'EXE-2027-T1' })).toEqual({ ok: false, erreur: { code: 'extension_inactive', extension: 'budget' } })
  })

  it('fiche latérale : la valeur et ses quatre notes (RG-CXV-14)', async () => {
    const m = await monter()
    const f = ok(await lireFicheArbitrage(deps(m))({ id: 'INI-004', exercice: 'EXE-2027' }))
    expect(f.valeur).toEqual({ valeur: 4, notes: { valeurMetier: 4, urgence: 4, reductionRisque: null, effetLevier: null }, comptees: 2, total: 4 })
  })
})
