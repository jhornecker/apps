import { z } from 'zod'
import { NcId, RegId } from './id.ts'
import { type AxeNotation, NoteSurCinq } from './notation-champs.ts'
import { etatRevue, type EntreesRevue, type EtatRevue, type SignalRevue } from './notation.ts'
import { Contradiction, ElementGraphe, EchangeGraphe, MAX_CONTRADICTIONS, MAX_ECHANGES_GRAPHE, MAX_ELEMENTS_GRAPHE, MAX_VERDICTS, Preuve, PropositionsVerdicts } from './objets/evaluation.ts'
import { Personne } from './objets/commun.ts'
import { FamilleRegle, type Regle } from './objets/regle.ts'
import { CleElement } from './schemas.ts'
import { DateIso } from './temps.ts'

// Adéquation fonctionnelle et technique de la fiche application (UX-E19-F01, LLD docs/lld/UX-E19.md § 2) : types et fonctions pures.
// Étape 1 : ajouts seuls, aucune route ne change ; le schéma `NotationConformite` remplacera `NotationArchitecture` à l'étape 2.

const texteOuNul = (max: number) => z.string().trim().min(1).max(max).nullable().default(null)

/** Verdict en trois niveaux plus N/A (D8). */
export const NiveauConformite = z.enum(['conforme', 'moyennement_conforme', 'non_conforme', 'non_applicable'])
export type NiveauConformite = z.infer<typeof NiveauConformite>
/** Niveaux qui comptent dans un calcul (hors N/A). */
export type NiveauNote = Exclude<NiveauConformite, 'non_applicable'>
export const BAREME_CONFORMITE: Record<NiveauNote, number> = { conforme: 5, moyennement_conforme: 3, non_conforme: 1 }

/** Niveau d'une note de 1 à 5 : 4 et 5 conforme, 3 moyennement, 1 et 2 non conforme. */
export const niveauDepuisNote = (note: number): NiveauNote => (note >= 4 ? 'conforme' : note === 3 ? 'moyennement_conforme' : 'non_conforme')

const PROVENANCE = z.enum(['saisi', 'assistant', 'importe'])

export const VerdictApplication = z
  .strictObject({
    regle: RegId,
    niveau: NiveauConformite,
    /** Requise si et seulement si `non_applicable`. */
    raison: texteOuNul(500),
    explication: texteOuNul(2000),
    preuve: Preuve.nullable().default(null),
    /** Élément ou échange du graphe sur lequel le verdict s'appuie. */
    appui: CleElement.nullable().default(null),
    /** NC ouverte depuis ce verdict, seulement si `non_conforme`. */
    nc: NcId.nullable().default(null),
    provenance: PROVENANCE.default('saisi'),
    par: Personne,
    le: DateIso,
  })
  .superRefine((v, ctx) => {
    if ((v.niveau === 'non_applicable') !== (v.raison !== null)) ctx.addIssue({ code: 'custom', path: ['raison'], message: 'verdict_incoherent' })
    if (v.nc !== null && v.niveau !== 'non_conforme') ctx.addIssue({ code: 'custom', path: ['nc'], message: 'verdict_incoherent' })
  })
export type VerdictApplication = z.infer<typeof VerdictApplication>

/** Niveau d'une famille, saisi ou forcé ; absent : on suit le calcul. Le motif est facultatif, forçage compris (Q7). */
export const NiveauFamille = z.strictObject({ famille: FamilleRegle, niveau: NiveauConformite, motif: texteOuNul(500), par: Personne, le: DateIso })
export type NiveauFamille = z.infer<typeof NiveauFamille>

export const NoteGlobaleArchitecture = z.strictObject({ note: NoteSurCinq, motif: texteOuNul(1000), provenance: PROVENANCE.default('saisi'), par: Personne, le: DateIso })
export type NoteGlobaleArchitecture = z.infer<typeof NoteGlobaleArchitecture>

