import { describe, expect, it } from 'vitest'
import type { IniId, Result } from '@cadre/domaine'
import { lireAtterrissageInitiative, lireMontantsInitiative, lireHistoriqueObjet, modulerTrimestres, ParametragePortefeuillesMemoire, releverConsomme, lireSuiviConsomme } from '../src/index.ts'
import { monde, objets, type Monde } from './outils.ts'

// Consommé réel et modulation (UX-E36, étape C2) : commandes `releverConsomme` et `modulerTrimestres`, lecture de l'atterrissage. Montants fictifs.
const I = 'INI-009' as IniId
const PTF = new ParametragePortefeuillesMemoire({ portefeuilles: [{ code: 'finance', libelle: 'Finance' }] })
const deps = (m: Monde, extensions: readonly ('architecture' | 'budget')[] = ['architecture', 'budget']) => ({ ...m.deps, extensions, portefeuilles: PTF })
const ok = <T>(r: Result<T, unknown>): T => {
  if (!r.ok) throw new Error(`échec inattendu : ${JSON.stringify(r.erreur)}`)
  return r.valeur
}
const ini = (surcharge: object = {}) =>
  objets.initiative({
    id: I, portefeuille: 'finance', statut: 'en_instruction', statutBudget: 'engagee', sousEnveloppes: [{ libelle: null, montant: 100_000, nature: 'capex', source: 'interne' }],
    demarrage: '2026-T3', dureeTrimestres: 4, titre: 'INI-009', ...surcharge,
  })
const monter = async (roles: Parameters<typeof monde>[0] = ['architecte'], id = 'a.durand', ...inis: ReturnType<typeof ini>[]) => {
  const m = monde(roles, id)
  await m.poser(objets.exercice({ portefeuilles: [{ portefeuille: 'finance', enveloppe: 2_400_000 }] }), ...(inis.length === 0 ? [ini()] : inis))
  return m
}
const lue = async (m: Monde) => {
  const r = await m.depot.lire(I)
  if (!r.ok || r.valeur.type !== 'initiative') throw new Error(I)
  return r.valeur
}

