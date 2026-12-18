import { describe, expect, it } from 'vitest'
import type { IniId, Initiative } from '@cadre/domaine'
import {
  declarerDependance, lireDependancesInitiative, lireDependancesNonTenues, lireLotsInitiative, lireValidation, modifierLot,
  retirerDependance,
} from '../src/index.ts'
import { monde, objets, type Monde } from './outils.ts'

const INI = 'INI-001' as IniId
const lot = (ini: string, n: number, statut = 'a_planifier', surcharge: object = {}) => ({ id: `${ini}-L${String(n)}`, titre: `Lot ${String(n)}`, statut, ...surcharge })
const initiative = (id: string, surcharge: object = {}) => objets.initiative({ id, titre: `Initiative ${id}`, portefeuille: 'digital', origine: 'metier', ...surcharge })
const lue = async (m: Monde, id = INI): Promise<Initiative> => {
  const r = await m.depot.lire(id)
  if (!r.ok || r.valeur.type !== 'initiative') throw new Error('initiative attendue')
  return r.valeur
}
describe('declarerDependance (RG-DEP-01, RG-DEP-02)', () => {
  it('écrit le lien dans l\'initiative source avec nature fin_debut et criticité bloquante par défaut, et le rend dans « requis par »', async () => {
    const m = monde()
    await m.poser(initiative('INI-001'), initiative('INI-002'))
    const r = await declarerDependance(m.deps)({ source: 'INI-001', cible: 'INI-002' })
    expect(r.ok && r.valeur.cycle).toBeNull()
    expect((await lue(m)).liens).toEqual([{ type: 'depend_de', cible: 'INI-002', nature: 'fin_debut', criticite: 'bloquante', justification: null, livrableAttendu: null, aConfirmer: false, assumee: null }])
    expect((await m.index.dependancesEntrantes('INI-002' as never)).map((d) => d.source)).toEqual(['INI-001'])
  })
  it('un lot déclare dans l\'entrée de lot, avec nature, criticité et justification', async () => {
    const m = monde()
    await m.poser(initiative('INI-001', { lots: [lot('INI-001', 1), lot('INI-001', 2)], compteurLots: 2 }))
    const r = await declarerDependance(m.deps)({ source: 'INI-001-L2', cible: 'INI-001-L1', nature: 'debut_debut', criticite: 'souhaitable', justification: 'Socle commun' })
    expect(r.ok).toBe(true)
    expect((await lue(m)).lots[1]?.liens).toEqual([{ type: 'depend_de', cible: 'INI-001-L1', nature: 'debut_debut', criticite: 'souhaitable', justification: 'Socle commun', livrableAttendu: null, aConfirmer: false, assumee: null }])
  })
  it('N2 : un lot qui dépend d\'une AUTRE initiative est écrit dans le lot et rendu dans « requis par » de la cible', async () => {
    const m = monde()
    await m.poser(initiative('INI-022', { lots: [lot('INI-022', 1), lot('INI-022', 2), lot('INI-022', 3)], compteurLots: 3 }), initiative('INI-014'))
    const r = await declarerDependance(m.deps)({ source: 'INI-022-L3', cible: 'INI-014' })
    expect(r.ok).toBe(true)
    expect((await lue(m, 'INI-022' as IniId)).lots[2]?.liens).toMatchObject([{ type: 'depend_de', cible: 'INI-014' }])
    expect((await m.index.dependancesEntrantes('INI-014' as never)).map((d) => d.source)).toEqual(['INI-022-L3'])
    const lecture = await lireDependancesInitiative(m.deps)({ id: 'INI-022' as IniId })
    expect(lecture.ok && lecture.valeur.noeuds.find((n) => n.noeud === 'INI-022-L3')?.dependDe.map((d) => d.cible)).toEqual(['INI-014'])
  })
  it('la nature livrable exige le livrable attendu', async () => {
    const m = monde()
    await m.poser(initiative('INI-001'), initiative('INI-002'))
    expect(await declarerDependance(m.deps)({ source: 'INI-001', cible: 'INI-002', nature: 'livrable' })).toMatchObject({ ok: false, erreur: { code: 'validation', chemin: 'livrableAttendu' } })
    expect((await lue(m)).liens).toEqual([])
    expect((await declarerDependance(m.deps)({ source: 'INI-001', cible: 'INI-002', nature: 'livrable', livrableAttendu: 'API factures' })).ok).toBe(true)
  })
  it('refuse l\'auto-dépendance, y compris résolue, et n\'écrit rien', async () => {
    const m = monde()
    await m.poser(initiative('INI-001', { lots: [lot('INI-001', 1)], compteurLots: 1 }))
    expect(await declarerDependance(m.deps)({ source: 'INI-001', cible: 'INI-001' })).toMatchObject({ ok: false, erreur: { code: 'lien_vers_soi_meme' } })
    expect(await declarerDependance(m.deps)({ source: 'INI-001', cible: 'INI-001-L1' })).toMatchObject({ ok: false, erreur: { code: 'lien_vers_soi_meme' } })
    expect(await declarerDependance(m.deps)({ source: 'INI-001-L1', cible: 'INI-001-L1' })).toMatchObject({ ok: false, erreur: { code: 'lien_vers_soi_meme' } })
    // Le lot dépend de son initiative dont il est le dernier lot : même chose.
    expect(await declarerDependance(m.deps)({ source: 'INI-001-L1', cible: 'INI-001' })).toMatchObject({ ok: false, erreur: { code: 'lien_vers_soi_meme' } })
    const i = await lue(m)
    expect(i.liens).toEqual([])
    expect(i.lots[0]?.liens).toEqual([])
  })
  it('refuse une cible inconnue, un ID mal formé, une source inconnue', async () => {
    const m = monde()
    await m.poser(initiative('INI-001', { lots: [lot('INI-001', 1)], compteurLots: 1 }))
    expect(await declarerDependance(m.deps)({ source: 'INI-001', cible: 'INI-099' })).toMatchObject({ ok: false, erreur: { code: 'objet_introuvable' } })
    expect(await declarerDependance(m.deps)({ source: 'INI-001-L1', cible: 'INI-099' })).toMatchObject({ ok: false, erreur: { code: 'objet_introuvable' } })
    expect(await declarerDependance(m.deps)({ source: 'INI-001-L1', cible: 'INI-001-L9' })).toMatchObject({ ok: false, erreur: { code: 'objet_introuvable' } })
    expect(await declarerDependance(m.deps)({ source: 'INI-001', cible: 'DEC-099' })).toMatchObject({ ok: false, erreur: { code: 'objet_introuvable' } })
    expect(await declarerDependance(m.deps)({ source: 'INI-001', cible: '../INI-002' })).toMatchObject({ ok: false, erreur: { code: 'validation', chemin: 'cible' } })
    expect(await declarerDependance(m.deps)({ source: 'APP-001', cible: 'INI-002' })).toMatchObject({ ok: false, erreur: { code: 'validation', chemin: 'source' } })
    expect(await declarerDependance(m.deps)({ source: 'INI-001-L7', cible: 'INI-099' })).toMatchObject({ ok: false })
    expect(await declarerDependance(m.deps)({ source: 'INI-001', cible: 'INI-002', nature: 'fin_fin' })).toMatchObject({ ok: false, erreur: { code: 'validation' } })
  })
  it('accepte une décision cible et une initiative d\'un autre portefeuille', async () => {
    const m = monde()
    await m.poser(initiative('INI-001', { lots: [lot('INI-001', 1)], compteurLots: 1 }), initiative('INI-041', { portefeuille: 'finance' }), objets.adr({ id: 'DEC-004', typeDecision: 'arbitrage', statut: 'soumise' }))
    expect((await declarerDependance(m.deps)({ source: 'INI-001-L1', cible: 'INI-041' })).ok).toBe(true)
    expect((await declarerDependance(m.deps)({ source: 'INI-001-L1', cible: 'DEC-004' })).ok).toBe(true)
    expect((await declarerDependance(m.deps)({ source: 'INI-001', cible: 'DEC-004', criticite: 'souhaitable' })).ok).toBe(true)
  })
  it('un cycle est enregistré, jamais refusé, et rendu avec son chemin (RG-DEP-01)', async () => {
    const m = monde()
    await m.poser(initiative('INI-001'), initiative('INI-002'), initiative('INI-003'))
    expect((await declarerDependance(m.deps)({ source: 'INI-001', cible: 'INI-002' })).ok).toBe(true)
    expect((await declarerDependance(m.deps)({ source: 'INI-002', cible: 'INI-003' })).ok).toBe(true)
    const r = await declarerDependance(m.deps)({ source: 'INI-003', cible: 'INI-001' })
    expect(r.ok && r.valeur.cycle).toEqual(['INI-003', 'INI-001', 'INI-002', 'INI-003'])
    expect((await lue(m, 'INI-003' as IniId)).liens).toHaveLength(1)
    const non = await lireDependancesNonTenues(m.deps)()
    expect(non.ok && non.valeur.dependances.map((d) => [d.source, d.alerte?.code])).toEqual([['INI-001', 'cycle'], ['INI-002', 'cycle'], ['INI-003', 'cycle']])
  })
  it('redéclarer remplace nature, criticité et textes ; une seule dépendance par couple', async () => {
    const m = monde()
    await m.poser(initiative('INI-001'), initiative('INI-002'))
    await declarerDependance(m.deps)({ source: 'INI-001', cible: 'INI-002' })
    await declarerDependance(m.deps)({ source: 'INI-001', cible: 'INI-002', nature: 'debut_debut', criticite: 'souhaitable' })
    expect((await lue(m)).liens).toMatchObject([{ nature: 'debut_debut', criticite: 'souhaitable' }])
  })
  it('refuse sans rôle sur l\'initiative (porteur d\'une autre), initiative finale ; le porteur de la sienne déclare', async () => {
    const autre = monde(['porteur'], 'p.autre')
    await autre.poser(initiative('INI-001', { porteur: 'p.proprio', creePar: 'p.proprio' }), initiative('INI-002'))
    expect(await declarerDependance(autre.deps)({ source: 'INI-001', cible: 'INI-002' })).toEqual({ ok: false, erreur: { code: 'non_autorise', usecase: 'declarerDependance' } })
    expect(autre.journal.refus_.at(-1)).toMatchObject({ usecase: 'declarerDependance', raison: 'role_insuffisant', objet: 'INI-001' })
    const sien = monde(['porteur'], 'p.proprio')
    await sien.poser(initiative('INI-001', { porteur: 'p.proprio', creePar: 'p.proprio' }), initiative('INI-002'))
    expect((await declarerDependance(sien.deps)({ source: 'INI-001', cible: 'INI-002' })).ok).toBe(true)
    const fin = monde()
    await fin.poser(initiative('INI-001', { statut: 'abandonnee' }), initiative('INI-002'))
    expect(await declarerDependance(fin.deps)({ source: 'INI-001', cible: 'INI-002' })).toMatchObject({ ok: false, erreur: { code: 'etat_incompatible' } })
  })
  it('modifierLot garde les mêmes contrôles : cible décision connue, livrable exigé', async () => {
    const m = monde()
    await m.poser(initiative('INI-001', { lots: [lot('INI-001', 1)], compteurLots: 1 }), objets.adr({ id: 'DEC-004', typeDecision: 'arbitrage', statut: 'soumise' }))
    expect((await modifierLot(m.deps)({ lot: 'INI-001-L1' as never, liens: [{ type: 'depend_de', cible: 'DEC-004' }] })).ok).toBe(true)
    expect(await modifierLot(m.deps)({ lot: 'INI-001-L1' as never, liens: [{ type: 'depend_de', cible: 'DEC-099' }] })).toMatchObject({ ok: false, erreur: { code: 'objet_introuvable' } })
    expect(await modifierLot(m.deps)({ lot: 'INI-001-L1' as never, liens: [{ type: 'depend_de', cible: 'DEC-004', nature: 'livrable' }] })).toMatchObject({ ok: false, erreur: { code: 'validation' } })
  })
})

