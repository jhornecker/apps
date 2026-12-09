import { Objet } from '@cadre/domaine'
import { describe, expect, it } from 'vitest'
import {
  corrigerObjetImporte, fusionnerObjetImporte, importerDocuments, lireLotImport, lireNotationApplication, LecteurClasseurMemoire, listerLotsImport, obtenirGabarit,
  rejeterObjetImporte, validerObjetImporte, validerObjetsImportes, type Cellule,
} from '../src/index.ts'
import { objets, monde } from './outils.ts'

type Ligne = readonly Cellule[]
const REGLES = ['id', 'titre', 'famille', 'niveau', 'force', 'verification', 'critere', 'applicabilite']
const ENJEUX = ['id', 'titre', 'origine', 'horizon']
const GAPS = ['id', 'titre', 'priorite', 'etatActuel', 'etatCible', 'enjeu', 'applications']
const INITIATIVES = ['id', 'titre', 'categorie', 'statut', 'classement', 'classementEcheance', 'gapsVises']
const APPLICATIONS = ['id', 'titre', 'nature', 'hebergement', 'criticite', 'finSupport', 'adequationFonctionnelle']

/** Feuille de gabarit : en-têtes, libellés (ignorés), puis les données. */
const feuille = (nom: string, entetes: Ligne, ...donnees: Ligne[]) => ({ nom, lignes: [entetes, entetes.map(() => 'libellé'), ...donnees] })
const fichier = (...feuilles: ReturnType<typeof feuille>[]) => LecteurClasseurMemoire.octetsDe({ feuilles })
const regle = (id: string, titre: string, extra: Partial<Record<string, Cellule>> = {}): Ligne =>
  REGLES.map((c) => ({ id, titre, famille: 'donnees', niveau: 'principe', force: 'obligatoire', verification: 'code', critere: 'Chiffrement au repos', applicabilite: 'donnees_client;saas', ...extra })[c] ?? null)

const deposer = async (m: ReturnType<typeof monde>, ...feuilles: ReturnType<typeof feuille>[]) => {
  const r = await importerDocuments(m.deps)({ nom: 'referentiel.xlsx', contenu: fichier(...feuilles) })
  if (!r.ok) throw new Error(JSON.stringify(r.erreur))
  return r.valeur
}
const nbObjets = async (m: ReturnType<typeof monde>) => (await Promise.all(['regle', 'enjeu', 'gap', 'application', 'initiative'].map((t) => m.depot.lister(t as 'regle')))).flat().length

