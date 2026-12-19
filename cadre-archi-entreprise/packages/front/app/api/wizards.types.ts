/** Types des lectures et commandes des wizards du porteur (UX-E40) : le front affiche ce que le serveur calcule. */
export type EtapeCreationApi = 'quoi' | 'que_fait_on' | 'pourquoi' | 'combien' | 'recapitulatif'

export type ApercuCreationApi = {
  etapes: readonly { code: EtapeCreationApi; complete: boolean; manque: readonly string[] }[]
  qualification: { repondues: number; total: number; manquantes: readonly { question: string; origine: string }[] }
  voisines: readonly { id: string; titre: string; statut: string; proximite: 'tres' | 'peu' }[]
  applications: readonly { id: string; titre: string }[]
  placement: { niveau: number | null; cout: number | null; quadrant: 'quick_wins' | 'projets_majeurs' | 'petits_gains' | 'a_questionner' | null; points: readonly { cout: number; valeur: number }[] }
  trimestresProposes: readonly string[]
  dureeMax: number
  directions: readonly { code: string; libelle: string }[]
  titreReprise: { id: string; titre: string } | null
  etapeReprise: EtapeCreationApi | null
}

export type EntreeApercuCreationApi = {
  titre?: string; description?: string; portefeuille?: string | null; sponsor?: string | null; nature?: string | null
  applications?: readonly string[]; enjeux?: readonly string[]; taille?: number | null
  notes?: Partial<Record<'valeurMetier' | 'urgence' | 'reductionRisque' | 'effetLevier', number>>
  reponses?: Readonly<Record<string, string>>; demarrage?: string | null; duree?: number | null; reprise?: string
}

export type DirectionsApi = { directions: readonly { code: string; libelle: string; active: boolean }[]; erreur?: string | null }

export type ProchaineEtapeApi = {
  genre: 'completer_opportunite' | 'preparer' | 'reprendre' | 'inscrire' | 'aucune'
  porte: 'a' | 'b' | null; etape: string | null
  comite: { seance: string; date: string } | null
  jauge: { fournis: number; total: number } | null
  manque?: readonly string[]
  lien: string
}

/** Préparation d'une porte : la forme complète est décrite dans le LLD (§ 4.1) ; les sections sont lues par les étapes qui les affichent. */
export type PreparationPorteApi = Record<string, unknown> & { porte: 'a' | 'b'; revue: string | null; porteANonPassee: boolean; empreinte?: string }
