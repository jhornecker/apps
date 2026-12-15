import { describe, expect, it } from 'vitest'
import {
  arbitrerObjetImporteParAdr, corrigerObjetImporte, fusionnerObjetImporte, importerDocuments, LecteurClasseurMemoire, ParametragePortefeuillesMemoire,
  validerObjetImporte, validerObjetsImportes, type Cellule,
} from '../src/index.ts'
import { monde, objets } from './outils.ts'

type Ligne = readonly Cellule[]
const INITIATIVES = ['id', 'titre', 'categorie', 'portefeuille', 'origine', 'dateSouhaitee']
const LOTS = ['initiative', 'titre', 'statut', 'livrables', 'dependDe', 'applications']
const feuille = (nom: string, entetes: Ligne, ...donnees: Ligne[]) => ({ nom, lignes: [entetes, entetes.map(() => 'libellé'), ...donnees] })
const fichier = (...feuilles: ReturnType<typeof feuille>[]) => LecteurClasseurMemoire.octetsDe({ feuilles })
const ini = (id: string, titre: string, extra: Partial<Record<string, Cellule>> = {}): Ligne =>
  INITIATIVES.map((c) => ({ id, titre, categorie: 'evolution', portefeuille: 'digital', origine: 'metier', dateSouhaitee: '2027-T3', ...extra })[c] ?? null)
const lot = (initiative: string, titre: string, extra: Partial<Record<string, Cellule>> = {}): Ligne =>
  LOTS.map((c) => ({ initiative, titre, ...extra })[c] ?? null)

const PARAM = { origines: ['metier', 'technique'], portefeuilles: [{ code: 'digital', libelle: 'Digital' }, { code: 'finance', libelle: 'Finance' }] }
const avecParam = () => {
  const m = monde()
  return { m, deps: { ...m.deps, portefeuilles: new ParametragePortefeuillesMemoire(PARAM) } }
}
const deposer = async (deps: ReturnType<typeof avecParam>['deps'], ...feuilles: ReturnType<typeof feuille>[]) => {
  const r = await importerDocuments(deps)({ nom: 'projets.xlsx', contenu: fichier(...feuilles) })
  if (!r.ok) throw new Error(JSON.stringify(r.erreur))
  return r.valeur
}

