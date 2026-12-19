import { z } from 'zod'
import type { ErreurMetier } from './erreur.ts'
import type { IniId, NcId, RelIniId } from './id.ts'
import { DateIso } from './temps.ts'
import { Personne, TypeDocumentGouvernance, UrlHttps } from './objets/commun.ts'

// Checklist du comité de mise en production (UX-E37, LLD `docs/lld/seance-mep.md`) : un modèle propre au client (Paramétrage), jamais bloquant,
// et la fiche de passage que le serveur calcule pour chaque version devant le comité. Le front affiche les lignes et les compteurs tels quels.

// --- Modèle de checklist du client (LLD 2.1) ---

/** Libellés dans `locales/fr` ; l'ordre d'affichage des rubriques suit celui des points. */
export const RUBRIQUES_MEP = ['contenu', 'pret', 'risques', 'retour_arriere', 'exploitation'] as const
export const RubriqueMep = z.enum(RUBRIQUES_MEP)
export type RubriqueMep = z.infer<typeof RubriqueMep>

/** Qui remplit un point manuel. */
export const QUI_REMPLIT = ['porteur', 'responsable_production', 'architecte'] as const
export const QuiRemplit = z.enum(QUI_REMPLIT)
export type QuiRemplit = z.infer<typeof QuiRemplit>

/** Points que Cadre coche seul. */
export const SOURCES_CADRE = ['documents', 'aucune_nc_ouverte', 'autres_versions_meme_soir'] as const
export const SourceCadre = z.enum(SOURCES_CADRE)
export type SourceCadre = z.infer<typeof SourceCadre>

/** Préfixe réservé aux points Cadre ; un point manuel ne peut pas le porter. */
export const PREFIXE_POINT_CADRE = 'cadre_'

export const IdPointChecklist = z.string().regex(/^[a-z0-9_]{1,40}$/)

export const PointChecklist = z.strictObject({
  /** Stable : les réponses d'un passage s'y réfèrent. Les points Cadre ont un id réservé (`cadre_…`). */
  id: IdPointChecklist,
  rubrique: RubriqueMep,
  libelle: z.string().trim().min(1).max(120),
  remplissage: z.discriminatedUnion('par', [
    z.strictObject({ par: z.literal('manuel'), qui: QuiRemplit }),
    z.strictObject({ par: z.literal('cadre'), source: SourceCadre, documents: z.array(TypeDocumentGouvernance).max(6).default([]) }),
  ]),
  actif: z.boolean().default(true),
})
export type PointChecklist = z.infer<typeof PointChecklist>

export const ModeleChecklistMep = z.strictObject({
  /** Augmente à chaque écriture : un passage jugé garde la version qu'il a figée. */
  version: z.number().int().min(1),
  points: z.array(PointChecklist).max(40),
})
export type ModeleChecklistMep = z.infer<typeof ModeleChecklistMep>

const manuel = (id: string, rubrique: RubriqueMep, libelle: string, qui: QuiRemplit, actif = true): PointChecklist => ({ id, rubrique, libelle, remplissage: { par: 'manuel', qui }, actif })
const cadre = (id: string, rubrique: RubriqueMep, libelle: string, source: SourceCadre, documents: readonly TypeDocumentGouvernance[] = []): PointChecklist => ({
  id, rubrique, libelle, remplissage: { par: 'cadre', source, documents: [...documents] }, actif: true,
})

/** Modèle Cadre : celui du Paramétrage tant que le client n'a rien enregistré (et en repli d'un fichier invalide). Libellés en français : texte libre du client. */
export const MODELE_CADRE: ModeleChecklistMep = {
  version: 1,
  points: [
    manuel('perimetre_version', 'contenu', 'Périmètre de la version', 'porteur'),
    manuel('date_heure_bascule', 'contenu', 'Date et heure de bascule', 'porteur'),
    cadre('cadre_recette_validee', 'pret', 'Recette validée', 'documents', ['pv_recette']),
    cadre('cadre_avis_securite_conformite', 'pret', 'Avis sécurité, formulaire de conformité', 'documents', ['securite', 'conformite']),
    cadre('cadre_aucune_nc_ouverte', 'pret', 'Aucune non-conformité ouverte', 'aucune_nc_ouverte'),
    manuel('criticite_interruption', 'risques', "Criticité et durée d'interruption", 'porteur'),
    cadre('cadre_autres_versions_meme_soir', 'risques', 'Autres versions le même soir', 'autres_versions_meme_soir'),
    cadre('cadre_plan_retour_arriere', 'retour_arriere', 'Plan de retour arrière et qui décide', 'documents', ['retour_arriere']),
    manuel('astreinte_nommee', 'exploitation', 'Astreinte nommée', 'responsable_production'),
    manuel('communication_utilisateurs', 'exploitation', 'Communication aux utilisateurs', 'porteur'),
    manuel('supervision_prete', 'exploitation', 'Supervision prête', 'responsable_production', false),
  ],
}