describe('retirerDependance', () => {
  it('retire le lien de l\'initiative ou du lot ; absent : introuvable', async () => {
    const m = monde()
    await m.poser(initiative('INI-001', { lots: [lot('INI-001', 1)], compteurLots: 1 }), initiative('INI-002'))
    await declarerDependance(m.deps)({ source: 'INI-001', cible: 'INI-002' })
    await declarerDependance(m.deps)({ source: 'INI-001-L1', cible: 'INI-002' })
    expect((await retirerDependance(m.deps)({ source: 'INI-001', cible: 'INI-002' })).ok).toBe(true)
    expect((await retirerDependance(m.deps)({ source: 'INI-001-L1', cible: 'INI-002' })).ok).toBe(true)
    const i = await lue(m)
    expect(i.liens).toEqual([])
    expect(i.lots[0]?.liens).toEqual([])
    expect(await retirerDependance(m.deps)({ source: 'INI-001', cible: 'INI-002' })).toMatchObject({ ok: false, erreur: { code: 'objet_introuvable' } })
    expect(await m.index.dependancesEntrantes('INI-002' as never)).toEqual([])
  })
})

/**
 * Deux portefeuilles : `digital` (INI-001, lots L1 et L2) et `finance` (INI-041). Les `placements` (début `AAAA-Tn`, durée en trimestres, par lot)
 * sont portés par les dates de l'initiative et de ses lots (UX-E12-F02) : aucune autre source de dates n'existe.
 */
