import { describe, expect, it } from 'vitest'
import { Objet, type ObjetId, type Technologie } from '@cadre/domaine'
import {
  creerTechnologie, IdentiteMemoire, lireEcranTechnologies, listeProduits, modifierTechnologie, ParametrageNotationMemoire, rattacherTechnologie, rechercherProduitsEndoflife,
  SourceCycleDeVieMemoire, validerProduit,
} from '../src/index.ts'
import { monde } from './outils.ts'

// UX-E10-F15 : rattachement des technologies à endoflife.date (LLD N15-3 à N15-8). Liste fictive, aucune I/O.
const LISTE = ['apache-tomcat', 'java', 'nodejs', 'postgresql', 'redis']
const communs = { tags: [], creeLe: '2026-11-20', creePar: 'a.durand', modifieLe: '2026-11-20', modifiePar: 'a.durand' }
const tec = (id: string, titre: string, surcharge: object = {}) =>
  Objet.parse({ ...communs, id, type: 'technologie', statut: 'active', titre, categorie: 'socle_execution', versions: [], ...surcharge })

const avecListe = (m: ReturnType<typeof monde>, liste: readonly string[] | null = LISTE, actif = true) => {
  const source = new SourceCycleDeVieMemoire({}, actif).produits(liste)
  return { source, deps: { ...m.deps, sourceCycleDeVie: source } }
}
const lire = async (m: ReturnType<typeof monde>, id: string): Promise<Technologie> => {
  const lu = await m.depot.lire(id as ObjetId)
  if (!lu.ok || lu.valeur.type !== 'technologie') throw new Error('technologie absente')
  return lu.valeur
}
const notes = async (m: ReturnType<typeof monde>, id: string) => (await m.depot.versions(id as ObjetId)).length

describe('listeProduits et validerProduit', () => {
  it('liste vérifiée ; mode libre sans source, source inactive, réglage désactivé : aucun appel', async () => {
    const m = monde()
    const { source, deps } = avecListe(m)
    expect(await listeProduits(deps)()).toMatchObject({ etat: 'verifiee', produits: LISTE, ancienne: false })
    expect(source.listes).toBe(1)
    expect(await listeProduits({ ...m.deps, sourceCycleDeVie: undefined })()).toEqual({ etat: 'libre', raison: 'desactivee' })
    const inactive = avecListe(m, LISTE, false)
    expect(await listeProduits(inactive.deps)()).toEqual({ etat: 'libre', raison: 'desactivee' })
    expect(inactive.source.listes).toBe(0)
    const seuils = new ParametrageNotationMemoire()
    seuils.definir({ prioriteRefonte: { adequationMax: 3 }, delaiRevueMois: 12, horizonFinSupportMois: 6, synchronisationAuto: false, modifications: [] })
    const reglage = avecListe(m)
    expect(await listeProduits({ ...reglage.deps, seuilsNotation: seuils })()).toEqual({ etat: 'libre', raison: 'desactivee' })
    expect(reglage.source.listes).toBe(0)
    expect(await listeProduits(avecListe(m, null).deps)()).toEqual({ etat: 'libre', raison: 'indisponible' })
  })

  it('le motif d\'abord (`valeur_invalide`), puis la liste (`produit_inconnu_endoflife`) ; mode libre : motif seul', () => {
    const verifiee = { etat: 'verifiee', produits: LISTE, lueLe: '2026-12-07T06:00:00.000Z', ancienne: false } as const
    const libre = { etat: 'libre', raison: 'indisponible' } as const
    expect(validerProduit(verifiee, '../x')).toMatchObject({ ok: false, erreur: { chemin: 'produitEndoflife', detail: 'valeur_invalide' } })
    expect(validerProduit(verifiee, 'nodejsx')).toMatchObject({ ok: false, erreur: { detail: 'produit_inconnu_endoflife' } })
    expect(validerProduit(verifiee, 'nodejs')).toEqual({ ok: true, valeur: 'nodejs' })
    expect(validerProduit(libre, 'nodejsx')).toEqual({ ok: true, valeur: 'nodejsx' })
    expect(validerProduit(libre, 'Node JS')).toMatchObject({ ok: false, erreur: { detail: 'valeur_invalide' } })
  })
})