/** Entrée de `modifierChecklistMep` : la liste complète des points (ajout, modification, ordre, activation, retrait des points manuels). */
export const EntreeModifierChecklistMep = z.strictObject({ points: z.array(PointChecklist).max(40) })
export type EntreeModifierChecklistMep = z.infer<typeof EntreeModifierChecklistMep>

export const estPointCadre = (p: Pick<PointChecklist, 'remplissage'>): boolean => p.remplissage.par === 'cadre'

/**
 * Règles pures du modèle : ids uniques ; id `cadre_…` réservé aux points Cadre ; `documents` non vide si et seulement si `source: 'documents'` ;
 * un point Cadre du modèle en vigueur ne se supprime pas (il se désactive : `point_cadre_non_supprimable`). Une checklist sans point actif est permise.
 * `actuels` : les points du modèle en vigueur (absent : pas de contrôle de suppression).
 */
export const erreursPointsChecklist = (points: readonly PointChecklist[], actuels?: readonly PointChecklist[]): readonly ErreurMetier[] => {
  const erreurs: ErreurMetier[] = []
  const refus = (detail: string, chemin = 'points'): void => {
    erreurs.push({ code: 'validation', chemin, detail })
  }
  const vus = new Set<string>()
  for (const p of points) {
    if (vus.has(p.id)) refus('id_en_double', `points.${p.id}`)
    vus.add(p.id)
    const reserve = p.id.startsWith(PREFIXE_POINT_CADRE)
    if (p.remplissage.par === 'manuel' && reserve) refus('id_reserve', `points.${p.id}`)
    if (p.remplissage.par === 'cadre') {
      if (!reserve) refus('id_cadre_attendu', `points.${p.id}`)
      const docs = p.remplissage.documents
      if (p.remplissage.source === 'documents' && docs.length === 0) refus('documents_manquants', `points.${p.id}`)
      if (p.remplissage.source !== 'documents' && docs.length > 0) refus('documents_hors_source', `points.${p.id}`)
      if (new Set(docs).size !== docs.length) refus('documents_en_double', `points.${p.id}`)
    }
  }
  for (const a of actuels ?? []) {
    if (estPointCadre(a) && !vus.has(a.id)) refus('point_cadre_non_supprimable', `points.${a.id}`)
  }
  return erreurs
}

// --- Fiche de passage (LLD 2.3) ---

export const ETATS_POINT = ['fait', 'manque', 'na'] as const
export const EtatPoint = z.enum(ETATS_POINT)
export type EtatPoint = z.infer<typeof EtatPoint>

/** Ce que les personnes ont marqué, point par point (`point` : l'id du point du modèle). */
export const ReponsePoint = z.strictObject({
  /** L'id du point ou, pour un point « documents » à plusieurs documents, la clé de ligne `<id>.<document>`. */
  point: z.string().regex(/^[a-z0-9_]{1,40}(\.[a-z0-9_]{1,40})?$/),
  etat: EtatPoint,
  note: z.string().trim().max(200).default(''),
  par: Personne,
  le: DateIso,
})
export type ReponsePoint = z.infer<typeof ReponsePoint>

/** « + Ajouter une entrée » : ce passage seulement. */
export const EntreeAjoutee = z.strictObject({
  id: z.string().regex(/^aj_\d{1,3}$/),
  rubrique: RubriqueMep,
  libelle: z.string().trim().min(1).max(120),
  etat: EtatPoint,
  par: Personne,
  le: DateIso,
})
export type EntreeAjoutee = z.infer<typeof EntreeAjoutee>

