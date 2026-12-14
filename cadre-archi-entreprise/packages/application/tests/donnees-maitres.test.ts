import { describe, expect, it } from 'vitest'
import { MAX_DONNEES_MAITRES, type DonneeMaitre, type ObjetId } from '@cadre/domaine'
import {
  AssistantFactice, creerDonneeMaitre, enregistrerCirculation, IdentiteMemoire, JournalIaMemoire, modifierDonneeMaitre, proposerMiseEnPageCirculation, restaurerDonneeMaitre,
  retirerCibleCirculation, retirerDonneeMaitre,
} from '../src/index.ts'
import { monde, objets, type Monde } from './outils.ts'

// UX-E23 M2 : commandes d'écriture des données maîtres, sur adaptateurs en mémoire. Données fictives.

const lire = async (m: Monde, id = 'DM-01'): Promise<DonneeMaitre> => {
  const lu = await m.depot.lire(id as ObjetId)
  if (!lu.ok || lu.valeur.type !== 'donnee_maitre') throw new Error('donnée absente')
  return lu.valeur
}
const note = async (m: Monde, id: string) => (await m.depot.versions(id as ObjetId)).at(-1)?.note ?? null
const lecteur = (m: Monde) => ({ ...m.deps, identite: IdentiteMemoire.avecRoles('l.lecteur', 'lecteur') })
const creer = async (m: Monde, titre = 'Client', extra: object = {}) => creerDonneeMaitre(m.deps)({ titre, domaine: 'Distribution', ...extra })

const boite = (cle: string, type: string, extra: object = {}) => ({ cle, nom: cle.toUpperCase(), type, description: '', application: null, technologies: '', x: null, y: null, ...extra })
const flux = (de: string, vers: string, libelle = 'Lit') => ({ de, vers, libelle, technologie: '', mode: null })
const graphe = (extra: object[] = [], relations: object[] = []) => ({ elements: [boite('donnee', 'systeme', { nom: 'Client' }), boite('crm', 'application', { application: 'APP-001' }), ...extra], relations })
const enregistrer = (m: Monde, o: { revision?: number; face?: 'actuel' | 'cible'; contenu?: object; maitres?: string[] } = {}) =>
  enregistrerCirculation(m.deps)({ id: 'DM-01', face: o.face ?? 'actuel', revision: o.revision ?? 0, contenu: (o.contenu ?? graphe()) as never, maitres: o.maitres ?? [] })

describe('creerDonneeMaitre', () => {
  it('crée DM-01 active, graphe = la boîte centrale ; DM-02 ensuite ; note d\'écriture', async () => {
    const m = monde()
    expect(await creer(m, '  Client  ', { resume: 'Identité', description: 'Le client assuré' })).toEqual({ ok: true, valeur: { id: 'DM-01' } })
    const d = await lire(m)
    expect(d).toMatchObject({ statut: 'active', titre: 'Client', domaine: 'Distribution', resume: 'Identité', circulationCible: null, creePar: 'a.durand' })
    expect(d.circulation).toMatchObject({ revision: 0, maitres: [], relations: [], genese: { par: 'a.durand' } })
    expect(d.circulation.elements).toEqual([expect.objectContaining({ cle: 'donnee', nom: 'Client', type: 'systeme', x: null, y: null })])
    expect(await creer(m, 'Commande')).toEqual({ ok: true, valeur: { id: 'DM-02' } })
  })

  it('refuse un titre déjà pris par une active (sans casse ni accents), pas par une retirée', async () => {
    const m = monde()
    await creer(m, 'Prestataire')
    expect(await creer(m, '  PRESTATAIRE ')).toMatchObject({ ok: false, erreur: { code: 'titre_deja_pris' } })
    expect(await creer(m, 'Prêstataire')).toMatchObject({ ok: false, erreur: { code: 'titre_deja_pris' } })
    await retirerDonneeMaitre(m.deps)({ id: 'DM-01' })
    expect(await creer(m, 'Prestataire')).toMatchObject({ ok: true, valeur: { id: 'DM-02' } })
  })

  it('plafond de 10 actives (409, max) ; une retirée ne compte plus', async () => {
    const m = monde()
    for (let i = 1; i <= MAX_DONNEES_MAITRES; i++) expect((await creer(m, `Donnée ${String(i)}`)).ok).toBe(true)
    expect(await creer(m, 'Onzième')).toEqual({ ok: false, erreur: { code: 'plafond_donnees_maitres', max: 10 } })
    await retirerDonneeMaitre(m.deps)({ id: 'DM-03' })
    expect((await creer(m, 'Onzième')).ok).toBe(true)
  })

  it('valide les bornes ; refuse un autre rôle et sans extension Architecture', async () => {
    const m = monde()
    expect(await creer(m, '   ')).toMatchObject({ ok: false, erreur: { chemin: 'titre' } })
    expect(await creer(m, 'x'.repeat(81))).toMatchObject({ ok: false, erreur: { chemin: 'titre' } })
    expect(await creerDonneeMaitre(m.deps)({ titre: 'A', domaine: ' ' })).toMatchObject({ ok: false, erreur: { chemin: 'domaine' } })
    expect(await creer(m, 'A', { resume: 'x'.repeat(81) })).toMatchObject({ ok: false, erreur: { chemin: 'resume' } })
    expect(await creer(m, 'A', { description: 'x'.repeat(601) })).toMatchObject({ ok: false, erreur: { chemin: 'description' } })
    expect(await creerDonneeMaitre(lecteur(m))({ titre: 'A', domaine: 'D' })).toMatchObject({ ok: false, erreur: { code: 'non_autorise' } })
    expect(await creerDonneeMaitre({ ...m.deps, extensions: ['budget'] })({ titre: 'A', domaine: 'D' })).toEqual({ ok: false, erreur: { code: 'extension_inactive', extension: 'architecture' } })
    expect(await m.depot.lister('donnee_maitre')).toEqual([])
  })
})

