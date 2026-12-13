import { err, NomJeu, type CategorieExport, type CodeRejet, type RaisonChargementRefuse, type Result } from '@cadre/domaine'
import { z } from 'zod'
import type { Horloge } from '../../ports/horloge.ts'
import type { JournalChargement } from '../../ports/journal-chargement.ts'
import type { LecteurArchive } from '../../ports/lecteur-archive.ts'
import type { RemplacementReferentiel } from '../../ports/remplacement-referentiel.ts'
import type { DepsSecurite } from '../../securite/autoriser.ts'
import { validation, type ErreurCommande } from '../commun.ts'

/** Dépendances communes à l'aperçu et au chargement : les ports sont facultatifs, leur absence est le refus `indisponible`. */
export type DepsJeuDonnees = DepsSecurite & {
  horloge: Horloge
  lecteurArchive?: LecteurArchive | undefined
  remplacementReferentiel?: RemplacementReferentiel | undefined
  journalChargement?: JournalChargement | undefined
}

export const EntreeAnalyserJeuDonnees = z.object({ nom: NomJeu, octets: z.instanceof(Uint8Array) })
export type EntreeAnalyserJeuDonnees = z.infer<typeof EntreeAnalyserJeuDonnees>

export const EntreeChargerJeuDonnees = EntreeAnalyserJeuDonnees.extend({ sauvegarde: z.boolean() })
export type EntreeChargerJeuDonnees = z.infer<typeof EntreeChargerJeuDonnees>

export const erreurEntree = (e: z.ZodError): ErreurCommande => {
  const cause = e.issues[0]
  return validation(cause?.path.join('.') ?? 'entree', cause?.code ?? 'invalide')
}

export const maintenantMs = (horloge: Horloge): number => Date.parse(horloge.maintenant())

export type ContexteTrace = {
  readonly utilisateur: string
  readonly octets: number
  readonly debutMs: number
  readonly sauvegarde: boolean
}

/** Trace de refus : la raison et les nombres connus, jamais le nom du zip ni un contenu. */
export const tracerRefus = (
  deps: DepsJeuDonnees,
  ctx: ContexteTrace,
  refus: { readonly raison: RaisonChargementRefuse; readonly sha256: string; readonly rejetes?: number },
  rejets: Readonly<Partial<Record<CodeRejet, number>>> = {},
  avant: Readonly<Record<CategorieExport, number>> | null = null,
  apres: Readonly<Record<CategorieExport, number>> | null = null,
): Result<never, ErreurCommande> => {
  deps.journalChargement?.trace({
    etape: 'refus',
    utilisateur: ctx.utilisateur,
    instant: deps.horloge.maintenant(),
    octets: ctx.octets,
    sha256: refus.sha256,
    avant,
    apres,
    rejets,
    raison: refus.raison,
    sauvegarde: ctx.sauvegarde,
    dureeMs: maintenantMs(deps.horloge) - ctx.debutMs,
  })
  return err({ code: 'chargement_refuse', raison: refus.raison, ...(refus.rejetes === undefined ? {} : { rejetes: refus.rejetes }) })
}
