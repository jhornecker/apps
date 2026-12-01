import { describe, expect, it } from 'vitest'
import type { IniId, LotIniId, ScnId } from '@cadre/domaine'
import {
  ajouterSquadScenario, comparerCapacite, definirChargeInitiative, definirChargeLot, lireCapacite, lireFiche, lireParametresCapacite, lirePortefeuilles, listerObjets, modifierObjet,
  ParametragePortefeuillesMemoire, retirerSquadScenario,
} from '../src/index.ts'
import { monde, objets } from './outils.ts'

const INI = 'INI-001' as IniId
const SCN = 'SCN-001' as ScnId
const ACTIVE = ['architecture', 'capacite'] as const
const PARAM = {
  parametresCaf: { devNominal: 3, devMax: 5 },
  portefeuilles: [{
    code: 'digital', libelle: 'Digital', enveloppeSquads: 2, accompagnementPct: 0,
    gabarits: [{ code: 'squad_digital', nominal: { lead: 1, dev: 3, qa: 1 }, coutAnnuel: 880000, coutExtensionPersonneAn: 100000 }],
  }],
  equipesTransverses: [{ code: 'archi', capaciteJTrimestre: 110, mode: 'pourcentage', valeurs: { simple: 10, moyenne: 15, complexe: 20 } }],
}

const mondeCapacite = (roles: Parameters<typeof monde>[0] = ['architecte'], id = 'a.durand') => {
  const m = monde(roles, id)
  const portefeuilles = new ParametragePortefeuillesMemoire(PARAM)
  return { m, deps: { ...m.deps, portefeuilles, extensions: ACTIVE } }
}
const ini = (extra: object = {}) => objets.initiative({ portefeuille: 'digital', porteur: 'a.durand', statut: 'en_instruction', ...extra })

describe('extension Capacité inactive : aucune trace', () => {
  it('chaque use case de l’extension répond extension_inactive, sans rien écrire', async () => {
    const m = monde()
    await m.poser(ini(), objets.scenario({ placements: [{ lot: INI, debut: '2027-T1', duree: 2 }] }))
    const portefeuilles = new ParametragePortefeuillesMemoire(PARAM)
    const deps = { ...m.deps, portefeuilles }
    const attendu = { ok: false, erreur: { code: 'extension_inactive', extension: 'capacite' } }
    expect(await lireParametresCapacite(deps)()).toEqual(attendu)
    expect(await lireCapacite(deps)({ scenario: SCN })).toEqual(attendu)
    expect(await comparerCapacite(deps)({ scenarios: [SCN, 'SCN-002'] })).toEqual(attendu)
    expect(await definirChargeInitiative(deps)({ id: INI, taille: 'L' })).toEqual(attendu)
    expect(await definirChargeLot(deps)({ lot: 'INI-001-L1' as LotIniId, taille: 'L' })).toEqual(attendu)
    expect(await ajouterSquadScenario(deps)({ id: SCN, squad: { code: 'D3', debut: '2027-07', fin: '2028-06' } })).toEqual(attendu)
    expect(await retirerSquadScenario(deps)({ id: SCN, code: 'D3' })).toEqual(attendu)
    const lu = await m.depot.lire(INI)
    expect(lu.ok && lu.valeur.type === 'initiative' && lu.valeur.taille).toBeNull()
  })
  it('lirePortefeuilles n’expose ni enveloppe, ni gabarit, ni accompagnement, même extension active', async () => {
    const { m, deps } = mondeCapacite(['lecteur'])
    const r = await lirePortefeuilles(deps)()
    expect(JSON.stringify(r)).not.toMatch(/squad|gabarit|enveloppe|accompagnement|caf/i)
    expect(m).toBeDefined()
  })
  it('modifier un champ de capacité par la fiche est refusé ; la fiche et la liste ne l’annoncent pas modifiable', async () => {
    const m = monde()
    await m.poser(ini())
    expect(await modifierObjet(m.deps)({ id: INI, champs: { taille: 'M' } })).toEqual({ ok: false, erreur: { code: 'extension_inactive', extension: 'capacite' } })
    const fiche = await lireFiche(m.deps)({ id: INI })
    expect(fiche.ok && fiche.valeur.modifiable).not.toContain('taille')
    expect(fiche.ok && fiche.valeur.modifiable).toContain('titre')
    const liste = await listerObjets(m.deps)({ type: 'initiative' })
    expect(JSON.stringify(liste)).not.toContain('chargeJh')
    // extension active : modifiable
    const actif = { ...m.deps, extensions: ACTIVE }
    const f2 = await lireFiche(actif)({ id: INI })
    expect(f2.ok && f2.valeur.modifiable).toEqual(expect.arrayContaining(['taille', 'chargeJh', 'confiance', 'accompagnementPct']))
    const r = await modifierObjet(actif)({ id: INI, champs: { taille: 'M', accompagnementPct: 30 } })
    expect(r.ok && r.valeur).toMatchObject({ taille: 'M', accompagnementPct: 30 })
  })
})