export const ETATS_LIGNE = ['fait', 'manque', 'na', 'signal'] as const
export const EtatLigne = z.enum(ETATS_LIGNE)
export type EtatLigne = z.infer<typeof EtatLigne>

export const LigneChecklist = z.strictObject({
  /** Unique dans la fiche : id du point, `<id>.<document>` pour chaque document d'un point « documents » multiple, id de l'entrée ajoutée. */
  cle: z.string().min(1).max(80),
  rubrique: RubriqueMep,
  libelle: z.string().max(120),
  etat: EtatLigne,
  note: z.string().max(200).default(''),
  source: z.enum(['cadre', 'manuel', 'ajout']),
  /** Vrai quand une personne a marqué la ligne (réponse ou entrée ajoutée). */
  marqueEnSeance: z.boolean(),
  /** Ligne d'un point « documents » : le type de document (le front le libelle). */
  document: TypeDocumentGouvernance.nullable().default(null),
  lien: z.strictObject({ url: UrlHttps, libelle: z.string().max(200) }).nullable().default(null),
  /** NC non levées (ID) pour `aucune_nc_ouverte` ; versions nommées (« INI-002 v2.3 ») pour `autres_versions_meme_soir`. */
  detail: z.array(z.string().max(80)).max(100).default([]),
  /** Versions du même soir que l'utilisateur ne peut pas lire : comptées sans être nommées. */
  nonLisibles: z.number().int().min(0).default(0),
  par: Personne.nullable().default(null),
  le: DateIso.nullable().default(null),
})
export type LigneChecklist = z.infer<typeof LigneChecklist>

/** L'affichage exact au moment du verdict, jamais recalculé ensuite. */
export const ChecklistFigee = z.strictObject({
  versionModele: z.number().int().min(1),
  lignes: z.array(LigneChecklist).max(120),
})
export type ChecklistFigee = z.infer<typeof ChecklistFigee>

export type CompteursChecklist = { readonly faits: number; readonly total: number; readonly na: number }

export type FicheDePassage = {
  readonly lignes: readonly LigneChecklist[]
  readonly compteurs: CompteursChecklist
  readonly versionModele: number
  /** Vrai : lignes lues dans `passage.figee` (verdict rendu). */
  readonly figee: boolean
}

/** Ce que l'appelant a lu pour la fiche : NC non levées de l'initiative, autres versions du même soir déjà filtrées par les droits de lecture. */
export type ContexteFiche = {
  /** NC non levées qui concernent l'initiative, quelle que soit leur source (Q3). */
  readonly ncOuvertes: readonly NcId[]
  /** Autres releases (toutes initiatives) de même date prévue, que l'utilisateur peut lire. */
  readonly autresVersions: readonly { readonly initiative: IniId; readonly version: string }[]
  /** Autres releases du même soir que l'utilisateur ne peut pas lire. */
  readonly nonLisibles: number
}

type InitiativeDeFiche = { readonly id: IniId; readonly documentsGouvernance: Readonly<Partial<Record<TypeDocumentGouvernance, { readonly url: string | null; readonly libelle: string } | null>>> }
type ReleaseDeFiche = { readonly id: RelIniId; readonly prevue: DateIso | null }
type PassageDeFiche = { readonly reponses: readonly ReponsePoint[]; readonly ajouts: readonly EntreeAjoutee[]; readonly figee: ChecklistFigee | null }

export const compteursChecklist = (lignes: readonly Pick<LigneChecklist, 'etat'>[]): CompteursChecklist => ({
  faits: lignes.filter((l) => l.etat === 'fait').length,
  total: lignes.filter((l) => l.etat !== 'na' && l.etat !== 'signal').length,
  na: lignes.filter((l) => l.etat === 'na').length,
})

const ligneDe = (p: PointChecklist, partie: Partial<LigneChecklist> & Pick<LigneChecklist, 'etat'>): LigneChecklist => ({
  cle: p.id, rubrique: p.rubrique, libelle: p.libelle, note: '', source: p.remplissage.par, marqueEnSeance: false, document: null, lien: null, detail: [], nonLisibles: 0, par: null, le: null,
  ...partie,
})