describe('creerTechnologie (F15)', () => {
  it('produit validé contre la liste ; inconnu refusé ; mode libre : motif seul', async () => {
    const m = monde()
    const { deps } = avecListe(m)
    expect(await creerTechnologie(deps)({ titre: 'Node.js', categorie: 'socle_execution', produitEndoflife: 'nodejs' })).toMatchObject({ ok: true, valeur: { produitEndoflife: 'nodejs', suiviEndoflife: null } })
    expect(await creerTechnologie(deps)({ titre: 'X', categorie: 'autre', produitEndoflife: 'nodejsx' })).toMatchObject({ ok: false, erreur: { detail: 'produit_inconnu_endoflife' } })
    expect(await creerTechnologie(deps)({ titre: 'X', categorie: 'autre', produitEndoflife: 'Node' })).toMatchObject({ ok: false, erreur: { detail: 'valeur_invalide' } })
    const libre = avecListe(m, null)
    expect(await creerTechnologie(libre.deps)({ titre: 'Y', categorie: 'autre', produitEndoflife: 'nodejsx' })).toMatchObject({ ok: true, valeur: { produitEndoflife: 'nodejsx' } })
  })

  it('« pas suivi » : `manuel` posé ; avec un produit : `suivi_incoherent` ; valeur inconnue refusée ; sans choix accepté (N15-6)', async () => {
    const m = monde()
    const { source, deps } = avecListe(m)
    expect(await creerTechnologie(deps)({ titre: 'Interne', categorie: 'autre', suiviEndoflife: 'manuel' })).toMatchObject({ ok: true, valeur: { produitEndoflife: null, suiviEndoflife: 'manuel' } })
    expect(source.listes).toBe(0)
    expect(await creerTechnologie(deps)({ titre: 'X', categorie: 'autre', produitEndoflife: 'nodejs', suiviEndoflife: 'manuel' })).toMatchObject({ ok: false, erreur: { chemin: 'suiviEndoflife', detail: 'suivi_incoherent' } })
    expect(await creerTechnologie(deps)({ titre: 'X', categorie: 'autre', suiviEndoflife: 'auto' })).toMatchObject({ ok: false, erreur: { chemin: 'suiviEndoflife', detail: 'valeur_invalide' } })
    expect(await creerTechnologie(deps)({ titre: 'Libre', categorie: 'autre' })).toMatchObject({ ok: true, valeur: { produitEndoflife: null, suiviEndoflife: null } })
    // Sans choix, la liste est lue une fois pour le rattachement d'office (UX-E43 R1).
    expect(source.listes).toBe(1)
  })
})

describe('modifierTechnologie (F15)', () => {
  it('un produit qui change est validé ; un produit égal à l\'actuel n\'est pas revalidé (RG-RAT-05)', async () => {
    const m = monde()
    await m.poser(tec('TEC-001', 'Ancien', { produitEndoflife: 'produit-retire' }))
    const { source, deps } = avecListe(m)
    expect(await modifierTechnologie(deps)({ id: 'TEC-001', produitEndoflife: 'nodejsx' })).toMatchObject({ ok: false, erreur: { detail: 'produit_inconnu_endoflife' } })
    expect(await modifierTechnologie(deps)({ id: 'TEC-001', titre: 'Renommée', produitEndoflife: 'produit-retire' })).toMatchObject({ ok: true, valeur: { titre: 'Renommée', produitEndoflife: 'produit-retire' } })
    expect(source.listes).toBe(1)
    expect(await modifierTechnologie(deps)({ id: 'TEC-001', produitEndoflife: 'nodejs' })).toMatchObject({ ok: true, valeur: { produitEndoflife: 'nodejs' } })
  })

  it('poser un produit efface `manuel`', async () => {
    const m = monde()
    await m.poser(tec('TEC-001', 'Interne', { suiviEndoflife: 'manuel' }))
    const { deps } = avecListe(m)
    expect(await modifierTechnologie(deps)({ id: 'TEC-001', produitEndoflife: 'redis' })).toMatchObject({ ok: true, valeur: { produitEndoflife: 'redis', suiviEndoflife: null } })
  })
})

