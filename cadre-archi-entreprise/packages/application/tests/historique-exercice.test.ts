import { describe, expect, it } from 'vitest'
import type { ExerciceId, IniId, ObjetId } from '@cadre/domaine'
import {
  definirParametresPortefeuilleExercice, definirPriorite, definirSousEnveloppes, definirStatutBudget, lireHistoriqueObjet, listerHistoriqueExercice, modifierObjet,
  ParametragePortefeuillesMemoire, restaurerVersion,
} from '../src/index.ts'
import { monde, objets, type Monde } from './outils.ts'

const EXE = 'EXE-2027' as ExerciceId
const INI = 'INI-001' as IniId
const BUDGET = ['architecture', 'budget'] as const
const PTF = new ParametragePortefeuillesMemoire({ portefeuilles: ['digital', 'data'].map((code) => ({ code, libelle: code })) })
const avec = (m: Monde) => ({ ...m.deps, extensions: BUDGET, portefeuilles: PTF })

const jeu = async (roles: Parameters<typeof monde>[0] = ['architecte'], id = 'a.durand') => {
  const m = monde(roles, id)
  await m.poser(
    objets.exercice({ portefeuilles: [{ portefeuille: 'data', enveloppe: 600_000, tj: null }, { portefeuille: 'digital', enveloppe: 900_000, tj: null }] }),
    objets.initiative({ portefeuille: 'digital', statut: 'en_instruction', statutBudget: 'qualifiee', sousEnveloppes: [{ montant: 480_000, nature: 'capex', source: 'interne' }], demarrage: '2027-T1' }),
  )
  return m
}

describe('note d’écriture posée par les use cases', () => {
  it('chaque commande de la campagne range le nom du use case avec la version archivée', async () => {
    const m = await jeu()
    m.horloge.avancer()
    await definirSousEnveloppes(avec(m))({ id: INI, sousEnveloppes: [{ montant: 640_000, nature: 'capex', source: 'interne' }] })
    m.horloge.avancer()
    await definirStatutBudget(avec(m))({ id: INI, statut: 'engagee' })
    m.horloge.avancer()
    await definirPriorite(avec(m))({ id: INI, priorite: 'p2' })
    m.horloge.avancer()
    await definirParametresPortefeuilleExercice(avec(m))({ id: EXE, portefeuille: 'data', enveloppe: 550_000 })
    expect((await m.depot.versions(INI)).map((v) => v.note?.action)).toEqual(['definirSousEnveloppes', 'definirStatutBudget', 'definirPriorite'])
    expect((await m.depot.versions(EXE)).map((v) => v.note?.action)).toEqual(['definirParametresPortefeuilleExercice'])
    // la dernière écriture est la note de la version qu'elle remplace : la suivante la rendra
    m.horloge.avancer()
    await definirParametresPortefeuilleExercice(avec(m))({ id: EXE, portefeuille: 'data', enveloppe: 500_000 })
    expect((await m.depot.versions(EXE)).at(-1)?.note).toEqual({ action: 'definirParametresPortefeuilleExercice', motif: null, snapshot: null, canal: null, saisie: null, source: null })
  })

  it('les autres commandes écrivent sans note ; restaurerVersion pose la sienne', async () => {
    const m = await jeu()
    m.horloge.avancer()
    await modifierObjet(avec(m))({ id: INI, champs: { titre: 'Autre' } })
    m.horloge.avancer()
    await modifierObjet(avec(m))({ id: INI, champs: { titre: 'Encore' } })
    expect((await m.depot.versions(INI)).at(-1)?.note).toBeNull()
    const ref = (await m.depot.versions(INI))[0]?.ref ?? ''
    m.horloge.avancer()
    await restaurerVersion(avec(m))({ id: INI as ObjetId, ref })
    expect((await m.depot.versions(INI)).at(-1)?.note).toEqual({ action: 'restaurerVersion', motif: null, snapshot: null, canal: null, saisie: null, source: null })
  })
})

