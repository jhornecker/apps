/**
 * SIMULÉ (maquette) : les demandes budgétaires n'existent pas encore côté serveur. Ces données fictives alimentent le format « comité d'investissement » ;
 * le serveur (UX-E39, à concevoir) servira la liste des demandes soumises et leur inscription à une séance.
 */
export type DemandeBudgetaireSimulee = { id: string; initiative: string; nature: 'capex' | 'opex' | 'rallonge'; montantK: number; exercice: string }

export const DEMANDES_SOUMISES: readonly DemandeBudgetaireSimulee[] = [
  { id: 'DB-014', initiative: 'INI-004', nature: 'capex', montantK: 420, exercice: '2027' },
  { id: 'DB-015', initiative: 'INI-004', nature: 'opex', montantK: 80, exercice: '2027' },
  { id: 'DB-019', initiative: 'INI-006', nature: 'capex', montantK: 250, exercice: '2027' },
  { id: 'DB-021', initiative: 'INI-001', nature: 'capex', montantK: 310, exercice: '2027' },
  { id: 'DB-022', initiative: 'INI-001', nature: 'opex', montantK: 60, exercice: '2027' },
  { id: 'DB-023', initiative: 'INI-006', nature: 'rallonge', montantK: 45, exercice: '2027' },
]
/** Demandes déjà inscrites à la séance au premier affichage. */
export const DEMANDES_INSCRITES_DEPART: readonly string[] = ['DB-014', 'DB-015', 'DB-019']