describe('saisie des tailles et charges (F02)', () => {
  it('renseigne l’initiative puis un lot ; un champ absent ne change pas, null l’efface', async () => {
    const { m, deps } = mondeCapacite()
    await m.poser(ini({ lots: [{ id: 'INI-001-L1', titre: 'Lot', statut: 'a_planifier' }], compteurLots: 1 }))
    const a = await definirChargeInitiative(deps)({ id: INI, taille: 'L', confiance: 'haute', accompagnementPct: 25 })
    expect(a.ok && a.valeur).toMatchObject({ taille: 'L', confiance: 'haute', accompagnementPct: 25, chargeJh: null })
    const b = await definirChargeInitiative(deps)({ id: INI, chargeJh: 500, taille: null })
    expect(b.ok && b.valeur).toMatchObject({ taille: null, chargeJh: 500, confiance: 'haute' })
    const c = await definirChargeLot(deps)({ lot: 'INI-001-L1' as LotIniId, taille: 'S', confiance: 'faible' })
    expect(c.ok && c.valeur.lots[0]).toMatchObject({ taille: 'S', confiance: 'faible', chargeJh: null })
  })
  it('rejette les formats invalides sans rien écrire ; aucune cohérence imposée (charge directe et taille ensemble)', async () => {
    const { m, deps } = mondeCapacite()
    await m.poser(ini())
    expect(await definirChargeInitiative(deps)({ id: INI, taille: 'XXL' as never })).toMatchObject({ ok: false, erreur: { code: 'validation' } })
    expect(await definirChargeInitiative(deps)({ id: INI, accompagnementPct: 130 })).toMatchObject({ ok: false, erreur: { code: 'validation' } })
    expect((await definirChargeInitiative(deps)({ id: INI, taille: 'M', chargeJh: 10 })).ok).toBe(true)
    expect(await definirChargeLot(deps)({ lot: 'INI-001-L9' as LotIniId, taille: 'S' })).toMatchObject({ ok: false, erreur: { code: 'objet_introuvable' } })
    expect(await definirChargeInitiative(deps)({ id: 'INI-999' as IniId, taille: 'S' })).toMatchObject({ ok: false, erreur: { code: 'objet_introuvable' } })
  })
  it('un porteur ne renseigne que ses initiatives, en état modifiable ; une initiative clôturée est refusée', async () => {
    const { m, deps } = mondeCapacite(['porteur'], 'p.martin')
    await m.poser(ini({ porteur: 'autre' }), objets.initiative({ id: 'INI-002', portefeuille: 'digital', porteur: 'p.martin', statut: 'cloturee' }))
    expect(await definirChargeInitiative(deps)({ id: INI, taille: 'S' })).toEqual({ ok: false, erreur: { code: 'non_autorise', usecase: 'definirChargeInitiative' } })
    expect(await definirChargeInitiative(deps)({ id: 'INI-002' as IniId, taille: 'S' })).toMatchObject({ ok: false })
  })
})

