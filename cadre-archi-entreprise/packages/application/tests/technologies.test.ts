import { describe, expect, it } from 'vitest'
import { Objet, type ObjetId, type Technologie } from '@cadre/domaine'
import {
  creerTechnologie, enregistrerVersion, gererLien, IdentiteMemoire, JournalSynchronisationMemoire, lireCatalogueTechnologies, lireCorrespondancesStack, rechercherTechnologiesApplication, lireNotationApplication,
  lireSynchronisationTechnologies, lireTechnologie, modifierSeuilsNotation, modifierTechnologie, ParametrageNotationMemoire, positionnerVersion, retenirNotes, retirerVersion, SourceCycleDeVieMemoire, synchroniserTechnologies,
} from '../src/index.ts'
import { contratJournalSynchronisation, contratSourceCycleDeVie } from '../src/contrats/index.ts'
import { monde, objets } from './outils.ts'

// Données fictives (maquette 07). L'horloge de test démarre le 29/11/2026.
const communs = { tags: [], creeLe: '2026-11-20', creePar: 'a.durand', modifieLe: '2026-11-20', modifiePar: 'a.durand' }
const technologie = (id: string, titre: string, versions: object[], surcharge: object = {}) =>
  Objet.parse({ ...communs, id, type: 'technologie', statut: 'active', titre, categorie: 'socle_execution', versions, ...surcharge })

const NODE = technologie('TEC-001', 'Node.js', [
  { cycle: '22', sortie: '2024-04-24', finSupportActif: '2025-10-21', finSecurite: '2027-04-30', lts: true, derniereVersion: '22.11.0', source: 'endoflife' },
  { cycle: '24', sortie: '2025-05-06', finSecurite: '2028-04-30', lts: true, source: 'endoflife' },
], { produitEndoflife: 'nodejs' })
const PG = technologie('TEC-002', 'PostgreSQL', [
  { cycle: '15', sortie: '2022-10-13', finSecurite: '2027-11-11', derniereVersion: '15.8', source: 'endoflife' },
  { cycle: '17', sortie: '2024-09-26', finSecurite: '2029-11-08', derniereVersion: '17.1', source: 'endoflife' },
], { categorie: 'base_de_donnees', produitEndoflife: 'postgresql' })
const ERP = technologie('TEC-003', 'Progiciel ERP', [{ cycle: 'v7', finSecurite: '2028-12-31', motif: 'contrat éditeur' }], { categorie: 'progiciel' })

const utilise = (cible: string, ...versions: string[]) => ({ type: 'utilise', cible, versions })
const app = (id: string, liens: object[], surcharge: object = {}) => objets.application({ id, titre: id, liens, ...surcharge })

const NODE_SOURCE = [
  { cycle: '24', releaseDate: '2025-05-06', eol: '2028-04-30', lts: true },
  { cycle: '22', releaseDate: '2024-04-24', eol: '2027-04-30', support: '2025-10-21', lts: '2024-10-29', latest: '22.11.0' },
]
const PG_SOURCE = [
  { cycle: '17', releaseDate: '2024-09-26', eol: '2029-11-08', latest: '17.1' },
  { cycle: '15', releaseDate: '2022-10-13', eol: '2027-11-11', latest: '15.8' },
]

const lireTec = async (m: ReturnType<typeof monde>, id = 'TEC-001'): Promise<Technologie> => {
  const lu = await m.depot.lire(id as ObjetId)
  if (!lu.ok || lu.valeur.type !== 'technologie') throw new Error('technologie absente')
  return lu.valeur
}
const derniereNote = async (m: ReturnType<typeof monde>, id: string) => (await m.depot.versions(id as ObjetId)).at(-1)?.note ?? null
const porteur = (m: ReturnType<typeof monde>) => ({ ...m.deps, identite: IdentiteMemoire.avecRoles('p.porteur', 'porteur') })