describe('rattacherTechnologie (F15)', () => {
  it('rattache à un produit de la liste ; note d\'écriture ; efface `manuel`', async () => {
    const m = monde()
    await m.poser(tec('TEC-001', 'Node.js', { suiviEndoflife: 'manuel' }))
    const { deps } = avecListe(m)
    expect(await rattacherTechnologie(deps)({ id: 'TEC-001', produitEndoflife: 'nodejs', suiviEndoflife: null })).toMatchObject({ ok: true, valeur: { produitEndoflife: 'nodejs', suiviEndoflife: null } })
    const versions = await m.depot.versions('TEC-001' as ObjetId)
    expect(versions.at(-1)?.note).toMatchObject({ action: 'rattacherTechnologie' })
  })

  it('refus : produit inconnu, motif, incohérence, identifiant, technologie retirée ; rôle contrôlé en premier', async () => {
    const m = monde()
    await m.poser(tec('TEC-001', 'Node.js'), tec('TEC-002', 'Retirée', { statut: 'retiree' }))
    const { source, deps } = avecListe(m)
    expect(await rattacherTechnologie(deps)({ id: 'TEC-001', produitEndoflife: 'nodejsx', suiviEndoflife: null })).toMatchObject({ ok: false, erreur: { detail: 'produit_inconnu_endoflife' } })
    expect(await rattacherTechnologie(deps)({ id: 'TEC-001', produitEndoflife: 'Node', suiviEndoflife: null })).toMatchObject({ ok: false, erreur: { detail: 'valeur_invalide' } })
    expect(await rattacherTechnologie(deps)({ id: 'TEC-001', produitEndoflife: 'nodejs', suiviEndoflife: 'manuel' })).toMatchObject({ ok: false, erreur: { detail: 'suivi_incoherent' } })
    expect(await rattacherTechnologie(deps)({ id: 'TEC-001', produitEndoflife: null, suiviEndoflife: 'x' })).toMatchObject({ ok: false, erreur: { chemin: 'suiviEndoflife', detail: 'valeur_invalide' } })
    expect(await rattacherTechnologie(deps)({ id: '../x', produitEndoflife: 'nodejs', suiviEndoflife: null })).toMatchObject({ ok: false, erreur: { detail: 'id_invalide' } })
    expect(await rattacherTechnologie(deps)({ id: 'TEC-002', produitEndoflife: 'nodejs', suiviEndoflife: null })).toMatchObject({ ok: false, erreur: { code: 'etat_incompatible' } })
    expect(await rattacherTechnologie(deps)({ id: 'TEC-099', produitEndoflife: null, suiviEndoflife: 'manuel' })).toMatchObject({ ok: false })
    const lecteur = { ...deps, identite: IdentiteMemoire.avecRoles('l.lecteur', 'lecteur') }
    const appelsAvant = source.listes
    expect(await rattacherTechnologie(lecteur)({ id: 'TEC-001', produitEndoflife: 'nodejs', suiviEndoflife: null })).toMatchObject({ ok: false, erreur: { code: 'non_autorise' } })
    expect(source.listes).toBe(appelsAvant)
    expect((await lire(m, 'TEC-001')).produitEndoflife).toBeNull()
  })

  it('« pas suivi », puis « Annuler » (deux champs nuls) ; aucune écriture si rien ne change ; produit actuel non revalidé', async () => {
    const m = monde()
    await m.poser(tec('TEC-001', 'Interne', { produitEndoflife: 'produit-retire' }))
    const { source, deps } = avecListe(m)
    const avant = await notes(m, 'TEC-001')
    expect(await rattacherTechnologie(deps)({ id: 'TEC-001', produitEndoflife: 'produit-retire', suiviEndoflife: null })).toMatchObject({ ok: true })
    expect(await notes(m, 'TEC-001')).toBe(avant)
    expect(source.listes).toBe(0)
    expect(await rattacherTechnologie(deps)({ id: 'TEC-001', produitEndoflife: null, suiviEndoflife: 'manuel' })).toMatchObject({ ok: true, valeur: { produitEndoflife: null, suiviEndoflife: 'manuel' } })
    const apres = await notes(m, 'TEC-001')
    expect(await rattacherTechnologie(deps)({ id: 'TEC-001', produitEndoflife: null, suiviEndoflife: 'manuel' })).toMatchObject({ ok: true })
    expect(await notes(m, 'TEC-001')).toBe(apres)
    expect(await rattacherTechnologie(deps)({ id: 'TEC-001', produitEndoflife: null, suiviEndoflife: null })).toMatchObject({ ok: true, valeur: { produitEndoflife: null, suiviEndoflife: null } })
    expect(await notes(m, 'TEC-001')).toBe(apres + 1)
  })

  it('mode libre : motif seul', async () => {
    const m = monde()
    await m.poser(tec('TEC-001', 'X'))
    const libre = avecListe(m, null)
    expect(await rattacherTechnologie(libre.deps)({ id: 'TEC-001', produitEndoflife: 'nodejsx', suiviEndoflife: null })).toMatchObject({ ok: true, valeur: { produitEndoflife: 'nodejsx' } })
  })
})