describe('squads d’un scénario (F02, RG-PF-02, RG-CAP-04)', () => {
  it('ajoute, remplace à code égal et retire ; un scénario élu ne se modifie pas', async () => {
    const { m, deps } = mondeCapacite()
    await m.poser(objets.scenario(), objets.scenario({ id: 'SCN-002', statut: 'elu' }))
    const a = await ajouterSquadScenario(deps)({ id: SCN, squad: { code: 'D3', debut: '2027-07', fin: '2028-06' } })
    expect(a.ok && a.valeur.squads).toEqual([{ code: 'D3', debut: '2027-07', fin: '2028-06', gabarit: null, pretePar: null, decision: null }])
    const b = await ajouterSquadScenario(deps)({ id: SCN, squad: { code: 'D3', debut: '2027-10', fin: '2028-09', pretePar: 'finance' } })
    expect(b.ok && b.valeur.squads).toHaveLength(1)
    expect(b.ok && b.valeur.squads[0]).toMatchObject({ debut: '2027-10', pretePar: 'finance' })
    expect(await ajouterSquadScenario(deps)({ id: SCN, squad: { code: 'D3', debut: '2027-13', fin: '2028-09' } })).toMatchObject({ ok: false, erreur: { code: 'validation' } })
    expect(await ajouterSquadScenario(deps)({ id: 'SCN-002' as ScnId, squad: { code: 'D4', debut: '2027-07', fin: '2028-06' } })).toMatchObject({ ok: false, erreur: { code: 'etat_incompatible' } })
    const c = await retirerSquadScenario(deps)({ id: SCN, code: 'D3' })
    expect(c.ok && c.valeur.squads).toEqual([])
    expect((await retirerSquadScenario(deps)({ id: SCN, code: 'absent' })).ok).toBe(true)
  })
})

describe('lireParametresCapacite (F01)', () => {
  it('rend les paramètres, les gabarits avec leur CAF et les équipes transverses', async () => {
    const { deps } = mondeCapacite(['lecteur'])
    const r = await lireParametresCapacite(deps)()
    expect(r.ok && r.valeur.parametres).toMatchObject({ devNominal: 3, devMax: 5, joursProductifsTrimestre: 55 })
    expect(r.ok && r.valeur.portefeuilles[0]).toMatchObject({ code: 'digital', enveloppeSquads: 2, gabarits: [{ code: 'squad_digital', effectifNominal: 5, effectifEtendu: 7, cafNominalJh: 220, cafEtendueJh: 308 }] })
    expect(r.ok && r.valeur.equipesTransverses[0]).toMatchObject({ code: 'archi', capaciteJTrimestre: 110 })
  })
})