describe('import : portefeuille, origine et date souhaitée (RG-PF-01)', () => {
  it('lit les trois colonnes et les range dans l\'initiative créée à la validation', async () => {
    const { m, deps } = avecParam()
    const lotImport = await deposer(deps, feuille('initiatives', INITIATIVES, ini('INI-010', 'Portail')))
    expect(lotImport.objets[0]?.erreurs).toEqual([])
    const r = await validerObjetImporte(deps)({ lot: lotImport.id, cle: 'initiatives:3' })
    expect(r.ok).toBe(true)
    expect(await m.index.lire('INI-010' as never)).toMatchObject({ portefeuille: 'digital', origine: 'metier', dateSouhaitee: '2027-T3' })
  })

  it('un code de portefeuille ou d\'origine inconnu est signalé à la revue sur cette ligne seulement ; rien ne bloque la validation (alerte à l\'écran)', async () => {
    const { m, deps } = avecParam()
    const lotImport = await deposer(deps, feuille('initiatives', INITIATIVES,
      ini('INI-010', 'Bonne'), ini('INI-011', 'Portefeuille inconnu', { portefeuille: 'data' }), ini('INI-012', 'Origine inconnue', { origine: 'sport' }), ini('INI-013', 'Les deux', { portefeuille: 'x', origine: 'y' }),
    ))
    expect(lotImport.objets.map((o) => o.erreurs)).toEqual([
      [], [{ colonne: 'portefeuille', code: 'code_inconnu' }], [{ colonne: 'origine', code: 'code_inconnu' }],
      [{ colonne: 'portefeuille', code: 'code_inconnu' }, { colonne: 'origine', code: 'code_inconnu' }],
    ])
    const r = await validerObjetsImportes(deps)({ lot: lotImport.id, cles: lotImport.objets.map((o) => o.cle) })
    // Le signalement n'est pas un refus : le code inconnu est enregistré et l'initiative portera l'alerte « inconnu » (L4-E01-F01).
    expect(r.ok && r.valeur.integres).toEqual(['initiatives:3', 'initiatives:4', 'initiatives:5', 'initiatives:6'])
    expect(r.ok && r.valeur.refuses).toEqual([])
    expect(await m.index.lire('INI-011' as never)).toMatchObject({ portefeuille: 'data', origine: 'metier' })
  })

  it('corriger la cellule inconnue lève l\'erreur, puis la ligne s\'intègre', async () => {
    const { m, deps } = avecParam()
    const lotImport = await deposer(deps, feuille('initiatives', INITIATIVES, ini('INI-010', 'Titre', { portefeuille: 'data' })))
    expect(lotImport.objets[0]?.erreurs).toEqual([{ colonne: 'portefeuille', code: 'code_inconnu' }])
    const c = await corrigerObjetImporte(deps)({ lot: lotImport.id, cle: 'initiatives:3', corrections: { portefeuille: 'finance' } })
    expect(c.ok && c.valeur.erreurs).toEqual([])
    expect((await validerObjetImporte(deps)({ lot: lotImport.id, cle: 'initiatives:3' })).ok).toBe(true)
    expect(await m.index.lire('INI-010' as never)).toMatchObject({ portefeuille: 'finance' })
  })

  it('refuse un format invalide (date souhaitée, code mal formé) comme une erreur de cellule', async () => {
    const { deps } = avecParam()
    const l = await deposer(deps, feuille('initiatives', INITIATIVES, ini('INI-010', 'A', { dateSouhaitee: '2027-T5' }), ini('INI-011', 'B', { portefeuille: 'Digital' }), ini('INI-012', 'C', { dateSouhaitee: '2027-03' })))
    expect(l.objets.map((o) => o.erreurs)).toEqual([[{ colonne: 'dateSouhaitee', code: 'date_invalide' }], [{ colonne: 'portefeuille', code: 'valeur_invalide' }], [{ colonne: 'dateSouhaitee', code: 'date_invalide' }]])
  })

  it('les colonnes sont facultatives (ancien gabarit) et sans paramétrage branché, les codes ne sont pas confrontés', async () => {
    const m = monde()
    const sans = await importerDocuments(m.deps)({ nom: 'a.xlsx', contenu: fichier(feuille('initiatives', ['id', 'titre', 'categorie'], ['INI-010', 'Ancien', 'evolution'])) })
    expect(sans.ok && sans.valeur.objets[0]?.erreurs).toEqual([])
    const libre = await importerDocuments(m.deps)({ nom: 'a.xlsx', contenu: fichier(feuille('initiatives', INITIATIVES, ini('INI-011', 'Libre', { portefeuille: 'nimporte' }))) })
    expect(libre.ok && libre.valeur.objets[0]?.erreurs).toEqual([])
  })
})