/** Graphe de l'application : celui de l'évaluation, avec ses contradictions, plus la validation (Q5). */
export const GrapheApplication = z
  .strictObject({
    elements: z.array(ElementGraphe).max(MAX_ELEMENTS_GRAPHE).default([]),
    echanges: z.array(EchangeGraphe).max(MAX_ECHANGES_GRAPHE).default([]),
    contradictions: z.array(Contradiction).max(MAX_CONTRADICTIONS).default([]),
    valideLe: DateIso.nullable().default(null),
    validePar: Personne.nullable().default(null),
  })
  .superRefine((g, ctx) => {
    const issue = (path: (string | number)[], message: string): void => ctx.addIssue({ code: 'custom', path, message })
    const cles = new Set<string>()
    const unique = (cle: string, path: (string | number)[]): void => {
      if (cles.has(cle)) issue(path, 'cle_dupliquee')
      cles.add(cle)
    }
    g.elements.forEach((e, i) => {
      unique(e.cle, ['elements', i, 'cle'])
      if (e.application !== null && e.type !== 'systeme_externe') issue(['elements', i, 'application'], 'application_interdite')
    })
    const elements = new Set(g.elements.map((e) => e.cle))
    g.echanges.forEach((x, i) => {
      unique(x.cle, ['echanges', i, 'cle'])
      if (!elements.has(x.de) || !elements.has(x.vers)) issue(['echanges', i], 'relation_inconnue')
      if (x.de === x.vers) issue(['echanges', i], 'relation_vers_soi')
    })
    g.contradictions.forEach((c, i) => {
      unique(c.cle, ['contradictions', i, 'cle'])
      if (c.porteSur !== null && !elements.has(c.porteSur) && !g.echanges.some((x) => x.cle === c.porteSur)) issue(['contradictions', i, 'porteSur'], 'relation_inconnue')
      if ((c.issue === 'retenue') !== (c.retenue !== null) || (c.retenue !== null && c.retenue >= c.versions.length)) issue(['contradictions', i, 'retenue'], 'issue_incoherente')
      if ((c.issue === 'question') !== (c.question !== null)) issue(['contradictions', i, 'question'], 'issue_incoherente')
    })
    if ((g.valideLe === null) !== (g.validePar === null)) issue(['validePar'], 'validation_incoherente')
    if (g.valideLe !== null && g.contradictions.some((c) => c.issue === null)) issue(['valideLe'], 'contradictions_ouvertes')
  })
export type GrapheApplication = z.infer<typeof GrapheApplication>

/** Conformité à l'architecture portée par l'application (remplace `NotationArchitecture` à l'étape 2). */
export const NotationConformite = z
  .strictObject({
    verdicts: z.array(VerdictApplication).max(MAX_VERDICTS).default([]),
    familles: z.array(NiveauFamille).max(FamilleRegle.options.length).default([]),
    globale: NoteGlobaleArchitecture.nullable().default(null),
    graphe: GrapheApplication.prefault({}),
    propositionsVerdicts: PropositionsVerdicts.nullable().default(null),
  })
  .superRefine((n, ctx) => {
    if (new Set(n.verdicts.map((v) => v.regle)).size !== n.verdicts.length) ctx.addIssue({ code: 'custom', path: ['verdicts'], message: 'regle_en_double' })
    if (new Set(n.familles.map((f) => f.famille)).size !== n.familles.length) ctx.addIssue({ code: 'custom', path: ['familles'], message: 'famille_en_double' })
  })
export type NotationConformite = z.infer<typeof NotationConformite>

// --- Calculs (§ 2.2) ---

/** Moyenne arrondie (demi vers le haut), `null` sans valeur. */
const moyenneArrondie = (valeurs: readonly number[]): number | null =>
  valeurs.length === 0 ? null : Math.round(valeurs.reduce((s, v) => s + v, 0) / valeurs.length)

const note = (niveau: NiveauConformite): number | null => (niveau === 'non_applicable' ? null : BAREME_CONFORMITE[niveau])

const noteDesNiveaux = (niveaux: readonly NiveauConformite[]): number | null =>
  moyenneArrondie(niveaux.flatMap((n) => note(n) ?? []))

export const EtatFamille = z.enum(['calcule', 'saisi', 'force', 'vide'])
export type EtatFamille = z.infer<typeof EtatFamille>

export const LigneFamille = z.strictObject({
  famille: FamilleRegle,
  /** Règles de la famille qui portent un verdict, et nombre de règles de la famille. */
  notees: z.number().int(),
  total: z.number().int(),
  calcule: NiveauConformite.nullable(),
  effectif: NiveauConformite.nullable(),
  etat: EtatFamille,
  saisie: NiveauFamille.nullable(),
})
export type LigneFamille = z.infer<typeof LigneFamille>

