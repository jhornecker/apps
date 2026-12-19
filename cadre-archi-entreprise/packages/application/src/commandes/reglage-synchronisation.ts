import type { JournalSynchronisationPort } from '../ports/journal-synchronisation.ts'
import type { SourceCycleDeVie } from '../ports/source-cycle-de-vie.ts'
import { etatSeuils, type DepsSeuilsNotation } from '../requetes/notation.ts'

/** Dépendances facultatives de F05 : sans source (ou source inactive), la synchronisation est refusée (`desactive`). */
export type DepsCycleDeVie = { sourceCycleDeVie?: SourceCycleDeVie | undefined; journalSynchronisation?: JournalSynchronisationPort | undefined }

/** Réglage de l'outil (`synchronisationAuto`, `parametrage/notation.yaml`) : activé par défaut, et aussi quand le fichier est illisible. */
export const reglageSynchronisation = async (deps: DepsSeuilsNotation): Promise<boolean> => (await etatSeuils(deps)).seuils.synchronisationAuto