describe('lireHistoriqueObjet', () => {
  it('rend les écritures de la plus récente à la plus ancienne, avec changements, note et corps modifié', async () => {
    const m = await jeu()
    m.horloge.avancer()
    await definirSousEnveloppes(avec(m))({ id: INI, sousEnveloppes: [{ montant: 640_000, nature: 'capex', source: 'interne' }] })
    m.horloge.avancer()
    await modifierObjet(avec(m))({ id: INI, champs: { titre: 'Nouveau titre', corps: 'Texte' } })
    const r = await lireHistoriqueObjet(avec(m))({ id: INI as ObjetId })
    expect(r.ok && r.valeur.entrees).toHaveLength(2)
    const [recente, ancienne] = r.ok ? r.valeur.entrees : []
    expect(recente?.changements).toEqual([{ champ: 'titre', cle: null, avant: 'Portail distributeur', apres: 'Nouveau titre' }])
    expect(recente).toMatchObject({ note: null, corpsModifie: true, auteur: 'a.durand' })
    expect(ancienne?.note?.action).toBe('definirSousEnveloppes')
    expect(ancienne?.changements).toContainEqual({ champ: 'sousEnveloppes', cle: null, avant: 480_000, apres: 640_000 })
    const limite = await lireHistoriqueObjet(avec(m))({ id: INI as ObjetId, limite: 1 })
    expect(limite.ok && limite.valeur.entrees).toHaveLength(1)
    expect(await lireHistoriqueObjet(avec(m))({ id: INI as ObjetId, limite: 0 })).toMatchObject({ ok: false, erreur: { code: 'validation' } })
  })

  it('objet jamais écrit : introuvable ; objet supprimé : historique lisible', async () => {
    const m = await jeu()
    expect(await lireHistoriqueObjet(avec(m))({ id: 'INI-099' as ObjetId })).toEqual({ ok: false, erreur: { code: 'objet_introuvable', id: 'INI-099' } })
    m.horloge.avancer()
    await m.depot.ecrire(objets.initiative({ titre: 'v2' }), 'b.martin')
    await m.depot.supprimer(INI as ObjetId, 'b.martin')
    const r = await lireHistoriqueObjet(avec(m))({ id: INI as ObjetId })
    expect(r.ok && r.valeur.entrees).toHaveLength(1)
  })

  it('extension inactive : exercice introuvable, aucune clé budget, écriture purement budget sans trace', async () => {
    const m = await jeu()
    m.horloge.avancer()
    await definirSousEnveloppes(avec(m))({ id: INI, sousEnveloppes: [{ montant: 640_000, nature: 'capex', source: 'interne' }] })
    m.horloge.avancer()
    await modifierObjet(avec(m))({ id: INI, champs: { titre: 'Autre' } })
    expect(await lireHistoriqueObjet(m.deps)({ id: EXE as ObjetId })).toEqual({ ok: false, erreur: { code: 'objet_introuvable', id: EXE } })
    const r = await lireHistoriqueObjet(m.deps)({ id: INI as ObjetId })
    expect(r.ok && r.valeur.entrees).toHaveLength(1)
    expect(JSON.stringify(r)).not.toContain('sousEnveloppes')
    expect(JSON.stringify(r)).not.toContain('definirSousEnveloppes')
  })
})