/** Niveau calculé d'une famille : moyenne arrondie de ses verdicts hors N/A ; `null` sans verdict compté. */
export const niveauCalculeFamille = (famille: z.infer<typeof FamilleRegle>, verdicts: readonly Pick<VerdictApplication, 'regle' | 'niveau'>[], regles: readonly Pick<Regle, 'id' | 'famille'>[]): NiveauNote | null => {
  const ids = new Set(regles.filter((r) => r.famille === famille).map((r) => r.id as string))
  const n = noteDesNiveaux(verdicts.filter((v) => ids.has(v.regle)).map((v) => v.niveau))
  return n === null ? null : niveauDepuisNote(n)
}

export const NoteArchitectureCascade = z.strictObject({
  /** Note qui compte (critère « architecture » de la santé), `null` sans aucun niveau. */
  note: NoteSurCinq.nullable(),
  etat: z.enum(['calculee', 'forcee', 'saisie']).nullable(),
  calculee: NoteSurCinq.nullable(),
  familles: z.array(LigneFamille),
})
export type NoteArchitectureCascade = z.infer<typeof NoteArchitectureCascade>

/**
 * Cascade règles → familles → note globale (D9) : un niveau saisi ou forcé l'emporte sur le calcul. Une famille sans verdict et sans
 * niveau saisi est « vide » et ne compte pas ; un N/A ne compte pas non plus. La liste des familles suit `FamilleRegle`.
 */
export const noteArchitectureCascade = (conformite: Pick<NotationConformite, 'verdicts' | 'familles' | 'globale'>, regles: readonly Pick<Regle, 'id' | 'famille'>[]): NoteArchitectureCascade => {
  const familles: LigneFamille[] = FamilleRegle.options.map((famille) => {
    const ids = new Set(regles.filter((r) => r.famille === famille).map((r) => r.id as string))
    const doFamille = conformite.verdicts.filter((v) => ids.has(v.regle))
    const calcule = niveauCalculeFamille(famille, conformite.verdicts, regles)
    const saisie = conformite.familles.find((f) => f.famille === famille) ?? null
    const effectif = saisie?.niveau ?? calcule
    const etat: EtatFamille = saisie !== null ? (calcule !== null ? 'force' : 'saisi') : calcule !== null ? 'calcule' : 'vide'
    return { famille, notees: doFamille.length, total: ids.size, calcule, effectif, etat, saisie }
  })
  const calculee = noteDesNiveaux(familles.flatMap((f) => f.effectif ?? []))
  const globale = conformite.globale
  if (globale !== null) return { note: globale.note, etat: calculee !== null && globale.provenance === 'saisi' ? 'forcee' : 'saisie', calculee, familles }
  return { note: calculee, etat: calculee === null ? null : 'calculee', calculee, familles }
}

/** Note globale effective : la note saisie ou forcée, sinon la note calculée. */
export const noteGlobaleEffective = (conformite: Pick<NotationConformite, 'verdicts' | 'familles' | 'globale'>, regles: readonly Pick<Regle, 'id' | 'famille'>[]): number | null =>
  noteArchitectureCascade(conformite, regles).note

// --- Revue par onglet (§ 2.4) ---

type AppDeuxAxes = {
  readonly santeTechnique: number | null
  readonly adequationFonctionnelle: number | null
  readonly revueFonctionnelLe: string | null
  readonly revueTechniqueLe: string | null
  readonly revueNotationLe?: string | null
  readonly modifieLe: string
}

/** Motifs propres à l'onglet technique ; `livraison` et `revue_planifiee` valent pour les deux. */
const MOTIFS_TECHNIQUES: readonly SignalRevue['motif'][] = ['fin_support', 'referentiel_techno', 'revue_architecture']

/**
 * État de revue d'un onglet : l'axe `adequation` est l'onglet fonctionnel, `sante` l'onglet technique. La fin de support et le
 * référentiel des technologies ne concernent que le technique. Sans date propre à l'onglet, on retombe sur l'ancienne date commune.
 */
export const etatRevueAxe = (axe: AxeNotation, e: Omit<EntreesRevue, 'app'> & { readonly app: AppDeuxAxes }): EtatRevue => {
  const technique = axe === 'sante'
  const propre = technique ? e.app.revueTechniqueLe : e.app.revueFonctionnelLe
  return etatRevue({
    ...e,
    app: { santeTechnique: e.app.santeTechnique, adequationFonctionnelle: e.app.adequationFonctionnelle, modifieLe: e.app.modifieLe, revueNotationLe: propre ?? e.app.revueNotationLe ?? null },
    evenements: technique ? e.evenements : e.evenements.filter((s) => !MOTIFS_TECHNIQUES.includes(s.motif)),
    finDeSupport: technique ? e.finDeSupport : null,
  })
}

