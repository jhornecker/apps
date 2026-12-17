// Demandes budgétaires du comité d'investissement (UX-E39) : montants en euros entiers, formatés en k€ par l'écran ; tout est calculé par le serveur.
export type IssueDemandeApi = 'accordee' | 'accordee_partiellement' | 'refusee' | 'reportee'
export type NatureDemandeApi = 'capex' | 'opex' | 'capex_opex'
export type LigneDemandeApi = {
  decision: string; initiative: string; titre: string; portefeuille: string | null; motif: 'exercice' | 'rallonge'; sens: 'hausse' | 'baisse'; nature: NatureDemandeApi
  montant: number; capex: number; opex: number; exercice: string | null; statut: string; issue: IssueDemandeApi | null
  accorde: { montant: number; capex: number; opex: number } | null; justification: string; demandeLe: string; demandePar: string; ordre: number | null
}
export type PorteInscriteApi = { decision: string; titre: string; statut: string; issue: string | null }
export type EnveloppeRestanteApi = {
  portefeuille: string; exercice: string; etat: 'dedans' | 'depasse'; total: number
  capex: { etat: 'dedans' | 'depasse'; montant: number } | null; opex: { etat: 'dedans' | 'depasse'; montant: number } | null
}
export type DemandesSeanceApi = {
  seance: string; lignes: LigneDemandeApi[]; total: { nombre: number; montant: number; capex: number; opex: number }
  enveloppes: EnveloppeRestanteApi[]; portes: PorteInscriteApi[]
  gestes: { inscrire: boolean; retirer: boolean; rendre: boolean; reporter: boolean }
}
export type DemandesAInscrireApi = { seance: string; demandes: (LigneDemandeApi & { soumiseLe: string })[]; portes: PorteInscriteApi[] }
export type DemandesInitiativeApi = { initiative: string; demandes: LigneDemandeApi[]; gestes: { demander: { permis: boolean; raison: string | null } } }
export type ApercuDemandeApi = {
  initiative: string; exercice: string | null; budget: { total: number; capex: number; opex: number; alloue: boolean }; demandesEnCours: string[]; refus: string | null
}
export type EntreeDemanderBudgetApi = { id: string; empreinte?: string; exercice?: string; sens: 'hausse' | 'baisse'; capex: number; opex: number; justification: string; decideur?: string | null }