describe('UX-E10-F04 : commandes du catalogue', () => {
  it('creerTechnologie : TEC-001 active, note d\'écriture ; refus catégorie, produit, rôle', async () => {
    const m = monde()
    const r = await creerTechnologie(m.deps)({ titre: 'Node.js', categorie: 'socle_execution', produitEndoflife: 'nodejs' })
    expect(r).toMatchObject({ ok: true, valeur: { id: 'TEC-001', statut: 'active', produitEndoflife: 'nodejs', versions: [] } })
    expect((await creerTechnologie(m.deps)({ titre: 'Redis', categorie: 'autre' })).ok && (await lireTec(m, 'TEC-002')).produitEndoflife).toBeNull()
    expect(await creerTechnologie(m.deps)({ titre: 'X', categorie: 'cloud' })).toMatchObject({ ok: false, erreur: { chemin: 'categorie' } })
    expect(await creerTechnologie(m.deps)({ titre: 'X', categorie: 'autre', produitEndoflife: '../etc' })).toMatchObject({ ok: false, erreur: { chemin: 'produitEndoflife' } })
    expect(await creerTechnologie(porteur(m))({ titre: 'X', categorie: 'autre' })).toMatchObject({ ok: false, erreur: { code: 'non_autorise' } })
    // Titre nettoyé et borné comme à la modification.
    expect((await creerTechnologie(m.deps)({ titre: '  Kafka  ', categorie: 'autre' })).ok && (await lireTec(m, 'TEC-003')).titre).toBe('Kafka')
    expect(await creerTechnologie(m.deps)({ titre: '   ', categorie: 'autre' })).toMatchObject({ ok: false, erreur: { chemin: 'titre', detail: 'valeur_invalide' } })
    expect(await creerTechnologie(m.deps)({ titre: 'x'.repeat(201), categorie: 'autre' })).toMatchObject({ ok: false, erreur: { chemin: 'titre' } })
  })

  it('modifierTechnologie : produit posé puis retiré ; sans changement rien n\'est écrit ; refus aucun champ, retirée', async () => {
    const m = monde()
    await m.poser(ERP)
    expect(await modifierTechnologie(m.deps)({ id: 'TEC-003', produitEndoflife: 'erp' })).toMatchObject({ ok: true, valeur: { produitEndoflife: 'erp' } })
    const avant = (await m.depot.versions('TEC-003' as ObjetId)).length
    expect((await modifierTechnologie(m.deps)({ id: 'TEC-003', produitEndoflife: 'erp' })).ok).toBe(true)
    expect((await m.depot.versions('TEC-003' as ObjetId)).length).toBe(avant)
    expect(await modifierTechnologie(m.deps)({ id: 'TEC-003', produitEndoflife: null })).toMatchObject({ ok: true, valeur: { produitEndoflife: null } })
    expect(await modifierTechnologie(m.deps)({ id: 'TEC-003' })).toMatchObject({ ok: false, erreur: { detail: 'aucun_champ' } })
    await m.poser(technologie('TEC-009', 'Ancien', [], { statut: 'retiree' }))
    expect(await modifierTechnologie(m.deps)({ id: 'TEC-009', titre: 'Nouveau' })).toMatchObject({ ok: false, erreur: { code: 'etat_incompatible' } })
  })

  it('enregistrerVersion : ajout manuel, correction d\'une version synchronisée avec motif (source gardée, fin datée), retour à la source', async () => {
    const m = monde()
    await m.poser(NODE)
    expect((await enregistrerVersion(m.deps)({ id: 'TEC-001', cycle: '20', dates: { finSecurite: '2026-04-30' } })).ok).toBe(true)
    expect((await lireTec(m)).versions.find((v) => v.cycle === '20')).toMatchObject({ source: 'manuelle', finModifieeLe: null })
    expect(await enregistrerVersion(m.deps)({ id: 'TEC-001', cycle: '22', dates: { finSecurite: '2027-10-31' } })).toMatchObject({ ok: false, erreur: { detail: 'motif_requis' } })
    const r = await enregistrerVersion(m.deps)({ id: 'TEC-001', cycle: '22', dates: { finSecurite: '2027-10-31' }, motif: 'support étendu négocié' })
    expect(r.ok).toBe(true)
    const v22 = (await lireTec(m)).versions.find((v) => v.cycle === '22')
    expect(v22).toMatchObject({ source: 'manuelle', finSecurite: '2027-10-31', finModifieeLe: '2026-11-29', valeurSource: { finSecurite: '2027-04-30' } })
    expect(await derniereNote(m, 'TEC-001')).toMatchObject({ action: 'enregistrerVersion', motif: 'support étendu négocié' })
    expect((await enregistrerVersion(m.deps)({ id: 'TEC-001', cycle: '22', suivreSource: true })).ok).toBe(true)
    expect((await lireTec(m)).versions.find((v) => v.cycle === '22')).toMatchObject({ source: 'endoflife', finSecurite: '2027-04-30', valeurSource: null })
    expect(await enregistrerVersion({ ...m.deps, identite: IdentiteMemoire.avecRoles('l', 'lecteur') })({ id: 'TEC-001', cycle: '26', suivreSource: true })).toMatchObject({ ok: false, erreur: { code: 'non_autorise' } })
  })

  it('positionnerVersion et retirerVersion : version inconnue, version utilisée refusée', async () => {
    const m = monde()
    await m.poser(NODE, app('APP-002', [utilise('TEC-001', '22')]))
    expect(await positionnerVersion(m.deps)({ id: 'TEC-001', cycle: '24', position: 'invest' })).toMatchObject({ ok: true })
    expect((await lireTec(m)).versions[1]?.position).toBe('invest')
    expect(await derniereNote(m, 'TEC-001')).toMatchObject({ action: 'positionnerVersion' })
    expect(await positionnerVersion(m.deps)({ id: 'TEC-001', cycle: '24', position: 'investir' })).toMatchObject({ ok: false, erreur: { detail: 'valeur_invalide' } })
    expect(await positionnerVersion(m.deps)({ id: 'TEC-001', cycle: '18', position: null })).toMatchObject({ ok: false, erreur: { detail: 'version_inconnue' } })
    expect(await retirerVersion(m.deps)({ id: 'TEC-001', cycle: '22' })).toMatchObject({ ok: false, erreur: { detail: 'version_utilisee' } })
    expect(await retirerVersion(m.deps)({ id: 'TEC-001', cycle: '18' })).toMatchObject({ ok: false, erreur: { detail: 'version_inconnue' } })
    expect(await retirerVersion(m.deps)({ id: 'TEC-001', cycle: '24' })).toMatchObject({ ok: true })
    expect((await lireTec(m)).versions.map((v) => v.cycle)).toEqual(['22'])
  })

  it('lien `utilise` géré depuis l\'application : versions connues seulement', async () => {
    const m = monde()
    await m.poser(NODE, app('APP-002', []))
    expect(await gererLien(m.deps)({ id: 'APP-002' as ObjetId, action: 'ajouter', lien: { type: 'utilise', cible: 'TEC-001', versions: ['22', '24'] } as never })).toMatchObject({ ok: true })
    expect(await gererLien(m.deps)({ id: 'APP-002' as ObjetId, action: 'ajouter', lien: { type: 'utilise', cible: 'TEC-001', versions: ['18'] } as never })).toMatchObject({ ok: false, erreur: { detail: 'version_inconnue' } })
  })
})

