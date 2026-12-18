import { z } from 'zod'

// Sorties des lectures des demandes budgétaires (UX-E39) : montants en euros entiers, le front formate en k€.

const Montants = z.object({ montant: z.number(), capex: z.number(), opex: z.number() })
const Accord = Montants.nullable()
const Etat = z.enum(['dedans', 'depasse'])

export const LigneDemande = z.object({
  decision: z.string(), initiative: z.string(), titre: z.string(), portefeuille: z.string().nullable(), motif: z.enum(['exercice', 'rallonge']), sens: z.enum(['hausse', 'baisse']),
  nature: z.enum(['capex', 'opex', 'capex_opex']), montant: z.number(), capex: z.number(), opex: z.number(), exercice: z.string().nullable(), statut: z.string(),
  issue: z.enum(['accordee', 'accordee_partiellement', 'refusee', 'reportee']).nullable(), accorde: Accord, justification: z.string(), demandeLe: z.string(), demandePar: z.string(), ordre: z.number().nullable(),
})

const Porte = z.object({ decision: z.string(), titre: z.string(), statut: z.string(), issue: z.string().nullable() })
const Enveloppe = z.object({
  portefeuille: z.string(), exercice: z.string(), etat: Etat, total: z.number(),
  capex: z.object({ etat: Etat, montant: z.number() }).nullable(), opex: z.object({ etat: Etat, montant: z.number() }).nullable(),
})

export const SortieDemandesSeance = z.object({
  seance: z.string(), lignes: z.array(LigneDemande),
  total: z.object({ nombre: z.number(), montant: z.number(), capex: z.number(), opex: z.number() }),
  enveloppes: z.array(Enveloppe), portes: z.array(Porte),
  gestes: z.object({ inscrire: z.boolean(), retirer: z.boolean(), rendre: z.boolean(), reporter: z.boolean() }),
})
export const SortieDemandesAInscrire = z.object({ seance: z.string(), demandes: z.array(LigneDemande.extend({ soumiseLe: z.string() })), portes: z.array(Porte) })
export const SortieDemandesInitiative = z.object({
  initiative: z.string(), demandes: z.array(LigneDemande), gestes: z.object({ demander: z.object({ permis: z.boolean(), raison: z.string().nullable() }) }),
})
export const SortieApercuDemande = z.object({
  initiative: z.string(), exercice: z.string().nullable(), budget: z.object({ total: z.number(), capex: z.number(), opex: z.number(), alloue: z.boolean() }),
  demandesEnCours: z.array(z.string()), refus: z.string().nullable(),
})
