import { definirDocument, err, ok, type Decision, type DocumentDecision, type PieceJointe, type Result } from '@cadre/domaine'
import { enregistrer, noteAction, type DepsEcriture, type ErreurCommande } from '../commandes/commun.ts'
import type { StockageDocuments } from '../ports/stockage-documents.ts'
import { TYPES_AUTORISES } from './pieces-jointes.ts'

// Dossier présenté d'une décision (UX-E35-P3, LLD parcours-portes-serveur § 2.3) : le fichier est joint **à la décision** (`piecesJointes`) et devient son `document`.
// Sans verrou : l'appelant tient déjà l'écriture exclusive (la décision est lue, modifiée et écrite d'un trait).

/** Nom d'un dossier produit par le code (`dossier-porte-INI-001-b-v2.pptx`, `dossier-revue-INI-001-E3-v1.pptx`) : il ne vaut jamais « dépôt d'une personne ». */
const DOSSIER_GENERE = /^dossier-(?:porte|revue)-.+-v\d+\.pptx$/

export const estDossierGenere = (nom: string): boolean => DOSSIER_GENERE.test(nom)

/** Le document de la décision est-il un dépôt de la personne (un lien, ou un fichier qui n'est pas un dossier généré) ? Alors un dossier généré ne le remplace pas. */
export const depotHumain = (d: Pick<Decision, 'document' | 'piecesJointes'>): boolean => {
  const doc = d.document
  if (doc === null) return false
  if (doc.nature === 'lien') return true
  const piece = d.piecesJointes.find((p) => p.chemin === doc.chemin)
  return piece === undefined || !estDossierGenere(piece.nom)
}

export type DepsDossierDecision = DepsEcriture & { documents: StockageDocuments }

/**
 * Joint un pptx à la décision et le pose comme son `document` (l'ancien document reste dans l'historique du fichier). Refus : décision rendue (`decision_figee`, RG-REV-38).
 * Aucun fichier orphelin si l'écriture est refusée.
 */
export const poserDossierSurDecision = async (
  deps: DepsDossierDecision, decision: Decision, fichier: { readonly nom: string; readonly contenu: Uint8Array }, auteur: string,
): Promise<Result<{ readonly decision: Decision; readonly piece: PieceJointe; readonly document: DocumentDecision }, ErreurCommande>> => {
  if (decision.statut !== 'brouillon' && decision.statut !== 'soumise') return err({ code: 'decision_figee', id: decision.id })
  const chemin = await deps.documents.deposer(decision.id, '.pptx', fichier.contenu)
  const piece: PieceJointe = { nom: fichier.nom, chemin, type: TYPES_AUTORISES['.pptx'] ?? 'application/octet-stream', ajoutePar: auteur, date: deps.horloge.aujourdhui() }
  const avecPiece = { ...decision, piecesJointes: [...decision.piecesJointes, piece] }
  const document = definirDocument(avecPiece, { nature: 'fichier', chemin }, auteur, deps.horloge.aujourdhui())
  if (!document.ok) {
    await deps.documents.supprimer(chemin)
    return document
  }
  const ecrit = await enregistrer(deps, { ...avecPiece, document: document.valeur }, auteur, noteAction('deposerDossierPresente'))
  if (!ecrit.ok) {
    await deps.documents.supprimer(chemin)
    return ecrit
  }
  return ok({ decision: ecrit.valeur as Decision, piece, document: document.valeur })
}
