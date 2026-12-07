import type { Composition } from '@cadre/domaine'
import { describe, expect, it } from 'vitest'
import { DepotDocumentsFigesMemoire, lireRoadmapVues, ParametragePortefeuillesMemoire } from '../src/index.ts'
import { monde, objets, type Monde } from './outils.ts'

const PARAM = new ParametragePortefeuillesMemoire({ portefeuilles: [{ code: 'digital', libelle: 'Digital' }, { code: 'finance', libelle: 'Finance' }, { code: 'data', libelle: 'Data' }] })
const avec = (m: Monde) => ({ ...m.deps, portefeuilles: PARAM, compositions: new DepotDocumentsFigesMemoire<Composition>() })
const ini = (id: string, portefeuille: string, surcharge: object = {}) => objets.initiative({ id, titre: `Initiative ${id}`, portefeuille, origine: 'metier', ...surcharge })
const DEC = 'DEC-001'

/**
 * Dates des initiatives (UX-E12-F01, aucun scénario) : INI-009 attend INI-041 de Finance ; Data est datée sur ses dates souhaitées de l'ancien jeu.
 * INI-009 démarre en 2027-T3, INI-041 finit en 2028-T2 : correspondance non tenue de 3 trimestres.
 */
const jeu = async (m: Monde) =>
  m.poser(
    ini('INI-009', 'digital', { demarrage: '2027-T3', dureeTrimestres: 2, liens: [{ type: 'depend_de', cible: 'INI-041' }] }),
    ini('INI-012', 'digital', { demarrage: '2027-T1', dureeTrimestres: 3, origine: 'modernisation', portes: { a: { issue: 'go', decision: DEC, franchieLe: '2027-03-15' }, b: { prevue: '2027-09-01' } } }),
    ini('INI-041', 'finance', { demarrage: '2027-T2', dureeTrimestres: 5, origine: 'technique' }),
    ini('INI-043', 'finance', { demarrage: '2027-T1', dureeTrimestres: 4, origine: 'reglementaire' }),
    ini('INI-050', 'data', { dateSouhaitee: '2027-T1', demarrage: '2027-T1', origine: 'technique' }),
    ini('INI-053', 'data', { dateSouhaitee: '2028-T3', demarrage: '2028-T3', liens: [{ type: 'depend_de', cible: 'INI-043' }] }),
  )

const lire = async (m: Monde, entree: Parameters<ReturnType<typeof lireRoadmapVues>>[0] = {}) => {
  const r = await lireRoadmapVues(avec(m))(entree)
  if (!r.ok) throw new Error(`lecture attendue : ${JSON.stringify(r.erreur)}`)
  return r.valeur
}

