import { describe, expect, it } from 'vitest'
import { arrondirEtp, type CampagneId, type ExerciceId, type IniId, type Result } from '@cadre/domaine'
import { lireRoadmapBudget, lireRoadmapCapacitaire, lireSyntheseCampagne, listerSynthesesCampagnes, ParametragePortefeuillesMemoire, reviserResteAFaire } from '../src/index.ts'
import { monde, objets, type Monde } from './outils.ts'

// Synthèses de campagne et atterrissage (UX-E04-F13) : exemple de la maquette (K€ × 1 000), adaptateurs en mémoire. Montants fictifs.
const EXE = 'EXE-2027' as ExerciceId
const K = 1_000
const PTF = new ParametragePortefeuillesMemoire({ portefeuilles: [{ code: 'dig', libelle: 'Digital' }, { code: 'fin', libelle: 'Finance' }, { code: 'dat', libelle: 'Data' }] })
type Ext = 'architecture' | 'budget' | 'capacite'
const deps = (m: Monde, extensions: readonly Ext[] = ['architecture', 'budget']) => ({ ...m.deps, extensions, portefeuilles: PTF })
const ok = <T>(r: Result<T, unknown>): T => {
  if (!r.ok) throw new Error(`échec inattendu : ${JSON.stringify(r.erreur)}`)
  return r.valeur
}
const sous = (k: number) => [{ libelle: null, montant: k * K, nature: 'capex', source: 'interne' }]
const retenue = (id: string, portefeuille: string, cout: number, demarrage: string, duree: number, campagne: string, s: object = {}) =>
  objets.initiative({ id, portefeuille, statut: 'en_instruction', statutBudget: 'engagee', sousEnveloppes: sous(cout), demarrage, dureeTrimestres: duree, campagneRetenue: campagne, titre: id, ...s })
const projetee = (id: string, portefeuille: string, cout: number, souhait: string, duree: number) =>
  objets.initiative({ id, portefeuille, statut: 'en_instruction', statutBudget: 'qualifiee', sousEnveloppes: sous(cout), demarrage: null, dateSouhaitee: souhait, dureeTrimestres: duree, titre: id })

const monter = async (roles: Parameters<typeof monde>[0] = ['architecte'], exercice: object = {}) => {
  const m = monde(roles)
  await m.poser(
    objets.exercice({
      enveloppe: 22_500 * K, fraisStructure: 5_000 * K, runExistant: 7_500 * K,
      portefeuilles: [
        { portefeuille: 'dig', enveloppe: 4_000 * K, tj: null },
        { portefeuille: 'fin', enveloppe: 2_400 * K, tj: null },
        { portefeuille: 'dat', enveloppe: 2_400 * K, tj: null },
      ],
      campagnes: [{ periode: 'annuelle', portefeuilles: [], etat: 'en_cours' }, { periode: 't1', portefeuilles: ['dig', 'dat'], etat: 'en_cours' }, { periode: 's1', portefeuilles: ['fin'], etat: 'en_cours' }],
      ...exercice,
    }),
    retenue('INI-001', 'dig', 2_800, '2027-T1', 4, 'EXE-2027-T1', { etalement: { exercice: EXE, build: 2_400 * K } }),
    retenue('INI-012', 'dig', 900, '2027-T1', 2, 'EXE-2027-T1'),
    retenue('INI-018', 'dig', 260, '2027-T3', 2, 'EXE-2027-T1'),
    retenue('INI-006', 'dat', 1_400, '2027-T1', 2, 'EXE-2027-T1'),
    retenue('INI-015', 'dat', 400, '2027-T2', 2, 'EXE-2027-T1'),
    retenue('INI-009', 'fin', 1_600, '2027-T1', 4, 'EXE-2027-S1'),
    projetee('INI-020', 'dat', 450, '2027-T2', 3),
    projetee('INI-022', 'fin', 300, '2027-T3', 2),
    projetee('INI-024', 'dig', 420, '2027-T4', 2),
  )
  return m
}