describe('releverConsomme', () => {
  it('relève le premier trimestre : atterrissage 115, écart +15, un relevé remplace le précédent, trace et historique', async () => {
    const m = await monter()
    // La date du jour de l'horloge fixe tombe au-delà de 2026-T3 : le relevé est permis.
    ok(await releverConsomme(deps(m))({ id: I, trimestre: '2026-T3', euros: 40_000 }))
    ok(await releverConsomme(deps(m))({ id: I, trimestre: '2026-T3', euros: 40_000, jours: 55 }))
    const i = await lue(m)
    expect(i.consomme).toHaveLength(1)
    expect(i.consomme[0]).toMatchObject({ trimestre: '2026-T3', euros: 40_000, jours: 55, source: 'saisie' })
    const l = ok(await lireMontantsInitiative(deps(m))({ id: I, exercice: 'EXE-2027' as never })).complements.atterrissage
    expect(l).toMatchObject({ budget: 100_000, consomme: 40_000, atterrissage: 115_000, ecart: 15_000, releves: 1, restants: 3 })
    expect(l.etaler?.proposition).toEqual({ '2026-T4': 20_000, '2027-T1': 20_000, '2027-T2': 20_000 })
    expect(l.dernierReleve).toMatchObject({ trimestre: '2026-T3', euros: 40_000 })
    expect(l.gestes.relever).toEqual({ permis: true, raison: null })
    const histo = ok(await lireHistoriqueObjet(deps(m))({ id: I })).entrees
    expect(histo[0]?.note).toMatchObject({ action: 'releverConsomme' })
  })

  it('euros nul retire le relevé ; un relevé efface la modulation du même trimestre', async () => {
    const m = await monter()
    ok(await modulerTrimestres(deps(m))({ id: I, trimestres: [{ trimestre: '2026-T4', montant: 10_000 }] }))
    ok(await releverConsomme(deps(m))({ id: I, trimestre: '2026-T4', euros: 30_000 }))
    expect((await lue(m)).modulation).toEqual([])
    ok(await releverConsomme(deps(m))({ id: I, trimestre: '2026-T4', euros: null }))
    expect((await lue(m)).consomme).toEqual([])
  })

  it('refuse un trimestre avant le début, une initiative sans début, un montant négatif', async () => {
    const m = await monter()
    expect(await releverConsomme(deps(m))({ id: I, trimestre: '2026-T2', euros: 1 })).toEqual({ ok: false, erreur: { code: 'validation', chemin: 'trimestre', detail: 'trimestre_avant_debut' } })
    expect((await releverConsomme(deps(m))({ id: I, trimestre: '2026-T3', euros: -5 })).ok).toBe(false)
    const m2 = await monter(['architecte'], 'a.durand', ini({ demarrage: null, dateSouhaitee: null }))
    expect(await releverConsomme(deps(m2))({ id: I, trimestre: '2026-T3', euros: 1 })).toEqual({ ok: false, erreur: { code: 'validation', chemin: 'trimestre', detail: 'sans_trimestre' } })
  })

  it('refuse un trimestre futur (après le trimestre courant)', async () => {
    const m = await monter()
    expect(await releverConsomme(deps(m))({ id: I, trimestre: '2099-T1', euros: 1 })).toMatchObject({ ok: false })
  })

  it('refuse sans l\'extension Budget, à un lecteur, à un porteur étranger', async () => {
    const m = await monter()
    expect(await releverConsomme(deps(m, []))({ id: I, trimestre: '2026-T3', euros: 1 })).toMatchObject({ ok: false, erreur: { code: 'extension_inactive' } })
    const lecteur = await monter(['lecteur'], 'l.martin')
    expect(await releverConsomme(deps(lecteur))({ id: I, trimestre: '2026-T3', euros: 1 })).toMatchObject({ ok: false, erreur: { code: 'non_autorise' } })
    const autre = await monter(['porteur'], 'p.etranger')
    expect(await releverConsomme(deps(autre))({ id: I, trimestre: '2026-T3', euros: 1 })).toMatchObject({ ok: false })
  })
})

describe('modulerTrimestres', () => {
  it('module un trimestre restant ; un trimestre relevé est refusé ; null remet le prévu', async () => {
    const m = await monter()
    ok(await releverConsomme(deps(m))({ id: I, trimestre: '2026-T3', euros: 40_000 }))
    ok(await modulerTrimestres(deps(m))({ id: I, trimestres: [{ trimestre: '2026-T4', montant: 20_000 }, { trimestre: '2027-T1', montant: 20_000 }, { trimestre: '2027-T2', montant: 20_000 }] }))
    const l = ok(await lireMontantsInitiative(deps(m))({ id: I, exercice: 'EXE-2027' as never })).complements.atterrissage
    expect(l).toMatchObject({ atterrissage: 100_000, ecart: 0, etaler: null })
    expect(await modulerTrimestres(deps(m))({ id: I, trimestres: [{ trimestre: '2026-T3', montant: 1 }] })).toEqual({ ok: false, erreur: { code: 'validation', chemin: 'trimestres', detail: 'trimestre_releve' } })
    ok(await modulerTrimestres(deps(m))({ id: I, trimestres: [{ trimestre: '2026-T4', montant: null }] }))
    expect((await lue(m)).modulation.map((x) => x.trimestre)).toEqual(['2027-T1', '2027-T2'])
  })

  it('une modulation à la hausse : la part projetée de l\'exercice monte d\'autant et le dépassement est lu (en-tête de la fiche)', async () => {
    const m = await monter()
    const lire = async () => ok(await lireMontantsInitiative(deps(m))({ id: I, exercice: 'EXE-2027' as never })).complements.atterrissage
    const avant = await lire()
    const t1 = avant.trimestres.find((x) => x.trimestre === '2027-T1')
    expect(t1).toBeDefined()
    expect(avant.projeteExercice).not.toBeNull()
    ok(await modulerTrimestres(deps(m))({ id: I, trimestres: [{ trimestre: '2027-T1', montant: (t1?.prevu ?? 0) + 50_000 }] }))
    const apres = await lire()
    expect(apres.projeteExercice).toBe((avant.projeteExercice ?? 0) + 50_000)
    expect(apres).toMatchObject({ enDepassement: true, ecart: avant.ecart + 50_000 })
  })

  it('allonge la durée (trimestre après la fin prévue), refuse au-delà de 8 trimestres', async () => {
    const m = await monter()
    ok(await modulerTrimestres(deps(m))({ id: I, trimestres: [{ trimestre: '2027-T3', montant: 5_000 }] }))
    const l = ok(await lireMontantsInitiative(deps(m))({ id: I, exercice: 'EXE-2027' as never })).complements.atterrissage
    expect(l.finProjetee).toBe('2027-T3')
    expect(await modulerTrimestres(deps(m))({ id: I, trimestres: [{ trimestre: '2030-T1', montant: 5_000 }] })).toEqual({ ok: false, erreur: { code: 'validation', chemin: 'trimestres', detail: 'hors_duree' } })
  })
})

