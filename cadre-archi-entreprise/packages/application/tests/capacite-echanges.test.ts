import { describe, expect, it } from 'vitest'
import type { IniId, ScnId } from '@cadre/domaine'
import {
  appliquerImportCapacite, EcrivainClasseurMemoire, exporterCapacite, LecteurClasseurMemoire, ParametragePortefeuillesMemoire, previsualiserImportCapacite,
} from '../src/index.ts'
import { monde, objets } from './outils.ts'

const ACTIVE = ['architecture', 'capacite'] as const
const PARAM = { portefeuilles: [{ code: 'digital', libelle: 'Digital', enveloppeSquads: 2, gabarits: [{ code: 'sq', nominal: { lead: 1, dev: 3, qa: 1 }, coutAnnuel: 880000 }] }] }
const T = ['id', 'titre', 'taille', 'charge_jh', 'confiance', 'accompagnement_pct']
const SQ = ['scenario', 'code', 'debut', 'fin', 'prete_par', 'decision']
const PL = ['scenario', 'lot', 'debut', 'duree']
const octets = (feuilles: { nom: string; lignes: (string | number | boolean | null)[][] }[]) => LecteurClasseurMemoire.octetsDe({ feuilles })

const base = async (roles: Parameters<typeof monde>[0] = ['architecte'], id = 'a.durand') => {
  const m = monde(roles, id)
  await m.poser(
    objets.initiative({ id: 'INI-001', portefeuille: 'digital', porteur: id, statut: 'en_instruction', titre: '=cmd|\' /C calc\'!A0', taille: 'M', confiance: 'faible', lots: [{ id: 'INI-001-L1', titre: 'Lot un', statut: 'a_planifier', taille: 'S' }], compteurLots: 1 }),
    objets.initiative({ id: 'INI-002', portefeuille: 'digital', porteur: 'autre', statut: 'en_instruction' }),
    objets.initiative({ id: 'INI-003', portefeuille: 'digital', porteur: id, statut: 'cloturee' }),
    objets.scenario({ placements: [{ lot: 'INI-001-L1', debut: '2027-T1', duree: 2 }], squads: [{ code: 'D3', debut: '2027-07', fin: '2028-06', gabarit: null, pretePar: null, decision: null }] }),
    objets.scenario({ id: 'SCN-002', statut: 'elu' }),
  )
  return { m, deps: { ...m.deps, portefeuilles: new ParametragePortefeuillesMemoire(PARAM), extensions: ACTIVE, ecrivain: new EcrivainClasseurMemoire() } }
}

