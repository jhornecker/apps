import type { ParametragePerimetres } from './ports/parametrage-perimetres.ts'
import type { ParametrageDirections } from './ports/parametrage-directions.ts'
import type { ParametragePlanning } from './ports/parametrage-planning.ts'
import type { JournalVisites } from './ports/journal-visites.ts'
import type { DepotReactionsIdees } from './ports/reactions-idees.ts'
import type { DepotPairesRapprochement } from './ports/paires-rapprochement.ts'
import type { ParametrageIdees } from './ports/parametrage-idees.ts'
import type { ParametrageChecklistMep } from './ports/parametrage-checklist-mep.ts'
import type { NomsPersonnes } from './ports/noms-personnes.ts'
import type { CorrespondancePersonnes } from './ports/correspondance-personnes.ts'
import type { DepsIdeation } from './ideation/commun.ts'
import type { DepsImport } from './commandes/import.ts'
import type { DepsAssistant } from './commandes/assistant.ts'
import type { DepsChat } from './chat/deps.ts'
import type { BaseConnaissance } from './ports/connaissance.ts'
import type { LecteurParametragePortefeuilles, EcrivainParametragePortefeuilles, EcrivainEquipes, EcrivainTjm } from './ports/parametrage-portefeuilles.ts'
import type { DepotDocumentsFiges } from './ports/depot-documents-figes.ts'
import type { Cliche, FournisseurTranscription } from '@cadre/domaine'
import type { DepsSynonymes } from './requetes/rechercher.ts'
import type { DepsNotifications } from './commandes/notifications.ts'
import type { ExportReferentiel } from './ports/export-referentiel.ts'
import type { JournalExport } from './ports/journal-export.ts'
import type { LecteurArchive } from './ports/lecteur-archive.ts'
import type { RemplacementReferentiel } from './ports/remplacement-referentiel.ts'
import type { JournalChargement } from './ports/journal-chargement.ts'
import type { CacheReferentiel } from './ports/cache-referentiel.ts'
import type { DepsSante } from './requetes/sante.ts'
import type { DepsLicence } from './requetes/licence.ts'
import type { EcrivainClasseur, EcrivainCsv } from './ports/import.ts'
import type { StockageDocuments } from './ports/stockage-documents.ts'
import type { RenduDocuments } from './ports/rendu-documents.ts'
import type { DepsTranscriptions } from './commandes/transcription.ts'
import type { DepsSeuilsNotation } from './requetes/notation.ts'
import type { DepsCycleDeVie } from './commandes/synchroniser-technologies.ts'
import type { DepotLots } from './ports/depot-lots.ts'
import type { DepsEcriture } from './commandes/commun.ts'

/**
 * Dépendances d'un use case, regroupées par domaine. `DepsApplication` en est l'intersection : même ensemble de clés et de types qu'avant le découpage.
 * Toutes les clés facultatives portent `| undefined` (exactOptionalPropertyTypes).
 */

/** Idéation (UX-E17) et noms des personnes. */
export type DepsIdeesApplication = {
  perimetres?: ParametragePerimetres | undefined
  /** Directions proposées au champ sponsor (UX-E40) ; absent : aucune liste (saisie libre). */
  directions?: ParametrageDirections | undefined
  /** Borne de durée d'un lot et d'une initiative (UX-E40, RG-LOT-04) ; absent : 8 trimestres. */
  planning?: ParametragePlanning | undefined
  visites?: JournalVisites | undefined
  reactions?: DepotReactionsIdees | undefined
  /** Paires décidées du rapprochement (UX-E24) ; absent : le rapprochement est inactif. */
  pairesRapprochement?: DepotPairesRapprochement | undefined
  parametrageIdees?: ParametrageIdees | undefined
  nomsPersonnes?: NomsPersonnes | undefined
  correspondancePersonnes?: CorrespondancePersonnes | undefined
  journalTechnique?: DepsIdeation['journalTechnique']
}

/** Paramétrage des portefeuilles et des équipes, clichés d'exercice. */
export type DepsPortefeuillesApplication = {
  /** Modèle de checklist du comité de mise en production (UX-E37) ; absent : les commandes répondent `parametrage_indisponible`. */
  parametrageChecklistMep?: ParametrageChecklistMep | undefined
  portefeuilles?: LecteurParametragePortefeuilles | undefined
  ecrivainPortefeuilles?: EcrivainParametragePortefeuilles | undefined
  ecrivainEquipes?: EcrivainEquipes | undefined
  /** TJM du Paramétrage (UX-E34) ; absent : les commandes TJM répondent `parametrage_non_modifiable`. */
  ecrivainTjm?: EcrivainTjm | undefined
  cliches?: DepotDocumentsFiges<Cliche> | undefined
}

/** Chargement d'un jeu de données (LLD chargement-jeu-donnees) : tous facultatifs, leur absence est le refus `indisponible`. */
export type DepsChargementApplication = {
  lecteurArchive?: LecteurArchive | undefined
  remplacementReferentiel?: RemplacementReferentiel | undefined
  journalChargement?: JournalChargement | undefined
  cachesReferentiel?: readonly CacheReferentiel[] | undefined
}

/** Exploitation : export du référentiel, observabilité, licence, notifications. */
export type DepsExploitationApplication = Pick<DepsNotifications, 'notification' | 'parametrage' | 'envois' | 'courrier'>
  & { exportReferentiel?: ExportReferentiel | undefined; journalExport?: JournalExport | undefined }
  & Pick<DepsSante, 'observabilite'>
  & Pick<DepsLicence, 'paliersLicence'>

/** Documents, rendu, import de classeurs et transcriptions. */
export type DepsDocumentsApplication = { ecrivain?: EcrivainClasseur | undefined; ecrivainCsv?: EcrivainCsv | undefined }
  & { documents: StockageDocuments; rendu: RenduDocuments; tailleMaxDocument?: number; transcriptions?: DepsTranscriptions['transcriptions']; fournisseurDefaut?: FournisseurTranscription }

/** Tout ce qu'un use case peut demander : adaptateurs de la requête, dont l'identité de l'appelant. */
export type DepsApplication = DepsEcriture
  & DepsIdeesApplication
  & DepsImport & DepsAssistant & DepsChat & { connaissance?: BaseConnaissance | undefined }
  & DepsPortefeuillesApplication
  & DepsExploitationApplication
  & DepsChargementApplication
  & DepsDocumentsApplication
  & DepsSeuilsNotation & DepsCycleDeVie & { lots?: DepotLots | undefined }
  & DepsSynonymes
