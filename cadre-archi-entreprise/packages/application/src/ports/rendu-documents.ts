import type { Disposition, NiveauSchema, Result } from '@cadre/domaine'

/** `rendu_indisponible` : service absent, réseau, délai. `rendu_refuse` : entrée refusée ou erreur du service. */
export type ErreurRendu = { readonly code: 'rendu_indisponible' } | { readonly code: 'rendu_refuse' }

/** Faits d'un ADR pour une slide : textes et codes neutres (le service traduit), aucun objet du domaine. */
export type DonneesAdr = {
  readonly id: string
  readonly titre: string
  readonly statut: string
  readonly decideur: string
  readonly initiative?: string | undefined
  readonly contexte: string
  readonly options: string
  readonly decision: string
  readonly consequences: string
  readonly reglesEnEcart: readonly { readonly id: string; readonly titre: string }[]
}

export type DonneesPackRevue = {
  readonly revue: {
    readonly id: string
    readonly titre: string
    readonly instance: string
    readonly date: string
    readonly dureeMin: number
    readonly membres: readonly string[]
  }
  readonly sujets: readonly {
    readonly ordre: number
    readonly id: string
    readonly type: 'decision' | 'initiative'
    readonly titre: string
    readonly dureeMin?: number | undefined
    readonly decideur?: string | undefined
    readonly statut?: string | undefined
  }[]
  readonly adrs: readonly DonneesAdr[]
}

/** Schéma C1 ou C2 déjà disposé par le domaine : le service ne fait que dessiner (formes pptx natives). */
export type DonneesSchema = { readonly niveau: NiveauSchema; readonly titre: string; readonly disposition: Disposition }

export type FormatDossier = 'pptx' | 'docx'

/**
 * Faits d'un dossier d'architecture, rassemblés par le code, et textes de narration (écrits par l'assistant ou, sans lui,
 * mis en forme depuis les faits). Codes neutres : le service traduit. Aucun objet du domaine.
 */
export type DonneesDossier = {
  readonly initiative: {
    readonly id: string
    readonly titre: string
    readonly categorie: string
    readonly statut: string
    readonly classement: string | null
    readonly echeance: string | null
    readonly sponsor: string | null
    readonly porteur: string | null
    readonly completude: number
  }
  /** Photographie : date de génération et numéro de version (par format). */
  readonly photographie: { readonly date: string; readonly version: number }
  readonly narrationParIa: boolean
  readonly narration: { readonly synthese: string; readonly contexte: string; readonly solution: string; readonly risques: string; readonly recommandation: string }
  readonly qualification: readonly { readonly question: string; readonly reponse: string }[]
  readonly valeur: {
    readonly cout: { readonly build: number; readonly runAnnuel: number; readonly devise: string } | null
    readonly nature: readonly string[]
    readonly valeurAttendue: string | null
    readonly horizonMois: number | null
  }
  readonly enjeux: readonly { readonly id: string; readonly titre: string }[]
  readonly gaps: readonly { readonly id: string; readonly titre: string; readonly niveau: string | null; readonly priorite: string }[]
  readonly applications: readonly { readonly id: string; readonly titre: string; readonly nature: string; readonly hebergement: string; readonly time: string | null; readonly effet: string }[]
  readonly regles: readonly { readonly id: string; readonly titre: string; readonly force: string; readonly evaluation: string }[]
  readonly nonConformites: readonly { readonly id: string; readonly titre: string; readonly gravite: string; readonly statut: string }[]
  readonly adrs: readonly { readonly id: string; readonly titre: string; readonly statut: string; readonly decideur: string }[]
  readonly schemas: readonly DonneesSchema[]
}

/**
 * Faits d'un dossier de porte (L4-E10-F03), calculés par le code, et textes de narration (rédigés par l'assistant en brouillon ou, sans
 * lui, mis en forme depuis les faits). Codes neutres : le service traduit. Aucun objet du domaine.
 */
