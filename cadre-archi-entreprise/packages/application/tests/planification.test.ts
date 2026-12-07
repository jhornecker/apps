import { describe, expect, it } from 'vitest'
import type { ScnId } from '@cadre/domaine'
import { lirePlanification, ParametragePortefeuillesMemoire } from '../src/index.ts'
import { monde, objets, type Monde } from './outils.ts'

const PARAM = new ParametragePortefeuillesMemoire({ portefeuilles: [{ code: 'digital', libelle: 'Digital' }, { code: 'finance', libelle: 'Finance' }] })
const avecParam = (m: Monde) => ({ ...m.deps, portefeuilles: PARAM })
const S = (id: string) => id as ScnId
const ini = (id: string, surcharge: object = {}) => objets.initiative({ id, titre: `Initiative ${id}`, portefeuille: 'digital', origine: 'metier', ...surcharge })
const lot = (id: string, titre: string, statut = 'a_planifier') => ({ id, titre, statut })

const jeu = async (m: Monde, statut = 'brouillon') =>
  m.poser(
    ini('INI-001', { dateSouhaitee: '2027-T1' }),
    ini('INI-002', { dateSouhaitee: '2027-T1', lots: [lot('INI-002-L1', 'Un'), lot('INI-002-L2', 'Deux')], compteurLots: 2, liens: [{ type: 'depend_de', cible: 'INI-001' }] }),
    ini('INI-003', { dateSouhaitee: '2027-T3' }),
    ini('INI-004', { portefeuille: 'finance' }),
    objets.scenario({
      id: 'SCN-001', statut,
      placements: [
        { lot: 'INI-001', debut: '2027-T1', duree: 2 },
        { lot: 'INI-002-L1', debut: '2027-T2', duree: 1 },
        { lot: 'INI-002-L2', debut: '2027-T4', duree: 1 },
      ],
    }),
  )