describe('listerSynthesesCampagnes', () => {
  it('exemple : T1 1 600 / 1 750 (+150), S1 1 200 / 800 (−400), annuelle 7 920 (reste 2 080), atterrissage 10 400 (+400)', async () => {
    const m = await monter(['lecteur'])
    const s = ok(await listerSynthesesCampagnes(deps(m))({ exercice: EXE }))
    expect(s.disponible).toBe(10_000 * K)
    expect(s.campagnes.map((c) => [c.campagne, c.base, c.retenu, c.ecart])).toEqual([
      ['EXE-2027-A', 10_000 * K, 7_920 * K, -2_080 * K],
      ['EXE-2027-T1', 1_600 * K, 1_750 * K, 150 * K],
      ['EXE-2027-S1', 1_200 * K, 800 * K, -400 * K],
    ])
    expect(s.campagnes[0]?.annuelle).toEqual({ retenu: 6_960 * K, projete: 960 * K, resteAAffecter: 2_080 * K, run: { existant: 7_500 * K, nouveau: 0, annee: 7_500 * K } })
    const a = s.atterrissage
    expect(a.portefeuilles.map((p) => [p.portefeuille, p.total])).toEqual([['dig', 4_066_667], ['fin', 2_400 * K], ['dat', 2_733_333]])
    expect([a.reserve, a.reserveComptee, a.total, a.ecart, a.projection]).toEqual([1_200 * K, 1_200 * K, 10_400 * K, 400 * K, 7_920 * K])
  })

  it('run nouveau (Q7) : une retenue avec run fait monter retenu et atterrissage de son run de l’année ; run de l’année consolidé', async () => {
    const m = await monter()
    // INI-030 : build 400 sur 4 trimestres, run nouveau 800/an dès le démarrage, soit 100 + 200 par trimestre.
    await m.poser(retenue('INI-030', 'fin', 400, '2027-T1', 4, 'EXE-2027-S1', { run: { annuel: 800 * K, debut: 'demarrage', nature: 'licences' } }))
    const s = ok(await listerSynthesesCampagnes(deps(m))({ exercice: EXE }))
    expect(s.campagnes[0]?.annuelle).toEqual({ retenu: 8_160 * K, projete: 960 * K, resteAAffecter: 880 * K, run: { existant: 7_500 * K, nouveau: 800 * K, annee: 8_300 * K } })
    expect(s.campagnes[2]?.retenu).toBe(1_400 * K)
    // Finance : T1, T2 traités 700 chacun ; base réévaluée (2 400 − 1 400) ÷ 2 = 500 < 700 : 2 800, soit +400 de run sur l'avenir.
    expect(s.atterrissage.portefeuilles[1]).toMatchObject({ portefeuille: 'fin', total: 2_800 * K, ecart: 400 * K })
    expect(s.atterrissage.projection).toBe(9_120 * K)
    // Pas de double compte : le disponible n'ôte que le run existant.
    expect(s.disponible).toBe(10_000 * K)
  })

  it('enveloppe globale non saisie : base de l’annuelle, total et écart nuls', async () => {
    const m = await monter(['architecte'], { enveloppe: null })
    const s = ok(await listerSynthesesCampagnes(deps(m))({ exercice: EXE }))
    expect(s.disponible).toBeNull()
    expect(s.campagnes[0]).toMatchObject({ base: null, ecart: null, annuelle: { resteAAffecter: null } })
    expect([s.atterrissage.total, s.atterrissage.ecart]).toEqual([null, null])
  })

  it('reste à faire revu (F14) : la consommation suit le phasage revu', async () => {
    const m = await monter()
    ok(await reviserResteAFaire(deps(m))({ id: 'INI-009' as IniId, exercice: EXE, campagne: 'EXE-2027-S1' as CampagneId, resteAFaire: 2_000 * K, dureeRestante: 2 }))
    const s = ok(await listerSynthesesCampagnes(deps(m))({ exercice: EXE }))
    expect(s.campagnes[2]?.retenu).toBe(800 * K)
    expect(s.atterrissage.portefeuilles[1]).toMatchObject({ portefeuille: 'fin', total: 2_800 * K, ecart: 400 * K })
  })

  it('exercice inconnu, identifiant invalide, extension inactive', async () => {
    const m = await monter()
    expect(await listerSynthesesCampagnes(deps(m))({ exercice: 'EXE-2099' })).toMatchObject({ ok: false, erreur: { code: 'objet_introuvable' } })
    expect(await listerSynthesesCampagnes(deps(m))({ exercice: 'x' })).toMatchObject({ ok: false, erreur: { code: 'validation' } })
    expect(await listerSynthesesCampagnes(deps(m, ['architecture']))({ exercice: EXE })).toMatchObject({ ok: false })
  })
})