export type DonneesDossierPorte = {
  readonly porte: 'a' | 'b'
  readonly libelle: string
  readonly etat: string
  readonly issue: string | null
  readonly prevue: string | null
  readonly instance: string
  readonly initiative: { readonly id: string; readonly titre: string; readonly validation: string; readonly complexite: string | null }
  readonly photographie: { readonly date: string; readonly version: number }
  readonly narrationParIa: boolean
  readonly narration: { readonly synthese: string; readonly attendus: string; readonly risques: string; readonly recommandation: string }
  readonly score: { readonly fournis: number; readonly total: number; readonly pourcent: number }
  readonly attendus: readonly { readonly code: string; readonly statut: string; readonly note: string | null }[]
  readonly alertes: readonly { readonly code: string; readonly niveau: 'rouge' | 'orange' }[]
  readonly avis: { readonly requis: boolean; readonly decision: string | null; readonly avis: string | null } | null
}

/**
 * Faits d'une note d'arbitrage sur une adhérence (L4-E03-F03), **tous calculés par le code** : aucune narration, aucune IA. Codes
 * neutres : le service traduit. Aucun objet du domaine.
 */
export type DonneesNoteArbitrage = {
  readonly a: { readonly id: string; readonly titre: string; readonly statut: string; readonly portefeuille: string | null }
  readonly b: { readonly id: string; readonly titre: string; readonly statut: string; readonly portefeuille: string | null }
  readonly photographie: { readonly date: string; readonly version: number }
  readonly score: number
  readonly seuil: number
  readonly etat: string | null
  readonly qualification: string | null
  readonly signaux: readonly { readonly code: string; readonly poids: number; readonly elements: readonly string[] }[]
  /** Dépendances déclarées entre les deux initiatives (dans un sens ou l'autre). */
  readonly dependances: readonly { readonly source: string; readonly cible: string; readonly nature: string; readonly criticite: string; readonly etat: string }[]
  /** Décision d'arbitrage ouverte par un conflit qualifié. */
  readonly decision: { readonly id: string; readonly statut: string } | null
  /** Options calculées par le code (décaler, découper, abandonner, déroger). */
  readonly options: readonly { readonly code: string; readonly initiative: string | null }[]
}

/** Un insight calculé par le code : code neutre, ton, paramètres (le service compose la phrase). */
export type InsightRendu = { readonly code: string; readonly ton: string; readonly params: Readonly<Record<string, string | number | readonly string[]>> }
export type InsightsRendu = { readonly bandeau: readonly InsightRendu[]; readonly lecture: readonly InsightRendu[] }

/**
 * Faits de l'export pptx de la roadmap (L4-E09-F04), **tous calculés par le code** (ce sont ceux de l'écran) : aucune narration, aucune IA. Codes
 * neutres : le service traduit. Aucun objet du domaine. Une diapositive paysage par vue demandée ; l'état de la roadmap figure sur chacune.
 */
export type DonneesRoadmap = {
  readonly photographie: { readonly date: string }
  readonly etat: 'officielle' | 'simulee' | 'non_arbitree'
  readonly composition: readonly { readonly code: string; readonly libelle: string; readonly source: 'scenario' | 'souhaite' | 'initiatives'; readonly scenario: string | null; readonly statut: string | null }[]
  readonly fenetre: { readonly annee: number; readonly trimestres: readonly string[] }
  readonly filtres: { readonly origine: string | null; readonly maturite: string | null }
  /** Codes d'origine dans l'ordre du paramétrage (la légende) ; le rang de chaque barre porte sa teinte. */
  readonly origines: readonly string[]
  readonly vues: readonly ('simplifiee' | 'dependances' | 'capacitaire')[]
  readonly bandes: readonly {
    readonly code: string
    readonly libelle: string
    readonly source: 'scenario' | 'souhaite' | 'initiatives'
    readonly scenario: string | null
    readonly statut: string | null
    readonly lignes: number
    readonly lignesMetro: number
    readonly barres: readonly {
      readonly initiative: string
      readonly titre: string
      readonly origine: string | null
      readonly rangOrigine: number
      readonly maturite: string
      readonly debut: string
      readonly duree: number
      readonly ligne: number
      readonly ligneMetro: number
      readonly pointille: boolean
      readonly nonTenu: 'rouge' | 'orange' | null
      readonly adherences: number
      readonly enRelation: boolean
      readonly losanges: readonly { readonly porte: 'a' | 'b'; readonly etat: 'franchie' | 'prevue'; readonly mois: number | null }[]
    }[]
  }[]
  readonly correspondances: readonly {
    readonly fournit: string
    readonly fournitTitre: string
    readonly fournitPortefeuille: string
    readonly attend: string
    readonly attendTitre: string
    readonly attendPortefeuille: string
    readonly nature: string
    readonly criticite: string
    readonly etat: string
    readonly ecartMois: number | null
    readonly margeMois: number | null
    readonly dateTenable: string | null
    readonly finFournit: string | null
    readonly debutAttend: string | null
  }[]
  readonly flux: readonly { readonly fournit: string; readonly attend: string; readonly n: number; readonly nonTenues: number; readonly tenues: number }[]
  readonly insights: { readonly simplifiee: InsightsRendu; readonly dependances: InsightsRendu }
  /** Vue capacitaire (extension Capacité) : présente **seulement** si la vue `capacitaire` est demandée, ce qui exige l'extension active (aucune trace sinon). */
  readonly capacite?: DonneesCapaciteRoadmap | undefined
}

