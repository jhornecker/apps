import { describe, expect, it } from 'vitest'
import type { Cliche, ExerciceId, ObjetId, Result } from '@cadre/domaine'
import { ouvrirExerciceSuivant, ParametragePortefeuillesMemoire } from '../src/index.ts'
import { monde, objets, type Monde } from './outils.ts'

// Passage d'exercice (UX-E04-F10, V10-11) : atomicité par compensation. Une panne (résultat d'erreur ou exception) à la n-ième écriture, d'objet ou de
// cliché, ne laisse aucun état partiel : N reste ouvert et inchangé, N+1 et son index n'existent pas, aucun cliché de clôture orphelin sans retour possible.
const EXE = 'EXE-2027' as ExerciceId
const SUIV = 'EXE-2028' as ExerciceId
const PTF = new ParametragePortefeuillesMemoire({ portefeuilles: [{ code: 'digital', libelle: 'Digital' }] })
const deps = (m: Monde) => ({ ...m.deps, extensions: ['architecture', 'budget', 'capacite'] as const, portefeuilles: PTF })
const ENTREE = { exercice: EXE, titre: 'Budget 2028' }
const ok = <T>(r: Result<T, unknown>): T => {
  if (!r.ok) throw new Error(`échec inattendu : ${JSON.stringify(r.erreur)}`)
  return r.valeur
}
const sous = [{ libelle: null, montant: 1_000_000, nature: 'capex' as const, source: 'interne' as const }]
const ini = (id: string, surcharge: object = {}) =>
  objets.initiative({ id, portefeuille: 'digital', statut: 'en_instruction', statutBudget: 'qualifiee', sousEnveloppes: sous, demarrage: '2027-T1', dureeTrimestres: 2, titre: id, priorite: 'p2', ...surcharge })
const exercice = (surcharge: object = {}) => objets.exercice({ portefeuilles: [{ portefeuille: 'digital', enveloppe: 9_000_000 }], ...surcharge })
const monter = async () => {
  const m = monde(['architecte'])
  await m.poser(exercice(), ini('INI-021'), ini('INI-022', { run: { annuel: 120_000, debut: 'livraison', nature: 'licences' } }))
  return m
}

type Mode = 'erreur' | 'exception' | 'ecrit_puis_exception'
/** La n-ième écriture (1 = la première) tombe en panne ; les suivantes, compensation comprise, réussissent. */
const panne = (m: Monde, n: number, mode: Mode, cible: 'depot' | 'cliches' = 'depot'): (() => void) => {
  let k = 0
  if (cible === 'depot') {
    const reel = m.depot.ecrire.bind(m.depot)
    m.depot.ecrire = async (o, a, note) => {
      k++
      if (k !== n) return reel(o, a, note)
      if (mode === 'exception') throw new Error('panne')
      return { ok: false, erreur: { code: 'fichier_invalide', id: o.id, detail: 'panne' } }
    }
    return () => { m.depot.ecrire = reel }
  }
  const reel = m.deps.cliches.ajouter.bind(m.deps.cliches)
  m.deps.cliches.ajouter = async (c: Cliche) => {
    k++
    if (k !== n) return reel(c)
    if (mode === 'exception') throw new Error('panne')
    if (mode === 'ecrit_puis_exception') {
      await reel(c)
      throw new Error('panne après écriture')
    }
    return { ok: false, erreur: { code: 'fichier_invalide', id: c.id, detail: 'panne' } }
  }
  return () => { m.deps.cliches.ajouter = reel }
}