describe('UX-E10-F04 : notation alimentée par les technologies', () => {
  it('APP-002 (Node.js 22, PostgreSQL 15) : fin avril 2027, critère 3 ; la note proposée et retenue en tiennent compte', async () => {
    const m = monde()
    await m.poser(NODE, PG, app('APP-002', [utilise('TEC-001', '22'), utilise('TEC-002', '15')], { criteres: { dette: { valeur: 'faible', provenance: 'saisi', par: 'a', le: '2026-11-01' } } }))
    const n = await lireNotationApplication(m.deps)({ id: 'APP-002' })
    if (!n.ok) throw new Error('refus')
    expect(n.valeur.finDeSupport).toEqual({ le: '2027-04-30', atteinte: false, connueLe: null, ref: 'TEC-001:22', source: 'technologie', niveau: 'moins_de_2_ans' })
    expect(n.valeur.sante.proposition).toMatchObject({ note: 4, comptes: [{ critere: 'fin_support', valeur: 3 }, { critere: 'dette', valeur: 5 }] })
    expect(await retenirNotes(m.deps)({ id: 'APP-002', sante: { mode: 'proposee' } })).toMatchObject({ ok: true, valeur: { santeTechnique: 4 } })
  })

  it('une correction de date pose `referentiel_techno` sur APP-002 et APP-009 seulement ; aucune note n\'est changée', async () => {
    const m = monde()
    const revue = { santeTechnique: 3, revueNotationLe: '2026-11-15' }
    await m.poser(NODE, PG, app('APP-002', [utilise('TEC-001', '22')], revue), app('APP-009', [utilise('TEC-001', '22', '24')], revue), app('APP-004', [utilise('TEC-002', '15')], revue))
    await enregistrerVersion(m.deps)({ id: 'TEC-001', cycle: '22', dates: { finSecurite: '2027-10-31' }, motif: 'contrat éditeur' })
    m.horloge.avancer(86_400)
    const motifs = async (id: string) => {
      const r = await lireNotationApplication(m.deps)({ id })
      return r.ok ? r.valeur.revue.motifs : []
    }
    expect(await motifs('APP-002')).toEqual([{ motif: 'referentiel_techno', ref: 'TEC-001:22', le: '2026-11-29' }])
    expect((await motifs('APP-009')).map((s) => s.motif)).toEqual(['referentiel_techno'])
    expect(await motifs('APP-004')).toEqual([])
    const lu = await m.depot.lire('APP-002' as ObjetId)
    expect(lu.ok && lu.valeur.type === 'application' && lu.valeur.santeTechnique).toBe(3)
  })
})

