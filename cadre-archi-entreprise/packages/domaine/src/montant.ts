import { z } from 'zod'

/** Montant en euros entiers (extension Budget et budget d'un lot) : l'unique définition, dans un fichier sans dépendance pour éviter un cycle avec `lots.ts`. */
export const MontantEuros = z.number().int().min(0).max(1_000_000_000_000)
export type MontantEuros = z.infer<typeof MontantEuros>
