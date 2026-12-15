import type { DecisionId} from '@cadre/domaine';
import { err, objetVisible, ok, type Result } from '@cadre/domaine'
import type { ErreurCommande } from '../commandes/commun.ts'
import { TYPES_AUTORISES, extensionDe, type DepsTelechargement } from '../documents/pieces-jointes.ts'
import { extensionsActives, type DepsExtensions } from '../extensions.ts'
import { autoriser } from '../securite/autoriser.ts'

// Télécharger le dossier présenté d'une décision (UX-E35-P3, LLD parcours-portes-serveur § 4.6) : le fichier joint à la décision, tel quel (jamais regénéré), avant comme après la
// clôture ; pour un document `lien`, le lien https. L'appelant répond en `Content-Disposition: attachment`, jamais en ligne.

export type DossierPresente =
  | { readonly nature: 'fichier'; readonly nom: string; readonly type: string; readonly contenu: Uint8Array }
  | { readonly nature: 'lien'; readonly url: string; readonly libelle: string }

export const telechargerDossierPresente =
  (deps: DepsTelechargement & DepsExtensions) =>
  async (entree: { decision: DecisionId }): Promise<Result<DossierPresente, ErreurCommande>> => {
    const acces = autoriser(deps, 'telechargerDossierPresente', entree.decision)
    if (!acces.ok) return acces
    const lu = await deps.depot.lire(entree.decision)
    if (!lu.ok) return lu
    const d = lu.valeur
    if (d.type !== 'decision' || !objetVisible({ type: d.type, typeDecision: d.typeDecision }, extensionsActives(deps))) return err({ code: 'objet_introuvable', id: entree.decision })
    const doc = d.document
    if (doc === null) return err({ code: 'objet_introuvable', id: entree.decision })
    if (doc.nature === 'lien') return ok({ nature: 'lien', url: doc.url, libelle: doc.libelle })
    // Le chemin vient du document de la décision, jamais de l'appelant ; il doit figurer parmi les pièces de la décision.
    const piece = d.piecesJointes.find((p) => p.chemin === doc.chemin)
    const contenu = piece === undefined ? undefined : await deps.documents.lire(piece.chemin)
    if (piece === undefined || contenu === undefined) return err({ code: 'objet_introuvable', id: entree.decision })
    return ok({ nature: 'fichier', nom: piece.nom, type: TYPES_AUTORISES[extensionDe(piece.chemin)] ?? 'application/octet-stream', contenu })
  }