const lire = async (m: Monde, id: string) => {
  const r = await m.depot.lire(id as ObjetId)
  return r.ok ? r.valeur : null
}
const lancer = async (m: Monde) => {
  try {
    return await ouvrirExerciceSuivant(deps(m))(ENTREE)
  } catch (e) {
    throw new Error(`la commande ne doit jamais lever : ${(e as Error).message}`)
  }
}
const aucunEtatPartiel = async (m: Monde, avant: unknown) => {
  expect(await lire(m, EXE)).toEqual(avant)
  expect(await lire(m, SUIV)).toBeNull()
  expect(await m.index.lire(SUIV)).toBeUndefined()
  expect(await m.deps.cliches.lister()).toEqual([])
}
const passageComplet = async (m: Monde) => {
  expect(await lire(m, EXE)).toMatchObject({ statut: 'clos' })
  expect(await lire(m, SUIV)).toMatchObject({ statut: 'ouvert', reprise: { depuis: EXE } })
  expect(await m.index.lire(SUIV)).toBeDefined()
  const cliches = await m.deps.cliches.lister()
  expect(cliches.filter((c) => c.nature === 'cloture_exercice')).toHaveLength(1)
  expect(cliches.filter((c) => c.nature === 'ouverture_exercice')).toHaveLength(1)
}