describe('lireRoadmapVues : vue simplifiée agrégée (F01)', () => {
  it('une bande par portefeuille du paramétrage, état calculé, fenêtre de 24 mois', async () => {
    const m = monde(); await jeu(m)
    const v = await lire(m)
    expect(v.bandes.map((b) => b.portefeuille)).toEqual(['digital', 'finance', 'data'])
    expect(v.etat).toBe('officielle')
    expect(v.raisons).toEqual({ simules: [], nonArbitres: [] })
    expect(v.fenetre.trimestres).toHaveLength(8)
    expect(v.fenetre.annee).toBe(2027)
    expect(v.selection).toEqual([{ portefeuille: 'digital', choix: 'initiatives' }, { portefeuille: 'finance', choix: 'initiatives' }, { portefeuille: 'data', choix: 'initiatives' }])
  })

  it('une initiative à dater : non arbitrée, sans barre ; le portefeuille est cité et compté dans les insights', async () => {
    const m = monde(); await jeu(m)
    await m.poser(ini('INI-060', 'data', { dateSouhaitee: '2027-T2' }))
    const v = await lire(m)
    expect(v.etat).toBe('non_arbitree')
    expect(v.raisons.nonArbitres).toEqual(['data'])
    expect(v.bandes[2]?.barres.map((b) => b.initiative)).toEqual(['INI-050', 'INI-053'])
    expect(v.insights.simplifiee.bandeau.map((i) => i.code)).toContain('roadmap_non_arbitres')
  })

  it('rend les barres rangées par bande ; le pointillé ne concerne que les dates souhaitées', async () => {
    const m = monde(); await jeu(m)
    const v = await lire(m)
    const digital = v.bandes[0]
    expect(digital?.barres.map((b) => [b.initiative, b.debut, b.duree, b.fin, b.ligne, b.pointille])).toEqual([['INI-009', '2027-T3', 2, '2027-T4', 1, false], ['INI-012', '2027-T1', 3, '2027-T3', 0, false]])
  })

  it('un portefeuille non arbitré affiche ses dates souhaitées en pointillé', async () => {
    const m = monde(); await jeu(m)
    const data = (await lire(m, { selection: [{ portefeuille: 'data', choix: 'souhaite' }] })).bandes[2]
    expect(data?.source).toEqual({ type: 'souhaite' })
    expect(data?.barres.every((b) => b.pointille)).toBe(true)
    expect(data?.barres.map((b) => b.initiative)).toEqual(['INI-050', 'INI-053'])
  })

  it('badge ⛓ : la source d\'une dépendance non tenue entre portefeuilles ; badge ⚠ absent sans adhérence', async () => {
    const m = monde(); await jeu(m)
    const v = await lire(m)
    const b009 = v.bandes[0]?.barres.find((b) => b.initiative === 'INI-009')
    expect(b009?.nonTenu).toBe('rouge')
    expect(v.bandes[1]?.barres.find((b) => b.initiative === 'INI-041')?.nonTenu).toBeNull()
    expect(v.bandes.flatMap((b) => b.barres).every((b) => b.adherences === 0)).toBe(true)
  })

  it('badge ⚠ : deux initiatives qui touchent la même application se chevauchent', async () => {
    const m = monde(); await jeu(m)
    const touche = { type: 'touche', cible: 'APP-001', nature: 'modifie' }
    await m.poser(ini('INI-030', 'digital', { demarrage: '2027-T1', dureeTrimestres: 2, liens: [touche] }), ini('INI-031', 'finance', { demarrage: '2027-T2', dureeTrimestres: 2, liens: [touche] }))
    const v = await lire(m)
    expect(v.bandes.flatMap((b) => b.barres).filter((b) => b.adherences > 0).map((b) => b.initiative)).toEqual(['INI-030', 'INI-031'])
  })

  it('losanges de porte : plein si franchie, vide si prévue, avec leur position dans la fenêtre', async () => {
    const m = monde(); await jeu(m)
    const b = (await lire(m)).bandes[0]?.barres.find((x) => x.initiative === 'INI-012')
    expect(b?.maturite).toBe('macro')
    expect(b?.losanges.map((l) => [l.porte, l.etat, l.date])).toEqual([['a', 'franchie', '2027-03-15'], ['b', 'prevue', '2027-09-01']])
    expect(b?.losanges[0]?.mois).toBeCloseTo(2.45, 1)
    expect(b?.losanges[1]?.mois).toBeCloseTo(8, 0)
  })

  it('un losange hors fenêtre n\'est pas positionné, sans erreur', async () => {
    const m = monde(); await jeu(m)
    const v = await lire(m, { annee: 2028 })
    expect(v.fenetre.annee).toBe(2028)
    const b = v.bandes[0]?.barres.find((x) => x.initiative === 'INI-012')
    expect(b?.losanges[0]?.mois).toBeNull()
  })

  it('filtre de maturité du chiffrage : ne garde que les initiatives de cette maturité, le verdict reste complet', async () => {
    const m = monde(); await jeu(m)
    const v = await lire(m, { maturite: 'macro' })
    expect(v.bandes.flatMap((b) => b.barres).map((b) => b.initiative)).toEqual(['INI-012'])
    expect(v.affichees).toBe(1)
    expect(v.total).toBe(6)
    expect(v.insights.simplifiee.bandeau.find((i) => i.code === 'roadmap_non_tenues')?.params).toEqual({ n: 1 })
    expect(v.filtres).toEqual({ origine: null, maturite: 'macro', priorite: null })
    expect((await lire(m, { maturite: 'fermee' })).affichees).toBe(0)
  })

  it('priorité et rang sur chaque barre, filtre de priorité, insight « N P1 dont M démarrent »', async () => {
    const m = monde(); await jeu(m)
    await m.poser(ini('INI-009', 'digital', { demarrage: '2027-T3', dureeTrimestres: 2, priorite: 'p1', rang: 2, liens: [{ type: 'depend_de', cible: 'INI-041' }] }), ini('INI-012', 'digital', { demarrage: '2027-T1', dureeTrimestres: 3, priorite: 'p1', rang: 1, origine: 'modernisation' }), ini('INI-041', 'finance', { demarrage: '2027-T2', dureeTrimestres: 5, priorite: 'p2', origine: 'technique' }))
    const v = await lire(m)
    expect(v.bandes[0]?.barres.map((b) => [b.initiative, b.priorite, b.rang])).toEqual([['INI-009', 'p1', 2], ['INI-012', 'p1', 1]])
    expect(v.bandes[1]?.barres.find((b) => b.initiative === 'INI-041')).toMatchObject({ priorite: 'p2', rang: null })
    expect(v.insights.simplifiee.bandeau.find((i) => i.code === 'roadmap_p1')?.params).toEqual({ n: 2, m: 1, trimestre: '2027-T1' })
    const p1 = await lire(m, { priorite: 'p1' })
    expect(p1.bandes.flatMap((b) => b.barres).map((b) => b.initiative)).toEqual(['INI-009', 'INI-012'])
    expect(p1.filtres.priorite).toBe('p1')
    expect(p1.total).toBe(6)
    expect((await lire(m, { priorite: 'p3' })).bandes.flatMap((b) => b.barres).map((b) => b.initiative)).toContain('INI-043')
  })

  it('filtre d\'origine', async () => {
    const m = monde(); await jeu(m)
    const v = await lire(m, { origine: 'technique' })
    expect(v.bandes.flatMap((b) => b.barres).map((b) => b.initiative)).toEqual(['INI-041', 'INI-050'])
  })

  it('insights calculés : initiatives, non tenues, phrase de la correspondance non tenue', async () => {
    const m = monde(); await jeu(m)
    const { simplifiee } = (await lire(m)).insights
    expect(simplifiee.bandeau.map((i) => i.code)).toEqual(['roadmap_initiatives', 'roadmap_non_tenues'])
    expect(simplifiee.bandeau[0]?.params).toEqual({ n: 6, portefeuilles: 3 })
    expect(simplifiee.lecture[0]).toMatchObject({ code: 'roadmap_attend', params: { attend: 'INI-009', fournit: 'INI-041', fin: '2028-T2' } })
  })

  it('une sélection simulée rend l\'état « simulée » ; un choix invalide ne bloque pas', async () => {
    const m = monde(); await jeu(m)
    await m.poser(objets.scenario({ id: 'SCN-003', portefeuille: 'digital', statut: 'brouillon', placements: [{ lot: 'INI-009', debut: '2028-T3', duree: 1 }] }))
    const v = await lire(m, { selection: [{ portefeuille: 'digital', choix: 'SCN-003' as never }, { portefeuille: 'finance', choix: 'SCN-999' as never }] })
    expect(v.etat).toBe('simulee')
    expect(v.bandes[0]?.source).toMatchObject({ type: 'scenario', id: 'SCN-003' })
    expect(v.bandes[1]?.alerte).toBe('choix_invalide')
    // INI-009 démarre après INI-041 : plus de correspondance non tenue.
    expect(v.correspondances[0]?.etat).toBe('tenue')
  })

  it('une composition enregistrée inconnue : objet introuvable ; entrée invalide : erreur de validation', async () => {
    const m = monde(); await jeu(m)
    expect(await lireRoadmapVues(avec(m))({ composition: 'CMP-2026-01' as never })).toMatchObject({ ok: false, erreur: { code: 'objet_introuvable' } })
    expect(await lireRoadmapVues(avec(m))({ annee: 1 })).toMatchObject({ ok: false, erreur: { code: 'validation' } })
  })

  it('référentiel vide : une bande par portefeuille, aucune barre, rien ne plante', async () => {
    const m = monde()
    const v = await lire(m)
    expect(v.bandes.every((b) => b.barres.length === 0 && b.lignes === 0)).toBe(true)
    expect(v.insights.simplifiee.lecture).toEqual([])
    expect(v.fenetre.annee).toBe(2026)
  })

  it('une extension Capacité inactive ne laisse aucune trace dans la lecture', async () => {
    const m = monde(); await jeu(m)
    expect(JSON.stringify(await lire(m))).not.toMatch(/capacite|squad/i)
  })

  it('tout rôle reconnu lit', async () => {
    for (const role of ['architecte', 'decideur', 'porteur', 'lecteur'] as const) {
      const m = monde([role]); await jeu(m)
      expect((await lireRoadmapVues(avec(m))()).ok).toBe(true)
    }
  })
})

