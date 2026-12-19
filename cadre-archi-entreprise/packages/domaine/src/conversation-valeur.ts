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
  /** Pourcentages par fonction transverse ; `pourcentage` nul : le taux de l'exercice s'applique. */
  z.strictObject({ genre: z.literal('pourcentages'), lignes: z.array(z.strictObject({ code: z.string().max(60), pourcentage: z.number().nullable() })).max(20) }),
  /** Prévu par trimestre (modulation) ; `montant` nul : le prévu d'origine revient. */
  z.strictObject({ genre: z.literal('repartition'), lignes: z.array(z.strictObject({ trimestre: Trimestre, montant: z.number().int().nullable() })).max(40), total: z.number().int() }),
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
/** Un pourcentage par fonction transverse (code ou libellé de la fonction ; « 5 % », 5 ou nul pour revenir au taux de l'exercice). */
const PourcentageSaisie = z.strictObject({ fonction: z.string().max(120), pourcentage: z.union([z.string().max(20), z.number(), z.null()]) })
/** Un trimestre et son nouveau prévu (« T2 2027 », « 1 365 k€ » ; nul pour revenir au prévu d'origine). */
const RepartitionSaisie = z.strictObject({ trimestre: z.string().max(40), montant: z.union([z.string().max(60), z.number(), z.null()]) })
/** Un lot du planning (« lot 1 : 1 trimestre »). */
const LotSaisie = z.strictObject({ titre: z.string().max(200), dureeTrimestres: z.union([z.string().max(40), z.number(), z.null()]).optional() })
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
  z.array(PourcentageSaisie).max(20),
  z.array(RepartitionSaisie).max(40),
  z.array(LotSaisie).max(50),
])
export type ValeurSaisie = z.infer<typeof ValeurSaisie>