describe('rechercherProduitsEndoflife (F15)', () => {
  it('proposition vérifiée, résultats, produit connu', async () => {
    const m = monde()
    const { deps } = avecListe(m)
    const r = await rechercherProduitsEndoflife(deps)({ nom: 'Node.js', q: 'nod' })
    expect(r).toEqual({ ok: true, valeur: { liste: { etat: 'verifiee', raison: null, ancienne: false }, proposition: { produit: 'nodejs', verifie: true, exacte: true }, resultats: ['nodejs'], connu: false, retenu: null, vouliezVousDire: [] } })
    expect(await rechercherProduitsEndoflife(deps)({ nom: 'Node.js', q: 'nodejs' })).toMatchObject({ ok: true, valeur: { connu: true, retenu: 'nodejs', vouliezVousDire: [] } })
  })

  it('rend le produit retenu normalisé (accents, majuscules, espaces), en mode libre aussi', async () => {
    const m = monde()
    const { deps } = avecListe(m)
    expect(await rechercherProduitsEndoflife(deps)({ nom: 'Redis', q: ' Rédis ' })).toMatchObject({ ok: true, valeur: { connu: true, retenu: 'redis' } })
    expect(await rechercherProduitsEndoflife(deps)({ nom: 'Redis', q: 'Rédisx' })).toMatchObject({ ok: true, valeur: { connu: false, retenu: null } })
    const libre = avecListe(m, null)
    expect(await rechercherProduitsEndoflife(libre.deps)({ nom: 'Redis', q: 'Rédis' })).toMatchObject({ ok: true, valeur: { connu: true, retenu: 'redis' } })
    expect(await rechercherProduitsEndoflife(libre.deps)({ nom: 'Redis', q: 'a b' })).toMatchObject({ ok: true, valeur: { connu: false, retenu: null } })
  })

  it('saisie inconnue : « Vouliez-vous dire » ; recherche vide : voisins de la proposition', async () => {
    const m = monde()
    const { deps } = avecListe(m)
    expect(await rechercherProduitsEndoflife(deps)({ nom: 'Node.js', q: 'nodejsx' })).toMatchObject({ ok: true, valeur: { connu: false, resultats: [], vouliezVousDire: ['nodejs'] } })
    expect(await rechercherProduitsEndoflife(deps)({ nom: 'Apache Tomcat', q: '' })).toMatchObject({ ok: true, valeur: { proposition: { produit: 'apache-tomcat', verifie: true }, resultats: ['apache-tomcat'], vouliezVousDire: [] } })
    expect(await rechercherProduitsEndoflife(deps)({})).toMatchObject({ ok: true, valeur: { proposition: null, resultats: [] } })
  })

  it('mode libre : proposition non vérifiée, aucun résultat ; liste désactivée sans appel', async () => {
    const m = monde()
    const indispo = avecListe(m, null)
    expect(await rechercherProduitsEndoflife(indispo.deps)({ nom: 'Node.js', q: 'nodejs' })).toEqual({
      ok: true, valeur: { liste: { etat: 'libre', raison: 'indisponible', ancienne: false }, proposition: { produit: 'nodejs', verifie: false, exacte: false }, resultats: [], connu: true, retenu: 'nodejs', vouliezVousDire: [] },
    })
    const inactive = avecListe(m, LISTE, false)
    expect(await rechercherProduitsEndoflife(inactive.deps)({ nom: 'Node.js' })).toMatchObject({ ok: true, valeur: { liste: { etat: 'libre', raison: 'desactivee' } } })
    expect(inactive.source.listes).toBe(0)
  })

  it('nom et saisie bornés à 80 caractères ; tout rôle reconnu', async () => {
    const m = monde(['lecteur'])
    const { deps } = avecListe(m)
    expect(await rechercherProduitsEndoflife(deps)({ nom: 'n'.repeat(500), q: 'r'.repeat(500) })).toMatchObject({ ok: true, valeur: { connu: false } })
    expect(await rechercherProduitsEndoflife({ ...deps, identite: IdentiteMemoire.avecRoles('l', 'lecteur') })({ q: 'red' })).toMatchObject({ ok: true, valeur: { resultats: ['redis'] } })
  })
})

