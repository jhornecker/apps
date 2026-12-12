import { describe, expect, it } from 'vitest'
import type { ObjetId } from '@cadre/domaine'
import { ajouterCommentaire, CorrespondancePersonnesMemoire, IdentiteMemoire, joindreDocument, lireFiche, lireHistoriqueObjet, lireValidation, modifierObjet, nomsDes, type NomsPersonnes } from '../src/index.ts'
import { monde, objets, type Monde } from './outils.ts'

// L'annuaire partout (LLD docs/lld/annuaire-partout.md, A2) : les requêtes qui rendent un auteur ajoutent `noms`. Données fictives.
const ANNUAIRE = { 'a.durand': { nom: 'Camille Durand', direction: 'Architecture' }, 'b.martin': { nom: 'Bruno Martin', direction: null } }

/** Annuaire espion : garde les appels pour vérifier « un seul appel, identifiants dédoublonnés ». */
const espion = () => {
  const appels: (readonly string[])[] = []
  const nomsPersonnes: NomsPersonnes = {
    noms: async (ids) => { appels.push(ids); return Object.fromEntries(ids.flatMap((i) => (i in ANNUAIRE ? [[i, ANNUAIRE[i as keyof typeof ANNUAIRE]] as const] : []))) },
  }
  return { appels, nomsPersonnes }
}

const avecNoms = (m: Monde, nomsPersonnes?: NomsPersonnes) => ({ ...m.deps, ...(nomsPersonnes === undefined ? {} : { nomsPersonnes }) })
const commentaire = (auteur: string, texte: string) => ({ auteur, date: '2026-11-21', source: 'manuel', texte })

describe('lireFiche : noms', () => {
  const jeu = async () => {
    const m = monde(['architecte'])
    await m.poser(objets.initiative({
      commentaires: [commentaire('a.durand', 'Un'), commentaire('b.martin', 'Deux'), commentaire('a.durand', 'Trois'), commentaire('x.inconnu', 'Quatre')],
      piecesJointes: [{ nom: 'edb.pdf', chemin: 'documents/INI-001/edb.pdf', type: 'application/pdf', ajoutePar: 'b.martin', date: '2026-11-20' }],
    }))
    return m
  }
  it('rend le nom des auteurs de commentaires et de pièces jointes, un seul appel sans doublon ; un inconnu est absent', async () => {
    const m = await jeu()
    const { appels, nomsPersonnes } = espion()
    const r = await lireFiche(avecNoms(m, nomsPersonnes))({ id: 'INI-001' as ObjetId })
    expect(r.ok && r.valeur.noms).toEqual(ANNUAIRE)
    expect(appels).toEqual([['a.durand', 'b.martin', 'x.inconnu']])
  })
  it('sans adaptateur : noms vide', async () => {
    const m = await jeu()
    const r = await lireFiche(avecNoms(m))({ id: 'INI-001' as ObjetId })
    expect(r.ok && r.valeur.noms).toEqual({})
  })
  it('une décision rend ceux qui l’ont validée ou tracée', async () => {
    const m = monde(['architecte'])
    await m.poser(objets.adr({ validePar: 'b.martin', trace: [{ date: '2026-11-21', auteur: 'a.durand', nature: 'transition', de: 'brouillon', vers: 'soumise', motif: '', revue: null }] }))
    const { nomsPersonnes } = espion()
    const r = await lireFiche(avecNoms(m, nomsPersonnes))({ id: 'ADR-001' as ObjetId })
    expect(r.ok && Object.keys(r.valeur.noms).toSorted()).toEqual(['a.durand', 'b.martin'])
  })
  it('aucun nom pour une donnée non lisible : accès refusé ou objet inconnu, l’annuaire n’est pas appelé', async () => {
    const m = await jeu()
    const { appels, nomsPersonnes } = espion()
    const sansRole = { ...avecNoms(m, nomsPersonnes), identite: new IdentiteMemoire({ id: 'z.passant', roles: [] }) }
    expect(await lireFiche(sansRole)({ id: 'INI-001' as ObjetId })).toMatchObject({ ok: false, erreur: { code: 'non_autorise' } })
    expect(await lireFiche(avecNoms(m, nomsPersonnes))({ id: 'INI-099' as ObjetId })).toMatchObject({ ok: false, erreur: { code: 'objet_introuvable' } })
    expect(appels).toEqual([])
  })
})