describe('ImporterDocuments : préparation sans écriture', () => {
  it('prépare les objets de toutes les feuilles et n\'écrit rien dans le référentiel ni dans l\'index', async () => {
    const m = monde()
    const lot = await deposer(m, feuille('regles', REGLES, regle('REG-DON-01', 'Chiffrement')), feuille('enjeux', ENJEUX, ['ENJ-01', 'Modernisation', 'sdsi', 2028]))
    expect(lot).toMatchObject({ id: 'IMP-2026-001', fichier: 'referentiel.xlsx', auteur: 'a.durand', deposeLe: '2026-11-29' })
    expect(lot.objets.map((o) => [o.cle, o.type, o.id, o.statut])).toEqual([
      ['regles:3', 'regle', 'REG-DON-01', 'a_revoir'],
      ['enjeux:3', 'enjeu', 'ENJ-01', 'a_revoir'],
    ])
    expect(await nbObjets(m)).toBe(0)
    expect(await m.index.lister('regle')).toHaveLength(0)
    expect(await m.preparation.lire(lot.id)).toEqual(lot)
  })

  it('numérote les lots dans l\'année et garde le nom de fichier assaini', async () => {
    const m = monde()
    const un = await deposer(m, feuille('enjeux', ENJEUX, ['ENJ-01', 'A', 'sdsi', null]))
    const r = await importerDocuments(m.deps)({ nom: '../../etc/mon fichier*.xlsx', contenu: fichier(feuille('enjeux', ENJEUX, ['ENJ-02', 'B', 'sdsi', null])) })
    expect(un.id).toBe('IMP-2026-001')
    expect(r.ok && r.valeur.id).toBe('IMP-2026-002')
    expect(r.ok && r.valeur.fichier).toBe('mon fichier_.xlsx')
  })

  it('signale par ligne et par colonne les erreurs de cellules, sans empêcher la préparation', async () => {
    const m = monde()
    const lot = await deposer(m, feuille('regles', REGLES,
      regle('REG-DON-01', 'Bon'),
      regle('REG-DON-02', 'Famille inconnue', { famille: 'inconnue' }),
      regle('REG-DON-03', '', {}),
      regle('DON-4', 'Mauvais ID'),
      regle('REG-SEC-01', 'Incohérent avec la famille'),
      regle('REG-DON-05', 'Applicabilité', { applicabilite: 'Pas Neutre' }),
    ))
    const erreurs = Object.fromEntries(lot.objets.map((o) => [o.ligne, o.erreurs]))
    expect(erreurs[3]).toEqual([])
    expect(erreurs[4]).toEqual([{ colonne: 'famille', code: 'code_inconnu' }])
    expect(erreurs[5]).toEqual([{ colonne: 'titre', code: 'requis' }])
    expect(erreurs[6]).toEqual([{ colonne: 'id', code: 'id_invalide' }])
    expect(erreurs[7]).toEqual([{ colonne: 'id', code: 'id_famille_incoherente' }])
    expect(erreurs[8]).toEqual([{ colonne: 'applicabilite', code: 'code_inconnu' }])
  })

  it('refuse les nombres, dates et bornes invalides', async () => {
    const m = monde()
    const lot = await deposer(m,
      feuille('enjeux', ENJEUX, ['ENJ-01', 'A', 'sdsi', 'demain'], ['ENJ-02', 'B', 'sdsi', 1850]),
      feuille('initiatives', INITIATIVES, ['INI-001', 'C', 'evolution', null, 'transitoire', '2027-02-30', null]),
      feuille('applications', APPLICATIONS, ['APP-001', 'D', 'saas', 'saas', 'haute', 2027, 9]),
    )
    const par = (id: string) => lot.objets.find((o) => o.id === id)?.erreurs
    expect(par('ENJ-01')).toEqual([{ colonne: 'horizon', code: 'nombre_invalide' }])
    expect(par('ENJ-02')).toEqual([{ colonne: 'horizon', code: 'valeur_invalide' }])
    expect(par('INI-001')).toEqual([{ colonne: 'classementEcheance', code: 'date_invalide' }])
    expect(par('APP-001')).toEqual([{ colonne: 'adequationFonctionnelle', code: 'valeur_invalide' }])
  })

  it('signale les doublons d\'ID dans le fichier et avec le référentiel, et les titres proches', async () => {
    const m = monde()
    await m.poser(objets.regle())
    const lot = await deposer(m, feuille('regles', REGLES,
      regle('REG-DON-01', 'Chiffrement des données'),
      regle('REG-DON-01', 'Autre titre'),
      regle('REG-SAAS-02', 'Écrasement'),
      regle('REG-DON-07', 'Reversibilité   SaaS !'),
      regle('REG-DON-08', 'chiffrement DES données'),
    ))
    const par = (ligne: number) => lot.objets.find((o) => o.ligne === ligne)?.doublons
    expect(par(3)).toEqual([{ nature: 'id_fichier', avec: 'regles:4' }, { nature: 'titre_proche', avec: 'regles:7' }])
    expect(par(4)).toEqual([{ nature: 'id_fichier', avec: 'regles:3' }])
    expect(par(5)).toEqual([{ nature: 'id_referentiel', avec: 'REG-SAAS-02' }])
    expect(par(6)).toEqual([{ nature: 'titre_proche', avec: 'REG-SAAS-02' }])
    expect(par(7)).toEqual([{ nature: 'titre_proche', avec: 'regles:3' }])
  })

  it('signale un lien vers un objet inconnu, sauf s\'il est dans le lot ou le référentiel', async () => {
    const m = monde()
    await m.poser(objets.application())
    const lot = await deposer(m,
      feuille('enjeux', ENJEUX, ['ENJ-01', 'Enjeu', 'sdsi', null]),
      feuille('gaps', GAPS,
        ['G-01', 'Dans le lot', 'haute', 'a', 'b', 'ENJ-01', 'APP-001'],
        ['G-02', 'Inconnu', 'haute', 'a', 'b', 'ENJ-09', 'APP-001;APP-002']),
    )
    const par = (id: string) => lot.objets.find((o) => o.id === id)?.erreurs
    expect(par('G-01')).toEqual([])
    expect(par('G-02')).toEqual([{ colonne: 'enjeu', code: 'lien_cible_inconnue' }, { colonne: 'applications', code: 'lien_cible_inconnue' }])
  })

  it('ignore les lignes vides, les feuilles inconnues (aide) et la ligne des libellés', async () => {
    const m = monde()
    const lot = await deposer(m, { nom: 'Aide', lignes: [['Bonjour']] }, feuille('regles', REGLES, regle('REG-DON-01', 'A'), [null, null], regle('REG-DON-02', 'B')))
    expect(lot.objets.map((o) => o.ligne)).toEqual([3, 5])
  })

  it('refuse les fichiers sans feuille connue, sans colonne obligatoire ou avec une colonne inconnue, sans rien déposer', async () => {
    const m = monde()
    const refuse = async (contenu: Uint8Array) => {
      const r = await importerDocuments(m.deps)({ nom: 'x.xlsx', contenu })
      expect(r.ok).toBe(false)
      return r.ok ? undefined : r.erreur
    }
    expect(await refuse(fichier({ nom: 'Aide', lignes: [['x']] }))).toEqual({ code: 'import_refuse', raison: 'gabarit_inconnu' })
    expect(await refuse(fichier(feuille('regles', ['titre'], ['A'])))).toEqual({ code: 'import_refuse', raison: 'colonne_manquante', feuille: 'regles', colonne: 'id' })
    expect(await refuse(fichier(feuille('regles', [...REGLES, 'secret'], regle('REG-DON-01', 'A'))))).toEqual({ code: 'import_refuse', raison: 'colonne_inconnue', feuille: 'regles', colonne: 'secret' })
    expect(await refuse(fichier(feuille('regles', REGLES)))).toEqual({ code: 'import_refuse', raison: 'structure' })
    expect(await m.preparation.lister()).toHaveLength(0)
  })

  it('refuse un format autre que .xlsx, un fichier vide ou trop gros', async () => {
    const m = monde()
    const contenu = fichier(feuille('regles', REGLES, regle('REG-DON-01', 'A')))
    for (const nom of ['x.xlsm', 'x.xls', 'x.csv', 'x', 'x.xlsx.exe']) {
      expect(await importerDocuments(m.deps)({ nom, contenu }), nom).toEqual({ ok: false, erreur: { code: 'import_refuse', raison: 'format' } })
    }
    expect(await importerDocuments(m.deps)({ nom: 'x.xlsx', contenu: new Uint8Array() })).toMatchObject({ ok: false, erreur: { raison: 'format' } })
    expect(await importerDocuments({ ...m.deps, tailleMaxImport: 10 })({ nom: 'x.xlsx', contenu })).toEqual({ ok: false, erreur: { code: 'import_refuse', raison: 'taille' } })
    expect(await importerDocuments(m.deps)({ nom: 'x.xlsx', contenu: new Uint8Array([1, 2, 3]) })).toMatchObject({ ok: false, erreur: { raison: 'format' } })
  })
})

