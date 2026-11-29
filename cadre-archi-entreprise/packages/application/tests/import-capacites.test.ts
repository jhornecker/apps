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

const dom = { titre: 'Relation client', niveau: 'domaine', criticite: 'haute', maturiteActuelle: '2', maturiteCible: '4', responsableMetier: 'DG Marketing' }
const cap = (extra: object = {}) => ({ titre: 'Fidélisation', niveau: 'capacite', parent: '#ia:1', ...extra })
const sous = (extra: object = {}) => ({ titre: 'Programme de points', niveau: 'sous_capacite', parent: '#ia:2', ...extra })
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
    const { m, lot, assistant } = await extraire(sortie(dom, cap(), sous()))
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
    const { deps } = avec(sortie(dom))
    expect(await extraireDepuisDocuments(deps)({ documents: [fichier] })).toMatchObject({ ok: false, erreur: { detail: 'sortie_assistant_invalide' } })
  })

  it('contrôle l\'arborescence avant la revue', async () => {
    const { lot } = await extraire(sortie(
      dom,
      cap({ parent: '#ia:3' }), // le parent est une sous-capacité
      sous({ parent: '#ia:1' }), // une sous-capacité sous un domaine
      { ...dom, titre: 'Autre domaine', parent: '#ia:1' }, // un domaine avec parent
      cap({ titre: 'Sans parent', parent: undefined }),
      cap({ titre: 'Parent inconnu', parent: '#ia:9' }),
      cap({ titre: 'Son propre parent', parent: '#ia:7' }),
    ))
    expect(lot.objets.map((x) => x.erreurs)).toEqual([
      [],
      [{ colonne: 'parent', code: 'valeur_invalide' }],
      [{ colonne: 'parent', code: 'valeur_invalide' }],
      [{ colonne: 'parent', code: 'valeur_invalide' }],
      [{ colonne: 'parent', code: 'requis' }],
      [{ colonne: 'parent', code: 'lien_cible_inconnue' }],
      [{ colonne: 'parent', code: 'lien_cible_inconnue' }],
    ])
  })

  it('vérifie un parent donné par son ID contre le référentiel ; signale le doublon de titre', async () => {
    const { lot } = await extraire(sortie(cap({ parent: 'CAP-01', titre: 'Fidélisation' }), cap({ parent: 'CAP-99', titre: 'Autre' }), cap({ parent: 'CAP-01', titre: 'Fidélisation clients' })),
      async (m) => { await m.poser(objets.capacite()); await m.poser(objets.capacite({ id: 'CAP-02', niveau: 'capacite', parent: 'CAP-01', titre: 'Fidélisation' })) })
    expect(lot.objets[0]?.erreurs).toEqual([])
    expect(lot.objets[0]?.doublons).toEqual([{ nature: 'titre_proche', avec: 'CAP-02' }])
    expect(lot.objets[1]?.erreurs).toEqual([{ colonne: 'parent', code: 'lien_cible_inconnue' }])
  })

  it('rejette les valeurs hors énumération ou hors échelle de la colonne', async () => {
    const { lot } = await extraire(sortie({ ...dom, niveau: 'groupe' }, { ...dom, titre: 'B', maturiteActuelle: '9' }, { ...dom, titre: 'C', criticite: 'critique' }))
    expect(lot.objets.map((x) => x.erreurs.map((e) => e.colonne))).toEqual([['niveau'], ['maturiteActuelle'], ['criticite']])
  })
})

