import { describe, expect, it } from 'vitest'
import type { ScnId } from '@cadre/domaine'
import { comparerAvecCliche, creerCliche, enregistrerComposition, lireCliche, listerCliches, ParametragePortefeuillesMemoire, placerLot, changerStatutScenario, IdentiteMemoire } from '../src/index.ts'
import { monde, objets, type Monde } from './outils.ts'

const PARAM = new ParametragePortefeuillesMemoire({ portefeuilles: [{ code: 'digital', libelle: 'Digital' }, { code: 'finance', libelle: 'Finance' }] })
const avec = (m: Monde) => ({ ...m.deps, portefeuilles: PARAM })
const jeu = (m: Monde) =>
  m.poser(
    objets.initiative({ id: 'INI-001', portefeuille: 'digital', dateSouhaitee: '2027-T1', demarrage: '2027-T1', lots: [{ id: 'INI-001-L1', titre: 'Un', statut: 'a_planifier', dureeTrimestres: 2, liens: [{ type: 'depend_de', cible: 'INI-002', nature: 'fin_debut', criticite: 'bloquante' }] }], compteurLots: 1 }),
    objets.initiative({ id: 'INI-002', portefeuille: 'finance', dateSouhaitee: '2027-T3', demarrage: '2027-T3' }),
    objets.scenario({ id: 'SCN-001', statut: 'elu', placements: [{ lot: 'INI-001-L1', debut: '2027-T1', duree: 2 }] }),
    objets.scenario({ id: 'SCN-002', statut: 'brouillon', placements: [{ lot: 'INI-001-L1', debut: '2028-T1', duree: 1 }] }),
  )

describe('creerCliche (F03) : manuel, motif obligatoire, écrit une fois', () => {
  it('fige la roadmap affichée : état, composition, placements, dépendances, consolidation ; auteur et date du serveur', async () => {
    const m = monde(); await jeu(m)
    const r = await creerCliche(avec(m))({ motif: 'Comité DSI de décembre' })
    expect(r).toMatchObject({
      ok: true,
      valeur: { id: 'CLI-2026-01', date: '2026-11-29', auteur: 'a.durand', motif: 'Comité DSI de décembre', etat: 'officielle', nonArbitres: [], verdicts: [] },
    })
    const c = r.ok ? r.valeur : undefined
    expect(c?.portefeuilles[0]).toMatchObject({ source: 'initiatives', scenario: null, lots: [{ lot: 'INI-001-L1', debut: '2027-T1', fin: '2027-T2', dependances: [{ cible: 'INI-002', nature: 'fin_debut', criticite: 'bloquante' }] }] })
    expect(c?.portefeuilles[1]).toMatchObject({ source: 'initiatives', lots: [{ lot: 'INI-002', debut: '2027-T3' }] })
    expect(c?.initiatives.find((i) => i.id === 'INI-001')).toMatchObject({ periode: { debut: '2027-T1', fin: '2027-T2' }, priorite: 'p3', rang: null })
  })
  it('motif obligatoire (vide, blanc, trop long) ; sélection et composition ensemble refusées', async () => {
    const m = monde(); await jeu(m)
    for (const motif of ['', '   ', 'x'.repeat(501)]) expect(await creerCliche(avec(m))({ motif }), motif.length.toString()).toMatchObject({ ok: false, erreur: { code: 'validation' } })
    expect(await creerCliche(avec(m))({ motif: '' })).toMatchObject({ erreur: { detail: 'motif_requis' } })
    expect(await creerCliche(avec(m))({ motif: 'x', selection: [], composition: 'CMP-2026-01' })).toMatchObject({ ok: false, erreur: { detail: 'selection_ou_composition' } })
    expect(await m.deps.cliches.lister()).toEqual([])
  })
  it('fige une simulation (sélection) ou une composition enregistrée', async () => {
    const m = monde(); await jeu(m)
    const sim = await creerCliche(avec(m))({ motif: 'Simulation', selection: [{ portefeuille: 'digital', choix: 'SCN-002' as ScnId }] })
    expect(sim).toMatchObject({ ok: true, valeur: { etat: 'simulee', simules: ['digital'], composition: [{ portefeuille: 'digital', choix: 'SCN-002' }, { portefeuille: 'finance', choix: 'initiatives' }] } })
    await enregistrerComposition(avec(m))({ titre: 'Comité', selection: [{ portefeuille: 'digital', choix: 'SCN-002' as ScnId }] })
    const enr = await creerCliche(avec(m))({ motif: 'Depuis la composition', composition: 'CMP-2026-01' })
    expect(enr).toMatchObject({ ok: true, valeur: { id: 'CLI-2026-02', etat: 'simulee' } })
    expect(await creerCliche(avec(m))({ motif: 'x', composition: 'CMP-2026-09' })).toMatchObject({ ok: false, erreur: { code: 'objet_introuvable' } })
  })
  it('numérote dans l\'année, jamais deux fois le même ID, même en concurrence', async () => {
    const m = monde(); await jeu(m)
    const rs = await Promise.all([1, 2, 3].map((n) => creerCliche(avec(m))({ motif: `M${String(n)}` })))
    expect(rs.map((r) => r.ok && r.valeur.id).sort()).toEqual(['CLI-2026-01', 'CLI-2026-02', 'CLI-2026-03'])
  })
  it('architecte seulement ; dépôt absent : erreur claire', async () => {
    for (const roles of [['porteur'], ['decideur'], ['lecteur']] as const) expect(await creerCliche(avec(monde(roles)))({ motif: 'x' }), roles.join()).toMatchObject({ ok: false, erreur: { code: 'non_autorise' } })
    expect(await creerCliche({ ...avec(monde()), cliches: undefined })({ motif: 'x' })).toMatchObject({ ok: false, erreur: { detail: 'depot_absent' } })
  })
  it('aucun autre use case ne crée de cliché : planifier, élire ou composer n\'écrit rien', async () => {
    const m = monde(); await jeu(m)
    await placerLot(avec(m))({ id: 'SCN-002' as ScnId, lot: 'INI-001-L1', debut: '2028-T2', duree: 1 })
    await changerStatutScenario(avec(m))({ id: 'SCN-002' as ScnId, vers: 'soumis' })
    expect(await m.deps.cliches.lister()).toEqual([])
  })
})