describe('CorrigerObjetImporte', () => {
  it('corrige une cellule, réévalue l\'objet et les doublons du lot, sans rien écrire dans le référentiel', async () => {
    const m = monde()
    const lot = await deposer(m, feuille('regles', REGLES, regle('REG-DON-01', 'A'), regle('REG-DON-01', 'B', { famille: 'x' })))
    expect(lot.objets[1]?.erreurs).toEqual([{ colonne: 'famille', code: 'code_inconnu' }])
    const r = await corrigerObjetImporte(m.deps)({ lot: lot.id, cle: 'regles:4', corrections: { famille: 'securite', id: 'REG-SEC-01' } })
    expect(r).toMatchObject({ ok: true, valeur: { id: 'REG-SEC-01', erreurs: [], doublons: [] } })
    const relu = await m.preparation.lire(lot.id)
    expect(relu?.objets[0]?.doublons).toEqual([])
    expect(await nbObjets(m)).toBe(0)
  })

  it('refuse une colonne inconnue, un objet déjà traité, une clé ou un lot inconnu', async () => {
    const m = monde()
    const lot = await deposer(m, feuille('regles', REGLES, regle('REG-DON-01', 'A')))
    const corriger = (e: object) => corrigerObjetImporte(m.deps)({ lot: lot.id, cle: 'regles:3', corrections: {}, ...e })
    expect(await corriger({ corrections: { creePar: 'pirate' } })).toEqual({ ok: false, erreur: { code: 'validation', chemin: 'corrections.creePar', detail: 'colonne_inconnue' } })
    expect(await corriger({ cle: 'regles:9' })).toMatchObject({ ok: false, erreur: { code: 'objet_introuvable' } })
    expect(await corriger({ cle: '../x' })).toMatchObject({ ok: false, erreur: { code: 'validation' } })
    expect(await corriger({ lot: 'IMP-2026-009' })).toMatchObject({ ok: false, erreur: { code: 'objet_introuvable' } })
    expect(await corriger({ lot: '../../etc' })).toMatchObject({ ok: false, erreur: { code: 'validation', chemin: 'lot' } })
    await rejeterObjetImporte(m.deps)({ lot: lot.id, cle: 'regles:3' })
    expect(await corriger({})).toMatchObject({ ok: false, erreur: { code: 'etat_incompatible', statut: 'rejete' } })
  })
})