describe('modifierDonneeMaitre', () => {
  it('modifie les champs, renomme la boîte centrale des deux graphes, note d\'écriture', async () => {
    const m = monde()
    await m.poser(objets.application())
    await creer(m)
    await enregistrer(m)
    await enregistrer(m, { face: 'cible' })
    expect(await modifierDonneeMaitre(m.deps)({ id: 'DM-01', titre: 'Client final', domaine: 'Vente', resume: 'Court' })).toEqual({ ok: true, valeur: { id: 'DM-01' } })
    const d = await lire(m)
    expect(d).toMatchObject({ titre: 'Client final', domaine: 'Vente', resume: 'Court' })
    expect(d.circulation.elements.find((e) => e.cle === 'donnee')?.nom).toBe('Client final')
    expect(d.circulationCible?.elements.find((e) => e.cle === 'donnee')?.nom).toBe('Client final')
    expect((await note(m, 'DM-01'))?.action).toBe('modifierDonneeMaitre')
  })

  it('titre unique parmi les actives, aucun champ, sans changement rien n\'est écrit, retirée refusée', async () => {
    const m = monde()
    await creer(m, 'Client')
    await creer(m, 'Commande')
    expect(await modifierDonneeMaitre(m.deps)({ id: 'DM-02', titre: 'client' })).toMatchObject({ ok: false, erreur: { code: 'titre_deja_pris' } })
    expect(await modifierDonneeMaitre(m.deps)({ id: 'DM-02' })).toMatchObject({ ok: false, erreur: { detail: 'aucun_champ' } })
    const avant = (await m.depot.versions('DM-02' as ObjetId)).length
    expect(await modifierDonneeMaitre(m.deps)({ id: 'DM-02', titre: 'Commande' })).toMatchObject({ ok: true })
    expect((await m.depot.versions('DM-02' as ObjetId)).length).toBe(avant)
    await retirerDonneeMaitre(m.deps)({ id: 'DM-02' })
    expect(await modifierDonneeMaitre(m.deps)({ id: 'DM-02', domaine: 'X' })).toMatchObject({ ok: false, erreur: { code: 'etat_incompatible' } })
    expect(await modifierDonneeMaitre(m.deps)({ id: 'DM-99', domaine: 'X' })).toMatchObject({ ok: false, erreur: { code: 'objet_introuvable' } })
    expect(await modifierDonneeMaitre(m.deps)({ id: '../x', domaine: 'X' })).toMatchObject({ ok: false, erreur: { chemin: 'id' } })
  })
})