describe('lireSyntheseCampagne', () => {
  it('une campagne et l’atterrissage de son exercice', async () => {
    const m = await monter(['porteur'])
    const s = ok(await lireSyntheseCampagne(deps(m))({ campagne: 'EXE-2027-T1' }))
    expect(s.synthese).toMatchObject({ campagne: 'EXE-2027-T1', base: 1_600 * K, retenu: 1_750 * K, ecart: 150 * K, trimestres: ['2027-T1'] })
    expect(s.synthese.portefeuilles.map((p) => [p.portefeuille, p.base, p.retenu])).toEqual([['dig', 1_000 * K, 1_050 * K], ['dat', 600 * K, 700 * K]])
    expect(s.atterrissage.total).toBe(10_400 * K)
  })

  it('campagne absente de l’exercice : objet_introuvable ; identifiant invalide : validation', async () => {
    const m = await monter()
    expect(await lireSyntheseCampagne(deps(m))({ campagne: 'EXE-2027-T2' })).toEqual({ ok: false, erreur: { code: 'objet_introuvable', id: 'EXE-2027-T2' } })
    expect(await lireSyntheseCampagne(deps(m))({ campagne: 'EXE-2027-T9' })).toMatchObject({ ok: false, erreur: { code: 'validation', chemin: 'campagne' } })
    expect(await lireSyntheseCampagne(deps(m, ['architecture']))({ campagne: 'EXE-2027-T1' })).toMatchObject({ ok: false })
  })
})

describe('lireSyntheseCampagne : ventilation CAPEX / OPEX de l\'annuelle (UX-E04-F21)', () => {
  const LIGNES = [{ libelle: null, nature: 'capex', montant: 15_000 * K }, { libelle: 'Fonctionnement', nature: 'opex', montant: 7_500 * K }]
  const annuelle = async (m: Monde) => ok(await lireSyntheseCampagne(deps(m))({ campagne: 'EXE-2027-A' })).bandeau.ventilation
  /** Une non retenue chiffrée (200 en capex) et une non chiffrée : seule la première est comptée. */
  const nonRetenues = (m: Monde) => m.poser(
    objets.initiative({ id: 'INI-040', portefeuille: 'dat', statut: 'en_instruction', statutBudget: 'non_retenue', sousEnveloppes: sous(200), demarrage: '2027-T2', dureeTrimestres: 2, titre: 'INI-040' }),
    objets.initiative({ id: 'INI-041', portefeuille: 'dat', statut: 'en_instruction', statutBudget: null, sousEnveloppes: [], titre: 'INI-041' }),
  )

  it('option activée, une seule nature dépasse : le total reste « dedans », l\'OPEX dépasse (frais et run retirés de l\'OPEX)', async () => {
    const m = await monter(['lecteur'], { ventilation: true, enveloppe: 22_500 * K, enveloppeLignes: LIGNES })
    await nonRetenues(m)
    expect(await annuelle(m)).toEqual({
      budget: { total: 10_000 * K, capex: 15_000 * K, opex: -5_000 * K },
      retenus: { total: 7_920 * K, capex: 7_920 * K, opex: 0 },
      reste: { etat: 'dedans', total: 2_080 * K, capex: { etat: 'dedans', montant: 7_080 * K }, opex: { etat: 'depasse', montant: 5_000 * K } },
      nonRetenues: { total: 200 * K, capex: 200 * K, opex: 0, nombre: 1, nonChiffrees: 1 },
    })
  })

  it('sans ligne, l\'enveloppe est tout CAPEX ; le run nouveau d\'une retenue est en OPEX', async () => {
    const m = await monter(['architecte'], { ventilation: true })
    await m.poser(retenue('INI-030', 'fin', 400, '2027-T1', 4, 'EXE-2027-S1', { run: { annuel: 800 * K, debut: 'demarrage', nature: 'licences' } }))
    const v = await annuelle(m)
    expect(v?.budget).toEqual({ total: 10_000 * K, capex: 22_500 * K, opex: -12_500 * K })
    expect(v?.retenus).toEqual({ total: 9_120 * K, capex: 8_320 * K, opex: 800 * K })
    expect(v?.reste.etat).toBe('dedans')
  })

  it('les retenus dépassent : « depasse » sur le total, montants positifs', async () => {
    const m = await monter(['architecte'], { ventilation: true, enveloppe: 16_000 * K, enveloppeLignes: undefined })
    const v = await annuelle(m)
    expect(v?.budget.total).toBe(3_500 * K)
    expect(v?.reste).toMatchObject({ etat: 'depasse', total: 4_420 * K })
    // Frais et run existant pèsent sur l'OPEX seul : le CAPEX tout seul reste dans le budget.
    expect(v?.reste.capex).toEqual({ etat: 'dedans', montant: 8_080 * K })
    expect(v?.reste.opex).toEqual({ etat: 'depasse', montant: 12_500 * K })
  })

  it('option désactivée : les quatre totaux, capex et opex nuls ; non chiffrées comptées', async () => {
    const m = await monter(['porteur'])
    await nonRetenues(m)
    expect(await annuelle(m)).toEqual({
      budget: { total: 10_000 * K, capex: null, opex: null }, retenus: { total: 7_920 * K, capex: null, opex: null },
      reste: { etat: 'dedans', total: 2_080 * K, capex: null, opex: null }, nonRetenues: { total: 200 * K, capex: null, opex: null, nombre: 1, nonChiffrees: 1 },
    })
  })

  it('enveloppe globale non saisie : budget et reste nuls', async () => {
    const m = await monter(['architecte'], { ventilation: true, enveloppe: null })
    const v = await annuelle(m)
    expect(v?.budget).toEqual({ total: null, capex: null, opex: null })
    expect(v?.reste).toEqual({ etat: null, total: null, capex: null, opex: null })
  })

  it('une campagne de période n\'a pas de ventilation (V5)', async () => {
    const m = await monter(['architecte'], { ventilation: true })
    expect(ok(await lireSyntheseCampagne(deps(m))({ campagne: 'EXE-2027-T1' })).bandeau.ventilation).toBeNull()
  })

  it('montants arrondis au millier : CAPEX + OPEX = total et Budget − Retenus = Reste', async () => {
    const m = await monter(['architecte'], { ventilation: true, enveloppe: 22_500 * K + 400, enveloppeLignes: undefined })
    await m.poser(retenue('INI-031', 'fin', 0, '2027-T1', 4, 'EXE-2027-S1', { sousEnveloppes: [{ libelle: null, montant: 1_234_567, nature: 'capex', source: 'interne' }, { libelle: null, montant: 765_433, nature: 'opex', source: 'interne' }] }))
    const v = await annuelle(m)
    for (const c of [v?.budget, v?.retenus, v?.nonRetenues]) {
      expect(c?.total).toBe((c?.capex ?? 0) + (c?.opex ?? 0))
      expect((c?.total ?? 0) % K).toBe(0)
    }
    const signe = (l: { etat: string; montant: number } | null | undefined): number => (l === null || l === undefined ? 0 : l.etat === 'dedans' ? l.montant : -l.montant)
    expect(signe(v?.reste.total === null ? null : { etat: v?.reste.etat ?? 'dedans', montant: v?.reste.total ?? 0 })).toBe((v?.budget.total ?? 0) - (v?.retenus.total ?? 0))
    expect(signe(v?.reste.capex)).toBe((v?.budget.capex ?? 0) - (v?.retenus.capex ?? 0))
    expect(signe(v?.reste.opex)).toBe((v?.budget.opex ?? 0) - (v?.retenus.opex ?? 0))
  })
})

