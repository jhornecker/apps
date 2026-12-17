import { describe, expect, it } from 'vitest'
import {
  ChecklistFigee, compteursChecklist, erreursPointsChecklist, ficheDePassage, figerFiche, MODELE_CADRE, ModeleChecklistMep, NcId, PointChecklist, sansMepVide, TYPES_DOCUMENT_MEP,
  type ContexteFiche, type DocumentLie, type IniId, type RelIniId,
} from '../src/index.ts'

const lien = (n: string): DocumentLie => ({ url: `https://exemple.fr/${n}`, libelle: n, par: 'a.durand', le: '2027-01-01' })
const ini = (docs: Record<string, DocumentLie | null> = {}) => ({ id: 'INI-001' as IniId, documentsGouvernance: docs })
const rel = { id: 'INI-001-R1' as RelIniId, prevue: '2027-01-26' }
const vide = { reponses: [], ajouts: [], figee: null }
const ctx = (c: Partial<ContexteFiche> = {}): ContexteFiche => ({ ncOuvertes: [], autresVersions: [], nonLisibles: 0, ...c })
const ligne = (f: ReturnType<typeof ficheDePassage>, cle: string) => f.lignes.find((l) => l.cle === cle)

describe('modèle Cadre', () => {
  it('est valide, compte onze points dont un inactif', () => {
    expect(ModeleChecklistMep.safeParse(MODELE_CADRE).success).toBe(true)
    expect(MODELE_CADRE.points).toHaveLength(11)
    expect(MODELE_CADRE.points.filter((p) => !p.actif).map((p) => p.libelle)).toEqual(['Supervision prête'])
    expect(erreursPointsChecklist(MODELE_CADRE.points, MODELE_CADRE.points)).toEqual([])
  })
  it('nomme les points Cadre en cadre_ et les manuels sans préfixe', () => {
    for (const p of MODELE_CADRE.points) expect(p.id.startsWith('cadre_')).toBe(p.remplissage.par === 'cadre')
  })
  it('les documents de la checklist ne passent pas par les documents du comité', () => {
    expect(TYPES_DOCUMENT_MEP).toEqual(['hld', 'securite', 'conformite'])
  })
})

describe('règles du modèle', () => {
  const manuel = PointChecklist.parse({ id: 'extra', rubrique: 'risques', libelle: 'Extra', remplissage: { par: 'manuel', qui: 'architecte' } })
  it('refuse les ids en double', () => {
    expect(erreursPointsChecklist([manuel, manuel])).toEqual([{ code: 'validation', chemin: 'points.extra', detail: 'id_en_double' }])
  })
  it('un point Cadre ne se supprime pas, il se désactive', () => {
    const sans = MODELE_CADRE.points.filter((p) => p.id !== 'cadre_aucune_nc_ouverte')
    expect(erreursPointsChecklist(sans, MODELE_CADRE.points).map((e) => e.code === 'validation' && e.detail)).toEqual(['point_cadre_non_supprimable'])
    const desactive = MODELE_CADRE.points.map((p) => (p.id === 'cadre_aucune_nc_ouverte' ? { ...p, actif: false } : p))
    expect(erreursPointsChecklist(desactive, MODELE_CADRE.points)).toEqual([])
  })
  it('un point manuel se retire, une liste sans point actif est permise', () => {
    expect(erreursPointsChecklist([], [manuel])).toEqual([])
    expect(erreursPointsChecklist([{ ...manuel, actif: false }])).toEqual([])
  })
  it('documents non vide si et seulement si source documents', () => {
    const base = { id: 'cadre_x', rubrique: 'pret', libelle: 'X' } as const
    const doc = (source: 'documents' | 'aucune_nc_ouverte', documents: string[]) => PointChecklist.parse({ ...base, remplissage: { par: 'cadre', source, documents } })
    expect(erreursPointsChecklist([doc('documents', [])]).map((e) => e.code === 'validation' && e.detail)).toEqual(['documents_manquants'])
    expect(erreursPointsChecklist([doc('aucune_nc_ouverte', ['hld'])]).map((e) => e.code === 'validation' && e.detail)).toEqual(['documents_hors_source'])
    expect(erreursPointsChecklist([doc('documents', ['hld'])])).toEqual([])
  })
  it('l\'id cadre_ est réservé aux points Cadre', () => {
    const faux = { ...manuel, id: 'cadre_perso' }
    expect(erreursPointsChecklist([faux]).map((e) => e.code === 'validation' && e.detail)).toEqual(['id_reserve'])
    const cadreSansPrefixe = PointChecklist.parse({ id: 'nc', rubrique: 'pret', libelle: 'NC', remplissage: { par: 'cadre', source: 'aucune_nc_ouverte' } })
    expect(erreursPointsChecklist([cadreSansPrefixe]).map((e) => e.code === 'validation' && e.detail)).toEqual(['id_cadre_attendu'])
  })
  it('le schéma applique les défauts et refuse une clé inconnue', () => {
    expect(PointChecklist.parse({ id: 'a', rubrique: 'contenu', libelle: ' A ', remplissage: { par: 'manuel', qui: 'porteur' } })).toMatchObject({ actif: true, libelle: 'A' })
    expect(PointChecklist.safeParse({ id: 'A', rubrique: 'contenu', libelle: 'A', remplissage: { par: 'manuel', qui: 'porteur' } }).success).toBe(false)
    expect(PointChecklist.safeParse({ id: 'a', rubrique: 'contenu', libelle: 'A', remplissage: { par: 'manuel', qui: 'porteur' }, x: 1 }).success).toBe(false)
  })
})

