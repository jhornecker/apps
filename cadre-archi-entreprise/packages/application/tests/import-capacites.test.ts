import { describe, expect, it } from 'vitest'
import {
  AssistantFactice, corrigerObjetImporte, extraireDepuisDocuments, fusionnerObjetImporte, JournalIaMemoire, LecteurDocumentsMemoire,
  validerObjetImporte, validerObjetsImportes, TYPES_EXTRACTION_PAR_DEFAUT, type DocumentLu,
} from '../src/index.ts'
import { monde, objets } from './outils.ts'

/** L2-E01-F02 : import de l'arborescence des capacités depuis un document, par la zone de préparation de L2-E03. */
const DOC: DocumentLu = { format: 'pptx', passages: [{ repere: 'diapositive 1', texte: 'Relation client : acquisition, fidélisation.' }] }
const fichier = { nom: 'capacites.pptx', contenu: LecteurDocumentsMemoire.octetsDe(DOC) }
const source = { document: 1, repere: 'diapositive 1', extrait: 'Relation client' }

const zone = { titre: 'Frontaux et distribution', niveau: 'zone', criticite: 'haute', maturiteActuelle: '2', maturiteCible: '4', responsableMetier: 'DG Marketing' }
const quartier = (extra: object = {}) => ({ titre: 'Relation et connaissance client', niveau: 'quartier', parent: '#ia:1', ...extra })
const ilot = (extra: object = {}) => ({ titre: 'Gestion de la prospection', niveau: 'ilot', parent: '#ia:2', ...extra })
const metier = (extra: object = {}) => ({ titre: 'Qualifier un prospect', niveau: 'capacite_metier', parent: '#ia:3', ...extra })
const o = (brut: object) => ({ type: 'capacite', brut, source, signaux: [] })
const sortie = (...brut: object[]) => JSON.stringify({ objets: brut.map(o) })

const avec = (reponse: string) => {
  const m = monde(['architecte'])
  const assistant = new AssistantFactice([reponse])
  return { m, assistant, deps: { ...m.deps, assistant, traces: new JournalIaMemoire() } }
}
const extraire = async (reponse: string, poser: (m: ReturnType<typeof monde>) => Promise<void> = async () => {}) => {
  const c = avec(reponse)
  await poser(c.m)
  const r = await extraireDepuisDocuments(c.deps)({ documents: [fichier], types: ['capacite'] })
  if (!r.ok || r.valeur.lot === null) throw new Error('lot attendu')
  return { ...c, lot: r.valeur.lot, id: r.valeur.lot.id }
}

