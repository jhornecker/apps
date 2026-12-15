import { z } from 'zod'
import { CodeParametre } from './codes.ts'
import { Instant } from './temps.ts'

// TJM interne et externe dans le Paramétrage (UX-E34, LLD `docs/lld/tjm-parametrage.md`). Trois niveaux : global, portefeuille, équipe ;
// l'équipe l'emporte sur le portefeuille, qui l'emporte sur le global ; une valeur nulle = hérite. Fonctions pures : le Paramétrage courant
// (ou la photo figée d'un exercice) est passé en paramètre sous la forme `TjmDesNiveaux`.

/** TJM moyen, euros entiers par jour. Borne basse 1 (pas 0 : j/h = € ÷ TJM). */
export const Tjm = z.number().int().min(1).max(99_999)
export type Tjm = z.infer<typeof Tjm>
export const NatureTjm = z.enum(['interne', 'externe'])
export type NatureTjm = z.infer<typeof NatureTjm>
export const OrigineTjm = z.enum(['equipe', 'portefeuille', 'global'])
export type OrigineTjm = z.infer<typeof OrigineTjm>
/** Valeurs globales du client : interne requis (700 par défaut), externe nul = non renseigné (Q3). */
export const TjmGlobal = z.strictObject({ interne: Tjm.default(700), externe: Tjm.nullable().default(null) })
export type TjmGlobal = z.infer<typeof TjmGlobal>
/** Surcharge d'un portefeuille ou d'une équipe : nul = hérite. */
export const SurchargeTjm = z.strictObject({ interne: Tjm.nullable(), externe: Tjm.nullable() })
export type SurchargeTjm = z.infer<typeof SurchargeTjm>
/** Surcharge d'une équipe, avec son portefeuille de rattachement (nul : équipe transverse). */
export const SurchargeTjmEquipe = SurchargeTjm.extend({ portefeuille: CodeParametre.nullable() })
export type SurchargeTjmEquipe = z.infer<typeof SurchargeTjmEquipe>
/** Les trois niveaux, indexés par code : ce que lit la résolution (Paramétrage courant, ou photo d'un exercice). */
export const TjmDesNiveaux = z.strictObject({
  global: TjmGlobal,
  portefeuilles: z.record(CodeParametre, SurchargeTjm),
  equipes: z.record(CodeParametre, SurchargeTjmEquipe),
})
export type TjmDesNiveaux = z.infer<typeof TjmDesNiveaux>
export const RaisonFige = z.enum(['cloture', 'conversion'])
export type RaisonFige = z.infer<typeof RaisonFige>
/** Photo figée dans un exercice. */
export const InstantaneTjm = TjmDesNiveaux.extend({ le: Instant, raison: RaisonFige })
export type InstantaneTjm = z.infer<typeof InstantaneTjm>
export const TjmResolu = z.strictObject({ valeur: Tjm, origine: OrigineTjm })
export type TjmResolu = z.infer<typeof TjmResolu>
/** Jours valorisés : > 0, au plus 100 000, deux décimales au plus. */
export const JoursValorises = z.number().positive().max(100_000)
  .refine((j) => Math.abs(j * 100 - Math.round(j * 100)) < 1e-9, 'deux_decimales_au_plus')
export type JoursValorises = z.infer<typeof JoursValorises>
export const Valorisation = z.strictObject({
  jours: JoursValorises, nature: NatureTjm, unite: z.literal('EUR'), tjm: TjmResolu,
  portefeuille: CodeParametre.nullable(), equipe: CodeParametre.nullable(),
  // Même borne que `MontantEuros` (`budget.ts`), recopiée ici : `budget.ts` réexporte `Tj` depuis ce fichier, un import inverse ferait un cycle.
  montant: z.number().int().min(0).max(1_000_000_000_000),
})
export type Valorisation = z.infer<typeof Valorisation>

/** Ce qu'on valorise : le portefeuille de l'initiative et/ou l'équipe. Codes inconnus ignorés (on hérite). */
export type CibleTjm = { readonly portefeuille?: string | null | undefined; readonly equipe?: string | null | undefined }

/** Valeur d'un niveau pour une nature (`null` : hérite). */
const propre = (s: SurchargeTjm | undefined, nature: NatureTjm): number | null => (s === undefined ? null : s[nature])