/** Faits de la diapositive capacitaire de la roadmap : ceux de `lireCapacitaireRoadmap`, déjà calculés (le service ne calcule rien). */
export type DonneesCapaciteRoadmap = {
  readonly parametres: { readonly devNominal: number; readonly devMax: number; readonly engagementMinMois: number }
  readonly resume: { readonly squads: number; readonly squadsAn: number; readonly coutTotal: number }
  readonly bandes: readonly {
    readonly code: string
    readonly libelle: string
    readonly source: 'scenario' | 'souhaite' | 'initiatives'
    readonly scenario: string | null
    readonly statut: string | null
    readonly enveloppe: number | null
    readonly verdict: 'nominal' | 'etendu' | 'ne_rentre_pas'
    readonly trimestres: readonly { readonly trimestre: string; readonly besoin: number; readonly nominal: number; readonly etendue: number; readonly excedent: number }[]
    readonly squads: readonly { readonly code: string; readonly debut: string; readonly fin: string; readonly finEffective: string; readonly etat: 'engagee' | 'proposee' }[]
    readonly nouvelles: readonly { readonly debut: string; readonly nombre: number }[]
    readonly insights: readonly InsightRendu[]
  }[]
  readonly transverse: {
    readonly equipes: readonly { readonly code: string; readonly libelle: string; readonly trimestres: readonly { readonly trimestre: string; readonly occupation: number | null; readonly niveau: 'vert' | 'orange' | 'rouge' }[] }[]
    readonly insights: readonly { readonly equipe: string; readonly trimestre: string; readonly pourcentage: number; readonly niveau: 'orange' | 'rouge'; readonly demarrent: number }[]
  }
}

/** Génération de livrables à partir de gabarits, sans IA. Le contenu rendu est un fichier pptx (ou docx pour un dossier). */
export interface RenduDocuments {
  schema(donnees: DonneesSchema): Promise<Result<Uint8Array, ErreurRendu>>
  /** Dossier d'architecture complet : pptx ou docx. */
  dossier(donnees: { readonly format: FormatDossier; readonly dossier: DonneesDossier }): Promise<Result<Uint8Array, ErreurRendu>>
  /** Dossier d'une porte (A ou B) : pptx. */
  dossierPorte(donnees: DonneesDossierPorte): Promise<Result<Uint8Array, ErreurRendu>>
  /** Note d'arbitrage d'une adhérence (une paire d'initiatives) : pptx, faits seulement. */
  noteArbitrage(donnees: DonneesNoteArbitrage): Promise<Result<Uint8Array, ErreurRendu>>
  /** Roadmap (vues simplifiée et dépendances) : pptx, une diapositive paysage par vue, faits seulement. */
  roadmap(donnees: DonneesRoadmap): Promise<Result<Uint8Array, ErreurRendu>>
  slideDecision(donnees: { readonly adr: DonneesAdr }): Promise<Result<Uint8Array, ErreurRendu>>
  packRevue(donnees: DonneesPackRevue): Promise<Result<Uint8Array, ErreurRendu>>
}
