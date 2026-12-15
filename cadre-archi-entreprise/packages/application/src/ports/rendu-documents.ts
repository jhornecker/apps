import type { Disposition, NiveauSchema, Result } from '@cadre/domaine'
import type { FaitsPorteB } from '../dossier/faits-porte-b.ts'
import type { RecitPorteB, SlideLibreResolue } from '../dossier/sortie-deck-porte-b.ts'

/** `rendu_indisponible` : service absent, réseau, délai. `rendu_refuse` : entrée refusée ou erreur du service. */
export type ErreurRendu = { readonly code: 'rendu_indisponible' } | { readonly code: 'rendu_refuse'; readonly raison?: 'pptx_illisible' | 'diapositive_inconnue' }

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
    /** Fin calculée du calendrier (`finCalendrier`), jamais saisie. */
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
    /** Coût du budget (un seul coût) ; tout est en euros (UX-E20-F07, RG-INI-051). */
    readonly cout: { readonly build: number; readonly runAnnuel: number; readonly devise: 'EUR' } | null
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
  readonly porte: 'a' | 'b' | 'intermediaire'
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
  /** Revue intermédiaire (UX-E21-R5, § 8.7) : motif, volet budget et lots couverts, calculés par le code. Absent pour la porte A. */
  readonly revue?: DonneesRevueDossier
}

/** Volet d'une revue en codes et montants (nuls quand le budget n'est pas visible) ; la durée est en trimestres. */
export type LigneVoletDossier = { readonly montant: number | null; readonly dureeTrimestres: number | null }

export type DonneesRevueDossier = {
  readonly id: string
  readonly motif: string | null
  readonly precision: string | null
  readonly nature: string
  readonly lots: { readonly tous: boolean; readonly lots: readonly { readonly id: string; readonly titre: string }[] }
  readonly volet: {
    readonly avant: LigneVoletDossier
    readonly demande: LigneVoletDossier
    readonly apres: LigneVoletDossier
    readonly inchange: boolean
    readonly decision: string
  } | null
}

/**
 * Deck de la porte B (LLD deck-porte-b) : faits calculés par le code, récit et slides libres de l'assistant déjà vérifiés (références remplacées par leurs
 * valeurs, nombres contrôlés). `recit` nul : mode dégradé (faits seuls, aucune slide libre). Aucun objet du domaine.
 */
export type DonneesDeckPorteB = {
  readonly faits: FaitsPorteB
  readonly narrationParIa: boolean
  readonly recit: RecitPorteB | null
  readonly libres: readonly SlideLibreResolue[]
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
  /** Options calculées par le code (décaler, découper, abandonner, assumer). */
  readonly options: readonly { readonly code: string; readonly initiative: string | null }[]
}

/**
 * Faits de l'export pptx de la Roadmap (UX-E12-F03, R4) : vision simple seulement, les lignes de l'écran, **tous calculés par le code** : aucune
 * narration, aucune IA. Codes neutres, le service traduit. Aucun objet du domaine.
 */
export type DonneesRoadmap = {
  readonly photographie: { readonly date: string }
  /** « Roadmap · exercice 2027 » ; nul sans Budget : « Roadmap ». */
  readonly exercice: number | null
  readonly fenetre: { readonly trimestres: readonly string[] }
  readonly bandes: readonly {
    readonly genre: 'portefeuille' | 'priorite'
    readonly code: string | null
    /** Libellé du portefeuille (paramétrage) ; nul : le service compose (« Priorité 1 », « Sans portefeuille »). */
    readonly libelle: string | null
    readonly lignes: readonly {
      readonly initiative: string
      readonly titre: string
      readonly teinte: number
      readonly debut: string
      readonly duree: number
      readonly situation: 'retenue' | 'projetee' | 'non_retenue' | null
      readonly dependancesNonTenues: number
    }[]
  }[]
  readonly aDater: readonly { readonly initiative: string; readonly titre: string; readonly portefeuille: string | null; readonly dateSouhaitee: string | null }[]
}

/** Types de slides par objet que le service sait rendre (`POST /rendu/slide-objet`). */
export const TYPES_SLIDE_OBJET = [
  'portefeuille', 'budget', 'gap', 'application', 'regles_ecart', 'instance', 'equipe', 'scenario', 'cout_equipe',
  'enjeux', 'capacites', 'lots', 'decisions', 'gantt', 'time',
] as const
export type TypeSlideObjet = (typeof TYPES_SLIDE_OBJET)[number]

