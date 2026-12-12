import { z } from 'zod'
import { DateIso, Trimestre } from './temps.ts'
import { NatureMontant, NatureRun, SourceMontant, DebutRun } from './budget.ts'

// --- Propositions de modification (UX-E13-L1, F02) -------------------------------------------------------------

/** Valeur montrée sur la carte : typée, le front la met en forme (Intl, i18n). Jamais un libellé écrit par le serveur. */
export const ValeurAffichee = z.discriminatedUnion('genre', [
  z.strictObject({ genre: z.literal('vide') }),
  z.strictObject({ genre: z.literal('texte'), texte: z.string().max(500) }),
  z.strictObject({ genre: z.literal('texte_long'), extrait: z.string().max(300), longueur: z.number().int().min(0) }),
  z.strictObject({ genre: z.literal('code'), code: z.string().max(60) }), // libellé : (type, champ, code) côté front
  z.strictObject({ genre: z.literal('codes'), codes: z.array(z.string().max(60)).max(30) }),
  z.strictObject({ genre: z.literal('nombre'), nombre: z.number() }),
  z.strictObject({ genre: z.literal('montant'), euros: z.number().int() }),
  z.strictObject({ genre: z.literal('trimestre'), trimestre: Trimestre }),
  z.strictObject({ genre: z.literal('date'), date: DateIso }),
  z.strictObject({ genre: z.literal('liste'), elements: z.array(z.string().max(200)).max(50) }),
  z.strictObject({
    genre: z.literal('sous_enveloppes'),
    lignes: z.array(z.strictObject({ montant: z.number().int(), nature: NatureMontant, source: SourceMontant, libelle: z.string().max(120).nullable() })).max(20),
    total: z.number().int(),
  }),
  z.strictObject({ genre: z.literal('run'), annuel: z.number().int(), nature: NatureRun, debut: DebutRun }),
  z.strictObject({ genre: z.literal('reference'), id: z.string().max(40), titre: z.string().max(500).nullable() }),
])
export type ValeurAffichee = z.infer<typeof ValeurAffichee>

/** Alerte (RG-MOD-08) ou information de la carte : code neutre et paramètres ; le texte est dans `locales/fr`. */
export const SignalSaisie = z.strictObject({ code: z.string().regex(/^[a-z][a-z0-9_]{1,59}$/), parametres: z.record(z.string().max(30), z.union([z.string().max(200), z.number()])) })
export type SignalSaisie = z.infer<typeof SignalSaisie>

// --- Valeur dite et source d'une saisie (UX-E13-L3, F06, F07) ---------------------------------------------------

const SousEnveloppeSaisie = z.strictObject({
  montant: z.union([z.string().max(60), z.number()]),
  nature: z.string().max(40).optional(),
  source: z.string().max(40).optional(),
  libelle: z.string().max(120).nullable().optional(),
})
const RunSaisie = z.strictObject({ annuel: z.union([z.string().max(60), z.number()]), nature: z.string().max(40).optional(), debut: z.string().max(40).optional() })

/**
 * Valeur dite par l'utilisateur ou lue dans une source : texte, nombre, booléen, nul, liste de textes, sous-enveloppes ou run (codes et montants en
 * texte ou nombre ; le code normalise). Descendue de l'application : la lecture d'une source la range dans la conversation.
 */
export const ValeurSaisie = z.union([
  z.string().max(20_000), z.number(), z.boolean(), z.null(),
  z.array(z.string().max(2000)).max(30),
  z.array(SousEnveloppeSaisie).max(20),
  RunSaisie,
])
export type ValeurSaisie = z.infer<typeof ValeurSaisie>