describe('listerHistoriqueExercice (maquette 33)', () => {
  const scenario = async () => {
    const m = await jeu(['architecte'], 'c.lemaire')
    const p = (n: number) => { m.horloge.avancer(n) }
    p(60)
    await definirParametresPortefeuilleExercice(avec(m))({ id: EXE, portefeuille: 'data', enveloppe: 550_000 })
    p(60)
    await definirParametresPortefeuilleExercice(avec(m))({ id: EXE, portefeuille: 'digital', enveloppe: 950_000 })
    p(60)
    await definirPriorite(avec(m))({ id: INI, priorite: 'p1' })
    p(60)
    await definirSousEnveloppes(avec(m))({ id: INI, sousEnveloppes: [{ montant: 640_000, nature: 'capex', source: 'interne' }] })
    p(60)
    // écritures finales pour que chaque transition précédente ait un successeur : la courante
    return m
  }

  it('transfert, priorité et sous-enveloppes : lignes triées du plus récent au plus ancien, titres et total', async () => {
    const m = await scenario()
    const r = await listerHistoriqueExercice(avec(m))({ exercice: EXE })
    expect(r.ok).toBe(true)
    if (!r.ok) return
    expect(r.valeur.lignes.map((l) => [l.objet, l.champ, l.cle, l.avant, l.apres])).toEqual([
      ['INI-001', 'sousEnveloppes', null, 480_000, 640_000],
      ['INI-001', 'priorite', null, 'p3', 'p1'],
      ['EXE-2027', 'enveloppe', 'digital', 900_000, 950_000],
      ['EXE-2027', 'enveloppe', 'data', 600_000, 550_000],
    ])
    expect(r.valeur.total).toBe(4)
    expect(r.valeur.depuisDernierSnapshot).toBe(4)
    expect(r.valeur.titres).toEqual({ 'INI-001': 'Portail distributeur', 'EXE-2027': 'Budget 2027' })
    expect(r.valeur.lignes[0]?.note?.action).toBe('definirSousEnveloppes')
  })

  it('noms : les auteurs des lignes rendues, un seul appel, un auteur inconnu est absent', async () => {
    const m = await scenario()
    const appels: (readonly string[])[] = []
    const nomsPersonnes = { noms: async (ids: readonly string[]) => { appels.push(ids); return Object.fromEntries(ids.filter((i) => i === 'c.lemaire').map((i) => [i, { nom: 'Camille Lemaire', direction: null }])) } }
    const r = await listerHistoriqueExercice({ ...avec(m), nomsPersonnes })({ exercice: EXE })
    expect(r.ok && r.valeur.noms).toEqual({ 'c.lemaire': { nom: 'Camille Lemaire', direction: null } })
    expect(appels).toEqual([['c.lemaire']])
    const sans = await listerHistoriqueExercice(avec(m))({ exercice: EXE })
    expect(sans.ok && sans.valeur.noms).toEqual({})
  })

  it('filtre par objet, auteur, depuis ; limite et total', async () => {
    const m = await scenario()
    const parObjet = await listerHistoriqueExercice(avec(m))({ exercice: EXE, objet: EXE })
    expect(parObjet.ok && parObjet.valeur.lignes.map((l) => l.cle)).toEqual(['digital', 'data'])
    expect(parObjet.ok && parObjet.valeur.depuisDernierSnapshot).toBe(4)
    const parAuteur = await listerHistoriqueExercice(avec(m))({ exercice: EXE, auteur: 'autre' })
    expect(parAuteur.ok && parAuteur.valeur.lignes).toEqual([])
    const limite = await listerHistoriqueExercice(avec(m))({ exercice: EXE, limite: 1 })
    expect(limite.ok && [limite.valeur.lignes.length, limite.valeur.total]).toEqual([1, 4])
    const versions = await m.depot.versions(INI as ObjetId)
    const depuis = await listerHistoriqueExercice(avec(m))({ exercice: EXE, depuis: versions[0]?.date ?? '' })
    expect(depuis.ok && depuis.valeur.lignes.map((l) => l.champ)).toEqual(['sousEnveloppes'])
  })

  it('sans snapshot, `depuis` absent rend tout ; extension inactive, exercice inconnu, entrée invalide', async () => {
    const m = await scenario()
    expect(await listerHistoriqueExercice(m.deps)({ exercice: EXE })).toEqual({ ok: false, erreur: { code: 'extension_inactive', extension: 'budget' } })
    expect(await listerHistoriqueExercice(avec(m))({ exercice: 'EXE-2030' })).toEqual({ ok: false, erreur: { code: 'objet_introuvable', id: 'EXE-2030' } })
    expect(await listerHistoriqueExercice(avec(m))({ exercice: EXE, limite: 501 })).toMatchObject({ ok: false, erreur: { code: 'validation' } })
    expect(await listerHistoriqueExercice(avec(m))({ exercice: EXE, depuis: 'hier' })).toMatchObject({ ok: false, erreur: { code: 'validation' } })
  })
})