describe('lirePlanification : blocs, bac, rangement (F01)', () => {
  it('rend les blocs par initiative (lots regroupés), le rangement, le bac trié par date souhaitée et la fenêtre de 24 mois', async () => {
    const m = monde(); await jeu(m)
    const r = await lirePlanification(avecParam(m))({ scenario: S('SCN-001') })
    if (!r.ok) throw new Error('lecture attendue')
    const v = r.valeur
    expect(v.fenetre.trimestres).toHaveLength(8)
    expect(v.fenetre.trimestres[0]).toBe('2027-T1')
    expect(v.initiatives.map((i) => [i.initiative, i.debut, i.duree, i.ligne, i.lots.length])).toEqual([
      ['INI-001', '2027-T1', 2, 0, 1],
      ['INI-002', '2027-T2', 3, 1, 2],
    ])
    expect(v.lignes).toBe(2)
    expect(v.initiatives[0]).toMatchObject({ origine: 'metier', titre: 'Initiative INI-001', souhaite: '2027-T1', horsFenetre: false })
    expect(v.bac.map((c) => [c.cle, c.souhaite, c.duree])).toEqual([['INI-003', '2027-T3', 1]])
    expect(v.lots.map((l) => l.cle)).toEqual(['INI-001', 'INI-002-L1', 'INI-002-L2'])
    expect(v.occupation.initiatives.enParallele.slice(0, 4)).toEqual([1, 2, 1, 1])
    expect(v.occupation.lots.livraisons.slice(0, 4)).toEqual([0, 2, 0, 1])
  })

  it('priorité et rang sur les blocs et dans le bac, bac trié par priorité et rang avant la date ; insight « P1 toutes démarrées »', async () => {
    const m = monde(); await jeu(m)
    await m.poser(
      ini('INI-001', { dateSouhaitee: '2027-T1', priorite: 'p1', rang: 1 }),
      ini('INI-003', { dateSouhaitee: '2027-T3', priorite: 'p2' }),
      ini('INI-005', { dateSouhaitee: '2028-T2', priorite: 'p1', rang: 2 }),
      ini('INI-006', { dateSouhaitee: '2027-T1', priorite: 'p3' }),
    )
    const r = await lirePlanification(avecParam(m))({ scenario: S('SCN-001') })
    if (!r.ok) throw new Error('lecture attendue')
    expect(r.valeur.initiatives[0]).toMatchObject({ initiative: 'INI-001', priorite: 'p1', rang: 1 })
    expect(r.valeur.bac.map((c) => [c.cle, c.priorite, c.rang])).toEqual([['INI-005', 'p1', 2], ['INI-003', 'p2', null], ['INI-006', 'p3', null]])
    expect(r.valeur.insights.bandeau.find((i) => i.code === 'p1_non_placees')?.params).toEqual({ n: 1, total: 2 })
    await m.poser(objets.scenario({ id: 'SCN-001', statut: 'brouillon', placements: [{ lot: 'INI-001', debut: '2027-T1', duree: 2 }, { lot: 'INI-005', debut: '2027-T4', duree: 1 }] }))
    const apres = await lirePlanification(avecParam(m))({ scenario: S('SCN-001') })
    expect(apres.ok && apres.valeur.insights.bandeau.find((i) => i.code === 'p1_demarrees')?.params).toEqual({ n: 2, trimestre: '2027-T4' })
  })

  it('insights calculés par le code : placées sur le total, dépendance tenue, retard cumulé, fin du plan', async () => {
    const m = monde(); await jeu(m)
    const r = await lirePlanification(avecParam(m))({ scenario: S('SCN-001') })
    if (!r.ok) throw new Error('lecture attendue')
    const { bandeau } = r.valeur.insights
    expect(bandeau.find((i) => i.code === 'placees')?.params).toEqual({ placees: 2, total: 3 })
    // INI-002 (début T2, fin T4) dépend de INI-001 (fin T2) : début strictement après la fin ? T2 n'est pas après T2 : non tenue.
    expect(bandeau.find((i) => i.code === 'dependances_non_tenues')).toMatchObject({ ton: 'alerte', params: { n: 1 } })
    expect(bandeau.find((i) => i.code === 'retard_cumule')?.params).toEqual({ trimestres: 1, initiatives: 1 })
    expect(bandeau.find((i) => i.code === 'fin_du_plan')?.params).toEqual({ trimestre: '2027-T4' })
    expect(r.valeur.initiatives[1]?.nonTenu).toBe('rouge')
    expect(r.valeur.lots.find((l) => l.cle === 'INI-002-L1')?.nonTenu).toBe('rouge')
  })

  it('une dépendance tenue (cible finie avant) ne lève rien ; décaler un lot recalcule à la lecture suivante', async () => {
    const m = monde(); await jeu(m)
    await m.poser(objets.scenario({ id: 'SCN-001', placements: [{ lot: 'INI-001', debut: '2027-T1', duree: 1 }, { lot: 'INI-002-L1', debut: '2027-T2', duree: 1 }] }))
    const r = await lirePlanification(avecParam(m))({ scenario: S('SCN-001') })
    expect(r.ok && r.valeur.insights.bandeau.find((i) => i.code === 'dependances_non_tenues')).toMatchObject({ ton: 'ok', params: { n: 0 } })
  })

  it('« modifiable » : brouillon et soumis pour architecte et porteur ; jamais élu ni archivé ; jamais un lecteur', async () => {
    for (const [statut, roles, attendu] of [['brouillon', ['architecte'], true], ['soumis', ['porteur'], true], ['elu', ['architecte'], false], ['archive', ['architecte'], false], ['brouillon', ['lecteur'], false]] as const) {
      const m = monde(roles); await jeu(m, statut)
      const r = await lirePlanification(avecParam(m))({ scenario: S('SCN-001') })
      expect(r.ok && r.valeur.modifiable).toBe(attendu)
    }
  })

  it('état de la roadmap : simulée pour un brouillon, officielle pour l’élu seul, absente pour une archive ; l’archive est lue avec ses propres placements', async () => {
    const m = monde(); await jeu(m)
    expect((await lirePlanification(avecParam(m))({ scenario: S('SCN-001') }))).toMatchObject({ ok: true, valeur: { etatRoadmap: 'simulee' } })
    const a = monde(); await jeu(a, 'archive')
    const r = await lirePlanification(avecParam(a))({ scenario: S('SCN-001') })
    expect(r).toMatchObject({ ok: true, valeur: { etatRoadmap: null } })
    expect(r.ok && r.valeur.initiatives).toHaveLength(2)
  })

  it('un lot hors fenêtre est marqué, un lot inconnu et un lot d’un autre portefeuille donnent des alertes sans refus', async () => {
    const m = monde(); await jeu(m)
    await m.poser(objets.scenario({ id: 'SCN-002', placements: [{ lot: 'INI-001', debut: '2031-T1', duree: 1 }, { lot: 'INI-099', debut: '2027-T1', duree: 1 }, { lot: 'INI-004', debut: '2027-T1', duree: 1 }] }))
    const r = await lirePlanification(avecParam(m))({ scenario: S('SCN-002'), annee: 2027 })
    if (!r.ok) throw new Error('lecture attendue')
    expect(r.valeur.initiatives.find((i) => i.initiative === 'INI-001')?.horsFenetre).toBe(true)
    expect(r.valeur.alertes.map((a) => `${a.code}:${a.lot}`).sort()).toEqual(['hors_horizon:INI-001', 'lot_hors_portefeuille:INI-004', 'lot_inconnu:INI-099'])
    expect(r.valeur.initiatives.map((i) => i.initiative)).not.toContain('INI-099')
  })

  it('l’année demandée décale la fenêtre ; sans placement, l’année du jour', async () => {
    const m = monde(); await jeu(m)
    expect((await lirePlanification(avecParam(m))({ scenario: S('SCN-001'), annee: 2028 }))).toMatchObject({ ok: true, valeur: { fenetre: { annee: 2028 } } })
    await m.poser(objets.scenario({ id: 'SCN-003' }))
    const r = await lirePlanification(avecParam(m))({ scenario: S('SCN-003') })
    expect(r.ok && r.valeur.fenetre.annee).toBe(2026)
    expect(r.ok && r.valeur.insights.lecture).toEqual([])
  })

  it('adhérence : deux initiatives qui touchent la même application se chevauchent', async () => {
    const m = monde()
    const touche = { type: 'touche', cible: 'APP-001', nature: 'modifie' }
    await m.poser(
      ini('INI-001', { liens: [touche] }), ini('INI-002', { liens: [touche] }),
      objets.scenario({ placements: [{ lot: 'INI-001', debut: '2027-T1', duree: 2 }, { lot: 'INI-002', debut: '2027-T2', duree: 2 }] }),
    )
    const r = await lirePlanification(avecParam(m))({ scenario: S('SCN-001') })
    if (!r.ok) throw new Error('lecture attendue')
    const c = r.valeur.insights.bandeau.find((i) => i.code === 'adherence_chevauchement')
    expect(c?.params).toMatchObject({ a: 'INI-001', b: 'INI-002', trimestre: '2027-T2' })
  })

  it('vue dépendances : chaînes de lots, tenons entre lots du scénario, insights ; non tenue = lien rouge ; étiquette vers un autre portefeuille', async () => {
    const m = monde()
    await m.poser(
      ini('INI-001', { titre: 'Socle', lots: [lot('INI-001-L1', 'Un'), lot('INI-001-L2', 'Deux')], compteurLots: 2 }),
      ini('INI-002', { titre: 'Portail', lots: [lot('INI-002-L1', 'Un')], compteurLots: 1, liens: [] }),
      ini('INI-003', { titre: 'Libre' }),
      ini('INI-009', { portefeuille: 'finance', titre: 'Comptabilité', dateSouhaitee: '2027-T1', demarrage: '2027-T1' }),
      objets.scenario({
        placements: [
          { lot: 'INI-001-L1', debut: '2027-T1', duree: 1 }, { lot: 'INI-001-L2', debut: '2027-T2', duree: 1 },
          { lot: 'INI-002-L1', debut: '2027-T2', duree: 1 }, { lot: 'INI-003', debut: '2027-T1', duree: 1 },
        ],
      }),
    )
    // INI-002-L1 attend INI-001-L2 (qui finit en même temps : non tenue) ; INI-001-L2 attend INI-001-L1 (tenue) ; INI-003 attend INI-009 (autre portefeuille, à sa date souhaitée T1 2027 : INI-003 démarre en même temps, non tenue)
    await m.poser(
      ini('INI-001', { titre: 'Socle', lots: [lot('INI-001-L1', 'Un'), { ...lot('INI-001-L2', 'Deux'), liens: [{ type: 'depend_de', cible: 'INI-001-L1' }] }], compteurLots: 2 }),
      ini('INI-002', { titre: 'Portail', lots: [{ ...lot('INI-002-L1', 'Un'), liens: [{ type: 'depend_de', cible: 'INI-001-L2' }] }], compteurLots: 1 }),
      ini('INI-003', { titre: 'Libre', liens: [{ type: 'depend_de', cible: 'INI-009' }] }),
    )
    const r = await lirePlanification(avecParam(m))({ scenario: S('SCN-001') })
    if (!r.ok) throw new Error('lecture attendue')
    const d = r.valeur.dependances
    expect(d.lignes.map((l) => [l.genre, l.lots.join(' ')])).toEqual([['chaine', 'INI-001-L1 INI-001-L2'], ['chaine', 'INI-002-L1'], ['libre', 'INI-003']])
    expect(d.liens).toEqual([{ source: 'INI-001-L2', cible: 'INI-001-L1', nonTenu: null }, { source: 'INI-002-L1', cible: 'INI-001-L2', nonTenu: 'rouge' }])
    expect(d.lignes[0]).toMatchObject({ titre: 'Socle', initiatives: ['INI-001'], tailleChaine: 3 })
    expect(d.externes).toEqual([{ source: 'INI-003', cible: 'INI-009', cibleInitiative: 'INI-009', cibleTitre: 'Comptabilité', portefeuille: 'finance', nonTenu: 'rouge' }])
    expect(d.insights.bandeau.map((i) => i.code)).toContain('lots_ranges')
    expect(d.insights.lecture.map((i) => i.code)).toContain('chaines_critiques')
    expect(r.valeur.lots.find((l) => l.cle === 'INI-002-L1')?.nonTenu).toBe('rouge')
  })

  it('refus : scénario introuvable, identifiant ou année invalides', async () => {
    const m = monde()
    expect(await lirePlanification(avecParam(m))({ scenario: S('SCN-099') })).toMatchObject({ ok: false, erreur: { code: 'objet_introuvable' } })
    expect(await lirePlanification(avecParam(m))({ scenario: S('../x') })).toMatchObject({ ok: false, erreur: { code: 'validation' } })
    expect(await lirePlanification(avecParam(m))({ scenario: S('SCN-001'), annee: 1500 })).toMatchObject({ ok: false, erreur: { code: 'validation' } })
  })
})

