import { describe, expect, it } from 'vitest'
import type { ExerciceId, IniId, ObjetId, Result } from '@cadre/domaine'
import {
  arbitrerInitiatives, definirDemarrage, listerVersions, lireBandeauCampagne, ParametragePortefeuillesMemoire, prendreSnapshot,
} from '../src/index.ts'
import { monde, objets, type Monde } from './outils.ts'

// Cadre commun (F08) et grille d'arbitrage (F05) : requêtes et commande, adaptateurs en mémoire.
const EXE = 'EXE-2027' as ExerciceId
const PTF = new ParametragePortefeuillesMemoire({ portefeuilles: ['digital', 'data'].map((code) => ({ code, libelle: code })) })
const deps = (m: Monde, extensions: readonly ('architecture' | 'budget' | 'capacite')[] = ['architecture', 'budget']) => ({ ...m.deps, extensions, portefeuilles: PTF })
const sous = (montant: number, source: 'interne' | 'externe' = 'interne') => [{ libelle: null, montant, nature: 'capex' as const, source }]
const ini = (id: string, surcharge: object = {}) =>
  objets.initiative({ id, portefeuille: 'digital', statut: 'en_instruction', statutBudget: 'qualifiee', sousEnveloppes: sous(400_000), demarrage: '2027-T1', dureeTrimestres: 2, titre: `Initiative ${id}`, ...surcharge })
const ok = <T>(r: Result<T, unknown>): T => {
  if (!r.ok) throw new Error(`échec inattendu : ${JSON.stringify(r.erreur)}`)
  return r.valeur
}
const jeu = async (roles: Parameters<typeof monde>[0] = ['architecte'], id = 'a.durand') => {
  const m = monde(roles, id)
  await m.poser(
    objets.exercice({ portefeuilles: [{ portefeuille: 'digital', enveloppe: 900_000, tj: null, capaciteEtp: 3 }, { portefeuille: 'data', enveloppe: null, tj: null, capaciteEtp: 2 }] }),
    ini('INI-001', { priorite: 'p1' }),
    ini('INI-002', { priorite: 'p2', statutBudget: 'entrant_roadmap', demarrage: null, dateSouhaitee: '2027-T2', dureeTrimestres: 1, sousEnveloppes: sous(300_000) }),
    ini('INI-003', { portefeuille: 'data', statutBudget: 'engagee', demarrage: '2026-T4', dureeTrimestres: 2, sousEnveloppes: sous(200_000), priorite: 'p1' }),
    ini('INI-004', { statutBudget: 'non_retenue', demarrage: null, dateSouhaitee: '2027-T3' }),
  )
  return m
}
const initiative = async (m: Monde, id: string) => {
  const r = await m.depot.lire(id as ObjetId)
  if (!r.ok || r.valeur.type !== 'initiative') throw new Error(id)
  return r.valeur
}

