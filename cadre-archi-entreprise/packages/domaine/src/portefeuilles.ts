import { z } from 'zod'

import { CodeParametre } from './codes.ts'
import { ParametrageValidation } from './parametrage-validation.ts'
import { ParametrageAdherences } from './adherences.ts'
import { PLAFOND_P1_PAR_DEFAUT } from './priorisation.ts'
import { champsCapacitePortefeuille, EquipeTransverse, ParametresCaf } from './capacite.ts'
import { Equipe } from './equipes.ts'
import { Tjm, TjmGlobal } from './tjm.ts'

export { CodeParametre } from './codes.ts'

export const ORIGINES_PAR_DEFAUT = ['metier', 'architecture', 'technique', 'modernisation', 'reglementaire'] as const

const texteCourt = z.string().trim().min(1).max(120)

export const Portefeuille = z.object({
  code: CodeParametre,
  libelle: texteCourt,
  proprietaire: texteCourt.nullable().default(null),
  /** Instance qui arbitre : un ID d'instance (`INS-NN`), résolu en lien à la lecture (`lirePortefeuilles`) ; tout autre texte est affiché tel quel. */
  instance: z.string().trim().min(1).max(40).nullable().default(null),
  plafondP1: z.number().int().min(0).nullable().default(null),
  /** TJM propres du portefeuille (UX-E34) : nul = hérite du global. */
  tjmInterne: Tjm.nullable().default(null),
  tjmExterne: Tjm.nullable().default(null),
  /** Extension Capacité (L5-E01) : enveloppe de squads, gabarits, % d'accompagnement par défaut. Jamais rendus tant qu'elle est inactive. */
  ...champsCapacitePortefeuille,
})
export type Portefeuille = z.infer<typeof Portefeuille>

/**
 * Paramétrage de `parametrage/portefeuilles.yaml`. Les clés de l'extension Capacité (`parametres_caf`, `equipes_transverses`, et par
 * portefeuille `enveloppe_squads`, `gabarits`, `accompagnement_pct`) sont lues (L5-E01) mais **jamais exposées** tant que l'extension
 * est inactive (`lirePortefeuilles`).
 */
export const ParametragePortefeuilles = z
  .object({
    origines: z.array(CodeParametre).max(30).default([...ORIGINES_PAR_DEFAUT]),
    unitePlanification: z.enum(['trimestre']).default('trimestre'),
    horizonMois: z.number().int().min(1).max(120).default(24),
    /** Plafond de P1 de tout portefeuille qui n'a pas le sien (L4-E05, défaut 10). */
    plafondP1: z.number().int().min(0).default(PLAFOND_P1_PAR_DEFAUT),
    /** TJM moyens du client (UX-E34) : interne requis (700 par défaut), externe nul = non renseigné. */
    tjm: TjmGlobal.prefault({}),
    portefeuilles: z.array(Portefeuille).max(100).default([]),
    /** Cycle de validation (L4-E10) : complexités et portes A et B (noms, attendus, issues, instance, prérequis). */
    complexites: ParametrageValidation.shape.complexites,
    portes: ParametrageValidation.shape.portes,
    /** Revue intermédiaire (UX-E21) : libellé, attendus, issues, instance. Absente d'un fichier client : valeurs par défaut. */
    revues: ParametrageValidation.shape.revues,
    /** Adhérences (L4-E03) : seuil de proposition, poids des signaux, poids de `meme_application` sans recouvrement. */
    adherences: ParametrageAdherences.prefault({}),
    /** Extension Capacité : paramètres de dimensionnement globaux et équipes transverses. */
    parametresCaf: ParametresCaf.prefault({}),
    equipesTransverses: z.array(EquipeTransverse).max(30).default([]),
    /** Référentiel des équipes (maquette Équipes) : déclaré à côté des portefeuilles ; sans portefeuille = équipe transverse. */
    equipes: z.array(Equipe).max(300).default([]),
  })
  .superRefine((p, ctx) => {
    if (new Set(p.origines).size !== p.origines.length) ctx.addIssue({ code: 'custom', path: ['origines'], message: 'code_en_double' })
    const codes = p.portefeuilles.map((x) => x.code)
    if (new Set(codes).size !== codes.length) ctx.addIssue({ code: 'custom', path: ['portefeuilles'], message: 'code_en_double' })
    const codesEquipes = p.equipes.map((x) => x.code)
    if (new Set(codesEquipes).size !== codesEquipes.length) ctx.addIssue({ code: 'custom', path: ['equipes'], message: 'code_en_double' })
  })
export type ParametragePortefeuilles = z.infer<typeof ParametragePortefeuilles>

/** Paramétrage de repli (aucun fichier) : les origines illustratives, aucun portefeuille. */
export const PARAMETRAGE_PORTEFEUILLES_PAR_DEFAUT: ParametragePortefeuilles = ParametragePortefeuilles.parse({})

export const ALERTES_RATTACHEMENT = ['portefeuille_manquant', 'portefeuille_inconnu', 'origine_manquante', 'origine_inconnue'] as const
export type AlerteRattachement = (typeof ALERTES_RATTACHEMENT)[number]

/**
 * RG-PF-01 : une initiative appartient à exactement un portefeuille et porte exactement une origine. L'écart est une alerte
 * (jamais un refus d'écriture) : code absent (« à rattacher ») ou absent du paramétrage (« inconnu »).
 */
export const alertesRattachement = (
  initiative: { readonly portefeuille: string | null; readonly origine: string | null },
  parametrage: ParametragePortefeuilles,
): readonly AlerteRattachement[] => {
  const alertes: AlerteRattachement[] = []
  if (initiative.portefeuille === null) alertes.push('portefeuille_manquant')
  else if (!parametrage.portefeuilles.some((p) => p.code === initiative.portefeuille)) alertes.push('portefeuille_inconnu')
  if (initiative.origine === null) alertes.push('origine_manquante')
  else if (!parametrage.origines.includes(initiative.origine)) alertes.push('origine_inconnue')
  return alertes
}

/**
 * Lecture tolérante de l'ancien champ `roadmaps` du MVP (liste de codes ou texte) : la première valeur valide donne l'origine.
 * `null` si rien d'exploitable.
 */
export const origineDepuisRoadmaps = (roadmaps: unknown): string | null => {
  const candidats = Array.isArray(roadmaps) ? roadmaps : [roadmaps]
  for (const c of candidats) {
    if (typeof c !== 'string') continue
    const normalise = c.trim().toLowerCase()
    const r = CodeParametre.safeParse(normalise)
    if (r.success) return r.data
  }
  return null
}
