import { describe, expect, it } from 'vitest'
import type { IniId, ScnId } from '@cadre/domaine'
import { definirSurchargeTransverse, lireTransverse, ParametragePortefeuillesMemoire, retirerSurchargeTransverse } from '../src/index.ts'
import { monde, objets } from './outils.ts'

const SCN = 'SCN-001' as ScnId
const ACTIVE = ['architecture', 'capacite'] as const
const PARAM = {
  portefeuilles: [{ code: 'digital', libelle: 'Digital', enveloppeSquads: 2, gabarits: [{ code: 'sq', nominal: { lead: 1, dev: 3, qa: 1 } }] }],
  equipesTransverses: [
    { code: 'archi', libelle: 'Architecture', capaciteJTrimestre: 110, mode: 'pourcentage', valeurs: { simple: 10, moyenne: 15, complexe: 20 } },
    { code: 'secu', capaciteJTrimestre: 55, mode: 'forfait', avantProjet: { simple: 3, moyenne: 8, complexe: 15 }, construction: { simple: 2, moyenne: 5, complexe: 10 } },
  ],
}
const ini = (id: string, extra: object = {}) => objets.initiative({ id, portefeuille: 'digital', statut: 'en_instruction', porteur: 'a.durand', ...extra })

const base = async (roles: Parameters<typeof monde>[0] = ['architecte']) => {
  const m = monde(roles)
  await m.poser(
    ini('INI-001', { complexite: 'complexe', chargeJh: 2000, portes: { a: { franchieLe: '2026-10-15' }, b: { prevue: '2027-02-10' } } }),
    ini('INI-002', { complexite: null, complexiteProposee: 'complexe', chargeJh: 1000 }),
    ini('INI-003', { complexite: 'simple', chargeJh: 500 }),
    objets.scenario({ placements: [{ lot: 'INI-001', debut: '2027-T1', duree: 4 }, { lot: 'INI-002', debut: '2027-T1', duree: 2 }, { lot: 'INI-003', debut: '2027-T2', duree: 1 }] }),
  )
  return { m, deps: { ...m.deps, portefeuilles: new ParametragePortefeuillesMemoire(PARAM), extensions: ACTIVE } }
}

describe('lireTransverse (F06)', () => {
  it('calcule le besoin des équipes par trimestre, avec occupation, couleurs et insights nommant trimestre et initiatives', async () => {
    const { deps } = await base(['lecteur'])
    const r = await lireTransverse(deps)({ scenario: SCN })
    expect(r.ok && r.valeur.annee).toBe(2027)
    const archi = r.ok ? r.valeur.equipes.find((e) => e.code === 'archi') : undefined
    // INI-001 : 2000 jh × 20 % sur 4 trimestres = 100 j ; INI-003 : 500 jh × 10 % sur 1 trimestre (T2) = 50 j
    expect(archi?.trimestres.map((t) => t.besoin)).toEqual([100, 150, 100, 100, 0, 0, 0, 0])
    expect(archi?.trimestres[0]).toMatchObject({ niveau: 'orange', contributions: [{ initiative: 'INI-001', jours: 100, demarre: true }] })
    expect(archi?.trimestres[1]?.niveau).toBe('rouge')
    const secu = r.ok ? r.valeur.equipes.find((e) => e.code === 'secu') : undefined
    // avant-projet complexe : 15 j du T4 2026 (porte A) au T1 2027 (porte B) : 7,5 j en T1 ; construction 10 j sur 4 trimestres = 2,5 j
    expect(secu?.trimestres[0]?.besoin).toBe(10)
    expect(r.ok && r.valeur.insights.find((i) => i.equipe === 'archi' && i.trimestre === '2027-T2')).toMatchObject({ niveau: 'rouge', pourcentage: 136, initiatives: ['INI-001', 'INI-003'], demarrent: 1 })
    expect(r.ok && r.valeur.titres['INI-001']).toBeDefined()
  })
  it('une complexité proposée mais non validée n\'est pas prise en compte (RG-TRV-04) : alerte', async () => {
    const { deps } = await base(['lecteur'])
    const r = await lireTransverse(deps)({ scenario: SCN })
    expect(r.ok && r.valeur.alertes).toContainEqual({ code: 'complexite_non_validee', initiative: 'INI-002', equipe: null })
    const archi = r.ok ? r.valeur.equipes.find((e) => e.code === 'archi') : undefined
    expect(archi?.trimestres.flatMap((t) => t.contributions.map((c) => c.initiative))).not.toContain('INI-002')
  })
  it('extension inactive, scénario inconnu, entrée invalide', async () => {
    const { deps } = await base()
    expect(await lireTransverse({ ...deps, extensions: ['architecture'] })({ scenario: SCN })).toEqual({ ok: false, erreur: { code: 'extension_inactive', extension: 'capacite' } })
    expect(await lireTransverse(deps)({ scenario: 'SCN-404' })).toMatchObject({ ok: false, erreur: { code: 'objet_introuvable' } })
    expect(await lireTransverse(deps)({ scenario: '../x' })).toMatchObject({ ok: false, erreur: { code: 'validation' } })
  })
  it('sans équipe paramétrée : une vue vide, jamais un échec', async () => {
    const m = monde()
    await m.poser(objets.scenario())
    const r = await lireTransverse({ ...m.deps, extensions: ACTIVE })({ scenario: SCN })
    expect(r.ok && r.valeur.equipes).toEqual([])
  })
})

