import { describe, expect, it } from 'vitest'
import type { ExerciceId, IniId, Result } from '@cadre/domaine'
import { lireFicheArbitrage, lireGrilleCampagne, lireMontantsInitiative, lireSyntheseCampagne, ParametragePortefeuillesMemoire, type GrilleCampagne } from '../src/index.ts'
import { monde, objets, type Monde } from './outils.ts'

// Grille d'une campagne (UX-E04-F17), bandeau de période, fiche latérale et sous-enveloppes (F20) : exemple de la maquette (K€ × 1 000), données fictives.
const EXE = 'EXE-2027' as ExerciceId
const K = 1_000
const PTF = new ParametragePortefeuillesMemoire({ portefeuilles: [{ code: 'dig', libelle: 'Digital' }, { code: 'fin', libelle: 'Finance' }, { code: 'dat', libelle: 'Data' }] })
const deps = (m: Monde, extensions: readonly ('architecture' | 'budget')[] = ['architecture', 'budget']) => ({ ...m.deps, extensions, portefeuilles: PTF })
const ok = <T>(r: Result<T, unknown>): T => {
  if (!r.ok) throw new Error(`échec inattendu : ${JSON.stringify(r.erreur)}`)
  return r.valeur
}
const sous = (k: number) => [{ libelle: null, montant: k * K, nature: 'capex', source: 'interne' }]
const retenue = (id: string, portefeuille: string, priorite: string, cout: number, demarrage: string, duree: number, campagne: string, s: object = {}) =>
  objets.initiative({ id, portefeuille, priorite, statut: 'en_instruction', statutBudget: 'engagee', sousEnveloppes: sous(cout), demarrage, dureeTrimestres: duree, campagneRetenue: campagne, titre: id, ...s })
const projetee = (id: string, portefeuille: string, priorite: string, cout: number, souhait: string, duree: number) =>
  objets.initiative({ id, portefeuille, priorite, statut: 'en_instruction', statutBudget: 'qualifiee', sousEnveloppes: sous(cout), demarrage: null, dateSouhaitee: souhait, dureeTrimestres: duree, titre: id })

const monter = async (roles: Parameters<typeof monde>[0] = ['architecte'], campagnes: object[] = []) => {
  const m = monde(roles)
  await m.poser(
    objets.exercice({
      enveloppe: 22_500 * K, fraisStructure: 5_000 * K, runExistant: 7_500 * K,
      portefeuilles: [
        { portefeuille: 'dig', enveloppe: 4_000 * K },
        { portefeuille: 'fin', enveloppe: 2_400 * K },
        { portefeuille: 'dat', enveloppe: 2_400 * K },
      ],
      campagnes: [{ periode: 'annuelle', portefeuilles: [], etat: 'en_cours' }, { periode: 't1', portefeuilles: ['dig', 'dat'], etat: 'en_cours' }, { periode: 's1', portefeuilles: ['fin'], etat: 'en_cours' }, ...campagnes],
    }),
    retenue('INI-001', 'dig', 'p1', 2_800, '2027-T1', 4, 'EXE-2027-T1', { etalement: { exercice: EXE, build: 2_400 * K } }),
    retenue('INI-012', 'dig', 'p2', 900, '2027-T1', 2, 'EXE-2027-T1'),
    retenue('INI-018', 'dig', 'p3', 260, '2027-T3', 2, 'EXE-2027-T1'),
    retenue('INI-006', 'dat', 'p2', 1_400, '2027-T1', 2, 'EXE-2027-T1'),
    retenue('INI-015', 'dat', 'p3', 400, '2027-T2', 2, 'EXE-2027-T1'),
    retenue('INI-009', 'fin', 'p1', 1_600, '2027-T1', 4, 'EXE-2027-S1'),
    projetee('INI-020', 'dat', 'p3', 450, '2027-T2', 3),
    projetee('INI-021', 'dat', 'p3', 300, '2027-T1', 2),
    projetee('INI-022', 'fin', 'p3', 300, '2027-T3', 2),
    objets.initiative({ id: 'INI-004', portefeuille: 'dig', statut: 'en_qualification', titre: 'Chiffrée, pas instruite', sousEnveloppes: sous(180) }),
    objets.initiative({ id: 'INI-031', portefeuille: 'dig', statut: 'en_instruction', titre: 'Espace documentaire partenaires' }),
  )
  return m
}
const ids = (g: GrilleCampagne, bloc = 0) => g.blocs[bloc]?.groupes.map((x) => [x.groupe, x.lignes.map((l) => l.initiative)])
const ligne = (g: GrilleCampagne, id: string) => g.blocs.flatMap((b) => b.groupes.flatMap((x) => x.lignes)).find((l) => l.initiative === id)