describe('UX-E10-F04 : requêtes du catalogue', () => {
  it('catalogue, détail, correspondances de la stack (tout rôle)', async () => {
    const m = monde(['lecteur'])
    await m.poser(NODE, PG, ERP, app('APP-002', [utilise('TEC-001', '22')], { stack: ['Node.js 22', 'PostgreSQL 17', 'nginx'] }))
    const c = await lireCatalogueTechnologies(m.deps)()
    if (!c.ok) throw new Error('refus')
    expect(c.valeur.lignes).toHaveLength(5)
    expect(c.valeur.compteurs).toMatchObject({ technologies: 3, versions: 5, nonPositionnees: 5, dates: { endoflife: 4, manuelle: 1 } })
    expect(c.valeur.alerte).toEqual({ avant: '2028-11-29', versions: 1, applications: 1, criticiteHaute: 1 })
    const d = await lireTechnologie(m.deps)({ id: 'TEC-001' })
    expect(d).toMatchObject({ ok: true, valeur: { technologie: { id: 'TEC-001' }, produitPropose: null, versions: [{ cycle: '22', applications: [{ id: 'APP-002' }] }, { cycle: '24', applications: [] }] } })
    expect(await lireTechnologie(m.deps)({ id: 'TEC-404' })).toMatchObject({ ok: false, erreur: { code: 'objet_introuvable' } })
    expect(await lireCorrespondancesStack(m.deps)({ id: 'APP-002' })).toEqual({ ok: true, valeur: [
      { texte: 'Node.js 22', technologie: 'TEC-001', titre: 'Node.js', cycle: '22', dejaLiee: true },
      { texte: 'PostgreSQL 17', technologie: 'TEC-002', titre: 'PostgreSQL', cycle: '17', dejaLiee: false },
    ] })
  })
})