describe('surcharge par initiative (F06, RG-TRV-04)', () => {
  it('une surcharge remplace la valeur de la complexité et se retire ; sans justification, une alerte et jamais un refus', async () => {
    const { deps } = await base()
    const s = await definirSurchargeTransverse(deps)({ id: 'INI-001' as IniId, equipe: 'archi', pourcentage: 40, justification: 'Refonte du socle' })
    expect(s.ok && s.valeur.chargeTransverse).toEqual([{ equipe: 'archi', pourcentage: 40, jours: null, justification: 'Refonte du socle' }])
    const lue = await lireTransverse({ ...deps })({ scenario: SCN })
    expect(lue.ok && lue.valeur.equipes.find((e) => e.code === 'archi')?.trimestres[0]?.besoin).toBe(200)
    expect(lue.ok && lue.valeur.surcharges).toEqual([{ initiative: 'INI-001', equipe: 'archi', pourcentage: 40, jours: null, justification: 'Refonte du socle' }])
    const sans = await definirSurchargeTransverse(deps)({ id: 'INI-001' as IniId, equipe: 'archi', pourcentage: 40 })
    expect(sans.ok).toBe(true)
    const alerte = await lireTransverse(deps)({ scenario: SCN })
    expect(alerte.ok && alerte.valeur.alertes).toContainEqual({ code: 'surcharge_sans_justification', initiative: 'INI-001', equipe: 'archi' })
    const retiree = await retirerSurchargeTransverse(deps)({ id: 'INI-001', equipe: 'archi' })
    expect(retiree.ok && retiree.valeur.chargeTransverse).toEqual([])
    expect((await retirerSurchargeTransverse(deps)({ id: 'INI-001', equipe: 'archi' })).ok).toBe(true)
  })
  it('valide le format, respecte le rôle et l\'extension', async () => {
    const { deps } = await base()
    expect(await definirSurchargeTransverse(deps)({ id: 'INI-001' as IniId, equipe: 'Archi!', pourcentage: 10 })).toMatchObject({ ok: false, erreur: { code: 'validation' } })
    expect(await definirSurchargeTransverse(deps)({ id: 'INI-001' as IniId, equipe: 'archi', pourcentage: -1 })).toMatchObject({ ok: false, erreur: { code: 'validation' } })
    expect(await definirSurchargeTransverse({ ...deps, extensions: ['architecture'] })({ id: 'INI-001' as IniId, equipe: 'archi', pourcentage: 10 })).toMatchObject({ ok: false, erreur: { code: 'extension_inactive' } })
    const lecteur = await base(['lecteur'])
    expect(await definirSurchargeTransverse(lecteur.deps)({ id: 'INI-001' as IniId, equipe: 'archi', pourcentage: 10 })).toEqual({ ok: false, erreur: { code: 'non_autorise', usecase: 'definirSurchargeTransverse' } })
  })
})