describe('lireGrilleCampagne', () => {
  it('C1 : une initiative chiffrée sans statut budget entre d\'office dans la grille, non retenue, à classer ; elle n\'est ni « sans budget » ni hors campagne', async () => {
    const m = await monter(['lecteur'])
    for (const campagne of ['EXE-2027-A', 'EXE-2027-T1'] as const) {
      const g = ok(await lireGrilleCampagne(deps(m))({ campagne }))
      expect(g.horsCampagne).toEqual([])
      expect(g.sansBudget.map((x) => x.id)).not.toContain('INI-004')
      expect(g.sansBudget.map((x) => x.id)).toContain('INI-031')
      expect(g.blocs.flatMap((b) => b.groupes.flatMap((x) => x.lignes)).map((l) => l.initiative)).toContain('INI-004')
    }
  })

  it('T1 : ordre par défaut, poids de période, cumul 600, 1 300, 1 750 ; la ligne de base (1 600) se place avant INI-012, qui passe au-delà', async () => {
    const m = await monter(['lecteur'])
    const g = ok(await lireGrilleCampagne(deps(m))({ campagne: 'EXE-2027-T1' }))
    expect([g.nature, g.etat, g.trimestres]).toEqual(['periode', 'en_cours', ['2027-T1']])
    expect(ids(g)).toEqual([
      ['engagees_avant', []],
      ['retenues', ['INI-001', 'INI-006', 'INI-012', 'INI-015', 'INI-018']],
      ['a_arbitrer_dabord', ['INI-021']],
      ['autres', ['INI-004', 'INI-020']],
    ])
    const b = g.blocs[0]
    expect(b?.groupes[1]?.lignes.map((l) => [l.cumul, l.partPeriode, l.auDela])).toEqual([
      [600 * K, 600 * K, false], [1_300 * K, 700 * K, false], [1_750 * K, 450 * K, true], [1_750 * K, 0, true], [1_750 * K, 0, true],
    ])
    expect([b?.base, b?.retenu, b?.ecart, b?.ligneBase]).toEqual([1_600 * K, 1_750 * K, 150 * K, { avant: 'INI-012', reste: null }])
    expect(ligne(g, 'INI-021')).toMatchObject({ cumul: null, partPeriode: null, dedans: false, choix: { nature: 'case', coche: false } })
    expect(g.sansBudget).toEqual([{ id: 'INI-031', titre: 'Espace documentaire partenaires' }])
    expect(g.atterrissage).toEqual({ disponible: 10_000 * K, total: 10_400 * K, ecart: 400 * K })
    // Lecteur : aucune case ni geste.
    expect(ligne(g, 'INI-001')?.modifiable).toEqual({ choix: false, retention: false, priorite: false, planification: false, etalement: false })
  })

  it('tri par build (serveur) : retrié dans chaque groupe, cumul et ligne de base recalculés', async () => {
    const m = await monter()
    const g = ok(await lireGrilleCampagne(deps(m))({ campagne: 'EXE-2027-T1', tri: { colonne: 'build', sens: 'desc' } }))
    expect(g.blocs[0]?.groupes[1]?.lignes.map((l) => [l.initiative, l.cumul])).toEqual([
      ['INI-001', 600 * K], ['INI-006', 1_300 * K], ['INI-012', 1_750 * K], ['INI-015', 1_750 * K], ['INI-018', 1_750 * K],
    ])
    const asc = ok(await lireGrilleCampagne(deps(m))({ campagne: 'EXE-2027-T1', tri: { colonne: 'build', sens: 'asc' } }))
    expect(asc.blocs[0]?.groupes[1]?.lignes.map((l) => l.initiative)).toEqual(['INI-018', 'INI-015', 'INI-012', 'INI-006', 'INI-001'])
    expect(asc.blocs[0]?.ligneBase).toEqual({ avant: 'INI-001', reste: null })
  })

  it('architecte : la case retenir / retirer, priorité et démarrage modifiables', async () => {
    const m = await monter()
    const g = ok(await lireGrilleCampagne(deps(m))({ campagne: 'EXE-2027-T1' }))
    expect(ligne(g, 'INI-001')).toMatchObject({ choix: { nature: 'case', coche: true, campagne: 'EXE-2027-T1' }, modifiable: { choix: true, priorite: true, planification: true } })
    expect(ligne(g, 'INI-021')?.modifiable.choix).toBe(true)
  })

  it('par portefeuille : un bloc par portefeuille de la campagne, base, retenu et écart du portefeuille', async () => {
    const m = await monter()
    const g = ok(await lireGrilleCampagne(deps(m))({ campagne: 'EXE-2027-T1', affichage: 'portefeuille' }))
    expect(g.blocs.map((b) => [b.portefeuille, b.base, b.retenu, b.ecart])).toEqual([['dig', 1_000 * K, 1_050 * K, 50 * K], ['dat', 600 * K, 700 * K, 100 * K]])
  })

  it('T2 : les retenues de T1 qui consomment sur T2 sont « engagées dans une campagne précédente », sans case', async () => {
    const m = await monter(['architecte'], [{ periode: 't2', portefeuilles: ['dig', 'dat'], etat: 'en_cours' }])
    const g = ok(await lireGrilleCampagne(deps(m))({ campagne: 'EXE-2027-T2' }))
    expect(g.blocs[0]?.groupes[0]?.lignes.map((l) => l.initiative)).toEqual(['INI-001', 'INI-006', 'INI-012', 'INI-015'])
    expect(ligne(g, 'INI-001')).toMatchObject({ choix: { nature: 'engagee', campagne: 'EXE-2027-T1' }, modifiable: { choix: false } })
  })

  it('annuelle : retenues ou projetées, cumul du montant de l’exercice, base = disponible ; une retenue n’a pas de case', async () => {
    const m = await monter()
    const g = ok(await lireGrilleCampagne(deps(m))({ campagne: 'EXE-2027-A' }))
    expect(g.nature).toBe('annuelle')
    expect(g.blocs[0]?.groupes.map((x) => x.groupe)).toEqual(['retenues_ou_projetees', 'ni_retenues_ni_projetees'])
    expect(g.blocs[0]?.base).toBe(10_000 * K)
    // Pastille « retenue / non retenue » de l'annuelle : INI-001 (retenue en T1) peut être retirée, INI-020 (projetée) retenue, avec les droits de la période.
    expect(ligne(g, 'INI-001')).toMatchObject({ choix: { nature: 'retenue', campagne: 'EXE-2027-T1' }, partPeriode: null, modifiable: { choix: false, retention: true } })
    expect(ligne(g, 'INI-020')?.modifiable.retention).toBe(true)
    expect(ligne(g, 'INI-020')).toMatchObject({ choix: { nature: 'case', coche: true }, modifiable: { choix: true } })
    // 11 déc. : les planifiées (retenues en période) passent devant les autres retenues ; la ligne de base suit les lignes comptées avec le reste.
    const ordre = (g.blocs[0]?.groupes[0]?.lignes ?? []).map((l) => l.choix.nature)
    expect(ordre.indexOf('case')).toBeGreaterThan(ordre.lastIndexOf('retenue'))
    expect(g.blocs[0]?.ligneBase).toEqual({ avant: null, reste: 10_000 * K - (g.blocs[0]?.retenu ?? 0) })
  })

  it('annuelle : le reste de la ligne de base est celui du bandeau (même information, un seul calcul, arrondi au millier)', async () => {
    const m = await monter()
    const g = ok(await lireGrilleCampagne(deps(m))({ campagne: 'EXE-2027-A' }))
    const b = ok(await lireSyntheseCampagne(deps(m))({ campagne: 'EXE-2027-A' })).bandeau.ventilation?.reste
    expect(b?.total).not.toBeNull()
    expect(g.blocs[0]?.ligneBase?.reste).toBe(b?.etat === 'depasse' ? -(b.total ?? 0) : b?.total)
  })

  it('annuelle : le serveur sert les statuts de la pastille (TECH-E02-F08) ; une période sert la même pastille (T2 aligné sur l’annuelle)', async () => {
    const m = await monter()
    const g = ok(await lireGrilleCampagne(deps(m))({ campagne: 'EXE-2027-A' }))
    // Planifiée en T1 : seulement repasser en non retenue.
    expect(ligne(g, 'INI-001')?.choixRetention).toEqual([
      { statut: 'planifiee', campagne: 'EXE-2027-T1', courant: true, indisponible: null }, { statut: 'non_retenue', campagne: null, courant: false, indisponible: null },
    ])
    // Projetée : non retenue, retenue (courante), puis chaque campagne de période ; S1 (Finance seulement) est grisée pour une initiative d'un autre portefeuille.
    const l = ligne(g, 'INI-020')
    const choix = l?.choixRetention ?? []
    expect(choix.slice(0, 2)).toEqual([{ statut: 'non_retenue', campagne: null, courant: false, indisponible: null }, { statut: 'retenue', campagne: null, courant: true, indisponible: null }])
    const t1 = choix.find((c) => c.campagne === 'EXE-2027-T1')
    const s1 = choix.find((c) => c.campagne === 'EXE-2027-S1')
    expect(t1?.indisponible).toBe(['dig', 'dat'].includes(l?.portefeuille ?? '') ? null : 'hors_portefeuille')
    expect(s1?.indisponible).toBe(l?.portefeuille === 'fin' ? null : 'hors_portefeuille')
    expect(choix.filter((c) => c.statut === 'planifiee' && c.indisponible === 'campagne_a_ouvrir').every((c) => c.campagne !== 'EXE-2027-T1' && c.campagne !== 'EXE-2027-S1')).toBe(true)
    const t = ok(await lireGrilleCampagne(deps(m))({ campagne: 'EXE-2027-T1' }))
    const lignesT1 = t.blocs.flatMap((b) => b.groupes.flatMap((x) => x.lignes))
    // Même pastille en période : une planifiée de la campagne n'offre que « non retenue » ; toute ligne a ses statuts et le droit suit `modifiable.retention`.
    expect(lignesT1.every((x) => x.choixRetention.length > 0)).toBe(true)
    expect(ligne(t, 'INI-001')?.choixRetention).toEqual([
      { statut: 'planifiee', campagne: 'EXE-2027-T1', courant: true, indisponible: null }, { statut: 'non_retenue', campagne: null, courant: false, indisponible: null },
    ])
    expect(lignesT1.filter((x) => x.choix.campagne === null).every((x) => x.choixRetention.slice(0, 2).map((c) => c.statut).join() === 'non_retenue,retenue')).toBe(true)
  })

  it('campagne absente : objet_introuvable ; identifiant invalide : validation ; extension inactive', async () => {
    const m = await monter()
    expect(await lireGrilleCampagne(deps(m))({ campagne: 'EXE-2027-T3' })).toEqual({ ok: false, erreur: { code: 'objet_introuvable', id: 'EXE-2027-T3' } })
    expect(await lireGrilleCampagne(deps(m))({ campagne: 'EXE-2027-X' })).toMatchObject({ ok: false, erreur: { code: 'validation' } })
    expect(await lireGrilleCampagne(deps(m, ['architecture']))({ campagne: 'EXE-2027-T1' })).toMatchObject({ ok: false })
  })
})