describe('exporterCapacite (F05)', () => {
  it('produit tailles, caf, squads et placements ; aucune formule : un titre qui en ressemble est neutralisé ; rien n\'est écrit', async () => {
    const { m, deps } = await base(['lecteur'])
    const avant = JSON.stringify(await m.depot.lister('initiative'))
    const r = await exporterCapacite(deps)({ portefeuille: 'digital' })
    expect(r.ok && r.valeur.feuilles).toMatchObject({ tailles: 4, squads: 1, placements: 1 })
    expect(r.ok && r.valeur.nom).toBe('capacite-digital-2026-11-29.xlsx')
    const relu = new LecteurClasseurMemoire().lire(r.ok ? r.valeur.contenu : new Uint8Array())
    const feuilles = relu.ok ? Object.fromEntries(relu.valeur.feuilles.map((f) => [f.nom, f.lignes])) : {}
    expect(Object.keys(feuilles)).toEqual(['tailles', 'caf', 'squads', 'placements'])
    expect(feuilles['tailles']?.[0]).toEqual(['id', 'titre', 'taille', 'charge_jh', 'confiance', 'accompagnement_pct', 'charge_retenue_jh'])
    expect(feuilles['tailles']?.[1]?.[1]).toBe('\'=cmd|\' /C calc\'!A0')
    expect(feuilles['tailles']?.[2]).toEqual(['INI-001-L1', 'Lot un', 'S', null, null, null, 60])
    expect(feuilles['squads']?.[1]).toEqual(['SCN-001', 'D3', '2027-07', '2028-06', null, null])
    expect(feuilles['caf']?.length).toBeGreaterThan(8)
    expect(JSON.stringify(feuilles)).not.toMatch(/"=/)
    expect(JSON.stringify(await m.depot.lister('initiative'))).toBe(avant)
  })
  it('extension inactive, portefeuille invalide, écrivain absent : refusés proprement', async () => {
    const { deps } = await base()
    expect(await exporterCapacite({ ...deps, extensions: ['architecture'] })({ portefeuille: 'digital' })).toEqual({ ok: false, erreur: { code: 'extension_inactive', extension: 'capacite' } })
    expect(await exporterCapacite(deps)({ portefeuille: '../x' })).toMatchObject({ ok: false, erreur: { code: 'validation' } })
    expect(await exporterCapacite({ ...deps, ecrivain: undefined })({ portefeuille: 'digital' })).toMatchObject({ ok: false, erreur: { code: 'validation', detail: 'indisponible' } })
  })
})

describe('previsualiserImportCapacite : revue des écarts (F05)', () => {
  it('ne montre que les écarts, par champ, avec le référentiel actuel ; les lignes invalides sont rejetées et nommées ; rien n\'est écrit', async () => {
    const { m, deps } = await base()
    const avant = JSON.stringify([await m.depot.lister('initiative'), await m.depot.lister('scenario')])
    const fichier = octets([
      { nom: 'tailles', lignes: [T, ['INI-001', 'ignoré', 'L', null, 'faible', 30], ['INI-001-L1', null, 'S', '250', 'haute', null], ['INI-404', null, 'M', null, null, null], ['INI-001', null, 'M', null, null, null], ['INI-002', null, 'XXL', null, null, null], ['INI-003', null, 'S', null, null, null], ['INI-001-L1', null, 'S', null, null, null]] },
      { nom: 'squads', lignes: [SQ, ['SCN-001', 'D3', '2027-07', '2028-09', null, null], ['SCN-001', 'D4', '2027-13', '2028-09', null, null], ['SCN-002', 'D9', '2027-07', '2028-06', null, null], ['SCN-001', 'E1', '2027-01', '2027-12', 'finance', 'DEC-004']] },
      { nom: 'placements', lignes: [PL, ['SCN-001', 'INI-001-L1', '2027-T3', 2], ['SCN-001', 'INI-001-L2', '2027-T3', 1.5]] },
      { nom: 'caf', lignes: [['scenario'], ['SCN-001']] },
      { nom: 'autre', lignes: [['x']] },
    ])
    const r = await previsualiserImportCapacite(deps)({ nom: 'budget.xlsx', contenu: fichier })
    expect(r.ok && r.valeur.ecarts.map((e) => [e.feuille, e.cle, e.champ, e.avant, e.apres])).toEqual([
      ['tailles', 'INI-001', 'taille', 'M', 'L'],
      ['tailles', 'INI-001', 'accompagnement_pct', null, 30],
      ['tailles', 'INI-001-L1', 'charge_jh', null, 250],
      ['tailles', 'INI-001-L1', 'confiance', null, 'haute'],
      ['squads', 'SCN-001/D3', 'fin', '2028-06', '2028-09'],
      ['squads', 'SCN-001/E1', 'debut', null, '2027-01'],
      ['squads', 'SCN-001/E1', 'fin', null, '2027-12'],
      ['squads', 'SCN-001/E1', 'prete_par', null, 'finance'],
      ['squads', 'SCN-001/E1', 'decision', null, 'DEC-004'],
      ['placements', 'SCN-001/INI-001-L1', 'debut', '2027-T1', '2027-T3'],
    ])
    expect(r.ok && r.valeur.ecarts[0]?.id).toBe('tailles|INI-001|taille')
    expect(r.ok && r.valeur.erreurs.map((e) => `${e.feuille}:${String(e.ligne)}:${e.code}`)).toEqual([
      'tailles:4:objet_introuvable', 'tailles:5:en_double', 'tailles:6:valeur_invalide', 'tailles:7:non_modifiable', 'tailles:8:en_double', 'squads:3:valeur_invalide', 'squads:4:non_modifiable', 'placements:3:valeur_invalide',
    ])
    expect(r.ok && r.valeur.ignorees).toEqual(['caf', 'autre'])
    expect(JSON.stringify([await m.depot.lister('initiative'), await m.depot.lister('scenario')])).toBe(avant)
  })
  it('refuse un fichier vide, mal nommé, trop gros ou illisible ; porteur : refusé (architecte seul)', async () => {
    const { deps } = await base()
    expect(await previsualiserImportCapacite(deps)({ nom: 'x.csv', contenu: octets([]) })).toMatchObject({ ok: false, erreur: { code: 'import_refuse' } })
    expect(await previsualiserImportCapacite(deps)({ nom: 'x.xlsx', contenu: new Uint8Array() })).toMatchObject({ ok: false, erreur: { code: 'import_refuse' } })
    expect(await previsualiserImportCapacite({ ...deps, tailleMaxImport: 10 })({ nom: 'x.xlsx', contenu: octets([{ nom: 'tailles', lignes: [T] }]) })).toMatchObject({ ok: false, erreur: { code: 'import_refuse', raison: 'taille' } })
    expect(await previsualiserImportCapacite(deps)({ nom: 'x.xlsx', contenu: new Uint8Array([1, 2, 3]) })).toMatchObject({ ok: false, erreur: { code: 'import_refuse' } })
    expect(await previsualiserImportCapacite({ ...deps, extensions: ['architecture'] })({ nom: 'x.xlsx', contenu: octets([]) })).toMatchObject({ ok: false, erreur: { code: 'extension_inactive' } })
    const porteur = await base(['porteur'], 'p.martin')
    expect(await previsualiserImportCapacite(porteur.deps)({ nom: 'x.xlsx', contenu: octets([]) })).toEqual({ ok: false, erreur: { code: 'non_autorise', usecase: 'previsualiserImportCapacite' } })
  })
  it('plafonne le nombre de lignes lues par feuille', async () => {
    const { deps } = await base()
    const lignes = Array.from({ length: 5100 }, () => ['INI-404', null, 'S', null, null, null])
    const r = await previsualiserImportCapacite(deps)({ nom: 'x.xlsx', contenu: octets([{ nom: 'tailles', lignes: [T, ...lignes] }]) })
    expect(r.ok && r.valeur.feuilles['tailles']).toBe(5000)
    expect(r.ok && r.valeur.erreurs.some((e) => e.code === 'feuille_trop_longue')).toBe(true)
  })
})

describe('appliquerImportCapacite (F05)', () => {
  const fichier = octets([
    { nom: 'tailles', lignes: [T, ['INI-001', null, 'L', null, 'faible', 30], ['INI-001-L1', null, 'S', 250, 'haute', null]] },
    { nom: 'squads', lignes: [SQ, ['SCN-001', 'D3', '2027-07', '2028-09', null, null], ['SCN-001', 'E1', '2027-01', '2027-12', 'finance', 'DEC-004']] },
    { nom: 'placements', lignes: [PL, ['SCN-001', 'INI-001-L1', '2027-T3', 2]] },
  ])
  it('applique tous les écarts : tailles, squads, placements ; historique par objet ; jamais de suppression', async () => {
    const { m, deps } = await base()
    const r = await applierTous(deps)
    expect(r.ok && r.valeur).toMatchObject({ appliques: 10, ecartes: 0, objets: ['INI-001', 'SCN-001'] })
    const ini = await m.depot.lire('INI-001' as IniId)
    expect(ini.ok && ini.valeur.type === 'initiative' && ini.valeur).toMatchObject({ taille: 'L', accompagnementPct: 30, lots: [{ id: 'INI-001-L1', chargeJh: 250, confiance: 'haute' }] })
    const scn = await m.depot.lire('SCN-001' as ScnId)
    expect(scn.ok && scn.valeur.type === 'scenario' && scn.valeur.squads.map((q) => [q.code, q.fin, q.pretePar, q.decision])).toEqual([['D3', '2028-09', null, null], ['E1', '2027-12', 'finance', 'DEC-004']])
    expect(scn.ok && scn.valeur.type === 'scenario' && scn.valeur.placements).toEqual([{ lot: 'INI-001-L1', debut: '2027-T3', duree: 2 }])
    expect((await m.depot.lister('scenario')).length).toBe(2)
    // l'import est idempotent : rejoué, plus aucun écart
    const apercu = await previsualiserImportCapacite(deps)({ nom: 'b.xlsx', contenu: fichier })
    expect(apercu.ok && apercu.valeur.ecarts).toEqual([])
  })
  const applierTous = (deps: Awaited<ReturnType<typeof base>>['deps']) => appliquerImportCapacite(deps)({ nom: 'b.xlsx', contenu: fichier })
  it('n\'applique que les écarts retenus ; un écart inconnu ou périmé est ignoré', async () => {
    const { m, deps } = await base()
    const r = await appliquerImportCapacite(deps)({ nom: 'b.xlsx', contenu: fichier, retenus: ['tailles|INI-001|taille', 'tailles|INI-001-L1|charge_jh', 'squads|SCN-001/inconnu|fin', 'tailles|INI-999|taille'] })
    expect(r.ok && r.valeur).toMatchObject({ appliques: 2, objets: ['INI-001'] })
    const ini = await m.depot.lire('INI-001' as IniId)
    expect(ini.ok && ini.valeur.type === 'initiative' && ini.valeur).toMatchObject({ taille: 'L', accompagnementPct: null, lots: [{ chargeJh: 250, confiance: null }] })
    const scn = await m.depot.lire('SCN-001' as ScnId)
    expect(scn.ok && scn.valeur.type === 'scenario' && scn.valeur.squads).toHaveLength(1)
    expect(await appliquerImportCapacite(deps)({ nom: 'b.xlsx', contenu: fichier, retenus: [] })).toMatchObject({ ok: true, valeur: { appliques: 0, objets: [] } })
  })
  it('un scénario élu ou une initiative clôturée ne sont jamais modifiés ; l\'aperçu est revalidé à l\'application', async () => {
    const { m, deps } = await base()
    const f = octets([
      { nom: 'tailles', lignes: [T, ['INI-003', null, 'S', null, null, null], ['INI-002', null, 'S', null, null, null]] },
      { nom: 'squads', lignes: [SQ, ['SCN-002', 'D9', '2027-07', '2028-06', null, null]] },
    ])
    const r = await appliquerImportCapacite(deps)({ nom: 'x.xlsx', contenu: f })
    // INI-002 est modifiable (l'architecte) ; INI-003 clôturée et le scénario élu ne bougent jamais
    expect(r.ok && r.valeur).toMatchObject({ appliques: 1, objets: ['INI-002'] })
    const a = await m.depot.lire('INI-003' as IniId)
    expect(a.ok && a.valeur.type === 'initiative' && a.valeur.taille).toBeNull()
    const b = await m.depot.lire('SCN-002' as ScnId)
    expect(b.ok && b.valeur.type === 'scenario' && b.valeur.squads).toEqual([])
    expect(await appliquerImportCapacite({ ...deps, extensions: ['architecture'] })({ nom: 'x.xlsx', contenu: f })).toMatchObject({ ok: false, erreur: { code: 'extension_inactive' } })
  })
})