describe('ouvrirExerciceSuivant : atomicité (V10-11)', () => {
  // Écritures d'objets : 1 = création de N+1, 2 = clôture de N. Écriture de cliché bloquante : 1 = clôture de N.
  const cas: { nom: string; cible: 'depot' | 'cliches'; n: number }[] = [
    { nom: 'création de N+1', cible: 'depot', n: 1 },
    { nom: 'clôture de N', cible: 'depot', n: 2 },
    { nom: 'cliché de clôture', cible: 'cliches', n: 1 },
  ]
  for (const mode of ['erreur', 'exception'] as const)
    for (const c of cas)
      it(`panne (${mode}) à l'écriture : ${c.nom} → aucun état partiel, puis le rejeu aboutit`, async () => {
        const m = await monter()
        const avant = await lire(m, EXE)
        const retablir = panne(m, c.n, mode, c.cible)
        const echec = await lancer(m)
        expect(echec.ok).toBe(false)
        retablir()
        await aucunEtatPartiel(m, avant)
        const rejeu = ok(await lancer(m))
        expect(rejeu.dejaOuvert).toBe(false)
        await passageComplet(m)
      })

  it('UX-E34 (RG-TJM-05) : N clos par le passage porte sa photo des TJM (raison cloture) ; N+1 n’en a pas', async () => {
    const m = await monter()
    ok(await lancer(m))
    expect(await lire(m, EXE)).toMatchObject({ statut: 'clos', tjmFige: { raison: 'cloture', global: { interne: 700 } } })
    expect(await lire(m, SUIV)).toMatchObject({ tjmFige: null })
  })

  it('cliché de clôture écrit puis exception : N est rouvert, N+1 retirée ; le rejeu réutilise le cliché si N n’a pas changé', async () => {
    const m = await monter()
    const avant = await lire(m, EXE)
    const retablir = panne(m, 1, 'ecrit_puis_exception', 'cliches')
    expect((await lancer(m)).ok).toBe(false)
    retablir()
    expect(await lire(m, EXE)).toEqual(avant)
    expect(await lire(m, SUIV)).toBeNull()
    expect((await m.deps.cliches.lister()).map((c) => c.nature)).toEqual(['cloture_exercice'])
    ok(await lancer(m))
    await passageComplet(m)
  })

  it('cliché de clôture orphelin puis N modifié : le rejeu fige un nouveau cliché et recalcule N+1 d’après N actuel', async () => {
    const m = await monter()
    const retablir = panne(m, 1, 'ecrit_puis_exception', 'cliches')
    expect((await lancer(m)).ok).toBe(false)
    retablir()
    await m.poser(exercice({ runExistant: 3_000_000, fraisStructure: 1_700_000 }))
    const r = ok(await lancer(m))
    const cliches = (await m.deps.cliches.lister()).filter((c) => c.nature === 'cloture_exercice')
    expect(cliches).toHaveLength(2)
    expect(cliches.find((c) => c.id === r.snapshotCloture)?.budget).toMatchObject({ fraisStructure: 1_700_000, runExistant: 3_000_000 })
    expect(await lire(m, SUIV)).toMatchObject({ runExistant: 3_000_000 + 120_000, reprise: { runExistantReconduit: 3_000_000 } })
  })

  it('N modifié entre la panne et le rejeu : N+1 et le cliché reflètent N actuel', async () => {
    const m = await monter()
    const retablir = panne(m, 2, 'erreur')
    expect((await lancer(m)).ok).toBe(false)
    retablir()
    await m.poser(exercice({ runExistant: 3_000_000 }))
    const r = ok(await lancer(m))
    await passageComplet(m)
    expect(await lire(m, SUIV)).toMatchObject({ runExistant: 3_120_000, reprise: { runExistantReconduit: 3_000_000 } })
    expect((await m.deps.cliches.lister()).find((c) => c.id === r.snapshotCloture)?.budget).toMatchObject({ runExistant: 3_000_000 })
  })

  it('compensation impossible (suppression de N+1 en panne) : N+1 reste, le rejeu la recalcule d’après N actuel', async () => {
    const m = await monter()
    const retablir = panne(m, 2, 'exception')
    const reelSuppr = m.depot.supprimer.bind(m.depot)
    m.depot.supprimer = async () => { throw new Error('suppression en panne') }
    expect((await lancer(m)).ok).toBe(false)
    retablir()
    m.depot.supprimer = reelSuppr
    expect(await lire(m, EXE)).toMatchObject({ statut: 'ouvert' })
    expect(await lire(m, SUIV)).not.toBeNull()
    await m.poser(exercice({ runExistant: 3_000_000 }))
    ok(await lancer(m))
    await passageComplet(m)
    expect(await lire(m, SUIV)).toMatchObject({ runExistant: 3_120_000, reprise: { runExistantReconduit: 3_000_000 } })
  })

  for (const mode of ['erreur', 'exception'] as const)
    it(`cliché d'ouverture non bloquant (${mode}) : le passage aboutit, l'échec est signalé, le rejeu l'achève`, async () => {
      const m = await monter()
      const retablir = panne(m, 2, mode, 'cliches')
      const r = ok(await lancer(m))
      retablir()
      expect(r).toMatchObject({ suivant: SUIV, dejaOuvert: false, snapshotOuverture: null })
      expect(await lire(m, EXE)).toMatchObject({ statut: 'clos' })
      expect(await lire(m, SUIV)).toMatchObject({ reprise: { depuis: EXE } })
      expect((await m.deps.cliches.lister()).map((c) => c.nature)).toEqual(['cloture_exercice'])
      const rejeu = ok(await lancer(m))
      expect(rejeu.snapshotOuverture).not.toBeNull()
      await passageComplet(m)
    })

  it('succès : le cliché d’ouverture est annoncé ; rejouer n’écrit rien', async () => {
    const m = await monter()
    const r = ok(await lancer(m))
    expect(r.snapshotOuverture).not.toBeNull()
    const nb = (await m.deps.cliches.lister()).length
    expect(ok(await lancer(m))).toMatchObject({ dejaOuvert: true })
    expect((await m.deps.cliches.lister()).length).toBe(nb)
  })

  it('run basculant au-delà de la borne de la trace : refus net avant toute écriture, sans état partiel', async () => {
    const m = monde(['architecte'])
    const nb = 2_100
    const ecrites = Array.from({ length: nb }, (_, i) => ini(`INI-${String(i + 1).padStart(4, '0')}`, { run: { annuel: 1_000, debut: 'livraison', nature: 'licences' } }))
    await m.poser(exercice(), ...ecrites)
    const avant = await lire(m, EXE)
    const r = await lancer(m)
    expect(r).toMatchObject({ ok: false, erreur: { code: 'validation', chemin: 'reprise.runBascule', detail: 'trop_de_run_basculant' } })
    await aucunEtatPartiel(m, avant)
  })
})