describe('intégration des capacités', () => {
  it('crée domaine, capacité et sous-capacité actifs, avec l\'ID CAP-NN alloué et le parent résolu, quel que soit l\'ordre des lignes', async () => {
    // lignes volontairement dans le désordre : l'enfant avant son parent
    const { m, deps, id } = await extraire(sortie(sous({ parent: '#ia:3' }), dom, cap({ parent: '#ia:2' })))
    const r = await validerObjetsImportes(deps)({ lot: id, cles: ['ia:1', 'ia:2', 'ia:3'] })
    expect(r.ok && r.valeur).toEqual({ integres: ['ia:2', 'ia:3', 'ia:1'], refuses: [] })
    const lire = async (i: string) => { const x = await m.depot.lire(i as never); return x.ok ? x.valeur : undefined }
    expect(await lire('CAP-01')).toMatchObject({ niveau: 'domaine', parent: null, statut: 'active', maturiteActuelle: 2, maturiteCible: 4, criticite: 'haute', tags: ['import-ia', `${id}/ia:2`], commentaires: [{ auteur: 'assistant' }] })
    expect(await lire('CAP-02')).toMatchObject({ niveau: 'capacite', parent: 'CAP-01', statut: 'active' })
    expect(await lire('CAP-03')).toMatchObject({ niveau: 'sous_capacite', parent: 'CAP-02' })
  })

  it('un enfant n\'est pas intégré avant son parent', async () => {
    const { deps, id } = await extraire(sortie(dom, cap()))
    expect(await validerObjetImporte(deps)({ lot: id, cle: 'ia:2' })).toMatchObject({ ok: false, erreur: { chemin: 'parent', detail: 'reference_non_integree' } })
    expect((await validerObjetImporte(deps)({ lot: id, cle: 'ia:1' })).ok).toBe(true)
    expect((await validerObjetImporte(deps)({ lot: id, cle: 'ia:2' })).ok).toBe(true)
  })

  it('refuse un parent du référentiel retiré, et un parent d\'un mauvais niveau, même corrigés à la main', async () => {
    const { deps, id } = await extraire(sortie(cap({ parent: 'CAP-01' })), async (m) => { await m.poser(objets.capacite({ statut: 'retiree' })); await m.poser(objets.capacite({ id: 'CAP-02', niveau: 'capacite', parent: 'CAP-01', titre: 'Autre' })) })
    expect(await validerObjetImporte(deps)({ lot: id, cle: 'ia:1' })).toMatchObject({ ok: false, erreur: { code: 'etat_incompatible', id: 'CAP-01' } })
    // corrigé vers une capacité (et non un domaine) : l'arborescence est refusée dès la correction
    const c = await corrigerObjetImporte(deps)({ lot: id, cle: 'ia:1', corrections: { parent: 'CAP-02' } })
    expect(c.ok && c.valeur.erreurs).toEqual([])
    expect(await validerObjetImporte(deps)({ lot: id, cle: 'ia:1' })).toMatchObject({ ok: false, erreur: { chemin: 'parent', detail: 'parent_niveau' } })
  })

  it('la fusion dans une capacité existante met à jour la maturité mais ne déplace pas la capacité', async () => {
    const { m, deps, id } = await extraire(sortie(dom), async (m) => { await m.poser(objets.capacite({ maturiteActuelle: 1 })) })
    const fusion = await fusionnerObjetImporte(deps)({ lot: id, cle: 'ia:1', avec: 'CAP-01' })
    expect(fusion).toMatchObject({ ok: true })
    const lu = await m.depot.lire('CAP-01' as never)
    expect(lu.ok && lu.valeur).toMatchObject({ maturiteActuelle: 2, maturiteCible: 4, criticite: 'haute', parent: null, niveau: 'domaine' })

    const b = await extraire(sortie(cap({ parent: 'CAP-01', titre: 'X' })), async (m) => { await m.poser(objets.capacite()); await m.poser(objets.capacite({ id: 'CAP-02', niveau: 'capacite', parent: 'CAP-01', titre: 'X' })); await m.poser(objets.capacite({ id: 'CAP-03', titre: 'Autre domaine' })) })
    // parent différent de celui de la cible CAP-02 (CAP-01) : refusé
    const c = await corrigerObjetImporte(b.deps)({ lot: b.id, cle: 'ia:1', corrections: { parent: 'CAP-03' } })
    expect(c.ok).toBe(true)
    expect(await fusionnerObjetImporte(b.deps)({ lot: b.id, cle: 'ia:1', avec: 'CAP-02' })).toMatchObject({ ok: false, erreur: { chemin: 'parent', detail: 'parent_non_modifiable' } })
  })

  it('refuse le rôle non architecte', async () => {
    const c = avec(sortie(dom))
    const r = await extraireDepuisDocuments(c.deps)({ documents: [fichier], types: ['capacite'] })
    const id = r.ok && r.valeur.lot !== null ? r.valeur.lot.id : ''
    const lecteur = monde(['lecteur'])
    expect(await validerObjetImporte({ ...lecteur.deps, preparation: c.m.preparation })({ lot: id, cle: 'ia:1' })).toMatchObject({ ok: false, erreur: { code: 'non_autorise' } })
  })
})
