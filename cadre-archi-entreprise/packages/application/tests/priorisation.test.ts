import type { IniId, ObjetId } from '@cadre/domaine'
import { ParametragePortefeuilles } from '@cadre/domaine'
import { describe, expect, it } from 'vitest'
import { definirPriorite, flash, noterWsjf, type LecteurParametragePortefeuilles } from '../src/index.ts'
import { monde, objets, type Monde } from './outils.ts'

const I = (n: number): IniId => `INI-${String(n).padStart(3, '0')}` as IniId
const parametrage = (brut: object): LecteurParametragePortefeuilles => ({ lire: async () => ({ parametrage: ParametragePortefeuilles.parse(brut), erreur: null, source: 'fichier' }) })
const ini = (n: number, extra: object = {}) => objets.initiative({ id: I(n), titre: `Initiative ${String(n)}`, portefeuille: 'digital', statut: 'en_instruction', ...extra })
const lire = async (m: Monde, id: string) => {
  const r = await m.depot.lire(id as ObjetId)
  if (!r.ok) throw new Error(`absent : ${id}`)
  return r.valeur as unknown as { priorite: string; statut: string }
}
/** Digital : INI-001 à INI-003 en P1, INI-004 en P2 ; finance : INI-009 en P1. */
const monter = async (m: Monde) =>
  m.poser(ini(1, { priorite: 'p1' }), ini(2, { priorite: 'p1' }), ini(3, { priorite: 'p1' }), ini(4, { priorite: 'p2' }), ini(9, { priorite: 'p1', portefeuille: 'finance' }))

describe('definirPriorite et noterWsjf (F01)', () => {
  it('la priorité se change librement dans les deux sens : une P1 se rétrograde sans décision (RG-RPR-03)', async () => {
    const m = monde(); await monter(m)
    expect(await definirPriorite(m.deps)({ id: I(1), priorite: 'p2' })).toMatchObject({ ok: true, valeur: { priorite: 'p2' } })
    expect((await lire(m, I(1))).priorite).toBe('p2')
    expect(await definirPriorite(m.deps)({ id: I(4), priorite: 'p1' })).toMatchObject({ ok: true, valeur: { priorite: 'p1' } })
    expect((await definirPriorite(m.deps)({ id: I(3), priorite: 'p3' })).ok).toBe(true)
  })
  it('valeur inconnue, initiative finale, porteur d\'une autre initiative : refus', async () => {
    const m = monde(); await m.poser(ini(1), ini(2, { statut: 'cloturee' }))
    expect(await definirPriorite(m.deps)({ id: I(1), priorite: 'p0' as never })).toMatchObject({ ok: false, erreur: { detail: 'valeur_invalide' } })
    expect(await definirPriorite(m.deps)({ id: I(2), priorite: 'p2' })).toMatchObject({ ok: false, erreur: { code: 'etat_incompatible' } })
    const autre = monde(['porteur']); await autre.poser(ini(1, { porteur: 'x.autre', creePar: 'x.autre' }))
    expect(await definirPriorite(autre.deps)({ id: I(1), priorite: 'p2' })).toMatchObject({ ok: false, erreur: { code: 'non_autorise' } })
  })
  it('notes du WSJF : échelles validées (1 à 5, taille 1, 2, 3, 5, 8), effacement par null', async () => {
    const m = monde(); await m.poser(ini(1))
    expect(await noterWsjf(m.deps)({ id: I(1), wsjf: { valeurMetier: 5, urgence: 3, reductionRisque: 2, taille: 3 } })).toMatchObject({ ok: true, valeur: { wsjf: { valeurMetier: 5, taille: 3 } } })
    expect(await noterWsjf(m.deps)({ id: I(1), wsjf: { valeurMetier: 8 } as never })).toMatchObject({ ok: false, erreur: { detail: 'valeur_invalide' } })
    expect(await noterWsjf(m.deps)({ id: I(1), wsjf: { taille: 4 } as never })).toMatchObject({ ok: false, erreur: { detail: 'valeur_invalide' } })
    expect(await noterWsjf(m.deps)({ id: I(1), wsjf: null })).toMatchObject({ ok: true, valeur: { wsjf: null } })
  })
})

describe('Flash : alerte de plafond de P1 (RG-RPR-06, A4)', () => {
  it('avec l\'extension Budget : alerte permanente, jamais un refus', async () => {
    const m = monde(); await monter(m)
    const r = await flash({ ...m.deps, extensions: ['budget'], portefeuilles: parametrage({ plafondP1: 2 }) })()
    expect(r.ok && r.valeur.plafondsP1).toEqual([{ portefeuille: 'digital', plafond: 2, nombre: 3, depasse: true, excedent: 1 }])
    const sous = await flash({ ...m.deps, extensions: ['budget'] })()
    expect(sous.ok && sous.valeur.plafondsP1).toEqual([])
  })
  it('sans l\'extension Budget : aucune alerte P1, même au-delà du plafond', async () => {
    const m = monde(); await monter(m)
    const r = await flash({ ...m.deps, portefeuilles: parametrage({ plafondP1: 2 }) })()
    expect(r.ok && r.valeur.plafondsP1).toEqual([])
  })
})