describe('UX-E10-F05 : synchroniserTechnologies', () => {
  const avecSource = (m: ReturnType<typeof monde>, source: SourceCycleDeVieMemoire, journal = new JournalSynchronisationMemoire()) => ({ ...m.deps, sourceCycleDeVie: source, journalSynchronisation: journal })

  it('Node.js 22 : fin du support actif changée → 1 changement, APP-002 et APP-009 à revoir ; PostgreSQL 17.2 : aucun signal', async () => {
    const m = monde()
    const revue = { santeTechnique: 3, revueNotationLe: '2026-11-15' }
    await m.poser(NODE, PG, app('APP-002', [utilise('TEC-001', '22')], revue), app('APP-009', [utilise('TEC-001', '22')], revue), app('APP-004', [utilise('TEC-002', '17')], revue))
    const source = new SourceCycleDeVieMemoire({
      nodejs: NODE_SOURCE.map((c) => (c.cycle === '22' ? { ...c, support: '2025-10-20' } : c)),
      postgresql: PG_SOURCE.map((c) => (c.cycle === '17' ? { ...c, latest: '17.2' } : c)),
    })
    const journaux = new JournalSynchronisationMemoire()
    const r = await synchroniserTechnologies(avecSource(m, source, journaux))()
    if (!r.ok) throw new Error('refus')
    expect(r.valeur.produits).toEqual([{ produit: 'nodejs', statut: 'lu', code: null }, { produit: 'postgresql', statut: 'lu', code: null }])
    expect(r.valeur.changements).toEqual([
      { technologie: 'TEC-001', cycle: '22', champ: 'finSupportActif', avant: '2025-10-21', apres: '2025-10-20', surValeurSource: false, signal: true, applications: ['APP-002', 'APP-009'] },
      { technologie: 'TEC-002', cycle: '17', champ: 'derniereVersion', avant: '17.1', apres: '17.2', surValeurSource: false, signal: false, applications: [] },
    ])
    expect(r.valeur).toMatchObject({ par: 'a.durand', le: '2026-11-29T10:00:00.000Z', nouvellesVersions: [] })
    expect(journaux.journaux).toHaveLength(1)
    expect(await derniereNote(m, 'TEC-001')).toMatchObject({ action: 'synchroniserTechnologies' })
    const n = await lireNotationApplication(m.deps)({ id: 'APP-009' })
    expect(n.ok && n.valeur.revue.motifs.map((s) => s.motif)).toEqual(['referentiel_techno'])
    const pg = await lireNotationApplication(m.deps)({ id: 'APP-004' })
    expect(pg.ok && pg.valeur.revue.aRevoir).toBe(false)

    // Idempotence : un second passage n'écrit aucun objet, mais date la synchronisation.
    const avant = (await m.depot.versions('TEC-001' as ObjetId)).length
    const second = await synchroniserTechnologies(avecSource(m, source, journaux))()
    expect(second.ok && second.valeur.changements).toEqual([])
    expect((await m.depot.versions('TEC-001' as ObjetId)).length).toBe(avant)
    expect(journaux.journaux).toHaveLength(2)
  })

  it('version corrigée à la main : la valeur manuelle reste, la valeur de la source est mise à jour à côté, sans signal', async () => {
    const m = monde()
    await m.poser(NODE)
    await enregistrerVersion(m.deps)({ id: 'TEC-001', cycle: '22', dates: { finSecurite: '2027-10-31' }, motif: 'contrat éditeur' })
    const source = new SourceCycleDeVieMemoire({ nodejs: NODE_SOURCE.map((c) => (c.cycle === '22' ? { ...c, eol: '2027-06-30' } : c)) })
    const r = await synchroniserTechnologies(avecSource(m, source))()
    expect(r.ok && r.valeur.changements).toEqual([{ technologie: 'TEC-001', cycle: '22', champ: 'finSecurite', avant: '2027-04-30', apres: '2027-06-30', surValeurSource: true, signal: false, applications: [] }])
    expect((await lireTec(m)).versions[0]).toMatchObject({ finSecurite: '2027-10-31', source: 'manuelle', valeurSource: { finSecurite: '2027-06-30' } })
  })

  it('source désactivée : refus `desactive`, aucun appel ; la saisie à la main fonctionne', async () => {
    const m = monde()
    await m.poser(NODE)
    const source = new SourceCycleDeVieMemoire({ nodejs: NODE_SOURCE }, false)
    expect(await synchroniserTechnologies(avecSource(m, source))()).toMatchObject({ ok: false, erreur: { detail: 'desactive' } })
    expect(await synchroniserTechnologies(m.deps)()).toMatchObject({ ok: false, erreur: { detail: 'desactive' } })
    expect(source.appels).toEqual([])
    expect((await enregistrerVersion(m.deps)({ id: 'TEC-001', cycle: '20', dates: { finSecurite: '2026-04-30' } })).ok).toBe(true)
    const etat = await lireSynchronisationTechnologies({ ...m.deps, sourceCycleDeVie: source })()
    expect(etat).toEqual({ ok: true, valeur: { etat: 'inactif', verrouille: true, reglage: true, frequenceJours: 7, derniere: null, erreur: null } })
  })

  it('une réponse mal formée met ce produit en erreur, les autres sont traités ; nouvelle version signalée, jamais ajoutée ; un produit lu une fois', async () => {
    const m = monde()
    await m.poser(technologie('TEC-001', 'Node.js', [{ cycle: '22', sortie: '2024-04-24', source: 'endoflife' }], { produitEndoflife: 'nodejs' }), PG, technologie('TEC-004', 'Postgres (doublon)', [], { produitEndoflife: 'postgresql' }))
    const source = new SourceCycleDeVieMemoire({ nodejs: [{ cycle: '22', eol: '2027-13-40' }], postgresql: [{ cycle: '18', releaseDate: '2025-09-25', eol: '2030-11-14' }, ...PG_SOURCE] })
    const journaux = new JournalSynchronisationMemoire()
    const r = await synchroniserTechnologies(avecSource(m, source, journaux))()
    if (!r.ok) throw new Error('refus')
    expect(r.valeur.produits).toEqual([{ produit: 'nodejs', statut: 'erreur', code: 'reponse_invalide' }, { produit: 'postgresql', statut: 'lu', code: null }])
    expect(r.valeur.nouvellesVersions).toEqual([{ technologie: 'TEC-002', produit: 'postgresql', cycle: '18' }, { technologie: 'TEC-004', produit: 'postgresql', cycle: '18' }])
    expect((await lireTec(m, 'TEC-002')).versions.map((v) => v.cycle)).toEqual(['15', '17'])
    expect(source.appels).toEqual(['nodejs', 'postgresql'])
    const etat = await lireSynchronisationTechnologies({ ...m.deps, sourceCycleDeVie: source, journalSynchronisation: journaux })()
    expect(etat.ok && etat.valeur).toMatchObject({ etat: 'actif', derniere: { le: '2026-11-29T10:00:00.000Z' } })
  })

  it('réglage de l\'outil désactivé (LLD N5-1) : refus `synchronisation_desactivee`, aucun appel sortant ; état inactif non verrouillé', async () => {
    const m = monde()
    await m.poser(NODE)
    const seuilsNotation = new ParametrageNotationMemoire()
    const deps = { ...avecSource(m, new SourceCycleDeVieMemoire({ nodejs: NODE_SOURCE })), seuilsNotation }
    expect((await modifierSeuilsNotation(deps)({ seuils: { synchronisationAuto: false }, motif: 'Pas d\'appel sortant' })).ok).toBe(true)
    expect(await synchroniserTechnologies(deps)()).toMatchObject({ ok: false, erreur: { code: 'validation', detail: 'synchronisation_desactivee' } })
    expect(deps.sourceCycleDeVie.appels).toEqual([])
    expect(await lireSynchronisationTechnologies(deps)()).toMatchObject({ ok: true, valeur: { etat: 'inactif', verrouille: false, reglage: false } })
    expect((await enregistrerVersion(deps)({ id: 'TEC-001', cycle: '20', dates: { finSecurite: '2026-04-30' } })).ok).toBe(true)
    await modifierSeuilsNotation(deps)({ seuils: { synchronisationAuto: true } })
    expect((await synchroniserTechnologies(deps)()).ok).toBe(true)
  })

  it('lit au plus 4 produits à la fois ; journal illisible signalé à la lecture de l\'état', async () => {
    const m = monde()
    const produits = ['a1', 'a2', 'a3', 'a4', 'a5', 'a6', 'a7']
    await m.poser(...produits.map((p, i) => technologie(`TEC-0${String(10 + i)}`, `Produit ${p}`, [], { produitEndoflife: p })))
    let enCours = 0
    let max = 0
    const source = new SourceCycleDeVieMemoire(Object.fromEntries(produits.map((p) => [p, []])))
    const lire = source.lireProduit.bind(source)
    source.lireProduit = async (p: string) => {
      enCours += 1
      max = Math.max(max, enCours)
      for (let i = 0; i < 5; i += 1) await Promise.resolve()
      enCours -= 1
      return lire(p)
    }
    const journal = new JournalSynchronisationMemoire()
    const r = await synchroniserTechnologies(avecSource(m, source, journal))()
    expect(r.ok && r.valeur.produits.map((p) => p.produit)).toEqual(produits)
    expect(max).toBe(4)
    journal.invalide = true
    expect(await lireSynchronisationTechnologies(avecSource(m, source, journal))()).toMatchObject({ ok: true, valeur: { derniere: null, erreur: 'journal_invalide' } })
  })

  it('refus hors rôle', async () => {
    const m = monde()
    expect(await synchroniserTechnologies({ ...porteur(m), sourceCycleDeVie: new SourceCycleDeVieMemoire() })()).toMatchObject({ ok: false, erreur: { code: 'non_autorise' } })
  })
})