describe('un cliché ne bouge plus ; comparer à un cliché', () => {
  it('modifier ou archiver un scénario ensuite ne change pas le cliché ; la comparaison montre le glissement', async () => {
    const m = monde(); await jeu(m)
    const fige = await creerCliche(avec(m))({ motif: 'Avant' })
    const avant = JSON.stringify(fige.ok ? fige.valeur : null)
    // Le scénario élu est dupliqué puis modifié dans la copie, qui est choisie en simulation.
    await placerLot(avec(m))({ id: 'SCN-002' as ScnId, lot: 'INI-001-L1', debut: '2028-T1', duree: 3 })
    await m.poser(objets.scenario({ id: 'SCN-001', statut: 'archive', placements: [] }))
    const relu = await lireCliche(avec(m))({ id: 'CLI-2026-01' })
    expect(JSON.stringify(relu.ok ? relu.valeur : null)).toBe(avant)
    const cmp = await comparerAvecCliche(avec(m))({ id: 'CLI-2026-01', selection: [{ portefeuille: 'digital', choix: 'SCN-002' as ScnId }] })
    expect(cmp.ok && cmp.valeur.comparaison).toMatchObject({
      glisses: [{ lot: 'INI-001-L1', ecartDebut: 4, ecartFin: 5 }], apparus: [], disparus: [], inchanges: 1, etat: { avant: 'officielle', apres: 'simulee' },
    })
    expect(cmp.ok && cmp.valeur.cliche).toMatchObject({ id: 'CLI-2026-01', motif: 'Avant' })
  })
  it('apparu et disparu : un lot placé depuis, un lot retiré depuis', async () => {
    const m = monde(); await jeu(m)
    await creerCliche(avec(m))({ motif: 'Avant' })
    await m.poser(objets.initiative({ id: 'INI-001', portefeuille: 'digital', demarrage: null }), objets.initiative({ id: 'INI-009', portefeuille: 'digital', demarrage: '2027-T1' }))
    const cmp = await comparerAvecCliche(avec(m))({ id: 'CLI-2026-01' })
    expect(cmp.ok && cmp.valeur.comparaison.apparus.map((l) => l.lot)).toEqual(['INI-009'])
    expect(cmp.ok && cmp.valeur.comparaison.disparus.map((l) => l.lot)).toEqual(['INI-001-L1'])
  })
  it('liste du plus récent au plus ancien ; lecture ouverte à tout rôle ; ID invalide, absent : refus nets', async () => {
    const m = monde(); await jeu(m)
    await creerCliche(avec(m))({ motif: 'Un' }); await creerCliche(avec(m))({ motif: 'Deux' })
    const lecteur = { ...avec(m), identite: IdentiteMemoire.avecRoles('l.petit', 'lecteur') }
    const l = await listerCliches(lecteur)()
    expect(l.ok && l.valeur.map((c) => [c.id, c.motif])).toEqual([['CLI-2026-02', 'Deux'], ['CLI-2026-01', 'Un']])
    expect((await lireCliche(lecteur)({ id: 'CLI-2026-01' })).ok).toBe(true)
    expect(await lireCliche(lecteur)({ id: '../x' })).toMatchObject({ ok: false, erreur: { detail: 'id_invalide' } })
    expect(await lireCliche(lecteur)({ id: 'CLI-2026-09' })).toMatchObject({ ok: false, erreur: { code: 'objet_introuvable' } })
    expect(await comparerAvecCliche(lecteur)({ id: 'CLI-2026-09' })).toMatchObject({ ok: false, erreur: { code: 'objet_introuvable' } })
  })
})