describe('enregistrerCirculation', () => {
  it('enregistre, révision + 1, genèse gardée, positions arrondies, maîtres posés, note avec la face', async () => {
    const m = monde()
    await m.poser(objets.application())
    await creer(m)
    const contenu = graphe([], [flux('crm', 'donnee', 'Crée')])
    contenu.elements[1] = { ...contenu.elements[1], x: 103, y: 47 } as never
    expect(await enregistrer(m, { contenu, maitres: ['crm', 'crm'] })).toEqual({ ok: true, valeur: { revision: 1 } })
    const d = await lire(m)
    expect(d.circulation).toMatchObject({ revision: 1, maitres: ['crm'] })
    expect(d.circulation.genese).not.toBeNull()
    expect(d.circulation.elements[1]).toMatchObject({ x: 100, y: 50 })
    expect(await note(m, 'DM-01')).toMatchObject({ action: 'enregistrerCirculation', motif: 'actuel' })
    expect(await enregistrer(m, { revision: 1, contenu: graphe([boite('b', 'externe')]) })).toEqual({ ok: true, valeur: { revision: 2 } })
  })

  it('conflit_version (409) avec la révision courante : rien n\'est écrit', async () => {
    const m = monde()
    await m.poser(objets.application())
    await creer(m)
    await enregistrer(m)
    expect(await enregistrer(m, { revision: 0 })).toEqual({ ok: false, erreur: { code: 'conflit_version', revision: 1, par: 'a.durand' } })
    expect((await lire(m)).circulation.revision).toBe(1)
  })

  it('aucun changement : aucune écriture, même révision', async () => {
    const m = monde()
    await m.poser(objets.application())
    await creer(m)
    await enregistrer(m)
    const avant = (await m.depot.versions('DM-01' as ObjetId)).length
    expect(await enregistrer(m, { revision: 1 })).toEqual({ ok: true, valeur: { revision: 1 } })
    expect((await m.depot.versions('DM-01' as ObjetId)).length).toBe(avant)
  })

  it('la boîte centrale garde la clé donnee et le nom de la donnée (rétablis, jamais refusés) ; flux et maîtres suivent', async () => {
    const m = monde()
    await m.poser(objets.application())
    await creer(m)
    const contenu = { elements: [boite('centre', 'systeme', { nom: 'Autre nom' }), boite('crm', 'application', { application: 'APP-001' })], relations: [flux('centre', 'crm')] }
    expect(await enregistrer(m, { contenu, maitres: ['crm'] })).toMatchObject({ ok: true })
    const d = await lire(m)
    expect(d.circulation.elements[0]).toMatchObject({ cle: 'donnee', nom: 'Client' })
    expect(d.circulation.relations[0]).toMatchObject({ de: 'donnee', vers: 'crm' })
  })

  it('refuse un graphe incohérent (codes du domaine), une application inconnue, un type interdit', async () => {
    const m = monde()
    await m.poser(objets.application())
    await creer(m)
    expect(await enregistrer(m, { contenu: { elements: [boite('crm', 'application', { application: 'APP-001' })], relations: [] } })).toMatchObject({ ok: false, erreur: { detail: 'systeme_unique' } })
    expect(await enregistrer(m, { contenu: graphe([boite('p', 'personne')]) })).toMatchObject({ ok: false, erreur: { detail: 'type_interdit' } })
    expect(await enregistrer(m, { contenu: graphe([], [flux('crm', 'zz')]) })).toMatchObject({ ok: false, erreur: { detail: 'relation_inconnue' } })
    expect(await enregistrer(m, { contenu: graphe([boite('x', 'application', { application: 'APP-099' })]) })).toMatchObject({ ok: false, erreur: { detail: 'application_inconnue' } })
    expect(await enregistrer(m, { contenu: graphe([boite('x', 'application', { application: 'INI-001' })]) })).toMatchObject({ ok: false })
    expect(await enregistrer(m, { contenu: { elements: [], relations: [] } })).toMatchObject({ ok: false, erreur: { detail: 'source_invalide' } })
    expect((await lire(m)).circulation.revision).toBe(0)
  })

  it('maîtres : maitre_inconnu, maitre_sur_donnee ; la clé d\'une boîte retirée par l\'écriture est retirée aussi', async () => {
    const m = monde()
    await m.poser(objets.application())
    await creer(m)
    expect(await enregistrer(m, { maitres: ['zz'] })).toMatchObject({ ok: false, erreur: { chemin: 'maitres', detail: 'maitre_inconnu' } })
    expect(await enregistrer(m, { maitres: ['donnee'] })).toMatchObject({ ok: false, erreur: { chemin: 'maitres', detail: 'maitre_sur_donnee' } })
    expect(await enregistrer(m, { contenu: graphe([boite('b', 'externe')]), maitres: ['crm', 'b'] })).toMatchObject({ ok: true })
    // Le client retire la boîte `b` sans retirer sa case : la commande nettoie.
    expect(await enregistrer(m, { revision: 1, contenu: graphe(), maitres: ['crm', 'b'] })).toMatchObject({ ok: true, valeur: { revision: 2 } })
    expect((await lire(m)).circulation.maitres).toEqual(['crm'])
    expect(await enregistrer(m, { revision: 2, maitres: ['x'.repeat(40)] })).toMatchObject({ ok: false, erreur: { chemin: 'maitres' } })
  })

  it('la cible a sa propre révision et ses propres maîtres ; l\'actuel n\'est pas touché ; retirerCibleCirculation la remet à nul', async () => {
    const m = monde()
    await m.poser(objets.application())
    await creer(m)
    await enregistrer(m, { maitres: ['crm'] })
    expect(await enregistrer(m, { face: 'cible', revision: 0, maitres: [] })).toEqual({ ok: true, valeur: { revision: 1 } })
    expect(await enregistrer(m, { face: 'cible', revision: 0 })).toMatchObject({ ok: false, erreur: { code: 'conflit_version', revision: 1 } })
    const d = await lire(m)
    expect(d.circulation).toMatchObject({ revision: 1, maitres: ['crm'] })
    expect(d.circulationCible).toMatchObject({ revision: 1, maitres: [] })
    expect(await note(m, 'DM-01')).toMatchObject({ motif: 'cible' })
    expect(await retirerCibleCirculation(m.deps)({ id: 'DM-01' })).toEqual({ ok: true, valeur: { ok: true } })
    expect((await lire(m)).circulationCible).toBeNull()
    expect((await lire(m)).circulation.revision).toBe(1)
    expect(await retirerCibleCirculation(m.deps)({ id: 'DM-01' })).toEqual({ ok: true, valeur: { ok: true } })
    expect((await note(m, 'DM-01'))?.action).toBe('retirerCibleCirculation')
  })

  it('refus : face inconnue, révision invalide, donnée retirée, rôle, extension', async () => {
    const m = monde()
    await m.poser(objets.application())
    await creer(m)
    expect(await enregistrerCirculation(m.deps)({ id: 'DM-01', face: 'x' as never, revision: 0, contenu: graphe() as never, maitres: [] })).toMatchObject({ ok: false, erreur: { chemin: 'face' } })
    expect(await enregistrer(m, { revision: -1 })).toMatchObject({ ok: false, erreur: { chemin: 'revision' } })
    expect(await enregistrerCirculation(lecteur(m))({ id: 'DM-01', face: 'actuel', revision: 0, contenu: graphe() as never, maitres: [] })).toMatchObject({ ok: false, erreur: { code: 'non_autorise' } })
    expect(await enregistrerCirculation({ ...m.deps, extensions: [] })({ id: 'DM-01', face: 'actuel', revision: 0, contenu: graphe() as never, maitres: [] })).toMatchObject({ ok: false, erreur: { code: 'extension_inactive' } })
    await retirerDonneeMaitre(m.deps)({ id: 'DM-01' })
    expect(await enregistrer(m)).toMatchObject({ ok: false, erreur: { code: 'etat_incompatible' } })
    expect(await retirerCibleCirculation(m.deps)({ id: 'DM-01' })).toMatchObject({ ok: false, erreur: { code: 'etat_incompatible' } })
  })
})