describe('lireRoadmapVues : vue dépendances (F02)', () => {
  it('correspondance non tenue : fournit, attend, écart en mois, date tenable, jours pour l\'arbitrage', async () => {
    const m = monde(); await jeu(m)
    const v = await lire(m)
    const c = v.correspondances.find((x) => x.attend === 'INI-009')
    expect(c).toMatchObject({ fournit: 'INI-041', etat: 'non_tenue', niveau: 'rouge', fournitPortefeuille: 'finance', attendPortefeuille: 'digital', fournitTitre: 'Initiative INI-041', attendTitre: 'Initiative INI-009' })
    expect(c?.ecartTrimestres).toBeGreaterThan(0)
    expect(c?.ecartMois).toBe((c?.ecartTrimestres ?? 0) * 3)
    expect(c?.ecartJours).toBe((c?.ecartTrimestres ?? 0) * 90)
    expect(c?.dateTenable).not.toBeNull()
  })

  it('correspondance tenue (Data attend Finance) avec sa marge ; matrice des flux', async () => {
    const m = monde(); await jeu(m)
    const v = await lire(m)
    const c = v.correspondances.find((x) => x.attend === 'INI-053')
    expect(c).toMatchObject({ fournit: 'INI-043', etat: 'tenue', niveau: null })
    expect(c?.margeMois).toBeGreaterThan(0)
    expect(v.flux.cellules).toEqual([
      { fournit: 'finance', attend: 'data', n: 1, nonTenues: 0, tenues: 1 },
      { fournit: 'finance', attend: 'digital', n: 1, nonTenues: 1, tenues: 0 },
    ])
    expect(v.flux.centre?.portefeuille).toBe('finance')
  })

  it('initiatives sans correspondance ni adhérence : masquées et comptées ; les autres ont une ligne de métro', async () => {
    const m = monde(); await jeu(m)
    const v = await lire(m)
    const toutes = v.bandes.flatMap((b) => b.barres)
    expect(toutes.filter((b) => b.enRelation).map((b) => b.initiative).sort()).toEqual(['INI-009', 'INI-041', 'INI-043', 'INI-053'])
    expect(v.masquees).toBe(2)
    expect(toutes.filter((b) => !b.enRelation).every((b) => b.ligneMetro === -1)).toBe(true)
    expect(toutes.filter((b) => b.enRelation).every((b) => b.ligneMetro >= 0)).toBe(true)
  })

  it('nœud : une initiative qui cumule correspondance et adhérence', async () => {
    const m = monde(); await jeu(m)
    const touche = { type: 'touche', cible: 'APP-001', nature: 'modifie' }
    await m.poser(ini('INI-009', 'digital', { demarrage: '2027-T3', dureeTrimestres: 2, liens: [{ type: 'depend_de', cible: 'INI-041' }, touche] }), ini('INI-031', 'finance', { demarrage: '2027-T3', dureeTrimestres: 2, liens: [touche] }))
    const v = await lire(m)
    expect(v.noeuds[0]).toMatchObject({ initiative: 'INI-009', correspondances: 1, adherences: 1 })
    expect(v.insights.dependances.bandeau.find((i) => i.code === 'noeuds')?.params).toMatchObject({ n: 1, initiative: 'INI-009' })
  })

  it('une dépendance interne à un portefeuille n\'est pas une correspondance', async () => {
    const m = monde()
    await m.poser(ini('INI-001', 'digital', { demarrage: '2027-T1' }), ini('INI-002', 'digital', { demarrage: '2027-T2', liens: [{ type: 'depend_de', cible: 'INI-001' }] }))
    const v = await lire(m)
    expect(v.correspondances).toEqual([])
    expect(v.insights.dependances.bandeau.map((i) => i.code)).toEqual(['correspondances'])
  })
})