const monde2 = async (placements: Record<string, [string, number]>, extra: Parameters<Monde['poser']> = [] as never) => {
  const m = monde()
  const date = (cle: string): object => {
    const p = placements[cle]
    return p === undefined ? {} : { demarrage: p[0], dureeTrimestres: p[1] }
  }
  const debuts = ['INI-001-L1', 'INI-001-L2'].flatMap((l) => (placements[l] === undefined ? [] : [placements[l][0]])).toSorted()
  await m.poser(
    initiative('INI-001', { demarrage: debuts[0] ?? null, lots: [lot('INI-001', 1, 'planifie', date('INI-001-L1')), lot('INI-001', 2, 'planifie', date('INI-001-L2'))], compteurLots: 2 }),
    initiative('INI-041', { portefeuille: 'finance', origine: 'dsi', ...date('INI-041') }),
    ...extra,
  )
  return m
}

describe('lireDependancesInitiative (F03 : dépend de, requis par)', () => {
  it('rend, par nœud, ce dont il dépend et ce qui en dépend, avec états et alertes sur la composition affichée', async () => {
    const m = await monde2({ 'INI-001-L1': ['2027-T2', 1], 'INI-001-L2': ['2027-T3', 1], 'INI-041': ['2027-T2', 1] })
    await declarerDependance(m.deps)({ source: 'INI-001-L1', cible: 'INI-041' })
    await declarerDependance(m.deps)({ source: 'INI-001-L2', cible: 'INI-001-L1', criticite: 'souhaitable' })
    const r = await lireDependancesInitiative(m.deps)({ id: INI })
    expect(r.ok).toBe(true)
    if (!r.ok) return
    expect(r.valeur.modifiable).toBe(true)
    expect(r.valeur.noeuds.map((n) => [n.noeud, n.genre, n.dependDe.length, n.requisPar.length])).toEqual([['INI-001', 'initiative', 0, 0], ['INI-001-L1', 'lot', 1, 1], ['INI-001-L2', 'lot', 1, 0]])
    const l1 = r.valeur.noeuds[1]
    expect(l1?.dependDe[0]).toMatchObject({ cible: 'INI-041', cibleTitre: 'Initiative INI-041', etat: 'non_tenue', entrePortefeuilles: true, ecartTrimestres: 1, dateTenable: '2027-T3', ecartJours: 90, alerte: { code: 'prerequis_non_tenu', niveau: 'rouge' } })
    expect(l1?.requisPar[0]).toMatchObject({ source: 'INI-001-L2', etat: 'tenue' })
    // Côté cible : INI-041 voit « requis par » INI-001-L1.
    const cote = await lireDependancesInitiative(m.deps)({ id: 'INI-041' as IniId })
    expect(cote.ok && cote.valeur.noeuds.map((n) => [n.noeud, n.requisPar.map((d) => d.source)])).toEqual([['INI-041', ['INI-001-L1']]])
  })
  it('rend en une réponse la période estimée des voisins sans portefeuille, d\'après les dates de l\'initiative et de ses lots (aucune lecture par voisin)', async () => {
    const m = monde()
    await m.poser(
      initiative('INI-001', { lots: [lot('INI-001', 1)], compteurLots: 1 }),
      initiative('INI-050', { portefeuille: null, dateSouhaitee: '2027-T1', dureeTrimestres: 3, lots: [lot('INI-050', 1, 'a_planifier', { dureeTrimestres: 2 }), lot('INI-050', 2)], compteurLots: 2 }),
      initiative('INI-060', { portefeuille: null, dateSouhaitee: '2027-T3', dureeTrimestres: 2 }),
    )
    await declarerDependance(m.deps)({ source: 'INI-001-L1', cible: 'INI-050-L2' })
    await declarerDependance(m.deps)({ source: 'INI-060', cible: 'INI-001-L1' })
    const r = await lireDependancesInitiative(m.deps)({ id: INI })
    // V4 : les dépendances d'une initiative sans portefeuille (INI-050, INI-060) sont calculées, comme celles des autres.
    expect(r.ok && r.valeur.noeuds.find((n) => n.noeud === 'INI-001-L1')?.dependDe.map((d) => d.cible)).toEqual(['INI-050-L2'])
    expect(r.ok && r.valeur.noeuds.find((n) => n.noeud === 'INI-001-L1')?.requisPar.map((d) => d.source)).toEqual(['INI-060'])
    expect(r.ok && r.valeur.periodesEstimees).toEqual({ 'INI-050-L2': { debut: '2027-T3', fin: '2027-T3' }, 'INI-060': { debut: '2027-T3', fin: '2027-T4' } })
  })
  it('une dépendance sur une initiative qui a des lots vise son dernier lot et se lit côté initiative', async () => {
    const m = await monde2({})
    await declarerDependance(m.deps)({ source: 'INI-041', cible: 'INI-001' })
    const r = await lireDependancesInitiative(m.deps)({ id: INI })
    expect(r.ok && r.valeur.noeuds.map((n) => [n.noeud, n.requisPar.map((d) => d.cibleResolue)])).toEqual([['INI-001', ['INI-001-L2']], ['INI-001-L1', []], ['INI-001-L2', ['INI-001-L2']]])
  })
  it('initiative inconnue : introuvable ; filtre invalide : validation', async () => {
    const m = await monde2({})
    expect(await lireDependancesInitiative(m.deps)({ id: 'INI-099' as IniId })).toMatchObject({ ok: false, erreur: { code: 'objet_introuvable' } })
    expect(await lireDependancesNonTenues(m.deps)({ portefeuille: 'x'.repeat(70) })).toMatchObject({ ok: false, erreur: { code: 'validation' } })
  })
  it('le lecteur lit sans pouvoir modifier', async () => {
    const l = monde(['lecteur'])
    await l.poser(initiative('INI-001'))
    const r = await lireDependancesInitiative(l.deps)({ id: INI })
    expect(r.ok && r.valeur.modifiable).toBe(false)
  })
})