/**
 * RG-TJM-01 et 02 : valeur propre de l'équipe, sinon du portefeuille, sinon globale ; vide = hérite ; rend l'origine. Le portefeuille de référence est celui
 * de la cible (celui de l'initiative), sinon celui de l'équipe (Q2) ; un code inconnu est ignoré. Nul seulement pour un externe global non renseigné.
 */
export const resoudreTjm = (niveaux: TjmDesNiveaux, cible: CibleTjm, nature: NatureTjm): TjmResolu | null => {
  const equipe = cible.equipe === null || cible.equipe === undefined ? undefined : niveaux.equipes[cible.equipe]
  const valeurEquipe = propre(equipe, nature)
  if (valeurEquipe !== null) return { valeur: valeurEquipe, origine: 'equipe' }
  const codePortefeuille = cible.portefeuille ?? equipe?.portefeuille ?? null
  const valeurPortefeuille = codePortefeuille === null ? null : propre(niveaux.portefeuilles[codePortefeuille], nature)
  if (valeurPortefeuille !== null) return { valeur: valeurPortefeuille, origine: 'portefeuille' }
  const global = niveaux.global[nature]
  return global === null ? null : { valeur: global, origine: 'global' }
}

/** RG-TJM-03 : l'interne est toujours résolu (le global interne est requis). */
export const tjmInterne = (niveaux: TjmDesNiveaux, cible: CibleTjm): TjmResolu => resoudreTjm(niveaux, cible, 'interne') ?? { valeur: niveaux.global.interne, origine: 'global' }

/** RG-TJM-04 : la photo de l'exercice s'il en a une, sinon le Paramétrage courant. */
export const tjmDeLExercice = (exercice: { readonly tjmFige: InstantaneTjm | null }, niveauxCourants: TjmDesNiveaux): TjmDesNiveaux =>
  exercice.tjmFige === null ? niveauxCourants : { global: exercice.tjmFige.global, portefeuilles: exercice.tjmFige.portefeuilles, equipes: exercice.tjmFige.equipes }

/** RG-TJM-05 : photo prise à la clôture de l'exercice et par la conversion. */
export const figerTjm = (niveaux: TjmDesNiveaux, le: Instant, raison: RaisonFige): InstantaneTjm => ({ ...niveaux, le, raison })

/** RG-TJM-06 : euros entiers. */
export const valoriser = (jours: number, tjm: TjmResolu): number => Math.round(jours * tjm.valeur)

/** TJM d'un portefeuille ou d'une équipe tels que le Paramétrage les déclare (champs `tjmInterne` et `tjmExterne`, nuls par défaut). */
type SurchargeDeclaree = { readonly tjmInterne: number | null; readonly tjmExterne: number | null }
type ParametrageTjm = {
  readonly tjm: TjmGlobal
  readonly portefeuilles: readonly (SurchargeDeclaree & { readonly code: string })[]
  readonly equipes: readonly (SurchargeDeclaree & { readonly code: string; readonly portefeuille: string | null })[]
}

const surcharge = (s: SurchargeDeclaree): SurchargeTjm => ({ interne: s.tjmInterne, externe: s.tjmExterne })
const aUneSurcharge = (s: SurchargeDeclaree): boolean => s.tjmInterne !== null || s.tjmExterne !== null

/**
 * RG-TJM-07 : projection du Paramétrage. Seules les surcharges non nulles sont gardées ; une équipe sans surcharge mais rattachée à un portefeuille l'est
 * aussi (valeurs nulles) : seule, elle hérite du portefeuille de son rattachement (Q2).
 */
export const tjmDesNiveaux = (parametrage: ParametrageTjm): TjmDesNiveaux => ({
  global: parametrage.tjm,
  portefeuilles: Object.fromEntries(parametrage.portefeuilles.filter(aUneSurcharge).map((p) => [p.code, surcharge(p)])),
  equipes: Object.fromEntries(parametrage.equipes.filter((e) => aUneSurcharge(e) || e.portefeuille !== null).map((e) => [e.code, { ...surcharge(e), portefeuille: e.portefeuille }])),
})

/** Niveaux d'un client sans lecteur de Paramétrage câblé : défauts du domaine (global 700, aucune surcharge). */
export const TJM_DES_NIVEAUX_PAR_DEFAUT: TjmDesNiveaux = { global: { interne: 700, externe: null }, portefeuilles: {}, equipes: {} }