contratSourceCycleDeVie('mémoire', (reponses, produits) => new SourceCycleDeVieMemoire(reponses).produits(produits))
contratJournalSynchronisation('mémoire', () => Promise.resolve({ journal: new JournalSynchronisationMemoire() }))

describe('Ajout de technologie : recherche « nom + version » et modification des versions du lien', () => {
  const REDIS = technologie('TEC-009', 'Redis', [{ cycle: '6.0', finSecurite: '2025-01-01' }, { cycle: '6.2', finSecurite: '2026-06-01' }, { cycle: '7.2', finSecurite: '2028-01-01' }], { categorie: 'base_de_donnees' })
  const chercher = async (m: ReturnType<typeof monde>, q?: string) => {
    const r = await rechercherTechnologiesApplication(m.deps)({ id: 'APP-015', ...(q === undefined ? {} : { q }) })
    if (!r.ok) throw new Error('refus')
    return r.valeur
  }
  const premier = <T,>(l: readonly T[]): T => { const x = l[0]; if (x === undefined) throw new Error('vide'); return x }
  const cycles = (r: Awaited<ReturnType<typeof chercher>>[number]) => r.versions.map((v) => v.cycle)
  const cochees = (r: Awaited<ReturnType<typeof chercher>>[number]) => r.versions.filter((v) => v.coche).map((v) => v.cycle)

  it('« redis » : toutes les versions, celles du lien actuel cochées, technologie déjà liée', async () => {
    const m = monde()
    await m.poser(NODE, REDIS, app('APP-015', [utilise('TEC-009', '7.2')]))
    const r = await chercher(m, 'Redis')
    expect(r).toHaveLength(1)
    expect(r[0]).toMatchObject({ technologie: 'TEC-009', dejaLiee: true, versionInconnue: false })
    expect(cycles(premier(r))).toEqual(['6.0', '6.2', '7.2'])
    expect(cochees(premier(r))).toEqual(['7.2'])
    // Sans saisie : tout le catalogue actif, rangé par titre.
    expect((await chercher(m)).map((x) => x.titre)).toEqual(['Node.js', 'Redis'])
  })

  it('« redis 6 » : versions en 6 en tête, plusieurs correspondances → rien de nouveau coché ; « redis 6.2 » → une seule, cochée d\'avance', async () => {
    const m = monde()
    await m.poser(REDIS, app('APP-015', [utilise('TEC-009', '7.2')]))
    const six = premier(await chercher(m, 'redis 6'))
    expect(six.versions.map((v) => [v.cycle, v.correspond])).toEqual([['6.0', true], ['6.2', true], ['7.2', false]])
    expect(cochees(six)).toEqual(['7.2'])
    const sixDeux = premier(await chercher(m, 'redis 6.2'))
    expect(cochees(sixDeux)).toEqual(['6.2'])
    // Technologie non liée : une seule correspondance la coche aussi ; sans version saisie, rien.
    const libre = monde()
    await libre.poser(REDIS, app('APP-015', []))
    expect(cochees(premier(await chercher(libre, 'redis 7')))).toEqual(['7.2'])
    expect(cochees(premier(await chercher(libre, 'redis')))).toEqual([])
  })

  it('« redis 6.5 » : version inconnue, versions rangées de la plus proche à la plus éloignée', async () => {
    const m = monde()
    await m.poser(REDIS, app('APP-015', [utilise('TEC-009', '7.2')]))
    const r = premier(await chercher(m, 'redis 6.5'))
    expect(r.versionInconnue).toBe(true)
    expect(cycles(r)).toEqual(['6.2', '6.0', '7.2'])
    expect(r.versions.some((v) => v.correspond)).toBe(false)
    expect(await chercher(m, 'inexistant')).toEqual([])
  })

  it('gererLien « modifier » : 7.2 → 6.2 ; version inconnue, aucune version et lien absent refusés ; les autres liens restent', async () => {
    const m = monde()
    await m.poser(NODE, REDIS, app('APP-015', [utilise('TEC-001', '22'), utilise('TEC-009', '7.2')]))
    const modifier = (versions: string[], cible = 'TEC-009') => gererLien(m.deps)({ id: 'APP-015' as ObjetId, action: 'modifier', lien: { type: 'utilise', cible, versions } as never })
    expect(await modifier(['6.2'])).toMatchObject({ ok: true })
    const lu = await m.depot.lire('APP-015' as ObjetId)
    expect(lu.ok && lu.valeur.liens).toEqual([utilise('TEC-001', '22'), utilise('TEC-009', '6.2')])
    expect(await modifier(['6.5'])).toMatchObject({ ok: false, erreur: { detail: 'version_inconnue' } })
    expect(await modifier([])).toMatchObject({ ok: false })
    expect(await modifier(['22'], 'TEC-003')).toMatchObject({ ok: false })
    const sans = monde()
    await sans.poser(REDIS, app('APP-015', []))
    expect(await gererLien(sans.deps)({ id: 'APP-015' as ObjetId, action: 'modifier', lien: { type: 'utilise', cible: 'TEC-009', versions: ['6.2'] } as never })).toMatchObject({ ok: false, erreur: { detail: 'lien_introuvable' } })
  })

  it('la fin de support se relit après modification', async () => {
    const m = monde()
    await m.poser(REDIS, app('APP-015', [utilise('TEC-009', '7.2')], { santeTechnique: 3, revueNotationLe: '2026-11-15' }))
    const avant = await lireNotationApplication(m.deps)({ id: 'APP-015' })
    await gererLien(m.deps)({ id: 'APP-015' as ObjetId, action: 'modifier', lien: { type: 'utilise', cible: 'TEC-009', versions: ['6.0'] } as never })
    const apres = await lireNotationApplication(m.deps)({ id: 'APP-015' })
    expect(avant.ok && apres.ok && JSON.stringify(avant.valeur) !== JSON.stringify(apres.valeur)).toBe(true)
  })
})