describe('extraction de capacités (types: [capacite])', () => {
  it('propose l\'arborescence avec références internes, sans erreur, sans rien écrire dans le référentiel', async () => {
    const { m, lot, assistant } = await extraire(sortie(zone, quartier(), ilot()))
    expect(lot.objets.map((x) => [x.cle, x.type, x.erreurs, x.origine])).toEqual([
      ['ia:1', 'capacite', [], 'assistant'], ['ia:2', 'capacite', [], 'assistant'], ['ia:3', 'capacite', [], 'assistant'],
    ])
    expect(await m.depot.lister('capacite')).toEqual([])
    const consigne = assistant.demandes[0]?.donnees.find((d) => d.nom === 'consigne')?.contenu ?? ''
    expect(consigne).toContain('"type":"capacite"')
    expect(consigne).toContain('"cle":"parent"')
    expect(consigne).not.toContain('"cle":"id"')
  })

  it('sans types explicites, les capacités ne sont pas demandées : une capacité proposée rend la sortie invalide', async () => {
    expect(TYPES_EXTRACTION_PAR_DEFAUT).not.toContain('capacite')
    const { deps } = avec(sortie(zone))
    expect(await extraireDepuisDocuments(deps)({ documents: [fichier] })).toMatchObject({ ok: false, erreur: { detail: 'sortie_assistant_invalide' } })
  })

  it('propose les quatre niveaux dans l\'ordre zone, quartier, îlot, capacité métier, sans erreur', async () => {
    const { lot } = await extraire(sortie(zone, quartier(), ilot(), metier()))
    expect(lot.objets.map((x) => [x.cle, x.brut['niveau'], x.erreurs])).toEqual([
      ['ia:1', 'zone', []], ['ia:2', 'quartier', []], ['ia:3', 'ilot', []], ['ia:4', 'capacite_metier', []],
    ])
  })

  it('une zone n\'a pas de parent', async () => {
    const { lot } = await extraire(sortie(zone, { ...zone, titre: 'Autre zone', parent: '#ia:1' }))
    expect(lot.objets.map((x) => x.erreurs)).toEqual([[], [{ colonne: 'parent', code: 'valeur_invalide' }]])
  })

  it('un quartier a une zone pour parent', async () => {
    const { lot } = await extraire(sortie(zone, quartier(), quartier({ titre: 'Sous un quartier', parent: '#ia:2' }), quartier({ titre: 'Sous un îlot', parent: '#ia:5' }), ilot(), quartier({ titre: 'Sans parent', parent: undefined })))
    expect(lot.objets.map((x) => x.erreurs)).toEqual([
      [], [], [{ colonne: 'parent', code: 'valeur_invalide' }], [{ colonne: 'parent', code: 'valeur_invalide' }], [], [{ colonne: 'parent', code: 'requis' }],
    ])
  })

  it('un îlot a un quartier pour parent', async () => {
    const { lot } = await extraire(sortie(zone, quartier(), ilot(), ilot({ titre: 'Sous une zone', parent: '#ia:1' }), ilot({ titre: 'Sous un îlot', parent: '#ia:3' }), ilot({ titre: 'Sans parent', parent: undefined })))
    expect(lot.objets.map((x) => x.erreurs)).toEqual([[], [], [], [{ colonne: 'parent', code: 'valeur_invalide' }], [{ colonne: 'parent', code: 'valeur_invalide' }], [{ colonne: 'parent', code: 'requis' }]])
  })

  it('une capacité métier a un îlot pour parent', async () => {
    const { lot } = await extraire(sortie(
      zone, quartier(), ilot(), metier(), metier({ titre: 'Sous un quartier', parent: '#ia:2' }), metier({ titre: 'Sous une zone', parent: '#ia:1' }),
      metier({ titre: 'Sous une capacité métier', parent: '#ia:4' }), metier({ titre: 'Sans parent', parent: undefined }),
    ))
    expect(lot.objets.map((x) => x.erreurs)).toEqual([[], [], [], [], [{ colonne: 'parent', code: 'valeur_invalide' }], [{ colonne: 'parent', code: 'valeur_invalide' }], [{ colonne: 'parent', code: 'valeur_invalide' }], [{ colonne: 'parent', code: 'requis' }]])
  })

  it('signale un parent inconnu du lot ou de lui-même', async () => {
    const { lot } = await extraire(sortie(zone, quartier({ titre: 'Parent inconnu', parent: '#ia:9' }), quartier({ titre: 'Son propre parent', parent: '#ia:3' })))
    expect(lot.objets.map((x) => x.erreurs)).toEqual([[], [{ colonne: 'parent', code: 'lien_cible_inconnue' }], [{ colonne: 'parent', code: 'lien_cible_inconnue' }]])
  })

  it('vérifie un parent donné par son ID contre le référentiel ; signale le doublon de titre', async () => {
    const { lot } = await extraire(sortie(quartier({ parent: 'CAP-01', titre: 'Fidélisation' }), quartier({ parent: 'CAP-99', titre: 'Autre' }), quartier({ parent: 'CAP-01', titre: 'Fidélisation clients' })),
      async (m) => { await m.poser(objets.capacite()); await m.poser(objets.capacite({ id: 'CAP-02', niveau: 'quartier', parent: 'CAP-01', titre: 'Fidélisation' })) })
    expect(lot.objets[0]?.erreurs).toEqual([])
    expect(lot.objets[0]?.doublons).toEqual([{ nature: 'titre_proche', avec: 'CAP-02' }])
    expect(lot.objets[1]?.erreurs).toEqual([{ colonne: 'parent', code: 'lien_cible_inconnue' }])
  })

  it('rejette les valeurs hors énumération ou hors échelle de la colonne', async () => {
    const { lot } = await extraire(sortie({ ...zone, niveau: 'groupe' }, { ...zone, niveau: 'domaine' }, { ...zone, titre: 'B', maturiteActuelle: '9' }, { ...zone, titre: 'C', criticite: 'critique' }))
    expect(lot.objets.map((x) => x.erreurs.map((e) => e.colonne))).toEqual([['niveau'], ['niveau'], ['maturiteActuelle'], ['criticite']])
  })
})