describe('ValiderObjetImporte : intégration des seuls objets validés', () => {
  it('écrit l\'objet avec l\'ID du fichier, l\'auteur qui valide, l\'index à jour ; les autres restent dans la zone', async () => {
    const m = monde(['architecte'], 'v.leroy')
    const lot = await deposer(m, feuille('regles', REGLES, regle('REG-DON-01', 'A'), regle('REG-DON-02', 'B')))
    const r = await validerObjetImporte(m.deps)({ lot: lot.id, cle: 'regles:3' })
    expect(r).toMatchObject({ ok: true, valeur: { statut: 'valide', integreAvec: 'REG-DON-01' } })
    const ecrit = await m.depot.lire('REG-DON-01' as never)
    expect(ecrit).toMatchObject({ ok: true, valeur: { type: 'regle', statut: 'active', origine: 'architecte', version: 1, creePar: 'v.leroy', creeLe: '2026-11-29', applicabilite: ['donnees_client', 'saas'] } })
    expect(await m.index.lister('regle')).toHaveLength(1)
    expect((await m.depot.lire('REG-DON-02' as never)).ok).toBe(false)
    expect((await m.preparation.lire(lot.id))?.objets.map((o) => o.statut)).toEqual(['valide', 'a_revoir'])
  })

  it('refuse un objet avec des erreurs, sans rien écrire', async () => {
    const m = monde()
    const lot = await deposer(m, feuille('regles', REGLES, regle('REG-DON-01', 'A', { force: 'peut-etre' })))
    expect(await validerObjetImporte(m.deps)({ lot: lot.id, cle: 'regles:3' })).toEqual({ ok: false, erreur: { code: 'validation', chemin: 'force', detail: 'code_inconnu' } })
    expect(await nbObjets(m)).toBe(0)
  })

  it('n\'écrase jamais un objet existant et ne valide pas deux fois', async () => {
    const m = monde()
    await m.poser(objets.regle())
    const lot = await deposer(m, feuille('regles', REGLES, regle('REG-SAAS-02', 'Écrasement', { famille: 'saas' }), regle('REG-DON-01', 'A')))
    expect(await validerObjetImporte(m.deps)({ lot: lot.id, cle: 'regles:3' })).toEqual({ ok: false, erreur: { code: 'objet_deja_existant', id: 'REG-SAAS-02' } })
    expect(await m.depot.lire('REG-SAAS-02' as never)).toMatchObject({ valeur: { titre: 'Réversibilité SaaS' } })
    await validerObjetImporte(m.deps)({ lot: lot.id, cle: 'regles:4' })
    expect(await validerObjetImporte(m.deps)({ lot: lot.id, cle: 'regles:4' })).toMatchObject({ ok: false, erreur: { code: 'etat_incompatible', statut: 'valide' } })
  })

  it('refuse le deuxième d\'un doublon d\'ID dans le fichier une fois le premier intégré', async () => {
    const m = monde()
    const lot = await deposer(m, feuille('regles', REGLES, regle('REG-DON-01', 'A'), regle('REG-DON-01', 'B')))
    expect((await validerObjetImporte(m.deps)({ lot: lot.id, cle: 'regles:3' })).ok).toBe(true)
    expect(await validerObjetImporte(m.deps)({ lot: lot.id, cle: 'regles:4' })).toEqual({ ok: false, erreur: { code: 'objet_deja_existant', id: 'REG-DON-01' } })
  })

  it('crée les liens des gaps et initiatives ; un lien vers un objet du lot pas encore intégré est refusé', async () => {
    const m = monde()
    const lot = await deposer(m,
      feuille('enjeux', ENJEUX, ['ENJ-01', 'Enjeu', 'sdsi', 2028]),
      feuille('gaps', GAPS, ['G-01', 'Gap', 'haute', 'a', 'b', 'ENJ-01', null]),
    )
    expect(await validerObjetImporte(m.deps)({ lot: lot.id, cle: 'gaps:3' })).toEqual({ ok: false, erreur: { code: 'objet_introuvable', id: 'ENJ-01' } })
    await validerObjetImporte(m.deps)({ lot: lot.id, cle: 'enjeux:3' })
    expect((await validerObjetImporte(m.deps)({ lot: lot.id, cle: 'gaps:3' })).ok).toBe(true)
    expect(await m.depot.lire('G-01' as never)).toMatchObject({ valeur: { statut: 'ouvert', liens: [{ type: 'sert', cible: 'ENJ-01' }] } })
    expect(await m.depot.lire('ENJ-01' as never)).toMatchObject({ valeur: { statut: 'valide', horizon: 2028 } })
  })

  it('applique les règles de cohérence du domaine (initiative transitoire sans échéance)', async () => {
    const m = monde()
    const lot = await deposer(m, feuille('initiatives', INITIATIVES, ['INI-001', 'Projet', 'evolution', 'en_realisation', 'transitoire', null, null]))
    expect(await validerObjetImporte(m.deps)({ lot: lot.id, cle: 'initiatives:3' })).toMatchObject({ ok: false, erreur: { code: 'initiative_transitoire_sans_echeance' } })
    await corrigerObjetImporte(m.deps)({ lot: lot.id, cle: 'initiatives:3', corrections: { classementEcheance: '2027-T3' } })
    expect(await validerObjetImporte(m.deps)({ lot: lot.id, cle: 'initiatives:3' })).toMatchObject({ ok: true })
    expect(await m.depot.lire('INI-001' as never)).toMatchObject({ valeur: { statut: 'en_realisation', classementEcheance: '2027-T3', creePar: 'a.durand' } })
  })

  it('importe une application complète', async () => {
    const m = monde()
    const lot = await deposer(m, feuille('applications', APPLICATIONS, ['APP-014', 'Gestion des sinistres', 'progiciel', 'on_premise', 'haute', 2027, 4]))
    await validerObjetImporte(m.deps)({ lot: lot.id, cle: 'applications:3' })
    expect(await m.depot.lire('APP-014' as never)).toMatchObject({ valeur: { statut: 'actuelle', nature: 'progiciel', finSupport: 2027, adequationFonctionnelle: 4, stack: [] } })
  })
})