describe('fiche de passage', () => {
  it('sans rien : un manuel manque, Cadre calcule, un point inactif est absent', () => {
    const f = ficheDePassage(MODELE_CADRE, ini(), rel, vide, ctx())
    expect(f.lignes.map((l) => l.cle)).toEqual([
      'perimetre_version', 'date_heure_bascule', 'cadre_recette_validee', 'cadre_avis_securite_conformite.securite', 'cadre_avis_securite_conformite.conformite',
      'cadre_aucune_nc_ouverte', 'criticite_interruption', 'cadre_autres_versions_meme_soir', 'cadre_plan_retour_arriere', 'astreinte_nommee', 'communication_utilisateurs',
    ])
    expect(ligne(f, 'perimetre_version')).toMatchObject({ etat: 'manque', source: 'manuel', marqueEnSeance: false })
    expect(ligne(f, 'cadre_aucune_nc_ouverte')).toMatchObject({ etat: 'fait', source: 'cadre' })
    expect(ligne(f, 'cadre_autres_versions_meme_soir')?.etat).toBe('fait')
    expect(f).toMatchObject({ versionModele: 1, figee: false, compteurs: { faits: 2, total: 11, na: 0 } })
  })
  it('une ligne par document, fait si le lien existe, avec le lien', () => {
    const f = ficheDePassage(MODELE_CADRE, ini({ securite: lien('securite'), pv_recette: lien('pv') }), rel, vide, ctx())
    expect(ligne(f, 'cadre_avis_securite_conformite.securite')).toMatchObject({ etat: 'fait', document: 'securite', lien: { url: 'https://exemple.fr/securite', libelle: 'securite' } })
    expect(ligne(f, 'cadre_avis_securite_conformite.conformite')).toMatchObject({ etat: 'manque', document: 'conformite', lien: null })
    expect(ligne(f, 'cadre_recette_validee')).toMatchObject({ etat: 'fait', document: 'pv_recette' })
    expect(ligne(f, 'cadre_plan_retour_arriere')).toMatchObject({ etat: 'manque', document: 'retour_arriere' })
  })
  it('aucune NC ouverte : manque avec le nombre et les ID', () => {
    const f = ficheDePassage(MODELE_CADRE, ini(), rel, vide, ctx({ ncOuvertes: [NcId.parse('NC-001'), NcId.parse('NC-004')] }))
    expect(ligne(f, 'cadre_aucune_nc_ouverte')).toMatchObject({ etat: 'manque', detail: ['NC-001', 'NC-004'] })
  })
  it('autres versions le même soir : signal nommé, jamais compté', () => {
    const f = ficheDePassage(MODELE_CADRE, ini(), rel, vide, ctx({ autresVersions: [{ initiative: 'INI-002' as IniId, version: 'v2.3' }], nonLisibles: 1 }))
    expect(ligne(f, 'cadre_autres_versions_meme_soir')).toMatchObject({ etat: 'signal', detail: ['INI-002 v2.3'], nonLisibles: 1 })
    expect(f.compteurs.total).toBe(10)
  })
  it('une version non lisible est comptée sans être nommée', () => {
    const f = ficheDePassage(MODELE_CADRE, ini(), rel, vide, ctx({ nonLisibles: 2 }))
    expect(ligne(f, 'cadre_autres_versions_meme_soir')).toMatchObject({ etat: 'signal', detail: [], nonLisibles: 2 })
  })
  it('la réponse l\'emporte sur le calcul, point Cadre compris, avec auteur et date', () => {
    const reponses = [
      { point: 'perimetre_version', etat: 'fait' as const, note: 'Commande en ligne', par: 'a.durand', le: '2027-01-20' },
      { point: 'cadre_recette_validee', etat: 'na' as const, note: '', par: 'p.lambert', le: '2027-01-21' },
      { point: 'cadre_avis_securite_conformite', etat: 'fait' as const, note: '', par: 'p.lambert', le: '2027-01-21' },
    ]
    const f = ficheDePassage(MODELE_CADRE, ini(), rel, { ...vide, reponses }, ctx())
    expect(ligne(f, 'perimetre_version')).toMatchObject({ etat: 'fait', note: 'Commande en ligne', marqueEnSeance: true, par: 'a.durand', le: '2027-01-20' })
    expect(ligne(f, 'cadre_recette_validee')).toMatchObject({ etat: 'na', source: 'cadre', marqueEnSeance: true })
    expect(ligne(f, 'cadre_avis_securite_conformite.securite')?.etat).toBe('fait')
    expect(ligne(f, 'cadre_avis_securite_conformite.conformite')?.etat).toBe('fait')
    expect(f.compteurs).toEqual({ faits: 5, total: 12 - 1 - 1 + 0, na: 1 })
  })
  it('une réponse « manque » sur un signal le rend comptable', () => {
    const reponses = [{ point: 'cadre_autres_versions_meme_soir', etat: 'manque' as const, note: '', par: 'a', le: '2027-01-01' }]
    const f = ficheDePassage(MODELE_CADRE, ini(), rel, { ...vide, reponses }, ctx({ nonLisibles: 1 }))
    expect(ligne(f, 'cadre_autres_versions_meme_soir')?.etat).toBe('manque')
  })
  it('les entrées ajoutées se rangent en fin, source ajout', () => {
    const ajouts = [{ id: 'aj_1', rubrique: 'risques' as const, libelle: 'Fenêtre de gel', etat: 'fait' as const, par: 'a.durand', le: '2027-01-22' }]
    const f = ficheDePassage(MODELE_CADRE, ini(), rel, { ...vide, ajouts }, ctx())
    expect(f.lignes.at(-1)).toMatchObject({ cle: 'aj_1', source: 'ajout', etat: 'fait', marqueEnSeance: true, rubrique: 'risques' })
    expect(f.compteurs.total).toBe(12)
  })
  it('une réponse sur un point inactif ou inconnu ne crée aucune ligne', () => {
    const reponses = [{ point: 'supervision_prete', etat: 'fait' as const, note: '', par: 'a', le: '2027-01-01' }, { point: 'inconnu', etat: 'fait' as const, note: '', par: 'a', le: '2027-01-01' }]
    expect(ficheDePassage(MODELE_CADRE, ini(), rel, { ...vide, reponses }, ctx()).lignes).toHaveLength(11)
  })
  it('une checklist vide donne 0 sur 0', () => {
    expect(ficheDePassage({ version: 3, points: [] }, ini(), rel, vide, ctx())).toMatchObject({ lignes: [], compteurs: { faits: 0, total: 0, na: 0 }, versionModele: 3 })
  })
})