describe('lireSuiviConsomme (signal par portefeuille, Q2)', () => {
  const autre = (id: string, portefeuille: string, montant: number) => ini({ id, portefeuille, titre: id, sousEnveloppes: [{ libelle: null, montant, nature: 'capex', source: 'interne' }] })
  it('somme les dépassements et les marges projetés par portefeuille, sans exercice comme avec', async () => {
    const m = await monter(['architecte'], 'a.durand', ini(), autre('INI-010', 'finance', 100_000), autre('INI-011', 'digital', 80_000))
    ok(await releverConsomme(deps(m))({ id: I, trimestre: '2026-T3', euros: 40_000 }))
    const r = ok(await lireSuiviConsomme(deps(m))({}))
    expect(r.portefeuilles).toEqual([
      { portefeuille: 'digital', initiatives: 1, enDepassement: 0, depassement: 0, marge: 0 },
      { portefeuille: 'finance', initiatives: 2, enDepassement: 1, depassement: 15_000, marge: 0 },
    ])
    expect(r.total).toEqual({ initiatives: 3, enDepassement: 1, depassement: 15_000, marge: 0 })
    const sans = ok(await lireSuiviConsomme({ ...deps(m) })({}))
    expect(sans.exercice === null || typeof sans.exercice === 'string').toBe(true)
  })
  it('refuse sans l\'extension Budget et un exercice inconnu', async () => {
    const m = await monter()
    expect(await lireSuiviConsomme(deps(m, ['architecture']))({})).toMatchObject({ ok: false, erreur: { code: 'extension_inactive' } })
    expect(await lireSuiviConsomme(deps(m))({ exercice: 'EXE-2099' as never })).toMatchObject({ ok: false, erreur: { code: 'objet_introuvable' } })
  })
})

describe('périmètre des lectures de montants (UX-E36, relecture)', () => {
  it('un porteur ne voit ni l\'atterrissage ni le suivi des initiatives des autres', async () => {
    const m = await monter(['porteur'], 'm.martin', ini({ porteur: { annuaire: 'autre.personne' }, creePar: 'x' }), ini({ id: 'INI-010' as never, titre: 'INI-010', porteur: { annuaire: 'm.martin' } }))
    expect(await lireAtterrissageInitiative(deps(m))({ id: I })).toMatchObject({ ok: false, erreur: { code: 'objet_introuvable' } })
    expect((await lireAtterrissageInitiative(deps(m))({ id: 'INI-010' as never })).ok).toBe(true)
    const suivi = ok(await lireSuiviConsomme(deps(m))({}))
    expect(suivi.total.initiatives).toBe(1)
  })
  it('l\'architecte voit tout', async () => {
    const m = await monter(['architecte'], 'a.durand', ini({ porteur: { annuaire: 'autre.personne' } }))
    expect((await lireAtterrissageInitiative(deps(m))({ id: I })).ok).toBe(true)
  })
})