describe('lireEcranTechnologies : bloc rattachement (F15, N15-8)', () => {
  const monde8 = async () => {
    const m = monde()
    await m.poser(
      tec('TEC-001', 'Node.js', { produitEndoflife: 'nodejs', versions: [{ cycle: '22', finSecurite: '2027-04-30', source: 'endoflife', synchroniseeLe: '2026-12-01' }, { cycle: '24', finSecurite: '2028-04-30', source: 'endoflife', synchroniseeLe: '2026-12-01' }] }),
      tec('TEC-002', 'Redis', { produitEndoflife: 'redis' }),
      tec('TEC-003', 'Taurus'),
      tec('TEC-004', 'Apache Tomcat'),
      tec('TEC-005', 'Interne', { suiviEndoflife: 'manuel' }),
      tec('TEC-006', 'Retirée', { statut: 'retiree' }),
    )
    return m
  }

  it('lignes non rattachées et manuelles, compteurs, propositions, geste ; un appel à la liste', async () => {
    const m = await monde8()
    const { source, deps } = avecListe(m)
    const r = await lireEcranTechnologies(deps)({})
    if (!r.ok) throw new Error('refus')
    expect(source.listes).toBe(1)
    const b = r.valeur.rattachement
    expect(b.liste).toMatchObject({ etat: 'verifiee', raison: null, ancienne: false, nombre: LISTE.length })
    expect(b.liste.lueLe).toMatch(/^\d{4}-\d{2}-\d{2}T/)
    expect(b.compteurs).toEqual({ nonRattachees: 2, manuelles: 1, rattachees: 2 })
    // Triées par nom : Apache Tomcat, Interne, Taurus.
    expect(b.lignes.map((l) => [l.technologie, l.etat, l.proposition])).toEqual([
      ['TEC-004', 'non_rattachee', { produit: 'apache-tomcat', verifie: true, exacte: true }], ['TEC-005', 'manuel', null], ['TEC-003', 'non_rattachee', null],
    ])
    expect(r.valeur.gestes.rattacher).toEqual({ permis: true, raison: null })
    expect(r.valeur.filtres.rattachement).toBeNull()
  })

  it('filtre `rattachee` : les rattachées aussi, avec la fin la plus proche ou `enAttente` ; valeur inconnue ignorée', async () => {
    const m = await monde8()
    const { deps } = avecListe(m)
    const r = await lireEcranTechnologies(deps)({ rattachement: 'rattachee' })
    if (!r.ok) throw new Error('refus')
    const parId = Object.fromEntries(r.valeur.rattachement.lignes.map((l) => [l.technologie, l]))
    expect(Object.keys(parId).toSorted()).toEqual(['TEC-001', 'TEC-002', 'TEC-003', 'TEC-004', 'TEC-005'])
    expect(parId['TEC-001']?.fin).toEqual({ le: '2027-04-30', atteinte: false, enAttente: false })
    expect(parId['TEC-002']?.fin).toEqual({ le: null, atteinte: false, enAttente: true })
    expect(parId['TEC-001']?.proposition).toBeNull()
    expect(r.valeur.filtres.rattachement).toBe('rattachee')
    const autre = await lireEcranTechnologies(deps)({ rattachement: 'toutes' })
    expect(autre.ok && autre.valeur.rattachement.lignes).toHaveLength(3)
  })

  it('filtre `non_rattachee` : seules les lignes des technologies non rattachées au catalogue ; le bloc ne change pas', async () => {
    const m = await monde8()
    const { deps } = avecListe(m)
    const r = await lireEcranTechnologies(deps)({ rattachement: 'non_rattachee' })
    if (!r.ok) throw new Error('refus')
    expect(r.valeur.groupes.flatMap((g) => g.lignes).map((l) => [l.technologie, l.rattachement])).toEqual([['TEC-004', 'non_rattachee'], ['TEC-003', 'non_rattachee']])
    expect(r.valeur.lignesFiltrees).toBe(2)
    expect(r.valeur.filtres.rattachement).toBe('non_rattachee')
    expect(r.valeur.rattachement.lignes).toHaveLength(3)
    const tout = await lireEcranTechnologies(deps)({})
    expect(tout.ok && tout.valeur.groupes.flatMap((g) => g.lignes).find((l) => l.technologie === 'TEC-005')?.rattachement).toBe('manuel')
  })

  it('aucune technologie non rattachée : la liste officielle n\'est pas lue (`non_lue`)', async () => {
    const m = monde()
    await m.poser(tec('TEC-001', 'Redis', { produitEndoflife: 'redis' }), tec('TEC-002', 'Interne', { suiviEndoflife: 'manuel' }))
    const { source, deps } = avecListe(m)
    const r = await lireEcranTechnologies(deps)({ rattachement: 'rattachee' })
    expect(source.listes).toBe(0)
    expect(r.ok && r.valeur.rattachement.liste).toEqual({ etat: 'non_lue', raison: null, ancienne: false, lueLe: null, nombre: null })
    expect(r.ok && r.valeur.rattachement.lignes).toHaveLength(2)
  })

  it('mode libre : aucun appel (source inactive), propositions non vérifiées ; lecteur : geste refusé', async () => {
    const m = await monde8()
    const inactive = avecListe(m, LISTE, false)
    const r = await lireEcranTechnologies(inactive.deps)({})
    expect(inactive.source.listes).toBe(0)
    expect(r.ok && r.valeur.rattachement.liste).toEqual({ etat: 'libre', raison: 'desactivee', ancienne: false, lueLe: null, nombre: null })
    expect(r.ok && r.valeur.rattachement.lignes.find((l) => l.technologie === 'TEC-004')?.proposition).toEqual({ produit: 'apache-tomcat', verifie: false, exacte: false })
    const lecteur = await lireEcranTechnologies({ ...avecListe(m).deps, identite: IdentiteMemoire.avecRoles('l', 'lecteur') })({})
    expect(lecteur.ok && lecteur.valeur.gestes.rattacher).toEqual({ permis: false, raison: 'role' })
  })
})

