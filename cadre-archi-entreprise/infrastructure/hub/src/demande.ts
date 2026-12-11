import { schemaDemande, type Demande } from './spawner.ts'

/** Valide une demande avec LE schéma du spawner avant dépôt : un tag de version invalide ne part jamais. */
export const schemaDemandeValide = (brut: unknown): Demande => schemaDemande.parse(brut)