describe('lireDependancesNonTenues (bloc du Flash) et écart assumé (RG-DEP-04)', () => {
  const declarer = async (m: Monde) => {
    await declarerDependance(m.deps)({ source: 'INI-001-L1', cible: 'INI-041' })
    await declarerDependance(m.deps)({ source: 'INI-001-L2', cible: 'INI-041', criticite: 'souhaitable' })
  }
  const placements: Record<string, [string, number]> = { 'INI-001-L1': ['2027-T2', 1], 'INI-001-L2': ['2027-T2', 1], 'INI-041': ['2027-T2', 1] }

  it('liste les alertes, rouges d\'abord, filtrables par portefeuille et origine de la source', async () => {
    const m = await monde2(placements)
    await declarer(m)
    const tout = await lireDependancesNonTenues(m.deps)()
    expect(tout.ok && [tout.valeur.rouges, tout.valeur.oranges]).toEqual([1, 1])
    expect(tout.ok && tout.valeur.dependances.map((d) => [d.source, d.alerte?.niveau])).toEqual([['INI-001-L1', 'rouge'], ['INI-001-L2', 'orange']])
    expect((await lireDependancesNonTenues(m.deps)({ portefeuille: 'finance' }))).toMatchObject({ ok: true, valeur: { dependances: [] } })
    expect((await lireDependancesNonTenues(m.deps)({ portefeuille: 'digital', origine: 'metier' }))).toMatchObject({ ok: true, valeur: { rouges: 1 } })
    expect((await lireDependancesNonTenues(m.deps)({ origine: 'dsi' }))).toMatchObject({ ok: true, valeur: { dependances: [] } })
  })
  it('sans dépendance non tenue : liste vide (état vide à l\'écran)', async () => {
    const m = await monde2(placements)
    expect(await lireDependancesNonTenues(m.deps)()).toMatchObject({ ok: true, valeur: { dependances: [], rouges: 0, oranges: 0 } })
  })
  it('requalifier la dépendance en souhaitable (écart assumé) fait passer l\'alerte de rouge à orange, sans la masquer', async () => {
    const m = await monde2(placements)
    await declarer(m)
    expect(await lireDependancesNonTenues(m.deps)()).toMatchObject({ ok: true, valeur: { rouges: 1, oranges: 1 } })
    const r = await declarerDependance(m.deps)({ source: 'INI-001-L1', cible: 'INI-041', criticite: 'souhaitable', justification: 'Écart assumé par le comité' })
    expect(r.ok).toBe(true)
    const apres = await lireDependancesNonTenues(m.deps)()
    expect(apres.ok && [apres.valeur.rouges, apres.valeur.oranges]).toEqual([0, 2])
    expect(apres.ok && apres.valeur.dependances.map((d) => d.alerte?.niveau)).toEqual(['orange', 'orange'])
  })
})