describe('lireBandeauCampagne', () => {
  it('synthèse arrondie : disponible, ferme, avec à placer, réserve, lignes par enveloppe', async () => {
    const m = await jeu()
    const b = ok(await lireBandeauCampagne(deps(m))({ exercice: EXE }))
    expect(b.statut).toBe('ouvert')
    expect(b.synthese).toMatchObject({ exercice: EXE, enveloppe: 7_200_000, reliquats: 100_000, disponible: 3_000_000, sommeEnveloppes: 900_000, reserve: 2_100_000 })
    expect(b.synthese.ferme).toBe(Math.round(b.synthese.ferme))
    expect(b.synthese.avecAPlacer).toBeGreaterThan(b.synthese.ferme)
    expect(b.synthese.provisoire).toBe(b.synthese.avecAPlacer - b.synthese.ferme)
    expect(b.synthese.portefeuilles.map((l) => l.portefeuille)).toEqual(expect.arrayContaining(['digital', 'data']))
  })

  it('compteur de modifications depuis le dernier snapshot, nom du snapshot, droit de le prendre', async () => {
    const m = await jeu()
    expect(ok(await lireBandeauCampagne(deps(m))({ exercice: EXE })).edition).toMatchObject({ dernierSnapshot: null, peutPrendre: true })
    ok(await prendreSnapshot(deps(m))({ exercice: EXE, nom: 'Avant le comité' }))
    m.horloge.avancer(60)
    ok(await definirDemarrage(deps(m))({ id: 'INI-001' as IniId, demarrage: '2027-T2' }))
    const e = ok(await lireBandeauCampagne(deps(m))({ exercice: EXE })).edition
    expect(e.modifications).toBe(1)
    expect(e.dernierSnapshot?.nom).toBe('Avant le comité')
    const lecteur = await jeu(['lecteur'], 'l.martin')
    expect(ok(await lireBandeauCampagne(deps(lecteur))({ exercice: EXE })).edition.peutPrendre).toBe(false)
  })

  it('exercice clos : statut clos, pas de snapshot', async () => {
    const m = await jeu()
    await m.poser(objets.exercice({ statut: 'clos' }))
    const b = ok(await lireBandeauCampagne(deps(m))({ exercice: EXE }))
    expect(b.statut).toBe('clos')
    expect(b.edition.peutPrendre).toBe(false)
  })

  it('capacité : ETP servis seulement avec l\'extension Capacité active', async () => {
    const m = await jeu()
    expect(ok(await lireBandeauCampagne(deps(m))({ exercice: EXE })).synthese.capacite).toBeNull()
    const avec = ok(await lireBandeauCampagne(deps(m, ['budget', 'capacite']))({ exercice: EXE })).synthese
    expect(avec.capacite).toHaveLength(4)
    expect(avec.capacite?.[0]?.capaciteEtp).toBe(5)
    expect(avec.portefeuilles.find((l) => l.portefeuille === 'digital')?.capacite).toHaveLength(4)
  })

  it('refus : extension inactive, exercice inconnu, identifiant invalide', async () => {
    const m = await jeu()
    expect(await lireBandeauCampagne(deps(m, ['architecture']))({ exercice: EXE })).toEqual({ ok: false, erreur: { code: 'extension_inactive', extension: 'budget' } })
    expect(await lireBandeauCampagne(deps(m))({ exercice: 'EXE-2030' })).toEqual({ ok: false, erreur: { code: 'objet_introuvable', id: 'EXE-2030' } })
    expect(await lireBandeauCampagne(deps(m))({ exercice: 'x' })).toMatchObject({ ok: false, erreur: { code: 'validation' } })
  })
})