describe('ValiderObjetsImportes : lot de clés dans l\'ordre des dépendances', () => {
  it('intègre dans l\'ordre règles, applications, enjeux, gaps, initiatives, quel que soit l\'ordre demandé, et rapporte les refus', async () => {
    const m = monde()
    const lot = await deposer(m,
      feuille('initiatives', INITIATIVES, ['INI-001', 'Projet', 'evolution', null, null, null, 'G-01'], ['INI-002', 'Sans catégorie', null, null, null, null, null]),
      feuille('gaps', GAPS, ['G-01', 'Gap', 'haute', 'a', 'b', 'ENJ-01', 'APP-001']),
      feuille('enjeux', ENJEUX, ['ENJ-01', 'Enjeu', 'sdsi', null]),
      feuille('applications', APPLICATIONS, ['APP-001', 'App', 'saas', 'saas', 'basse', null, null]),
    )
    const r = await validerObjetsImportes(m.deps)({ lot: lot.id, cles: ['initiatives:3', 'initiatives:4', 'gaps:3', 'enjeux:3', 'applications:3', 'regles:9', 'gaps:3'] })
    expect(r).toMatchObject({ ok: true, valeur: { integres: ['enjeux:3', 'applications:3', 'gaps:3', 'initiatives:3'] } })
    expect(r.ok && r.valeur.refuses.map((x) => [x.cle, x.erreur.code])).toEqual([['regles:9', 'objet_introuvable'], ['initiatives:4', 'validation']])
    expect(await nbObjets(m)).toBe(4)
    expect((await m.preparation.lire(lot.id))?.objets.find((o) => o.cle === 'initiatives:4')?.statut).toBe('a_revoir')
  })
})