describe('lirePlanification : taille, minimum et reste à découper', () => {
  it('un bloc dit sa durée minimale (somme des lots) et son reste à découper (taille au-delà des lots) ; sans lot, minimum 1 et pas de reste', async () => {
    const m = monde()
    await m.poser(
      ini('INI-001', { dateSouhaitee: '2027-T1', dureeTrimestres: 3 }),
      ini('INI-002', { dateSouhaitee: '2027-T1', dureeTrimestres: 6, lots: [{ ...lot('INI-002-L1', 'Un'), dureeTrimestres: 2 }, { ...lot('INI-002-L2', 'Deux'), dureeTrimestres: 1 }], compteurLots: 2 }),
      objets.scenario({ id: 'SCN-001', placements: [{ lot: 'INI-001', debut: '2027-T1', duree: 3 }, { lot: 'INI-002-L1', debut: '2027-T1', duree: 2 }, { lot: 'INI-002-L2', debut: '2027-T3', duree: 1 }] }),
    )
    const r = await lirePlanification(avecParam(m))({ scenario: S('SCN-001') })
    if (!r.ok) throw new Error('lecture attendue')
    expect(r.valeur.initiatives.map((i) => [i.initiative, i.minimum, i.reste])).toEqual([['INI-001', 1, 0], ['INI-002', 3, 3]])
  })
})