describe('bandeau de période (lireSyntheseCampagne, F17)', () => {
  it('T1 : 3 mois, sans formule, 3 initiatives qui consomment, écart +9,38 % ; annuelle : 12 mois', async () => {
    const m = await monter()
    expect(ok(await lireSyntheseCampagne(deps(m))({ campagne: 'EXE-2027-T1' })).bandeau).toEqual({ mois: 3, moisRestants: null, passe: null, initiatives: 3, ecartPart: 0.0938, clotureEnFinExercice: false, ventilation: null, enveloppesPortefeuilles: null,
      // V5 : mêmes totaux que la synthèse (1 600 de base, 1 750 retenus, +150) ; option de ventilation désactivée, donc ni CAPEX ni OPEX
      ventilationPeriode: { base: { total: 1_600_000, capex: null, opex: null }, retenu: { total: 1_750_000, capex: null, opex: null }, ecart: { etat: 'depasse', total: 150_000, capex: null, opex: null } },
    })
    expect(ok(await lireSyntheseCampagne(deps(m))({ campagne: 'EXE-2027-A' })).bandeau).toMatchObject({ mois: 12, moisRestants: null, initiatives: null, clotureEnFinExercice: true })
  })
  it('T2 : formule de la base (passé, mois restants)', async () => {
    const m = await monter(['architecte'], [{ periode: 't2', portefeuilles: ['dig', 'dat'], etat: 'en_cours' }])
    expect(ok(await lireSyntheseCampagne(deps(m))({ campagne: 'EXE-2027-T2' })).bandeau).toMatchObject({ mois: 3, moisRestants: 9, passe: 1_750 * K })
  })
})