describe('retirerDonneeMaitre, restaurerDonneeMaitre', () => {
  it('retire puis restaure ; idempotents ; notes d\'écriture ; la restauration respecte plafond et titre', async () => {
    const m = monde()
    await creer(m, 'Client')
    expect(await retirerDonneeMaitre(m.deps)({ id: 'DM-01' })).toEqual({ ok: true, valeur: { id: 'DM-01' } })
    expect(await lire(m)).toMatchObject({ statut: 'retiree' })
    expect((await note(m, 'DM-01'))?.action).toBe('retirerDonneeMaitre')
    const versions = (await m.depot.versions('DM-01' as ObjetId)).length
    expect(await retirerDonneeMaitre(m.deps)({ id: 'DM-01' })).toMatchObject({ ok: true })
    expect((await m.depot.versions('DM-01' as ObjetId)).length).toBe(versions)
    // Un titre repris entre-temps empêche la restauration.
    await creer(m, 'Client')
    expect(await restaurerDonneeMaitre(m.deps)({ id: 'DM-01' })).toMatchObject({ ok: false, erreur: { code: 'titre_deja_pris' } })
    await retirerDonneeMaitre(m.deps)({ id: 'DM-02' })
    expect(await restaurerDonneeMaitre(m.deps)({ id: 'DM-01' })).toEqual({ ok: true, valeur: { id: 'DM-01' } })
    expect((await note(m, 'DM-01'))?.action).toBe('restaurerDonneeMaitre')
    expect(await lire(m)).toMatchObject({ statut: 'active' })
  })

  it('restauration refusée au plafond ; rôle et extension refusés', async () => {
    const m = monde()
    for (let i = 1; i <= MAX_DONNEES_MAITRES; i++) await creer(m, `Donnée ${String(i)}`)
    await retirerDonneeMaitre(m.deps)({ id: 'DM-01' })
    await creer(m, 'Une autre')
    expect(await restaurerDonneeMaitre(m.deps)({ id: 'DM-01' })).toEqual({ ok: false, erreur: { code: 'plafond_donnees_maitres', max: 10 } })
    expect(await retirerDonneeMaitre(lecteur(m))({ id: 'DM-02' })).toMatchObject({ ok: false, erreur: { code: 'non_autorise' } })
    expect(await restaurerDonneeMaitre({ ...m.deps, extensions: [] })({ id: 'DM-01' })).toMatchObject({ ok: false, erreur: { code: 'extension_inactive' } })
    expect(await retirerDonneeMaitre(m.deps)({ id: 'DM-99' })).toMatchObject({ ok: false, erreur: { code: 'objet_introuvable' } })
  })
})

