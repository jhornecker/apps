import { z } from 'zod'

/** Sous-enveloppe telle que l'utilisateur l'a dite (textes ou nombres : le code normalise les codes et les montants). */
const SousEnveloppeSaisie = z.strictObject({
  montant: z.union([z.string().max(60), z.number()]),
  nature: z.string().max(40).optional(),
  source: z.string().max(40).optional(),
  libelle: z.string().max(120).nullable().optional(),
})
const RunSaisie = z.strictObject({ annuel: z.union([z.string().max(60), z.number()]), nature: z.string().max(40).optional(), debut: z.string().max(40).optional() })

/** Valeur dite par l'utilisateur : texte, nombre, booléen, nul, liste de textes, sous-enveloppes ou run (codes et montants en texte ou nombre). */
export const ValeurSaisie = z.union([
  z.string().max(20_000), z.number(), z.boolean(), z.null(),
  z.array(z.string().max(2000)).max(30),
  z.array(SousEnveloppeSaisie).max(20),
  RunSaisie,
])
export type ValeurSaisie = z.infer<typeof ValeurSaisie>
