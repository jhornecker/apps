import { z } from 'zod'
import { RunInitiative, SousEnveloppe } from './budget.ts'
import type { ChampSaisie, TypeSaisie } from './catalogue-saisie.ts'
import { indexDe, Trimestre, trimestreDe } from './temps.ts'
import { ValeurNormalisee } from './valeur-normalisee.ts'

/**
 * Mise à jour en masse par segment (UX-E13-L4, F08) : ce que le **code** fait de chaque objet d'un segment. Le modèle ne nomme que le segment
 * et la consigne ; la règle est appliquée ici, une fois, à l'aperçu (RG-SEG-02), jamais par le modèle.
 */

/** Types qu'une masse vise : ceux de la saisie, sauf le lot (A9 : `listerObjets` ne liste pas les lots). */
export const TYPES_MASSE = ['initiative', 'application', 'decision', 'nc', 'capacite', 'regle', 'enjeu', 'gap', 'instance'] as const satisfies readonly TypeSaisie[]
export const TypeMasse = z.enum(TYPES_MASSE)
export type TypeMasse = z.infer<typeof TypeMasse>

/**
 * Ce que le code fait de chaque objet : une valeur fixe, ou une règle simple **calculée par le code** (A5).
 * `pourcentage` : genres `montant`, `run` (annuel) et `sous_enveloppes` (lignes de la nature dite ; `toutes` : toutes) ; arrondi à l'euro.
 * `decalage` : genre `trimestre`, en trimestres (± 12, jamais 0). `nature` n'a de sens que pour les sous-enveloppes (nulle sinon).
 */
export const RegleMasse = z.discriminatedUnion('genre', [
  z.strictObject({ genre: z.literal('valeur') }),
  z.strictObject({ genre: z.literal('pourcentage'), pct: z.number().min(-90).max(500).refine((x) => x !== 0), nature: z.enum(['capex', 'opex', 'toutes']).nullable() }),
  z.strictObject({ genre: z.literal('decalage'), trimestres: z.number().int().min(-12).max(12).refine((x) => x !== 0) }),
])
export type RegleMasse = z.infer<typeof RegleMasse>

/**
 * Un champ de la consigne : la règle et, pour une valeur fixe, la valeur **normalisée** (codes, euros, trimestres) ; nulle pour une règle.
 * Une valeur fixe nulle efface le champ.
 */
export const ConsigneChamp = z.strictObject({ champ: z.string().max(60), regle: RegleMasse, valeur: ValeurNormalisee.nullable() }).superRefine((c, ctx) => {
  if (c.regle.genre !== 'valeur' && c.valeur !== null) ctx.addIssue({ code: 'custom', path: ['valeur'], message: 'valeur_avec_regle' })
})
export type ConsigneChamp = z.infer<typeof ConsigneChamp>

/** Résultat pour un objet : la valeur cible, `sans_valeur` (une règle sur un champ vide : rien à calculer) ou `regle_inapplicable` (le résultat est invalide). */
export type ResultatRegle = { readonly apres: ValeurNormalisee } | 'sans_valeur' | 'regle_inapplicable'

/** `x × (1 + pct / 100)`, arrondi à l'euro (jamais d'écart de virgule flottante : le produit est fait sur des entiers). */
const augmenter = (montant: number, pct: number): number => Math.round((montant * (100 + pct)) / 100)

type RegleDecalage = Extract<z.infer<typeof RegleMasse>, { genre: 'decalage' }>
type ReglePourcentage = Extract<z.infer<typeof RegleMasse>, { genre: 'pourcentage' }>

const decaler = (champ: ChampSaisie, regle: RegleDecalage, actuelle: unknown): ResultatRegle => {
  if (champ.genre !== 'trimestre') return 'regle_inapplicable'
  if (actuelle === null || actuelle === undefined) return 'sans_valeur'
  const t = Trimestre.safeParse(actuelle)
  if (!t.success) return 'regle_inapplicable'
  const decale = trimestreDe(indexDe(t.data) + regle.trimestres)
  return Trimestre.safeParse(decale).success ? { apres: decale } : 'regle_inapplicable'
}