describe('proposerMiseEnPageCirculation', () => {
  it('sans assistant : mise en page classique (dégradé), rien n\'est écrit', async () => {
    const m = monde()
    await m.poser(objets.application())
    await creer(m)
    const avant = (await m.depot.versions('DM-01' as ObjetId)).length
    const r = await proposerMiseEnPageCirculation(m.deps)({ id: 'DM-01', contenu: graphe([boite('b', 'externe')], [flux('crm', 'donnee')]) as never })
    expect(r).toMatchObject({ ok: true, valeur: { degrade: true } })
    if (r.ok) expect(r.valeur.positions.map((p) => p.cle).sort()).toEqual(['b', 'crm', 'donnee'])
    expect((await m.depot.versions('DM-01' as ObjetId)).length).toBe(avant)
  })

  it('avec assistant : le cœur d\'UX-E22 est appelé, la trace nomme la donnée', async () => {
    const m = monde()
    await creer(m)
    const contenu = { elements: [boite('donnee', 'systeme'), boite('crm', 'externe')], relations: [] }
    const sortie = JSON.stringify({ positions: [{ cle: 'donnee', x: 0, y: 0 }, { cle: 'crm', x: 300, y: 0 }], explication: 'Deux boîtes côte à côte' })
    const traces = new JournalIaMemoire()
    const r = await proposerMiseEnPageCirculation({ ...m.deps, assistant: new AssistantFactice([sortie]), traces })({ id: 'DM-01', contenu: contenu as never, consigne: 'À plat' })
    expect(r).toMatchObject({ ok: true, valeur: { degrade: false, explication: 'Deux boîtes côte à côte' } })
  })

  it('refus : graphe incohérent, donnée absente, rôle, extension', async () => {
    const m = monde()
    await creer(m)
    expect(await proposerMiseEnPageCirculation(m.deps)({ id: 'DM-01', contenu: { elements: [boite('a', 'externe')], relations: [] } as never })).toMatchObject({ ok: false, erreur: { detail: 'systeme_unique' } })
    expect(await proposerMiseEnPageCirculation(m.deps)({ id: 'DM-09', contenu: graphe() as never })).toMatchObject({ ok: false, erreur: { code: 'objet_introuvable' } })
    expect(await proposerMiseEnPageCirculation(lecteur(m))({ id: 'DM-01', contenu: graphe() as never })).toMatchObject({ ok: false, erreur: { code: 'non_autorise' } })
    expect(await proposerMiseEnPageCirculation({ ...m.deps, extensions: [] })({ id: 'DM-01', contenu: graphe() as never })).toMatchObject({ ok: false, erreur: { code: 'extension_inactive' } })
  })
})