describe('arbitrerInitiatives', () => {
  const id = (...l: string[]) => l as IniId[]

  it('applique une priorité à la sélection, une écriture et une note par initiative', async () => {
    const m = await jeu()
    const r = ok(await arbitrerInitiatives(deps(m))({ exercice: EXE, initiatives: id('INI-001', 'INI-002'), priorite: 'p2' }))
    expect(r).toEqual({ appliquees: ['INI-001', 'INI-002'], refusees: [] })
    expect((await initiative(m, 'INI-001')).priorite).toBe('p2')
    const versions = ok(await listerVersions(deps(m))({ id: 'INI-001' as never }))
    expect(JSON.stringify(versions)).toContain('arbitrerInitiatives')
  })

  it('démarre en un trimestre, ou remet à placer (la durée de référence ne bouge pas)', async () => {
    const m = await jeu()
    ok(await arbitrerInitiatives(deps(m))({ exercice: EXE, initiatives: id('INI-002'), demarrage: '2027-T3' }))
    expect((await initiative(m, 'INI-002')).demarrage).toBe('2027-T3')
    ok(await arbitrerInitiatives(deps(m))({ exercice: EXE, initiatives: id('INI-001'), demarrage: null }))
    const i = await initiative(m, 'INI-001')
    expect(i.demarrage).toBeNull()
    expect(i.dureeTrimestres).toBe(2)
  })

  it('exercice clos : etat_incompatible, aucune écriture', async () => {
    const m = await jeu()
    await m.poser(objets.exercice({ statut: 'clos' }))
    const avant = (await m.depot.versions('INI-001' as ObjetId)).length
    expect(await arbitrerInitiatives(deps(m))({ exercice: EXE, initiatives: id('INI-001'), priorite: 'p3' })).toMatchObject({ ok: false, erreur: { code: 'etat_incompatible' } })
    expect((await m.depot.versions('INI-001' as ObjetId)).length).toBe(avant)
    expect((await initiative(m, 'INI-001')).priorite).toBe('p1')
  })

  it('une initiative déjà à la valeur demandée est comptée sans écriture', async () => {
    const m = await jeu()
    const avant = (await m.depot.versions('INI-001' as ObjetId)).length
    const r = ok(await arbitrerInitiatives(deps(m))({ exercice: EXE, initiatives: id('INI-001'), priorite: 'p1', demarrage: '2027-T1' }))
    expect(r.appliquees).toEqual(['INI-001'])
    expect((await m.depot.versions('INI-001' as ObjetId)).length).toBe(avant)
  })

  it('refuse sans arrêter les autres : reliquat, non retenue, hors campagne, introuvable, P1 classée', async () => {
    const m = await jeu()
    await m.poser(ini('INI-006', { priorite: 'p1', rang: 1 }), objets.initiative({ id: 'INI-007', statut: 'en_instruction' }))
    const r = ok(await arbitrerInitiatives(deps(m))({ exercice: EXE, initiatives: id('INI-003', 'INI-004', 'INI-007', 'INI-099', 'INI-006', 'INI-001'), priorite: 'p3' }))
    expect(r.appliquees).toEqual(['INI-001'])
    expect(r.refusees).toEqual([
      { initiative: 'INI-003', code: 'etat_incompatible' }, { initiative: 'INI-004', code: 'etat_incompatible' }, { initiative: 'INI-007', code: 'etat_incompatible' },
      { initiative: 'INI-099', code: 'objet_introuvable' }, { initiative: 'INI-006', code: 'validation', champ: 'priorite' },
    ])
    expect((await initiative(m, 'INI-001')).priorite).toBe('p3')
    expect((await initiative(m, 'INI-006')).priorite).toBe('p1')
  })

  it('un porteur n\'arbitre que ses initiatives : refus dans `refusees`, journalisé', async () => {
    const m = await jeu(['porteur'], 'p.dupont')
    await m.poser(ini('INI-001', { priorite: 'p1', porteur: 'p.dupont' }))
    const r = ok(await arbitrerInitiatives(deps(m))({ exercice: EXE, initiatives: id('INI-001', 'INI-002'), priorite: 'p3' }))
    expect(r).toEqual({ appliquees: ['INI-001'], refusees: [{ initiative: 'INI-002', code: 'non_autorise' }] })
    expect(m.journal.refus).toBeDefined()
    expect((await initiative(m, 'INI-002')).priorite).toBe('p2')
  })

  it('synchronise les placements d\'une initiative sans lot quand sa taille change', async () => {
    const m = await jeu()
    ok(await arbitrerInitiatives(deps(m))({ exercice: EXE, initiatives: id('INI-001'), demarrage: '2027-T2' }))
    expect((await initiative(m, 'INI-001')).demarrage).toBe('2027-T2')
  })

  it('refuse une entrée vide, en double, trop longue, sans priorité ni démarrage ; un exercice clos ou inconnu ; l\'extension inactive', async () => {
    const m = await jeu()
    const lancer = (e: object) => arbitrerInitiatives(deps(m))({ exercice: EXE, ...e } as never)
    expect(await lancer({ initiatives: [], priorite: 'p1' })).toMatchObject({ ok: false, erreur: { code: 'validation' } })
    expect(await lancer({ initiatives: id('INI-001', 'INI-001'), priorite: 'p1' })).toMatchObject({ ok: false, erreur: { code: 'validation', chemin: 'initiatives' } })
    expect(await lancer({ initiatives: Array.from({ length: 201 }, (_, k) => `INI-${String(k + 1).padStart(3, '0')}`), priorite: 'p1' })).toMatchObject({ ok: false, erreur: { code: 'validation' } })
    expect(await lancer({ initiatives: id('INI-001') })).toMatchObject({ ok: false, erreur: { code: 'validation' } })
    expect(await arbitrerInitiatives(deps(m))({ exercice: 'EXE-2030' as ExerciceId, initiatives: id('INI-001'), priorite: 'p1' })).toEqual({ ok: false, erreur: { code: 'objet_introuvable', id: 'EXE-2030' } })
    expect(await arbitrerInitiatives(deps(m, ['architecture']))({ exercice: EXE, initiatives: id('INI-001'), priorite: 'p1' })).toEqual({ ok: false, erreur: { code: 'extension_inactive', extension: 'budget' } })
    await m.poser(objets.exercice({ statut: 'clos' }))
    expect(await lancer({ initiatives: id('INI-001'), priorite: 'p1' })).toMatchObject({ ok: false, erreur: { code: 'etat_incompatible' } })
  })
})