describe('RejeterObjetImporte et FusionnerObjetImporte', () => {
  it('rejette : l\'objet n\'entre jamais dans le référentiel et ne peut plus être validé', async () => {
    const m = monde()
    const lot = await deposer(m, feuille('regles', REGLES, regle('REG-DON-01', 'A')))
    expect(await rejeterObjetImporte(m.deps)({ lot: lot.id, cle: 'regles:3' })).toMatchObject({ ok: true, valeur: { statut: 'rejete' } })
    expect(await validerObjetImporte(m.deps)({ lot: lot.id, cle: 'regles:3' })).toMatchObject({ ok: false, erreur: { code: 'etat_incompatible' } })
    expect(await nbObjets(m)).toBe(0)
  })

  it('fusionne : les champs renseignés remplacent, les autres restent, une règle gagne une version', async () => {
    const m = monde()
    await m.poser(objets.regle({ source: 'Politique sécurité', corps: 'Texte' }))
    const lot = await deposer(m, feuille('regles', REGLES, regle('REG-SAAS-02', 'Réversibilité SaaS', { famille: 'saas', critere: 'Clause de sortie et export', verification: null })))
    const r = await fusionnerObjetImporte(m.deps)({ lot: lot.id, cle: 'regles:3', avec: 'REG-SAAS-02' })
    expect(r).toMatchObject({ ok: true, valeur: { statut: 'fusionne', integreAvec: 'REG-SAAS-02' } })
    expect(await m.depot.lire('REG-SAAS-02' as never)).toMatchObject({
      valeur: { critere: 'Clause de sortie et export', verification: 'entretien', source: 'Politique sécurité', corps: 'Texte', version: 2, origine: 'architecte', modifiePar: 'a.durand' },
    })
    expect((await m.depot.versions('REG-SAAS-02' as never)).length).toBeGreaterThan(0)
  })

  it('fusionner sans rien changer n\'écrit pas de version', async () => {
    const m = monde()
    await m.poser(objets.regle())
    const lot = await deposer(m, feuille('regles', REGLES, regle('REG-SAAS-02', 'Réversibilité SaaS', { famille: 'saas', niveau: 'standard_technique', force: 'obligatoire', verification: 'entretien', critere: 'Clause de réversibilité', applicabilite: null })))
    await fusionnerObjetImporte(m.deps)({ lot: lot.id, cle: 'regles:3', avec: 'REG-SAAS-02' })
    expect(await m.depot.lire('REG-SAAS-02' as never)).toMatchObject({ valeur: { version: 1 } })
  })

  it('UX-E10 : une note changée par la fusion reçoit une retenue importée (mode déduit de la proposée), revue du jour', async () => {
    const m = monde()
    const trace = { provenance: 'saisi', par: 'a.durand', le: '2026-11-20' }
    const criteres = { completude: { valeur: 'complete', ...trace }, satisfaction: { valeur: 'bonne', ...trace }, contournements: { valeur: 'aucun', ...trace } }
    await m.poser(objets.application({ santeTechnique: 3, adequationFonctionnelle: 2, criteres }), objets.application({ id: 'APP-002', titre: 'Deux', santeTechnique: 3 }))
    const lue = await lireNotationApplication(m.deps)({ id: 'APP-001' })
    const proposee = lue.ok ? lue.valeur.adequation.proposition.note : null
    expect(proposee).not.toBeNull()
    const ligne = (id: string, titre: string, note: number): Ligne => [id, titre, 'progiciel', 'on_premise', 'haute', null, note]
    const fusionner = async (id: string, titre: string, note: number) => {
      const lot = await deposer(m, feuille('applications', APPLICATIONS, ligne(id, titre, note)))
      expect(await fusionnerObjetImporte(m.deps)({ lot: lot.id, cle: 'applications:3', avec: id })).toMatchObject({ ok: true })
      const app = await m.depot.lire(id as never)
      return app.ok && app.valeur.type === 'application' ? app.valeur : null
    }
    const retenue = (mode: string, p: number | null) => ({ mode, proposee: p, motif: null, provenance: 'importe', par: 'a.durand', le: '2026-11-29' })
    expect(await fusionner('APP-001', 'Gestion des contrats', proposee ?? 0)).toMatchObject({ adequationFonctionnelle: proposee, retenueAdequation: retenue('proposee', proposee), retenueSante: null, revueNotationLe: '2026-11-29' })
    const autre = proposee === 1 ? 2 : 1
    expect(await fusionner('APP-001', 'Gestion des contrats', autre)).toMatchObject({ adequationFonctionnelle: autre, retenueAdequation: retenue('forcee', proposee) })
    // Sans critère, pas de proposée : manuelle.
    expect(await fusionner('APP-002', 'Deux', 4)).toMatchObject({ adequationFonctionnelle: 4, retenueAdequation: retenue('manuelle', null), revueNotationLe: '2026-11-29' })
  })

  it('UX-E10 : fusionner sans rien changer une application notée d\'avant l\'epic n\'écrit pas de version', async () => {
    const m = monde()
    await m.poser(objets.application({ adequationFonctionnelle: 2 }))
    const avant = (await m.depot.versions('APP-001' as never)).length
    const lot = await deposer(m, feuille('applications', APPLICATIONS, ['APP-001', 'Gestion des contrats', 'progiciel', 'on_premise', 'haute', null, 2]))
    expect(await fusionnerObjetImporte(m.deps)({ lot: lot.id, cle: 'applications:3', avec: 'APP-001' })).toMatchObject({ ok: true })
    expect((await m.depot.versions('APP-001' as never)).length).toBe(avant)
    expect(await m.depot.lire('APP-001' as never)).toMatchObject({ valeur: { revueNotationLe: null } })
  })

  it('refuse une fusion entre types, avec un objet inconnu, ou une transition de statut interdite', async () => {
    const m = monde()
    await m.poser(objets.regle(), objets.application({ statut: 'decommissionnee' }))
    const lot = await deposer(m, feuille('regles', REGLES, regle('REG-DON-01', 'A')), feuille('applications', [...APPLICATIONS, 'statut'], ['APP-001', 'Gestion des contrats', 'progiciel', 'on_premise', 'haute', null, null, 'actuelle']))
    const fusionner = (cle: string, avec: string) => fusionnerObjetImporte(m.deps)({ lot: lot.id, cle, avec })
    expect(await fusionner('regles:3', 'APP-001')).toEqual({ ok: false, erreur: { code: 'validation', chemin: 'avec', detail: 'type_different' } })
    expect(await fusionner('regles:3', 'REG-DON-09')).toMatchObject({ ok: false, erreur: { code: 'objet_introuvable' } })
    expect(await fusionner('regles:3', '../x')).toMatchObject({ ok: false, erreur: { code: 'validation', chemin: 'avec' } })
    expect(await fusionner('applications:3', 'APP-001')).toMatchObject({ ok: false, erreur: { code: 'transition_interdite' } })
  })

  it('fusion : les liens du fichier sont ajoutés, aucun n\'est retiré', async () => {
    const m = monde()
    await m.poser(objets.application({ id: 'APP-002', titre: 'Deux' }), objets.application())
    const gap = Objet.parse({
      tags: [], creeLe: '2026-11-20', creePar: 'a.durand', modifieLe: '2026-11-28', modifiePar: 'a.durand', id: 'G-05', type: 'gap', titre: 'Gap lié', statut: 'ouvert',
      priorite: 'haute', etatActuel: 'a', etatCible: 'b', liens: [{ type: 'porte_sur', cible: 'APP-001' }],
    })
    await m.poser(gap)
    const lot = await deposer(m, feuille('gaps', GAPS, [gap.id, gap.titre, null, null, null, null, 'APP-002']))
    expect(await fusionnerObjetImporte(m.deps)({ lot: lot.id, cle: 'gaps:3', avec: gap.id })).toMatchObject({ ok: true })
    expect(await m.depot.lire(gap.id as never)).toMatchObject({ valeur: { liens: [{ cible: 'APP-001' }, { cible: 'APP-002' }] } })
  })
})

