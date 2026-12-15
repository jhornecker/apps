// Types de réponse des onglets d'adéquation de la fiche application (UX-E19) : recopiés du contrat serveur (`application/src/requetes/adequation.ts`). Aucune règle ici.
import type { Geste } from '~/api/communs.types'
import type { AxeApercu, Criticite, NotationApplication, SignalEcran, TechnologieUtilisee, TimeLigne } from '~/api/notation.types'
import type { DerniereVersionApi, DispositionApi, FluxNommeApi, SourceApi } from '~/utils/schemas'
import type { GrapheApi, TraitLienApi } from '~/api/graphe.types'
import type { NomsApi } from '~/utils/personnes'

export type NiveauConformiteApi = 'conforme' | 'moyennement_conforme' | 'non_conforme' | 'non_applicable'
export const NIVEAUX_CONFORMITE: readonly NiveauConformiteApi[] = ['conforme', 'moyennement_conforme', 'non_conforme', 'non_applicable']
export type AvisGeneralApi = { texte: string; par: string; le: string; origine: 'personne' | 'assistant' }
export type RevueOngletApi = { statut: 'a_noter' | 'a_jour' | 'a_revoir'; aRevoir: boolean; revueLe: string | null; prochaineRevue: string | null; motifs: SignalEcran[]; sansChangement: { par: string; le: string } | null }
export type ApplicationAdequationApi = { id: string; titre: string; criticite: Criticite }

export type AxeSyntheseApi = {
  note: number | null
  mode: 'proposee' | 'forcee' | 'manuelle' | null
  proposee: number | null
  motif: string | null
  avis: AvisGeneralApi | null
  revue: RevueOngletApi
}
export type SyntheseAdequationApi = {
  application: ApplicationAdequationApi
  poids: { criticite: Criticite; utilisateurs: number | null; prioriteRefonte: string | null; signaux: SignalEcran[] }
  time: TimeLigne
  fonctionnelle: AxeSyntheseApi
  technique: AxeSyntheseApi
  gestes: { noterFonctionnelle: Geste; noterTechnique: Geste; marquerRevue: Geste }
  /** Noms des auteurs cités, par identifiant (annuaire) : `nomAffiche` replie sur l'identifiant. */
  noms?: NomsApi
}

export type AdequationFonctionnelleApi = {
  application: ApplicationAdequationApi
  utilisateurs: number | null
  criteres: NotationApplication['criteres']
  apercu: AxeApercu
  choix: string | null
  avis: AvisGeneralApi | null
  /** Avis proposé par l'assistant, non écrit (UX-E32) ; `null` : rien à proposer. */
  avisPropose: string | null
  revue: RevueOngletApi
  gestes: { noter: Geste; marquerRevue: Geste }
  /** Noms des auteurs cités, par identifiant (annuaire) : `nomAffiche` replie sur l'identifiant. */
  noms?: NomsApi
}

export type VerdictApplicationApi = {
  regle: string
  niveau: NiveauConformiteApi
  raison: string | null
  explication: string | null
  appui: string | null
  nc: string | null
  provenance: 'saisi' | 'assistant' | 'importe'
  par: string
  le: string
}
export type RegleConformiteApi = { id: string; titre: string; niveau: string; verification: string; critere: string; retiree: boolean; verdict: VerdictApplicationApi | null }
export type FamilleConformiteApi = {
  famille: string
  regles: RegleConformiteApi[]
  notees: number
  /** Règles actives de la famille, comptées par le serveur. */
  actives: number
  calcule: NiveauConformiteApi | null
  effectif: NiveauConformiteApi | null
  etat: 'calcule' | 'saisi' | 'force' | 'vide'
  saisie: { niveau: NiveauConformiteApi; motif: string | null; par: string; le: string } | null
}
export type ConformiteApi = {
  note: number | null
  etat: 'calculee' | 'forcee' | 'saisie' | null
  calculee: number | null
  globale: { note: number; motif: string | null; par: string; le: string } | null
  familles: FamilleConformiteApi[]
  /** Barème du serveur : note globale d'un niveau choisi au panneau. */
  bareme: Record<Exclude<NiveauConformiteApi, 'non_applicable'>, number>
  /** Niveau d'une note globale de 1 à 5 (index = note − 1). */
  niveauxDesNotes: NiveauConformiteApi[]
  comptes: { conforme: number; moyennement: number; nonConforme: number; nonApplicable: number; nonNotees: number }
}
export type GrapheAdequationApi = {
  graphe: GrapheApi & { valideLe: string | null; validePar: string | null }
  valide: boolean
  contradictionsOuvertes: string[]
  echangesEnQuestion: string[]
  /** Schémas calculés du graphe (référentiel). */
  schemas: { c1: DispositionApi | null; c2: DispositionApi | null }
  /** Schémas enregistrés sur l'application (UX-E22-F08), nuls tant que rien n'est enregistré. */
  propres: { c1: SchemaPropreApi | null; c2: SchemaPropreApi | null }
  traits: { c1: TraitLienApi[] | null; c2: TraitLienApi[] | null }
}
/** Schéma enregistré d'une application : source, disposition aux positions enregistrées, révision, dernière version et flux du référentiel absents (calculés par le serveur). */
export type SchemaPropreApi = { source: SourceApi; disposition: DispositionApi; revision: number; derniereVersion: DerniereVersionApi; fluxAbsents: FluxNommeApi[] }
export type VerdictProposeLuApi = {
  regle: string
  /** Niveau que prendrait le verdict retenu ; `null` : « à confirmer », la règle reste non notée. */
  niveau: NiveauConformiteApi | null
  gravite: string | null
  question: string | null
  explication: string | null
  preuve: { source: string; repere: string | null; extrait: string | null } | null
}
export type PropositionsVerdictsLuesApi = { demandeeLe: string; enAttente: number; propositions: VerdictProposeLuApi[] }
export type AdequationTechniqueApi = {
  application: ApplicationAdequationApi
  criteres: NotationApplication['criteres']
  apercu: AxeApercu
  choix: string | null
  finDeSupport: { niveau: string; le: string | null; ref: string | null; objet: string | null } | null
  technologies: TechnologieUtilisee[]
  conformite: ConformiteApi
  graphe: GrapheAdequationApi
  propositionsVerdicts: PropositionsVerdictsLuesApi | null
  avis: AvisGeneralApi | null
  avisPropose: string | null
  revue: RevueOngletApi
  gestes: { noter: Geste; marquerRevue: Geste; graphe: Geste; validerGraphe: Geste; /** « Modifier le schéma » (UX-E22-F08). */ schema: Geste; exporter: Geste; ouvrirNc: Geste; propositions: Geste; ncAOuvrir: number }
  /** Noms des auteurs cités, par identifiant (annuaire) : `nomAffiche` replie sur l'identifiant. */
  noms?: NomsApi
}

/** Saisie du brouillon envoyée à l'aperçu et à l'enregistrement : seuls les champs changés (un champ absent reste inchangé côté serveur). */
export type SaisieFonctionnelleApi = {
  criticite?: Criticite
  nombreUtilisateurs?: number | null
  criteres?: { completude?: string | null; satisfaction?: string | null; contournements?: string | null }
}
export type SaisieTechniqueApi = {
  criteres?: { dette?: string | null; stabilite?: string | null }
  verdicts?: { regle: string; niveau: NiveauConformiteApi | null; raison?: string | null; explication?: string | null }[]
  familles?: { famille: string; niveau: NiveauConformiteApi | null; motif?: string | null }[]
  globale?: { note: number | null; motif?: string | null }
}
export type ChoixAxeApi = { choix: string | null; motif?: string | null }
