// Types de réponse du domaine « import » (revue des objets importés, lots d'écriture du MCP) : déplacés de `utils/import.ts` et de la page (LLD clients d'API § 2.2). Aucune règle ici.

/**
 * Import et revue : vues sur un lot de la zone de préparation. Le serveur calcule erreurs, doublons et signaux ; le front les
 * classe et les compte (filtres, regroupements), sans règle métier. Tout texte venu d'un document reste une donnée : affiché
 * échappé, jamais interprété.
 */
export type NatureSignal = 'doublon' | 'contradiction' | 'lien_suppose'
export type SignalApi = { nature: NatureSignal; avec: string[]; detail: string }
export type ErreurLigneApi = { colonne: string; code: string }
export type DoublonApi = { nature: string; avec: string }
export type ObjetImporteApi = {
  cle: string
  type: string
  feuille: string
  ligne: number
  id: string
  statut: string
  brut: Record<string, string>
  erreurs: ErreurLigneApi[]
  doublons: DoublonApi[]
  integreAvec: string | null
  origine: 'gabarit' | 'assistant'
  source: { document: string; repere: string; extrait: string } | null
  signaux: SignalApi[]
  /** Colonnes lues mais ignorées (UX-E11 : extension Budget inactive). */
  avertissements: { colonne: string; code: 'extension_inactive' }[]
  adr: string | null
}
export type DocumentVerseApi = { nom: string; format: string; caracteres: number }
export type LotApi = { id: string; fichier: string; auteur: string; deposeLe: string; objets: ObjetImporteApi[]; documents: DocumentVerseApi[]; modele: string | null; versionPrompt: string | null }
export type ResumeLotApi = {
  id: string; fichier: string; deposeLe: string; total: number; aRevoir: number; valides: number; rejetes: number; fusionnes: number; arbitres: number
}

// --- Lots d'écriture du MCP (UX-E14) ---
export type LigneLotEcritureApi = {
  rang: number; valeurs: { champ: string; avant: string | null; apres: string | null }[]; effet: 'creation' | 'modification'; type: string | null; cible: string | null; champs: string[]
  statut: 'ok' | 'refuse'; code: string | null; detail: string | null
}
export type ResultatLotEcritureApi = { rang: number; statut: 'applique' | 'refuse' | 'conflit' | 'erreur'; id: string | null; code: string | null }
export type LotEcritureApi = {
  id: string; modifieLe: string; operations: unknown[]; canal: 'mcp' | 'chat'; statut: string; creeLe: string; simulation: LigneLotEcritureApi[]; resultats: ResultatLotEcritureApi[]
}
/** Résultat de l'extraction assistée d'une qualification (`qualifierDepuisEdb`). */
export type ResultatQualificationEdbApi = { degrade: boolean; appliquees: { question: string; source: string; extrait: string }[]; ignorees: string[]; contradictions: { question: string; detail: string }[] }
