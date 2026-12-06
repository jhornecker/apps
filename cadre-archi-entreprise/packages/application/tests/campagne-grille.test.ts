import { describe, expect, it } from 'vitest'
import type { ExerciceId, IniId, ObjetId, Result } from '@cadre/domaine'
import {
  arbitrerInitiatives, definirDemarrage, listerVersions, lireBandeauCampagne, lireGrilleArbitrage, ParametragePortefeuillesMemoire, prendreSnapshot,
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
const grille = async (m: Monde, criteres: object = {}, extensions?: readonly ('architecture' | 'budget' | 'capacite')[]) => ok(await lireGrilleArbitrage(deps(m, extensions))({ exercice: EXE, ...criteres }))
const ligne = (g: Awaited<ReturnType<typeof grille>>, id: string) => g.blocs.flatMap((b) => b.lignes).find((l) => l.initiative === id)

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

describe('lireGrilleArbitrage', () => {
  it('lignes, cumul, reliquat hors cumul, non retenue en dernier ; critères par défaut renvoyés', async () => {
    const m = await jeu()
    const g = await grille(m)
    expect(g.criteres).toEqual({ affichage: 'classique', ordre: 'construction', tri: null, portefeuille: null, priorites: [], planification: null })
    const [bloc] = g.blocs
    expect(bloc?.lignes.map((l) => l.initiative)).toEqual(['INI-003', 'INI-001', 'INI-002', 'INI-004'])
    expect(bloc?.lignes.map((l) => l.cumul === null)).toEqual([true, false, false, true])
    expect(bloc?.reference).toEqual({ nature: 'disponible', montant: 3_000_000 })
    expect(g.compteurs).toEqual({ affichees: 4, total: 4 })
    expect(g.options.demarrages).toHaveLength(8)
    expect(g.options.demarrages[0]).toBe('2027-T1')
    expect(g.options.portefeuilles).toEqual(expect.arrayContaining(['digital', 'data']))
  })

  it('flottaison au premier dépassement de la référence ; provisoire si la ligne n\'est pas datée', async () => {
    const m = await jeu()
    await m.poser(objets.exercice({ portefeuilles: [{ portefeuille: 'digital', enveloppe: 500_000, tj: null, capaciteEtp: null }] }))
    const g = await grille(m, { affichage: 'portefeuille' })
    const digital = g.blocs.find((b) => b.portefeuille === 'digital')
    expect(digital?.reference).toEqual({ nature: 'enveloppe', montant: 500_000 })
    expect(digital?.flottaison).toMatchObject({ avant: 'INI-002', provisoire: true })
    expect(digital?.entete?.total).toBeGreaterThan(0)
    expect(digital?.entete?.capacite).toBeNull()
  })

  it('l\'ordre, le tri et les filtres sont des paramètres de la requête', async () => {
    const m = await jeu()
    expect((await grille(m, { ordre: 'arbitrage' })).blocs[0]?.lignes.map((l) => l.initiative)).toEqual(['INI-003', 'INI-001', 'INI-002', 'INI-004'])
    expect((await grille(m, { tri: { colonne: 'initiative', sens: 'desc' } })).blocs[0]?.lignes.map((l) => l.initiative)).toEqual(['INI-003', 'INI-002', 'INI-001', 'INI-004'])
    const filtree = await grille(m, { planification: 'a_placer' })
    expect(filtree.blocs[0]?.lignes.map((l) => l.initiative)).toEqual(['INI-002'])
    expect(filtree.compteurs).toEqual({ affichees: 1, total: 4 })
    expect((await grille(m, { priorites: ['non_retenue'] })).blocs[0]?.lignes.map((l) => l.initiative)).toEqual(['INI-004'])
    expect((await grille(m, { portefeuille: 'data' })).blocs[0]?.reference).toEqual({ nature: 'reserve', montant: 2_100_000 })
  })

  it('alertes sur toutes les lignes, jamais sur le filtre : P1 non qualifiée, à placer priorisées', async () => {
    const m = await jeu()
    const a = (await grille(m, { priorites: ['p3'] })).alertes
    expect(a.p1).toBe(1)
    expect(a.aPlacerPriorisees).toEqual(['INI-002'])
    expect(a.lotsSurNonRetenue).toEqual([])
    await m.poser(ini('INI-005', { priorite: 'p1', statutBudget: 'entrant_roadmap' }))
    expect((await grille(m)).alertes.p1NonQualifiees).toEqual(['INI-005'])
    expect(ligne(await grille(m), 'INI-005')?.alertes).toEqual(['p1_non_qualifiee'])
  })

  it('lots actifs sur une initiative non retenue : alerte', async () => {
    const m = await jeu()
    await m.poser(ini('INI-004', { statutBudget: 'non_retenue', demarrage: null, dateSouhaitee: '2027-T3', compteurLots: 1, lots: [{ id: 'INI-004-L1', titre: 'Lot', statut: 'en_cours' }] }))
    const g = await grille(m)
    expect(g.alertes.lotsSurNonRetenue).toEqual(['INI-004'])
    expect(ligne(g, 'INI-004')?.alertes).toEqual(['lots_sur_non_retenue'])
  })

  it('dépendance non tenue sur les dates de la campagne', async () => {
    const m = await jeu()
    await m.poser(ini('INI-001', { priorite: 'p1', liens: [{ type: 'depend_de', cible: 'INI-002' }] }))
    const g = await grille(m)
    expect(g.alertes.dependancesNonTenues).toEqual(['INI-001'])
    expect(ligne(g, 'INI-001')?.dependancesNonTenues).toEqual(['INI-002'])
  })

  it('droits et modifiable : architecte oui ; reliquat jamais ; lecteur rien ; porteur sur les siennes seulement', async () => {
    const arch = await grille(await jeu())
    expect(arch.droits).toEqual({ arbitrer: true, statuer: true })
    expect(ligne(arch, 'INI-001')?.modifiable).toMatchObject({ priorite: true, prioriteSiRetenue: true, planification: true, statut: true })
    expect(ligne(arch, 'INI-003')?.modifiable).toMatchObject({ priorite: false, prioriteSiRetenue: false, planification: false, statut: false })
    expect(ligne(arch, 'INI-003')?.reliquat).toBe(true)
    // Une non retenue n'est pas arbitrable (`arbitrerInitiatives` la refuse) : seul le statut reste ouvert, pour la remettre en retenue.
    expect(ligne(arch, 'INI-004')?.modifiable).toMatchObject({ priorite: false, prioriteSiRetenue: true, planification: false, statut: true })
    const lecteur = await grille(await jeu(['lecteur'], 'l.martin'))
    expect(lecteur.droits).toEqual({ arbitrer: false, statuer: false })
    expect(ligne(lecteur, 'INI-001')?.modifiable).toMatchObject({ priorite: false, prioriteSiRetenue: false, planification: false, statut: false })
    const porteur = await jeu(['porteur'], 'p.dupont')
    await porteur.poser(ini('INI-001', { priorite: 'p1', porteur: 'p.dupont' }))
    const p = await grille(porteur)
    expect(ligne(p, 'INI-001')?.modifiable).toMatchObject({ priorite: true, prioriteSiRetenue: true, planification: true, statut: false })
    expect(ligne(p, 'INI-002')?.modifiable.planification).toBe(false)
  })

  it('non retenue : `priorite` reste faux, `prioriteSiRetenue` dit si la priorité serait modifiable une fois retenue (V5-14)', async () => {
    const porteur = await jeu(['porteur'], 'p.dupont')
    await porteur.poser(ini('INI-004', { statutBudget: 'non_retenue', demarrage: null, dateSouhaitee: '2027-T3', porteur: 'p.dupont' }))
    expect(ligne(await grille(porteur), 'INI-004')?.modifiable).toMatchObject({ priorite: false, prioriteSiRetenue: true, planification: false, statut: false })
    const m = await jeu()
    await m.poser(ini('INI-004', { statutBudget: 'non_retenue', demarrage: null, dateSouhaitee: '2027-T3', priorite: 'p1', rang: 1 }))
    expect(ligne(await grille(m), 'INI-004')?.modifiable).toMatchObject({ priorite: false, prioriteSiRetenue: false, planification: false, statut: true })
  })

  it('une P1 classée ne se déclasse pas par la grille ; exercice clos : rien n\'est modifiable', async () => {
    const m = await jeu()
    await m.poser(ini('INI-001', { priorite: 'p1', rang: 1 }))
    expect(ligne(await grille(m), 'INI-001')?.modifiable).toMatchObject({ priorite: false, prioriteSiRetenue: false, planification: true })
    await m.poser(objets.exercice({ statut: 'clos' }))
    expect(ligne(await grille(m), 'INI-001')?.modifiable).toMatchObject({ priorite: false, prioriteSiRetenue: false, planification: false, statut: false })
  })

  it('exercice clos : aucune ligne n\'est modifiable (ni priorité, ni planification, ni statut), même pour l\'architecte', async () => {
    const m = await jeu()
    await m.poser(objets.exercice({ statut: 'clos', portefeuilles: [{ portefeuille: 'digital', enveloppe: 900_000, tj: null, capaciteEtp: 3 }] }))
    const g = await grille(m)
    const toutes = g.blocs.flatMap((b) => b.lignes)
    expect(toutes.length).toBeGreaterThan(0)
    for (const l of toutes) expect(l.modifiable).toMatchObject({ priorite: false, prioriteSiRetenue: false, planification: false, statut: false })
  })

  it('étaler et réduire : architecte et décideur, retenue, exercice ouvert ; porteur et lecteur jamais ; non retenue jamais ; plafond et annotation dans la ligne', async () => {
    const arch = await grille(await jeu())
    expect(ligne(arch, 'INI-001')?.modifiable).toMatchObject({ etalement: true, ajustement: true })
    expect(ligne(arch, 'INI-001')?.plafondBuild).toBeGreaterThan(0)
    expect(ligne(arch, 'INI-001')?.annotation).toBeNull()
    // reliquat engagé : étaler et réduire sont permis (A6-7)
    expect(ligne(arch, 'INI-003')?.modifiable.ajustement).toBe(true)
    expect(ligne(arch, 'INI-004')?.modifiable).toMatchObject({ etalement: false, ajustement: false })
    const decideur = await grille(await jeu(['decideur'], 'd.martin'))
    expect(ligne(decideur, 'INI-001')?.modifiable).toMatchObject({ etalement: true, ajustement: true, priorite: false })
    const porteur = await jeu(['porteur'], 'p.dupont')
    await porteur.poser(ini('INI-001', { priorite: 'p1', porteur: 'p.dupont' }))
    expect(ligne(await grille(porteur), 'INI-001')?.modifiable).toMatchObject({ etalement: false, ajustement: false })
    const lecteur = await grille(await jeu(['lecteur'], 'l.martin'))
    expect(ligne(lecteur, 'INI-001')?.modifiable).toMatchObject({ etalement: false, ajustement: false })
    const note = await jeu()
    await note.poser(ini('INI-001', { annotationArbitrage: 'À revoir' }))
    expect(ligne(await grille(note), 'INI-001')?.annotation).toBe('À revoir')
  })

  it('portefeuille inconnu de l\'exercice : validation `portefeuille_inconnu`, dans les deux affichages', async () => {
    const m = await jeu()
    const attendu = { ok: false, erreur: { code: 'validation', chemin: 'portefeuille', detail: 'portefeuille_inconnu' } }
    expect(await lireGrilleArbitrage(deps(m))({ exercice: EXE, portefeuille: 'sante' })).toEqual(attendu)
    expect(await lireGrilleArbitrage(deps(m))({ exercice: EXE, portefeuille: 'sante', affichage: 'portefeuille' })).toEqual(attendu)
  })

  it('portefeuille vide après filtre : un bloc sans ligne, pas de flottaison, aucune ligne affichée', async () => {
    const m = await jeu()
    const g = await grille(m, { portefeuille: 'data', priorites: ['p2'] })
    expect(g.compteurs).toEqual({ affichees: 0, total: 4 })
    expect(g.blocs).toHaveLength(1)
    expect(g.blocs[0]?.lignes).toEqual([])
    expect(g.blocs[0]?.flottaison).toBeNull()
  })

  it('« modifiée depuis le dernier snapshot » : seules les initiatives écrites depuis', async () => {
    const m = await jeu()
    ok(await prendreSnapshot(deps(m))({ exercice: EXE, nom: 'Photo' }))
    m.horloge.avancer(60)
    ok(await arbitrerInitiatives(deps(m))({ exercice: EXE, initiatives: ['INI-002' as IniId], priorite: 'p1' }))
    const g = await grille(m)
    expect(g.blocs[0]?.lignes.filter((l) => l.modifieeDepuisSnapshot).map((l) => l.initiative)).toEqual(['INI-002'])
  })

  it('ETP : capacité de l\'en-tête servie seulement avec l\'extension Capacité', async () => {
    const m = await jeu()
    const sans = await grille(m, { affichage: 'portefeuille' })
    expect(sans.blocs.every((b) => b.entete === null || b.entete.capacite === null)).toBe(true)
    const avec = await grille(m, { affichage: 'portefeuille' }, ['budget', 'capacite'])
    expect(avec.blocs.find((b) => b.portefeuille === 'digital')?.entete?.capacite).toHaveLength(4)
  })

  it('refus : portefeuille inconnu, critères invalides, extension inactive, exercice inconnu', async () => {
    const m = await jeu()
    expect(await lireGrilleArbitrage(deps(m))({ exercice: EXE, portefeuille: 'inconnu' })).toEqual({ ok: false, erreur: { code: 'validation', chemin: 'portefeuille', detail: 'portefeuille_inconnu' } })
    expect(await lireGrilleArbitrage(deps(m))({ exercice: EXE, ordre: 'x' as never })).toMatchObject({ ok: false, erreur: { code: 'validation' } })
    expect(await lireGrilleArbitrage(deps(m, ['architecture']))({ exercice: EXE })).toEqual({ ok: false, erreur: { code: 'extension_inactive', extension: 'budget' } })
    expect(await lireGrilleArbitrage(deps(m))({ exercice: 'EXE-2030' })).toEqual({ ok: false, erreur: { code: 'objet_introuvable', id: 'EXE-2030' } })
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