describe('figeage', () => {
  it('fige les lignes et la version, puis ignore le modèle et les données courantes', () => {
    const avant = ficheDePassage(MODELE_CADRE, ini({ pv_recette: lien('pv') }), rel, vide, ctx())
    const figee = ChecklistFigee.parse(figerFiche(avant))
    const modifie = { version: 2, points: MODELE_CADRE.points.slice(0, 2) }
    const apres = ficheDePassage(modifie, ini(), rel, { ...vide, figee }, ctx({ nonLisibles: 3 }))
    expect(apres).toMatchObject({ figee: true, versionModele: 1, lignes: avant.lignes, compteurs: avant.compteurs })
  })
  it('compteurs : N/A et signal hors total', () => {
    expect(compteursChecklist([{ etat: 'fait' }, { etat: 'manque' }, { etat: 'na' }, { etat: 'signal' }])).toEqual({ faits: 1, total: 2, na: 1 })
  })
})

describe('écriture des fichiers', () => {
  const base = { id: 'INI-001', type: 'initiative', releases: [{ id: 'INI-001-R1', version: 'v1', heureBascule: null, passages: [{ seance: 'INS-01', inscritPar: 'a', inscritLe: '2027-01-05', reponses: [], ajouts: [], figee: null }] }] }
  it('omet réponses, ajouts, figee et heure de bascule vides', () => {
    const sortie = sansMepVide(base) as { releases: { passages: object[] }[] }
    expect(sortie.releases[0]).not.toHaveProperty('heureBascule')
    expect(sortie.releases[0]?.passages[0]).toEqual({ seance: 'INS-01', inscritPar: 'a', inscritLe: '2027-01-05' })
  })
  it('compacte les lignes d\'une fiche figée', () => {
    const figee = { versionModele: 1, lignes: [{ cle: 'a', rubrique: 'contenu', libelle: 'A', etat: 'fait', note: '', source: 'manuel', marqueEnSeance: false, document: null, lien: null, detail: [], nonLisibles: 0, par: null, le: null }] }
    const p = { ...base.releases[0]?.passages[0], figee, reponses: [{ point: 'a', etat: 'fait', note: '', par: 'a', le: '2027-01-05' }] }
    const sortie = sansMepVide({ ...base, releases: [{ ...base.releases[0], heureBascule: '21:00', passages: [p] }] }) as { releases: { heureBascule: string; passages: { figee: { lignes: object[] }; reponses: object[] }[] }[] }
    expect(sortie.releases[0]?.heureBascule).toBe('21:00')
    expect(sortie.releases[0]?.passages[0]?.figee.lignes[0]).toEqual({ cle: 'a', rubrique: 'contenu', libelle: 'A', etat: 'fait', source: 'manuel', marqueEnSeance: false })
    expect(sortie.releases[0]?.passages[0]?.reponses).toHaveLength(1)
  })
})

describe('réponse sur une ligne de document (UX-E37)', () => {
  it('une réponse sur `<id>.<document>` ne touche que cette ligne ; sur l\'id, toutes', () => {
    const rep = (point: string) => ({ point, etat: 'fait' as const, note: '', par: 'a.durand', le: '2027-01-20' })
    const f1 = ficheDePassage(MODELE_CADRE, ini(), rel, { ...vide, reponses: [rep('cadre_avis_securite_conformite.securite')] }, ctx())
    expect(ligne(f1, 'cadre_avis_securite_conformite.securite')).toMatchObject({ etat: 'fait', marqueEnSeance: true })
    expect(ligne(f1, 'cadre_avis_securite_conformite.conformite')).toMatchObject({ etat: 'manque', marqueEnSeance: false })
    const f2 = ficheDePassage(MODELE_CADRE, ini(), rel, { ...vide, reponses: [rep('cadre_avis_securite_conformite')] }, ctx())
    expect(ligne(f2, 'cadre_avis_securite_conformite.conformite')?.etat).toBe('fait')
  })
})