describe('vues Roadmap (V13-10, V13-11)', () => {
  it('Budget : repère par trimestre (base du trimestre), nul hors exercice ; c\'est la référence de l\'infobulle (F18)', async () => {
    const m = await monter()
    const b = ok(await lireRoadmapBudget(deps(m))({ exercice: EXE }))
    // T1 : 1 000 + 600 + 600 ; T2 : 983,33 + 600 + 566,67 ; T3, T4 : 983,33 + 800 + 566,67
    expect(b.reperes).toEqual([2_200 * K, 2_150 * K, 2_350 * K, 2_350 * K, null, null, null, null])
    expect(b.trimestres.map((t) => t.infobulle.reference)).toEqual([2_200 * K, 2_150 * K, 2_350 * K, 2_350 * K, null, null, null, null])
  })

  it('Capacitaire : ETP arrondis au demi supérieur, dépassement sur l’arrondi, total = Σ des arrondis', async () => {
    const m = await monter(['architecte'], { transverses: [{ code: 'pmo', libelle: null, pourcentage: 5, capaciteEtp: 0.1, active: true }] })
    const c = ok(await lireRoadmapCapacitaire(deps(m, ['architecture', 'budget', 'capacite']))({ exercice: EXE }))
    for (const s of c.series) {
      for (const q of s.trimestres) {
        expect(q.arrondi).toBe(arrondirEtp(q.besoin))
        expect(q.depasse).toBe(s.capaciteEtp !== null && q.arrondi > s.capaciteEtp)
      }
    }
    c.total.trimestres.forEach((q, k) => expect(q.arrondi).toBe(c.series.reduce((t, s) => t + (s.trimestres[k]?.arrondi ?? 0), 0)))
    expect(c.total.trimestres.some((q) => q.arrondi > 0)).toBe(true)
    for (const p of c.transverses) {
      expect(p.chargeArrondie).toEqual(p.charge.map(arrondirEtp))
      expect(p.depasse).toEqual(p.chargeArrondie.map((x) => p.capaciteEtp !== null && x > p.capaciteEtp))
    }
    expect(c.transverses.find((p) => p.code === 'pmo')?.depasse.some(Boolean)).toBe(true)
  })
})