describe('alertes de dépendances dans l\'onglet Validation et dans les lots (F02)', () => {
  const placements: Record<string, [string, number]> = { 'INI-001-L1': ['2027-T2', 1], 'INI-001-L2': ['2027-T2', 1], 'INI-041': ['2027-T2', 1] }
  it('lireValidation ajoute les alertes de dépendances de l\'initiative (code, niveau, cible), rouges d\'abord', async () => {
    const m = await monde2(placements)
    await declarerDependance(m.deps)({ source: 'INI-001-L2', cible: 'INI-041', criticite: 'souhaitable' })
    await declarerDependance(m.deps)({ source: 'INI-001-L1', cible: 'INI-041' })
    const r = await lireValidation(m.deps)({ id: INI })
    expect(r.ok && r.valeur.alertes.filter((a) => a.code === 'prerequis_non_tenu')).toEqual([
      { code: 'prerequis_non_tenu', niveau: 'rouge', cible: 'INI-041' },
      { code: 'prerequis_non_tenu', niveau: 'orange', cible: 'INI-041' },
    ])
    const autre = await lireValidation(m.deps)({ id: 'INI-041' as IniId })
    expect(autre.ok && autre.valeur.alertes.some((a) => a.code === 'prerequis_non_tenu')).toBe(false)
  })
  it('lireLotsInitiative porte les alertes de dépendances par lot et la pire alerte dans la consolidation', async () => {
    const m = await monde2(placements)
    await declarerDependance(m.deps)({ source: 'INI-001-L1', cible: 'INI-041' })
    const r = await lireLotsInitiative(m.deps)({ id: INI })
    expect(r.ok && r.valeur.lots.map((l) => l.alertesDependances.map((a) => a.code))).toEqual([['prerequis_non_tenu'], []])
    expect(r.ok && r.valeur.consolidation.alerte).toBe('rouge')
  })
  it('sans dépendance, rien ne change : aucune alerte ajoutée', async () => {
    const m = await monde2(placements)
    const r = await lireValidation(m.deps)({ id: INI })
    expect(r.ok && r.valeur.alertes.every((a) => a.cible === undefined)).toBe(true)
  })
})
