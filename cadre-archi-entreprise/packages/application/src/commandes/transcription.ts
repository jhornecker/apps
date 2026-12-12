import { err, ok, Transcription, FournisseurTranscription, type PieceJointe, type InstanceId, type Result } from '@cadre/domaine'
import { joindrePiecesGenerees } from '../documents/pieces-generees.ts'
import type { DemandeTranscription, SourcesTranscriptions } from '../ports/transcriptions.ts'
import type { StockageDocuments } from '../ports/stockage-documents.ts'
import { autoriser } from '../securite/autoriser.ts'
import { empreinteTranscription, nomTranscription, transcriptionVersMarkdown } from '../transcriptions/stockage.ts'
import { charger, validation, type DepsEcriture, type ErreurCommande } from './commun.ts'

export type DepsTranscriptions = DepsEcriture & { documents: StockageDocuments; transcriptions?: SourcesTranscriptions | undefined }

/** Plafonds des entrées : lien ou identifiant de réunion, nom et taille du fichier déposé. */
export const REUNION_MAX = 2048
export const FICHIER_TRANSCRIPTION_MAX = 5 * 1024 * 1024

export type EntreeImporterTranscription = {
  revue: InstanceId
  fournisseur: FournisseurTranscription
  reunion?: string | undefined
  fichier?: { nom: string; contenu: Uint8Array } | undefined
}

export type ResumeTranscription = {
  fournisseur: FournisseurTranscription
  reference: string
  importeLe: string
  importePar: string
  intervenants: readonly string[]
  nombreSegments: number
  empreinte: string
}

/** Valide la demande selon le fournisseur : un fichier borné pour le dépôt manuel, un identifiant de réunion borné sinon. */
const construireDemande = (
  fournisseur: FournisseurTranscription, entree: EntreeImporterTranscription,
): Result<DemandeTranscription, ErreurCommande> => {
  if (fournisseur === 'manuel') {
    const f = entree.fichier
    if (f === undefined || f.nom.trim() === '' || f.nom.length > 255) return err(validation('fichier', 'fichier_requis'))
    if (f.contenu.byteLength === 0 || f.contenu.byteLength > FICHIER_TRANSCRIPTION_MAX) return err({ code: 'import_refuse', raison: 'taille' })
    return ok({ fournisseur: 'manuel', fichier: { nom: f.nom, octets: f.contenu } })
  }
  const reunion = entree.reunion?.trim() ?? ''
  if (reunion === '' || reunion.length > REUNION_MAX) return err(validation('reunion', 'reunion_requise'))
  return ok({ fournisseur, reunion })
}

/**
 * Importe la transcription d'une revue (Teams par défaut, Plaud MCP, dépôt manuel) et la joint à la revue, validée par
 * schéma. Possible une fois la séance commencée (ordre du jour validé, tenue ou close) ; un nouvel import remplace le
 * précédent. Le contenu est une donnée non fiable : il n'est ni interprété ni exécuté, seulement conservé.
 */
export const importerTranscription =
  (deps: DepsTranscriptions) =>
  async (entree: EntreeImporterTranscription): Promise<Result<{ transcription: ResumeTranscription; piece: PieceJointe }, ErreurCommande>> => {
    const acces = autoriser(deps, 'importerTranscription', entree.revue)
    if (!acces.ok) return acces
    const fournisseur = FournisseurTranscription.safeParse(entree.fournisseur)
    if (!fournisseur.success) return err(validation('fournisseur', 'fournisseur_inconnu'))
    const demandee = construireDemande(fournisseur.data, entree)
    if (!demandee.ok) return demandee
    const demande = demandee.valeur
    const revue = await charger(deps.depot, entree.revue, 'instance')
    if (!revue.ok) return revue
    if (revue.valeur.statut === 'planifiee') return err({ code: 'etat_incompatible', id: revue.valeur.id, statut: revue.valeur.statut })
    const source = deps.transcriptions?.[fournisseur.data]
    if (source === undefined) return err({ code: 'transcription_indisponible' })

    const lue = await source.recuperer(demande)
    if (!lue.ok) return lue
    const transcription = Transcription.safeParse({
      revue: revue.valeur.id, fournisseur: fournisseur.data, reference: lue.valeur.reference.slice(0, 200), importeLe: deps.horloge.aujourdhui(),
      importePar: acces.valeur.id, intervenants: lue.valeur.intervenants, segments: lue.valeur.segments,
    })
    if (!transcription.success) return err({ code: 'import_refuse', raison: 'illisible' })

    const jointes = await joindrePiecesGenerees(
      deps, revue.valeur.id, 'instance',
      [{ nom: nomTranscription(revue.valeur.id), extension: '.md', contenu: transcriptionVersMarkdown(transcription.data) }],
      acces.valeur.id,
    )
    if (!jointes.ok) return jointes
    const piece = jointes.valeur[0]
    if (piece === undefined) return err(validation('piece', 'piece_absente'))
    const t = transcription.data
    return ok({
      piece,
      transcription: {
        fournisseur: t.fournisseur, reference: t.reference, importeLe: t.importeLe, importePar: t.importePar,
        intervenants: t.intervenants, nombreSegments: t.segments.length, empreinte: empreinteTranscription(t),
      },
    })
  }