const lignesCadre = (p: PointChecklist, source: SourceCadre, documents: readonly TypeDocumentGouvernance[], initiative: InitiativeDeFiche, contexte: ContexteFiche): readonly LigneChecklist[] => {
  if (source === 'documents') {
    return documents.map((type) => {
      const lien = initiative.documentsGouvernance[type] ?? null
      return ligneDe(p, {
        cle: documents.length > 1 ? `${p.id}.${type}` : p.id,
        etat: lien === null ? 'manque' : 'fait',
        document: type,
        lien: lien === null || lien.url === null ? null : { url: lien.url, libelle: lien.libelle },
      })
    })
  }
  if (source === 'aucune_nc_ouverte') {
    return [ligneDe(p, contexte.ncOuvertes.length === 0 ? { etat: 'fait' } : { etat: 'manque', detail: [...contexte.ncOuvertes] })]
  }
  const nommees = contexte.autresVersions.map((v) => `${v.initiative} ${v.version}`)
  if (nommees.length === 0 && contexte.nonLisibles === 0) return [ligneDe(p, { etat: 'fait' })]
  return [ligneDe(p, { etat: 'signal', detail: nommees, nonLisibles: contexte.nonLisibles })]
}

/**
 * Fiche de passage d'une version devant le comité (pure ; le serveur l'appelle, le front affiche). Une ligne par point actif, dans l'ordre du modèle
 * (une ligne par document pour un point « documents »), puis les entrées ajoutées. Pour chaque point : la réponse marquée l'emporte ; sinon le calcul
 * de Cadre ; sinon « manque » (rien n'est présumé fait). Un passage jugé (`figee` non nul) rend ses lignes figées, jamais recalculées.
 * `release` ne sert qu'à nommer le contexte : l'appelant a déjà exclu la release elle-même des autres versions.
 */
export const ficheDePassage = (modele: ModeleChecklistMep, initiative: InitiativeDeFiche, _release: ReleaseDeFiche, passage: PassageDeFiche, contexte: ContexteFiche): FicheDePassage => {
  if (passage.figee !== null) {
    return { lignes: passage.figee.lignes, compteurs: compteursChecklist(passage.figee.lignes), versionModele: passage.figee.versionModele, figee: true }
  }
  const reponses = new Map(passage.reponses.map((r) => [r.point, r]))
  const lignes: LigneChecklist[] = []
  for (const p of modele.points) {
    if (!p.actif) continue
    const calculees = p.remplissage.par === 'cadre'
      ? lignesCadre(p, p.remplissage.source, p.remplissage.documents, initiative, contexte)
      : [ligneDe(p, { etat: 'manque' })]
    for (const l of calculees) {
      // Une réponse désigne la ligne par sa clé ; sur l'id du point, elle vaut pour toutes les lignes du point.
      const reponse = reponses.get(l.cle) ?? reponses.get(p.id)
      lignes.push(reponse === undefined ? l : { ...l, etat: reponse.etat, note: reponse.note, marqueEnSeance: true, par: reponse.par, le: reponse.le })
    }
  }
  for (const a of passage.ajouts) {
    lignes.push({ cle: a.id, rubrique: a.rubrique, libelle: a.libelle, etat: a.etat, note: '', source: 'ajout', marqueEnSeance: true, document: null, lien: null, detail: [], nonLisibles: 0, par: a.par, le: a.le })
  }
  return { lignes, compteurs: compteursChecklist(lignes), versionModele: modele.version, figee: false }
}

/** Fige la fiche au verdict : les lignes affichées et la version du modèle. */
export const figerFiche = (fiche: Pick<FicheDePassage, 'lignes' | 'versionModele'>): ChecklistFigee => ({ versionModele: fiche.versionModele, lignes: [...fiche.lignes] })

// --- Écriture des fichiers (aucune migration) ---

/** Retire d'une ligne figée les valeurs par défaut (nulls, listes vides, note vide, zéro) : le fichier d'un passage reste court. */
export const ligneFigeeCompacte = (l: Record<string, unknown>): Record<string, unknown> =>
  Object.fromEntries(Object.entries(l).filter(([k, v]) => !(v === null || (k === 'note' && v === '') || (k === 'nonLisibles' && v === 0) || (k === 'detail' && Array.isArray(v) && v.length === 0))))