describe('lireCapacite et comparerCapacite (F02, F03)', () => {
  const poser = async (m: ReturnType<typeof monde>) => {
    await m.poser(
      ini({ chargeJh: 12 * 44 * 2, confiance: 'haute' }),
      objets.initiative({ id: 'INI-002', portefeuille: 'digital', statut: 'en_instruction', taille: 'M', confiance: 'faible' }),
      objets.initiative({ id: 'INI-003', portefeuille: 'finance' }),
      objets.scenario({ placements: [{ lot: 'INI-001', debut: '2027-T1', duree: 2 }, { lot: 'INI-002', debut: '2027-T3', duree: 1 }] }),
      objets.scenario({ id: 'SCN-002', placements: [{ lot: 'INI-001', debut: '2027-T1', duree: 4 }] }),
    )
  }
  it('calcule le verdict d’un scénario, rien n’est écrit', async () => {
    const { m, deps } = mondeCapacite(['lecteur'])
    await poser(m)
    const r = await lireCapacite(deps)({ scenario: SCN })
    expect(r.ok && r.valeur.vue.verdict).toBe('etendu')
    expect(r.ok && r.valeur.vue.trimestres.slice(0, 2).map((t) => t.etat)).toEqual(['etendu', 'etendu'])
    expect(r.ok && r.valeur.annee).toBe(2027)
    expect(r.ok && r.valeur.lots.map((l) => [l.cle, l.chargeJh])).toEqual([['INI-001', 1056], ['INI-002', 150]])
    expect(r.ok && r.valeur.saisies.map((s) => s.id)).toEqual(['INI-001', 'INI-002'])
    expect(r.ok && r.valeur.hypothetique).toBe(false)
    // portefeuille non paramétré : alertes, jamais d'échec
  })
  it('bac à sable : les hypothèses recalculent sans rien écrire (taille, début, exclusion, squad)', async () => {
    const { m, deps } = mondeCapacite(['lecteur'])
    await poser(m)
    const avant = JSON.stringify(await m.depot.lister('initiative'))
    const base = await lireCapacite(deps)({ scenario: SCN })
    const decale = await lireCapacite(deps)({ scenario: SCN, hypotheses: { placements: [{ lot: 'INI-001', debut: '2027-T1', duree: 4 }] } })
    expect(decale.ok && decale.valeur.vue.verdict).toBe('nominal') // 6 dev par trimestre sur 10 de nominal
    expect(decale.ok && decale.valeur.hypothetique).toBe(true)
    const exclu = await lireCapacite(deps)({ scenario: SCN, hypotheses: { exclus: ['INI-001'] } })
    expect(exclu.ok && exclu.valeur.vue.trimestres.every((t) => t.etat === 'nominal')).toBe(true)
    const gros = await lireCapacite(deps)({ scenario: SCN, hypotheses: { tailles: [{ cle: 'INI-001', chargeJh: 25 * 44 * 2 }] } })
    expect(gros.ok && gros.valeur.vue.verdict).toBe('ne_rentre_pas')
    const squad = await lireCapacite(deps)({ scenario: SCN, hypotheses: { tailles: [{ cle: 'INI-001', chargeJh: 25 * 44 * 2 }], squads: [{ code: 'D3', debut: '2027-01', fin: '2027-12', gabarit: null, pretePar: null, decision: null }, { code: 'D4', debut: '2027-01', fin: '2027-12', gabarit: null, pretePar: null, decision: null }] } })
    expect(squad.ok && squad.valeur.vue.verdict).not.toBe('ne_rentre_pas')
    expect(base.ok && base.valeur.vue.verdict).toBe('etendu')
    expect(JSON.stringify(await m.depot.lister('initiative'))).toBe(avant)
    expect(await lireCapacite(deps)({ scenario: SCN, hypotheses: { tailles: [{ cle: 'INI-001', taille: 'XXL' as never }] } })).toMatchObject({ ok: false, erreur: { code: 'validation' } })
  })
  it('les squads d’un autre portefeuille empruntées se retranchent chez le prêteur (RG-PF-02), seulement si leur scénario est élu', async () => {
    const { m, deps } = mondeCapacite(['lecteur'])
    await poser(m)
    await m.poser(objets.scenario({ id: 'SCN-FIN', portefeuille: 'finance', statut: 'elu', squads: [{ code: 'F1', debut: '2027-01', fin: '2027-12', gabarit: null, pretePar: 'digital', decision: null }] }))
    const r = await lireCapacite(deps)({ scenario: SCN })
    expect(r.ok && r.valeur.vue.trimestres[0]?.squads).toBe(1)
    await m.poser(objets.scenario({ id: 'SCN-FIN', portefeuille: 'finance', statut: 'brouillon', squads: [{ code: 'F1', debut: '2027-01', fin: '2027-12', gabarit: null, pretePar: 'digital', decision: null }] }))
    const r2 = await lireCapacite(deps)({ scenario: SCN })
    expect(r2.ok && r2.valeur.vue.trimestres[0]?.squads).toBe(2)
  })
  it('compare 2 ou 3 scénarios côte à côte ; un seul ou quatre sont refusés', async () => {
    const { m, deps } = mondeCapacite(['lecteur'])
    await poser(m)
    const r = await comparerCapacite(deps)({ scenarios: [SCN, 'SCN-002'] })
    expect(r.ok && r.valeur.lignes.map((l) => [l.scenario, l.verdict])).toEqual([['SCN-001', 'etendu'], ['SCN-002', 'nominal']])
    expect(r.ok && r.valeur.lignes[0]?.coutTotal).toBeGreaterThan(0)
    expect(await comparerCapacite(deps)({ scenarios: [SCN] })).toMatchObject({ ok: false, erreur: { code: 'validation' } })
    expect(await comparerCapacite(deps)({ scenarios: [SCN, SCN, SCN, SCN] })).toMatchObject({ ok: false })
    expect(await comparerCapacite(deps)({ scenarios: [SCN, 'SCN-404'] })).toMatchObject({ ok: false, erreur: { code: 'objet_introuvable' } })
  })
  it('un scénario inconnu ou un ID mal formé est refusé proprement', async () => {
    const { deps } = mondeCapacite(['lecteur'])
    expect(await lireCapacite(deps)({ scenario: 'SCN-404' })).toMatchObject({ ok: false, erreur: { code: 'objet_introuvable' } })
    expect(await lireCapacite(deps)({ scenario: '../x' })).toMatchObject({ ok: false, erreur: { code: 'validation' } })
  })
})