describe('requêtes', () => {
  it('liste les lots avec leurs compteurs, du plus récent au plus ancien, et lit un lot', async () => {
    const m = monde()
    await deposer(m, feuille('regles', REGLES, regle('REG-DON-01', 'A')))
    const lot = await deposer(m, feuille('regles', REGLES, regle('REG-DON-01', 'A'), regle('REG-DON-02', 'B', { famille: 'x' }), regle('REG-DON-03', 'C'), regle('REG-DON-04', 'C')))
    await validerObjetImporte(m.deps)({ lot: lot.id, cle: 'regles:3' })
    await rejeterObjetImporte(m.deps)({ lot: lot.id, cle: 'regles:5' })
    const liste = await listerLotsImport(m.deps)()
    expect(liste.ok && liste.valeur.map((l) => l.id)).toEqual(['IMP-2026-002', 'IMP-2026-001'])
    expect(liste.ok && liste.valeur[0]).toMatchObject({ total: 4, valides: 1, rejetes: 1, aRevoir: 2, avecErreurs: 1, avecDoublons: 1 })
    expect(await lireLotImport(m.deps)({ lot: lot.id })).toMatchObject({ ok: true, valeur: { id: lot.id } })
    expect(await lireLotImport(m.deps)({ lot: 'IMP-2026-099' })).toMatchObject({ ok: false, erreur: { code: 'objet_introuvable' } })
  })

  it('fournit un gabarit par type et par langue, et refuse le reste', async () => {
    const m = monde()
    const r = await obtenirGabarit(m.deps)({ gabarit: 'gaps-enjeux', langue: 'fr' })
    expect(r).toMatchObject({ ok: true, valeur: { nom: 'gabarit-gaps-enjeux-fr.xlsx' } })
    expect(await obtenirGabarit(m.deps)({ gabarit: 'regles' })).toMatchObject({ ok: true })
    expect(await obtenirGabarit(m.deps)({ gabarit: '../secret' })).toMatchObject({ ok: false, erreur: { code: 'validation', chemin: 'gabarit' } })
    expect(await obtenirGabarit(m.deps)({ gabarit: 'regles', langue: 'de' })).toMatchObject({ ok: false, erreur: { code: 'validation', chemin: 'langue' } })
  })

  it('gabarits initiatives et collecte : les colonnes Budget n\'y figurent que si l\'extension est active (RG-COL-07)', async () => {
    const m = monde()
    const entetes = async (extensions: readonly ('architecture' | 'budget')[]) => {
      const r = await obtenirGabarit({ ...m.deps, extensions })({ gabarit: 'collecte' })
      const lu = r.ok ? new LecteurClasseurMemoire().lire(r.valeur.contenu) : undefined
      return lu?.ok === true ? lu.valeur.feuilles.find((f) => f.nom === 'initiatives')?.lignes[0] : undefined
    }
    expect(await entetes(['architecture', 'budget'])).toEqual(expect.arrayContaining(['dureeTrimestres', 'coutBuild', 'runAnnuel']))
    const sans = await entetes(['architecture'])
    expect(sans).toEqual(expect.arrayContaining(['dureeTrimestres']))
    expect(sans).not.toContain('coutBuild')
    expect(sans).not.toContain('runAnnuel')
  })
})