describe('import : feuille lots (ID attribués par l\'outil)', () => {
  it('importe des lots d\'une initiative du même fichier : initiative d\'abord, lots numérotés L1, L2…', async () => {
    const { m, deps } = avecParam()
    const l = await deposer(deps,
      feuille('lots', LOTS, lot('INI-010', 'Souscription', { livrables: 'Parcours' }), lot('INI-010', 'Suivi', { statut: 'planifie' })),
      feuille('initiatives', INITIATIVES, ini('INI-010', 'Portail')),
    )
    expect(l.objets.every((o) => o.erreurs.length === 0)).toBe(true)
    // L'ordre des feuilles du fichier ne compte pas : les initiatives passent avant les lots.
    const r = await validerObjetsImportes(deps)({ lot: l.id, cles: l.objets.map((o) => o.cle) })
    expect(r.ok && r.valeur.refuses).toEqual([])
    const iniLue = await m.index.lire('INI-010' as never)
    expect(iniLue).toMatchObject({ compteurLots: 2, lots: [{ id: 'INI-010-L1', titre: 'Souscription', statut: 'a_planifier', livrables: 'Parcours' }, { id: 'INI-010-L2', titre: 'Suivi', statut: 'planifie' }] })
    const lu = await m.preparation.lire(l.id)
    expect(lu?.objets.filter((o) => o.type === 'lot').map((o) => [o.statut, o.integreAvec])).toEqual([['valide', 'INI-010-L1'], ['valide', 'INI-010-L2']])
    expect((await m.index.lots()).map((x) => x.id)).toEqual(['INI-010-L1', 'INI-010-L2'])
  })

  it('ajoute à une initiative existante à la suite de ses lots, sans réutiliser un ID', async () => {
    const { m, deps } = avecParam()
    await m.poser(objets.initiative({ id: 'INI-020', lots: [{ id: 'INI-020-L1', titre: 'Un', statut: 'livre' }], compteurLots: 3 }))
    const l = await deposer(deps, feuille('lots', LOTS, lot('INI-020', 'Quatrième')))
    const r = await validerObjetImporte(deps)({ lot: l.id, cle: 'lots:3' })
    expect(r.ok && r.valeur.integreAvec).toBe('INI-020-L4')
  })

  it('dépendances (initiatives) et applications touchées deviennent des liens du lot ; cibles inconnues signalées', async () => {
    const { m, deps } = avecParam()
    await m.poser(objets.initiative({ id: 'INI-020' }), objets.initiative({ id: 'INI-041' }), objets.application())
    const l = await deposer(deps, feuille('lots', LOTS,
      lot('INI-020', 'Bon', { dependDe: 'INI-041', applications: 'APP-001' }),
      lot('INI-020', 'Dépendance inconnue', { dependDe: 'INI-099' }),
      lot('INI-099', 'Initiative inconnue'),
      lot('INI-020', 'Application inconnue', { applications: 'APP-099' }),
      lot('INI-020', 'Dépend d\'elle-même', { dependDe: 'INI-020' }),
    ))
    expect(l.objets.map((o) => o.erreurs)).toEqual([
      [], [{ colonne: 'dependDe', code: 'lien_cible_inconnue' }], [{ colonne: 'initiative', code: 'lien_cible_inconnue' }],
      [{ colonne: 'applications', code: 'lien_cible_inconnue' }], [{ colonne: 'dependDe', code: 'valeur_invalide' }],
    ])
    expect((await validerObjetImporte(deps)({ lot: l.id, cle: 'lots:3' })).ok).toBe(true)
    expect(await m.index.liensSortantsLot('INI-020-L1' as never)).toEqual([
      { type: 'depend_de', cible: 'INI-041', nature: 'fin_debut', criticite: 'bloquante', justification: null, livrableAttendu: null, aConfirmer: false, assumee: null },
      { type: 'touche', cible: 'APP-001', nature: 'modifie' },
    ])
  })

  it('un lot dont l\'initiative est refusée n\'entre pas ; les autres lignes ne sont pas bloquées', async () => {
    const { m, deps } = avecParam()
    const l = await deposer(deps,
      feuille('initiatives', INITIATIVES, ini('INI-010', 'Refusée', { dateSouhaitee: '2027-T5' }), ini('INI-011', 'Bonne')),
      feuille('lots', LOTS, lot('INI-010', 'Orphelin'), lot('INI-011', 'Bon lot')),
    )
    const r = await validerObjetsImportes(deps)({ lot: l.id, cles: l.objets.map((o) => o.cle) })
    expect(r.ok && [...r.valeur.integres].sort()).toEqual(['initiatives:4', 'lots:4'])
    expect(r.ok && r.valeur.refuses.map((x) => x.cle).sort()).toEqual(['initiatives:3', 'lots:3'])
    expect((await m.index.lots()).map((x) => x.id)).toEqual(['INI-011-L1'])
  })

  it('erreurs de cellules : titre requis, statut inconnu, initiative mal formée', async () => {
    const { m, deps } = avecParam()
    await m.poser(objets.initiative({ id: 'INI-020' }))
    const l = await deposer(deps, feuille('lots', LOTS, lot('INI-020', ''), lot('INI-020', 'x', { statut: 'termine' }), lot('INI-20', 'y'), lot('', 'z')))
    expect(l.objets.map((o) => o.erreurs.map((e) => `${e.colonne}:${e.code}`))).toEqual([
      ['titre:requis'], ['statut:code_inconnu'], ['initiative:id_invalide'], ['initiative:requis'],
    ].map((e) => e))
  })

  it('refuse l\'ajout à une initiative terminée ; ni fusion ni arbitrage d\'un lot', async () => {
    const { m, deps } = avecParam()
    await m.poser(objets.initiative({ id: 'INI-020', statut: 'cloturee' }))
    const l = await deposer(deps, feuille('lots', LOTS, lot('INI-020', 'Trop tard')))
    expect(await validerObjetImporte(deps)({ lot: l.id, cle: 'lots:3' })).toMatchObject({ ok: false, erreur: { code: 'etat_incompatible' } })
    expect(await fusionnerObjetImporte(deps)({ lot: l.id, cle: 'lots:3', avec: 'INI-020' })).toMatchObject({ ok: false, erreur: { detail: 'lot_non_fusionnable' } })
    expect(await arbitrerObjetImporteParAdr(deps)({ lot: l.id, cle: 'lots:3', decideur: 'DSI' })).toMatchObject({ ok: false, erreur: { detail: 'lot_non_arbitrable' } })
  })

  it('un lot n\'est pas un doublon d\'un autre lot de même titre dans une autre initiative', async () => {
    const { m, deps } = avecParam()
    await m.poser(objets.initiative({ id: 'INI-020' }), objets.initiative({ id: 'INI-021' }))
    const l = await deposer(deps, feuille('lots', LOTS, lot('INI-020', 'Recette'), lot('INI-021', 'Recette')))
    expect(l.objets.map((o) => o.doublons)).toEqual([[], []])
  })
})

