import { describe, expect, it } from 'vitest'
import type { ScnId } from '@cadre/domaine'
import { lireVueCapacitaire, ParametragePortefeuillesMemoire } from '../src/index.ts'
import { monde, objets, type Monde } from './outils.ts'

const SCN = 'SCN-001' as ScnId
const TOUTES = ['architecture', 'capacite', 'budget'] as const
const PARAM = new ParametragePortefeuillesMemoire({
  portefeuilles: [
    { code: 'digital', libelle: 'Digital', enveloppeSquads: 4, gabarits: [{ code: 'sq', nominal: { dev: 4 }, coutAnnuel: 880000 }] },
    { code: 'finance', libelle: 'Finance', enveloppeSquads: 3, gabarits: [{ code: 'sq', nominal: { dev: 3 }, coutAnnuel: 600000 }] },
  ],
  budget: { seuilAllongerTrimestres: 1, seuilStafferTrimestres: 3 },
})
const avec = (m: Monde, extensions: readonly string[] = TOUTES) => ({ ...m.deps, portefeuilles: PARAM, extensions: extensions as never })
const ini = (id: string, charge: number, portefeuille = 'digital') =>
  objets.initiative({ id, titre: `Initiative ${id}`, portefeuille, origine: 'metier', statut: 'en_instruction', chargeJh: charge })

// 44 j par développeur et par trimestre : 352 j = 8 dev, 1276 j = 29 dev, 880 j = 20 dev, 528 j = 12 dev
const jeu = async (m: Monde) =>
  m.poser(
    ini('INI-001', 352), ini('INI-002', 1276), ini('INI-003', 1276), ini('INI-004', 880), ini('INI-005', 528), ini('INI-010', 352, 'finance'),
    objets.scenario({
      id: 'SCN-001',
      placements: [
        { lot: 'INI-001', debut: '2027-T1', duree: 1 }, { lot: 'INI-002', debut: '2027-T2', duree: 1 }, { lot: 'INI-003', debut: '2027-T3', duree: 1 },
        { lot: 'INI-004', debut: '2027-T4', duree: 1 }, { lot: 'INI-005', debut: '2028-T1', duree: 1 },
      ],
    }),
  )

describe('lireVueCapacitaire (UX-E03-F04)', () => {
  it('besoin par trimestre, enveloppe, verdict et pic de chaque portefeuille ; jamais d’agrégat entre portefeuilles', async () => {
    const m = monde(['lecteur']); await jeu(m)
    const r = await lireVueCapacitaire(avec(m))({ selection: [{ portefeuille: 'digital', choix: SCN }] as never })
    if (!r.ok) throw new Error('lecture attendue')
    const v = r.valeur
    expect(v.fenetre.trimestres).toHaveLength(8)
    const digital = v.portefeuilles.find((p) => p.portefeuille === 'digital')
    expect(digital?.enveloppe).toEqual({ squads: 4, developpeurs: 16, composition: [4, 4, 4, 4] })
    expect(digital?.trimestres.slice(0, 5).map((t) => t.besoin)).toEqual([8, 29, 29, 20, 12])
    expect(digital?.trimestresAuDessus).toBe(3)
    expect(digital?.verdict).toBe('staffer_ou_supprimer')
    expect(digital?.pic).toBe(13)
    expect(digital?.coutSquads).toBe(3_520_000)
    expect(v.exercice).toBe(2027)
    expect(v.seuils).toEqual({ seuilAllongerTrimestres: 1, seuilStafferTrimestres: 3 })
    // Finance : portefeuille distinct, jamais compensé par la marge d'un autre
    const finance = v.portefeuilles.find((p) => p.portefeuille === 'finance')
    expect(finance?.enveloppe.developpeurs).toBe(9)
    expect(v.bandeau.portefeuilles.map((p) => p.portefeuille)).toEqual(['digital', 'finance'])
    expect(v.bandeau.squads).toBe(7)
  })
  it('extension Capacité inactive : extension_inactive, rien n’est écrit', async () => {
    const m = monde(['lecteur']); await jeu(m)
    const avant = JSON.stringify(await m.depot.lire(SCN))
    expect(await lireVueCapacitaire(avec(m, ['architecture']))({})).toEqual({ ok: false, erreur: { code: 'extension_inactive', extension: 'capacite' } })
    expect(await lireVueCapacitaire(avec(m, ['architecture', 'budget']))({})).toEqual({ ok: false, erreur: { code: 'extension_inactive', extension: 'capacite' } })
    expect(JSON.stringify(await m.depot.lire(SCN))).toBe(avant)
  })
  it('extension Budget inactive : extension_inactive budget', async () => {
    const m = monde(['lecteur']); await jeu(m)
    expect(await lireVueCapacitaire(avec(m, ['architecture', 'capacite']))({})).toEqual({ ok: false, erreur: { code: 'extension_inactive', extension: 'budget' } })
  })
  it('entrée invalide', async () => {
    const m = monde(['lecteur']); await jeu(m)
    expect(await lireVueCapacitaire(avec(m))({ annee: 12 })).toMatchObject({ ok: false, erreur: { code: 'validation' } })
  })
})