/**
 * Slide d'un objet de Cadre : faits calculés par le code, tons et libellés déjà décidés, aucune IA. `contenu` suit le contrat du service
 * (services/rendu-python/rendu/modeles_objets.py, champs en snake_case) : chaque export construit le sien par une fonction pure testée,
 * le service refuse tout champ inconnu ou hors borne.
 */
export type DonneesSlideObjet = {
  readonly type: TypeSlideObjet
  readonly contenu: Readonly<Record<string, unknown>>
  /** Date de génération affichée au pied (AAAA-MM-JJ) ; le service prend celle du jour à défaut. */
  readonly date?: string
}

/** Boîte d'une forme ou d'une image de diapositive, en EMU dans le repère de la diapositive. */
export type BoiteDiapositive = { readonly x: number; readonly y: number; readonly l: number; readonly h: number }

/** Sens d'un trait : `avant` (une pointe, `depart` vers `arrivee`), `deux` (pointes aux deux bouts), `aucun` (sans pointe, sens inconnu). */
export type SensConnecteur = 'avant' | 'deux' | 'aucun'
/** Comment une extrémité est rattachée à une forme : point d'accroche déclaré, proximité (déduit de la position) ou aucune. */
export type LiaisonConnecteur = 'accroche' | 'proximite' | 'aucune'

/**
 * Ce que le service lit dans une diapositive (UX-E22, § 2.9) : rien n'est dessiné. `depart` et `arrivee` : `id` d'une forme lue, ou nul ;
 * pour `sens: 'avant'` ils sont déjà dans le sens de la pointe. `texteVoisin` : zone de texte libre posée au milieu d'un trait sans texte.
 */
export type DiapositiveLue = {
  readonly largeur: number
  readonly hauteur: number
  readonly nombreDiapositives: number
  readonly formes: readonly (BoiteDiapositive & { readonly id: number; readonly texte: string; readonly forme: string })[]
  readonly connecteurs: readonly {
    readonly depart: number | null
    readonly arrivee: number | null
    readonly texte: string
    readonly sens: SensConnecteur
    readonly liaisonDepart: LiaisonConnecteur
    readonly liaisonArrivee: LiaisonConnecteur
    readonly texteVoisin: string
  }[]
  readonly images: readonly (BoiteDiapositive & { readonly type: string; readonly octets: Uint8Array })[]
}

/** Génération de livrables à partir de gabarits, sans IA. Le contenu rendu est un fichier pptx (ou docx pour un dossier). */
export interface RenduDocuments {
  schema(donnees: DonneesSchema): Promise<Result<Uint8Array, ErreurRendu>>
  /** Dossier d'architecture complet : pptx ou docx. */
  dossier(donnees: { readonly format: FormatDossier; readonly dossier: DonneesDossier }): Promise<Result<Uint8Array, ErreurRendu>>
  /** Dossier d'une porte (A ou B) : pptx. */
  dossierPorte(donnees: DonneesDossierPorte): Promise<Result<Uint8Array, ErreurRendu>>
  /** Deck de la porte B : pptx, 7 slides fixes et slides libres de l'assistant (plafonnées). */
  deckPorteB(donnees: DonneesDeckPorteB): Promise<Result<Uint8Array, ErreurRendu>>
  /** Note d'arbitrage d'une adhérence (une paire d'initiatives) : pptx, faits seulement. */
  noteArbitrage(donnees: DonneesNoteArbitrage): Promise<Result<Uint8Array, ErreurRendu>>
  /** Roadmap, vision simple : pptx, une diapositive paysage, faits seulement. */
  roadmap(donnees: DonneesRoadmap): Promise<Result<Uint8Array, ErreurRendu>>
  slideDecision(donnees: { readonly adr: DonneesAdr }): Promise<Result<Uint8Array, ErreurRendu>>
  packRevue(donnees: DonneesPackRevue): Promise<Result<Uint8Array, ErreurRendu>>
  /** Une slide par objet (portefeuille, budget, gap, enjeux…) : pptx, faits seulement. */
  slideObjet(donnees: DonneesSlideObjet): Promise<Result<Uint8Array, ErreurRendu>>
  /** Lit une diapositive d'un pptx (formes, connecteurs, images incrustées) sans rien dessiner ni conserver (numéro à partir de 1). */
  lireDiapositive(donnees: { readonly pptx: Uint8Array; readonly diapositive: number }): Promise<Result<DiapositiveLue, ErreurRendu>>
}