describe('écran Import : classeur de collecte (UX-E11, même classeur que le chat)', () => {
  const APPS = ['id', 'titre', 'nature', 'hebergement', 'criticite', 'utilisateurs', 'dette']
  const app = (id: string, extra: Partial<Record<string, Cellule>> = {}): Ligne =>
    APPS.map((c) => ({ id, titre: `App ${id}`, nature: 'saas', hebergement: 'saas', criticite: 'haute', ...extra })[c] ?? null)
  const COLLECTE = [...INITIATIVES, 'coutBuild', 'runAnnuel', 'valeurMetier', 'taille']

  it('un lot touche une application du même fichier (RG-COL-06) ; la feuille portefeuilles est ignorée ; 45000 utilisateurs passent', async () => {
    const { deps } = avecParam()
    const l = await deposer(deps,
      feuille('portefeuilles', ['code', 'libelle'], ['nouveau', 'Nouveau']),
      feuille('applications', APPS, app('APP-201', { utilisateurs: 45000, dette: 'forte' })),
      feuille('initiatives', INITIATIVES, ini('INI-020', 'Portail')),
      feuille('lots', LOTS, lot('INI-020', 'Socle', { applications: 'APP-201' })))
    expect(l.objets.map((o) => [o.cle, o.erreurs])).toEqual([['initiatives:3', []], ['applications:3', []], ['lots:3', []]])
  })

  it('montants et notes de la collecte : contrôlés comme dans le chat ; Budget inactif : colonnes ignorées avec un avertissement', async () => {
    const { deps } = avecParam()
    const ligne = (extra: Partial<Record<string, Cellule>>): Ligne => COLLECTE.map((c) => ({ ...Object.fromEntries(INITIATIVES.map((k, i) => [k, ini('INI-030', 'Coût')[i] ?? null])), ...extra })[c] ?? null)
    const actif = await deposer(deps, feuille('initiatives', COLLECTE, ligne({ coutBuild: 850000, valeurMetier: 6, taille: 4 })))
    expect(actif.objets[0]?.erreurs).toEqual([{ colonne: 'valeurMetier', code: 'code_inconnu' }, { colonne: 'taille', code: 'code_inconnu' }])
    const inactif = await deposer({ ...deps, extensions: ['architecture'] as const } as typeof deps, feuille('initiatives', COLLECTE, ligne({ coutBuild: 850000, runAnnuel: 1000 })))
    expect(inactif.objets[0]).toMatchObject({ erreurs: [], avertissements: [{ colonne: 'coutBuild', code: 'extension_inactive' }, { colonne: 'runAnnuel', code: 'extension_inactive' }] })
  })
})