describe('intégration des capacités', () => {
  it('crée les quatre niveaux actifs, avec l\'ID CAP-NN alloué et le parent résolu, quel que soit l\'ordre des lignes', async () => {
    // lignes volontairement dans le désordre : l'enfant avant son parent
    const { m, deps, id } = await extraire(sortie(metier({ parent: '#ia:2' }), ilot({ parent: '#ia:4' }), zone, quartier({ parent: '#ia:3' })))
    // ia:1 capacité métier, sous ia:2 îlot, sous ia:4 quartier, sous ia:3 zone
    const r = await validerObjetsImportes(deps)({ lot: id, cles: ['ia:1', 'ia:2', 'ia:3', 'ia:4'] })
    expect(r.ok && r.valeur).toEqual({ integres: ['ia:3', 'ia:4', 'ia:2', 'ia:1'], refuses: [] })
    const lire = async (i: string) => { const x = await m.depot.lire(i as never); return x.ok ? x.valeur : undefined }
    expect(await lire('CAP-01')).toMatchObject({ niveau: 'zone', parent: null, statut: 'active', maturiteActuelle: 2, maturiteCible: 4, criticite: 'haute', tags: ['import-ia', `${id}/ia:3`], commentaires: [{ auteur: 'assistant' }] })
    expect(await lire('CAP-02')).toMatchObject({ niveau: 'quartier', parent: 'CAP-01', statut: 'active' })
    expect(await lire('CAP-03')).toMatchObject({ niveau: 'ilot', parent: 'CAP-02' })
    expect(await lire('CAP-04')).toMatchObject({ niveau: 'capacite_metier', parent: 'CAP-03' })
  })

  it('un enfant n\'est pas intégré avant son parent', async () => {
    const { deps, id } = await extraire(sortie(zone, quartier()))
    expect(await validerObjetImporte(deps)({ lot: id, cle: 'ia:2' })).toMatchObject({ ok: false, erreur: { chemin: 'parent', detail: 'reference_non_integree' } })
    expect((await validerObjetImporte(deps)({ lot: id, cle: 'ia:1' })).ok).toBe(true)
    expect((await validerObjetImporte(deps)({ lot: id, cle: 'ia:2' })).ok).toBe(true)
  })

  it('refuse un parent du référentiel retiré, et un parent d\'un mauvais niveau, même corrigés à la main', async () => {
    const { deps, id } = await extraire(sortie(quartier({ parent: 'CAP-01' })), async (m) => { await m.poser(objets.capacite({ statut: 'retiree' })); await m.poser(objets.capacite({ id: 'CAP-02', niveau: 'quartier', parent: 'CAP-01', titre: 'Autre' })) })
    expect(await validerObjetImporte(deps)({ lot: id, cle: 'ia:1' })).toMatchObject({ ok: false, erreur: { code: 'etat_incompatible', id: 'CAP-01' } })
    // corrigé vers un quartier (et non une zone) : l'arborescence est refusée dès la correction
    const c = await corrigerObjetImporte(deps)({ lot: id, cle: 'ia:1', corrections: { parent: 'CAP-02' } })
    expect(c.ok && c.valeur.erreurs).toEqual([])
    expect(await validerObjetImporte(deps)({ lot: id, cle: 'ia:1' })).toMatchObject({ ok: false, erreur: { chemin: 'parent', detail: 'parent_niveau' } })
  })

  it('la fusion dans une capacité existante met à jour la maturité mais ne déplace pas la capacité', async () => {
    const { m, deps, id } = await extraire(sortie(zone), async (m) => { await m.poser(objets.capacite({ maturiteActuelle: 1 })) })
    const fusion = await fusionnerObjetImporte(deps)({ lot: id, cle: 'ia:1', avec: 'CAP-01' })
    expect(fusion).toMatchObject({ ok: true })
    const lu = await m.depot.lire('CAP-01' as never)
    expect(lu.ok && lu.valeur).toMatchObject({ maturiteActuelle: 2, maturiteCible: 4, criticite: 'haute', parent: null, niveau: 'zone' })

    const b = await extraire(sortie(quartier({ parent: 'CAP-01', titre: 'X' })), async (m) => { await m.poser(objets.capacite()); await m.poser(objets.capacite({ id: 'CAP-02', niveau: 'quartier', parent: 'CAP-01', titre: 'X' })); await m.poser(objets.capacite({ id: 'CAP-03', titre: 'Autre zone' })) })
    // parent différent de celui de la cible CAP-02 (CAP-01) : refusé
    const c = await corrigerObjetImporte(b.deps)({ lot: b.id, cle: 'ia:1', corrections: { parent: 'CAP-03' } })
    expect(c.ok).toBe(true)
    expect(await fusionnerObjetImporte(b.deps)({ lot: b.id, cle: 'ia:1', avec: 'CAP-02' })).toMatchObject({ ok: false, erreur: { chemin: 'parent', detail: 'parent_non_modifiable' } })
  })

  it('refuse le rôle non architecte', async () => {
    const c = avec(sortie(zone))
    const r = await extraireDepuisDocuments(c.deps)({ documents: [fichier], types: ['capacite'] })
    const id = r.ok && r.valeur.lot !== null ? r.valeur.lot.id : ''
    const lecteur = monde(['lecteur'])
    expect(await validerObjetImporte({ ...lecteur.deps, preparation: c.m.preparation })({ lot: id, cle: 'ia:1' })).toMatchObject({ ok: false, erreur: { code: 'non_autorise' } })
  })
})