describe('lireHistoriqueObjet : noms', () => {
  it('rend le nom des auteurs des écritures rendues', async () => {
    const m = monde(['architecte'])
    await m.poser(objets.initiative())
    m.horloge.avancer()
    await modifierObjet(m.deps)({ id: 'INI-001' as ObjetId, champs: { titre: 'Autre titre' } })
    const { appels, nomsPersonnes } = espion()
    const r = await lireHistoriqueObjet(avecNoms(m, nomsPersonnes))({ id: 'INI-001' as ObjetId })
    expect(r.ok && r.valeur.entrees).toHaveLength(1)
    expect(r.ok && r.valeur.noms).toEqual({ 'a.durand': ANNUAIRE['a.durand'] })
    expect(appels).toEqual([['a.durand']])
  })
  it('aucun nom pour une donnée non lisible : accès refusé', async () => {
    const m = monde(['architecte'])
    await m.poser(objets.initiative())
    const { appels, nomsPersonnes } = espion()
    const sansRole = { ...avecNoms(m, nomsPersonnes), identite: new IdentiteMemoire({ id: 'z.passant', roles: [] }) }
    expect(await lireHistoriqueObjet(sansRole)({ id: 'INI-001' as ObjetId })).toMatchObject({ ok: false })
    expect(appels).toEqual([])
  })
})

describe('lireValidation : noms', () => {
  it('rend le nom de celui qui a validé la complexité', async () => {
    const m = monde(['architecte'])
    await m.poser(objets.initiative({ complexite: 'moyenne', complexiteValidePar: 'a.durand' }))
    const { nomsPersonnes } = espion()
    const r = await lireValidation({ ...avecNoms(m, nomsPersonnes), portefeuilles: undefined })({ id: 'INI-001' as never })
    expect(r.ok && r.valeur.noms).toEqual({ 'a.durand': ANNUAIRE['a.durand'] })
    const sans = await lireValidation({ ...avecNoms(m), portefeuilles: undefined })({ id: 'INI-001' as never })
    expect(sans.ok && sans.valeur.noms).toEqual({})
  })
})

describe('nomsDes', () => {
  it('un échec de l’annuaire rend {} sans erreur ; aucun identifiant : aucun appel', async () => {
    const enPanne: NomsPersonnes = { noms: async () => { throw new Error('annuaire') } }
    expect(await nomsDes({ nomsPersonnes: enPanne }, ['a'])).toEqual({})
    const { appels, nomsPersonnes } = espion()
    expect(await nomsDes({ nomsPersonnes }, [null, undefined, ''])).toEqual({})
    expect(appels).toEqual([])
  })
})

describe('le socle des commandes note la correspondance', () => {
  const identite = new IdentiteMemoire({ id: 'sub-camille', roles: ['architecte'], idAnnuaire: 'oid-camille' })
  it('un commentaire et une pièce jointe notent sub → oid, une seule écriture ; un échec ne bloque pas la commande', async () => {
    const m = monde(['architecte'])
    await m.poser(objets.initiative())
    const correspondancePersonnes = new CorrespondancePersonnesMemoire()
    const deps = { ...m.deps, identite, correspondancePersonnes }
    expect((await ajouterCommentaire(deps)({ id: 'INI-001' as ObjetId, texte: 'Bonjour' })).ok).toBe(true)
    expect((await joindreDocument(deps)({ id: 'INI-001' as ObjetId, nom: 'note.pdf', contenu: new Uint8Array([1, 2, 3]) })).ok).toBe(true)
    expect(await correspondancePersonnes.idsAnnuaire(['sub-camille'])).toEqual({ 'sub-camille': 'oid-camille' })
    expect(correspondancePersonnes.ecritures).toBe(1)
    const journal: string[] = []
    const enPanne = { noter: async () => { throw new Error('disque') }, idsAnnuaire: async () => ({}) }
    const r = await ajouterCommentaire({ ...deps, correspondancePersonnes: enPanne, journalTechnique: { ecrire: (_n: string, e: string) => { journal.push(e) } } })({ id: 'INI-001' as ObjetId, texte: 'Encore' })
    expect(r.ok).toBe(true)
    expect(journal).toEqual(['correspondance_personne_echec'])
  })
  it('rien n’est noté sans idAnnuaire distinct, ni quand l’accès est refusé', async () => {
    const m = monde(['architecte'])
    await m.poser(objets.initiative())
    const correspondancePersonnes = new CorrespondancePersonnesMemoire()
    await ajouterCommentaire({ ...m.deps, correspondancePersonnes })({ id: 'INI-001' as ObjetId, texte: 'Bonjour' })
    const lecteur = new IdentiteMemoire({ id: 'sub-lecteur', roles: ['lecteur'], idAnnuaire: 'oid-lecteur' })
    expect(await ajouterCommentaire({ ...m.deps, identite: lecteur, correspondancePersonnes })({ id: 'INI-001' as ObjetId, texte: 'Non' })).toMatchObject({ ok: false })
    expect(correspondancePersonnes.ecritures).toBe(0)
  })
})