describe('durcissement (audit)', () => {
  it('fusion : refuse une règle retirée, une initiative close, et une ligne dont l\'ID n\'est pas celui de la cible', async () => {
    const m = monde()
    await m.poser(objets.regle({ statut: 'retiree' }), objets.regle({ id: 'REG-DON-01', famille: 'donnees', titre: 'Autre' }), objets.initiative({ statut: 'cloturee' }))
    const lot = await deposer(m,
      feuille('regles', REGLES, regle('REG-SAAS-02', 'Nouveau', { famille: 'saas' }), regle('REG-SAAS-02', 'Famille changée', { famille: 'saas' })),
      feuille('initiatives', INITIATIVES, ['INI-001', 'Titre changé', 'evolution', null, null, null, null]),
    )
    const fusionner = (cle: string, avec: string) => fusionnerObjetImporte(m.deps)({ lot: lot.id, cle, avec })
    expect(await fusionner('regles:3', 'REG-SAAS-02')).toMatchObject({ ok: false, erreur: { code: 'etat_incompatible', statut: 'retiree' } })
    expect(await fusionner('regles:4', 'REG-DON-01')).toEqual({ ok: false, erreur: { code: 'validation', chemin: 'id', detail: 'id_different' } })
    expect(await fusionner('initiatives:3', 'INI-001')).toMatchObject({ ok: false, erreur: { code: 'etat_incompatible', statut: 'cloturee' } })
    expect(await m.depot.lire('REG-DON-01' as never)).toMatchObject({ valeur: { famille: 'donnees', titre: 'Autre' } })
  })

  it('un lot illisible n\'est jamais écrasé : la numérotation vient des ID présents, pas des lots lisibles', async () => {
    const m = monde()
    // Un lot IMP-2026-001 existe sur disque mais n'est pas lisible : il figure dans les identifiants, pas dans la liste.
    const deps = { ...m.deps, preparation: {
      lire: (id: never) => m.preparation.lire(id),
      lister: async () => [],
      identifiants: async () => ['IMP-2026-001'],
      creer: (lot: never) => m.preparation.creer(lot),
      ecrire: (lot: never) => m.preparation.ecrire(lot),
    } }
    const r = await importerDocuments(deps)({ nom: 'x.xlsx', contenu: fichier(feuille('regles', REGLES, regle('REG-DON-01', 'A'))) })
    expect(r.ok && r.valeur.id).toBe('IMP-2026-002')
  })

  it('reprise : si l\'écriture du lot échoue après celle de l\'objet, la validation suivante reconnaît l\'objet déjà intégré', async () => {
    const m = monde()
    const lot = await deposer(m, feuille('regles', REGLES, regle('REG-DON-01', 'A')))
    const ecrire = m.preparation.ecrire.bind(m.preparation)
    m.preparation.ecrire = async () => {
      throw new Error('ENOSPC')
    }
    await expect(validerObjetImporte(m.deps)({ lot: lot.id, cle: 'regles:3' })).rejects.toThrow('ENOSPC')
    expect((await m.depot.lire('REG-DON-01' as never)).ok).toBe(true)
    m.preparation.ecrire = ecrire
    expect(await validerObjetImporte(m.deps)({ lot: lot.id, cle: 'regles:3' })).toMatchObject({ ok: true, valeur: { statut: 'valide', integreAvec: 'REG-DON-01' } })
    // Un autre contenu sous le même ID reste refusé.
    const autre = await deposer(m, feuille('regles', REGLES, regle('REG-DON-01', 'Différent')))
    expect(await validerObjetImporte(m.deps)({ lot: autre.id, cle: 'regles:3' })).toMatchObject({ ok: false, erreur: { code: 'objet_deja_existant' } })
  })

  it('refuse un en-tête dupliqué', async () => {
    const m = monde()
    const r = await importerDocuments(m.deps)({ nom: 'x.xlsx', contenu: fichier(feuille('regles', [...REGLES, 'titre'], [...regle('REG-DON-01', 'A'), 'B'])) })
    expect(r).toEqual({ ok: false, erreur: { code: 'import_refuse', raison: 'structure', feuille: 'regles' } })
  })
})