const pourcentageMontant = (regle: ReglePourcentage, actuelle: unknown): ResultatRegle => {
  if (actuelle === null || actuelle === undefined || actuelle === 0) return 'sans_valeur'
  if (typeof actuelle !== 'number' || !Number.isInteger(actuelle)) return 'regle_inapplicable'
  const apres = augmenter(actuelle, regle.pct)
  return apres < 0 ? 'regle_inapplicable' : { apres }
}

const pourcentageRun = (regle: ReglePourcentage, actuelle: unknown): ResultatRegle => {
  if (actuelle === null || actuelle === undefined) return 'sans_valeur'
  const run = RunInitiative.safeParse(actuelle)
  if (!run.success) return 'regle_inapplicable'
  if (run.data.annuel === 0) return 'sans_valeur'
  const annuel = augmenter(run.data.annuel, regle.pct)
  return annuel < 0 ? 'regle_inapplicable' : { apres: { annuel, nature: run.data.nature, debut: run.data.debut } }
}

const pourcentageSousEnveloppes = (regle: ReglePourcentage, actuelle: unknown): ResultatRegle => {
  if (regle.nature === null) return 'regle_inapplicable'
  const lignes = z.array(SousEnveloppe).safeParse(actuelle ?? [])
  if (!lignes.success) return 'regle_inapplicable'
  const visees = (nature: string): boolean => regle.nature === 'toutes' || regle.nature === nature
  if (!lignes.data.some((l) => visees(l.nature) && l.montant !== 0)) return 'sans_valeur'
  const apres = lignes.data.map((l) => ({ montant: visees(l.nature) ? augmenter(l.montant, regle.pct) : l.montant, nature: l.nature, source: l.source, libelle: l.libelle }))
  return apres.some((l) => l.montant < 0) ? 'regle_inapplicable' : { apres: { mode: 'remplacer', lignes: apres } }
}

/**
 * RG-SEG-02 : applique la consigne d'un champ à la valeur actuelle de l'objet (`actuelle` : telle que le domaine la porte, montant, run, sous-enveloppes ou trimestre).
 * `valeur` → la valeur fixe ; `pourcentage` → montant, run annuel ou sous-enveloppes de la nature dite (rendues en `{ mode: 'remplacer', lignes }`, les autres
 * lignes inchangées), montant nul ou aucune ligne de la nature → `sans_valeur`, résultat négatif → `regle_inapplicable` ; `decalage` → `trimestreDe(indexDe(t) + n)`,
 * trimestre nul → `sans_valeur`, résultat hors `AAAA-Tn` → `regle_inapplicable`. Une règle posée sur un genre qui ne la porte pas est `regle_inapplicable`.
 */
export const appliquerRegle = (champ: ChampSaisie, consigne: ConsigneChamp, actuelle: unknown): ResultatRegle => {
  const regle = consigne.regle
  if (regle.genre === 'valeur') return { apres: consigne.valeur }
  if (regle.genre === 'decalage') return decaler(champ, regle, actuelle)
  if (champ.genre === 'montant') return pourcentageMontant(regle, actuelle)
  if (champ.genre === 'run') return pourcentageRun(regle, actuelle)
  if (champ.genre === 'sous_enveloppes') return pourcentageSousEnveloppes(regle, actuelle)
  return 'regle_inapplicable'
}

/** Forme d'un `SignalSaisie` (conversation.ts), redite ici : `conversation.ts` importe ce module, un import inverse ferait un cycle. */
export type SignalRegle = { readonly code: string; readonly parametres: Readonly<Record<string, string | number>> }

/**
 * La règle dite en clair, en code neutre et paramètres : `consigne_valeur { champ }`, `consigne_pourcentage { champ, pct, nature? }`,
 * `consigne_decalage { champ, trimestres }`. Le front compose la phrase de la carte (`chat.masse.consigne.*`) ; le modèle ne la rédige jamais.
 */
export const decrireRegle = (consigne: ConsigneChamp): SignalRegle => {
  const r = consigne.regle
  if (r.genre === 'valeur') return { code: 'consigne_valeur', parametres: { champ: consigne.champ } }
  if (r.genre === 'decalage') return { code: 'consigne_decalage', parametres: { champ: consigne.champ, trimestres: r.trimestres } }
  return { code: 'consigne_pourcentage', parametres: { champ: consigne.champ, pct: r.pct, ...(r.nature === null ? {} : { nature: r.nature }) } }
}
