import { z } from 'zod'
import { DebutRun, NatureMontant, NatureRun, SourceMontant } from './budget.ts'
import { Trimestre } from './temps.ts'

// Descendue de `conversation.ts` (UX-E13-L4) : `masse.ts` (la consigne d'une masse) et `conversation.ts` (la proposition) la partagent sans cycle d'import.

export const LigneSousEnveloppe = z.strictObject({ montant: z.number().int(), nature: NatureMontant, source: SourceMontant, libelle: z.string().max(120).nullable() })

/**
 * Valeur **normalisée par le code** (codes, euros entiers, trimestres) : texte (20 000 caractères au plus), nombre, booléen, nul, liste de
 * textes, sous-enveloppes, run, ou sous-enveloppes avec leur mode (`ajouter` : lignes actuelles + nouvelles ; `remplacer`).
 */
export const ValeurNormalisee = z.union([
  z.string().max(20_000), z.number(), z.boolean(), z.null(),
  z.array(z.string().max(2000)).max(30),
  z.array(LigneSousEnveloppe).max(20),
  z.strictObject({ annuel: z.number().int(), nature: NatureRun, debut: DebutRun }),
  z.strictObject({ mode: z.enum(['ajouter', 'remplacer']), lignes: z.array(LigneSousEnveloppe).max(20) }),
  /** Pourcentages transverses de l'initiative (codes de fonction) ; nul : le taux de l'exercice. */
  z.array(z.strictObject({ code: z.string().max(60), pourcentage: z.number().min(0).max(100).nullable() })).max(20),
  /** Prévu par trimestre (modulation), en euros entiers ; nul : le prévu d'origine. */
  z.array(z.strictObject({ trimestre: Trimestre, montant: z.number().int().min(0).nullable() })).max(40),
  /** Lots du planning d'une initiative (création par l'assistant) : titre et durée en trimestres. */
  z.array(z.strictObject({ titre: z.string().trim().min(1).max(200), dureeTrimestres: z.number().int().min(1).max(40).nullable() })).min(1).max(50),
])
export type ValeurNormalisee = z.infer<typeof ValeurNormalisee>