describe('fiche latérale (F20)', () => {
  it('cases retenue et projetée, droits, atterrissage, revue du reste à faire', async () => {
    const m = await monter()
    const f = ok(await lireFicheArbitrage(deps(m))({ id: 'INI-001', exercice: EXE, campagne: 'EXE-2027-T1' }))
    expect(f.campagne).toEqual({ retenueDans: 'EXE-2027-T1', projetee: false, droits: { retenir: true, projeter: false }, raisons: { retenir: null, projeter: 'retenue_dans_campagne' }, choixRetention: [{ statut: 'planifiee', campagne: 'EXE-2027-T1', courant: true, indisponible: null }, { statut: 'non_retenue', campagne: null, courant: false, indisponible: null }], atterrissage: { total: 10_400 * K, ecart: 400 * K } })
    expect(f.droits.resteAFaire).toBe(true)
    const p = ok(await lireFicheArbitrage(deps(m))({ id: 'INI-021', exercice: EXE, campagne: 'EXE-2027-T1' }))
    expect(p.campagne).toMatchObject({ retenueDans: null, projetee: true, droits: { retenir: true, projeter: true } })
    // Sans campagne désignée, on ne peut pas retenir ; un lecteur ne peut rien.
    const refusee = ok(await lireFicheArbitrage(deps(m))({ id: 'INI-021', exercice: EXE })).campagne
    expect(refusee.droits.retenir).toBe(false)
    expect(refusee.raisons.retenir).not.toBeNull()
    const l = ok(await lireFicheArbitrage(deps(await monter(['lecteur'])))({ id: 'INI-001', exercice: EXE, campagne: 'EXE-2027-T1' }))
    expect([l.campagne.droits, l.droits.resteAFaire]).toEqual([{ retenir: false, projeter: false }, false])
  })

  it('sous-enveloppes : deux découpages qui retombent sur le coût, accompagnement à 15 % de l’externe compté en interne', async () => {
    const m = await monter()
    await m.poser(objets.initiative({
      id: 'INI-040', portefeuille: 'dig', statut: 'en_instruction', statutBudget: 'qualifiee', demarrage: '2027-T1', dureeTrimestres: 4, titre: 'INI-040',
      sousEnveloppes: [{ libelle: null, montant: 400 * K, nature: 'capex', source: 'interne' }, { libelle: null, montant: 600 * K, nature: 'opex', source: 'externe' }],
    }))
    const t = ok(await lireMontantsInitiative(deps(m))({ id: 'INI-040' as IniId, exercice: EXE })).complements.tableau
    const de = (code: string) => t.find((x) => x.ligne === code)
    expect(de('total_nature')?.total).toBe(1_090 * K)
    expect(de('accompagnement')?.total).toBe(90 * K)
    expect([de('interne')?.total, de('externe')?.total]).toEqual([490 * K, 600 * K])
    for (const c of ['total', 'anterieur', 'exercice', 'report'] as const) {
      expect((de('capex')?.[c] ?? 0) + (de('opex')?.[c] ?? 0)).toBe(de('total_nature')?.[c])
      expect((de('interne')?.[c] ?? 0) + (de('externe')?.[c] ?? 0)).toBe(de('total_realisation')?.[c])
    }
    expect(ok(await lireMontantsInitiative(deps(m))({ id: 'INI-031' as IniId, exercice: EXE })).complements.tableau).toEqual([])
  })
})

describe('E5 : ce que les enveloppes de portefeuille totalisent face au budget de l\'exercice', () => {
  it('somme des enveloppes saisies et écart du budget à cette somme (positif : non réparti, négatif : au-delà)', async () => {
    const { enveloppesDesPortefeuilles } = await import('../src/requetes/synthese-campagnes.ts')
    expect(enveloppesDesPortefeuilles([1_900_000, 1_530_000, null], 3_498_000)).toEqual({ somme: 3_430_000, ecart: 68_000 })
    expect(enveloppesDesPortefeuilles([3_600_000], 3_498_000)).toEqual({ somme: 3_600_000, ecart: -102_000 })
    expect(enveloppesDesPortefeuilles([null], 3_498_000)).toBeNull()
    expect(enveloppesDesPortefeuilles([1_000], null)).toBeNull()
  })
})
