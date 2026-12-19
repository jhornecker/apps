import { err, ok, ObjetId as SchemaObjetId, typeDepuisId, type ErreurMetier, type ObjetId, type PieceJointe, type Result } from '@cadre/domaine'
import { enEcriture, charger, enregistrer, validation, type DepsEcriture, type ErreurCommande } from '../commandes/commun.ts'
import type { StockageDocuments } from '../ports/stockage-documents.ts'
import { voitArchivee } from '../requetes/visibilite-idees.ts'
import { autoriser } from '../securite/autoriser.ts'

/** Liste blanche des pièces jointes : extension → type de contenu. */
export const TYPES_AUTORISES: Readonly<Record<string, string>> = {
  '.docx': 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  '.pptx': 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  '.xlsx': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  '.pdf': 'application/pdf',
  '.md': 'text/markdown',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
}

export const TAILLE_MAX_PAR_DEFAUT = 20 * 1024 * 1024

export type DepsDocuments = DepsEcriture & { documents: StockageDocuments; tailleMax?: number }

/** Nom d'affichage : dernier segment, sans séparateur ni caractère de contrôle. */
export const nomAffichable = (nom: string): string =>
  // eslint-disable-next-line no-control-regex
  (nom.split(/[\\/]/).pop() ?? '').replaceAll(/[\u0000-\u001f\u007f]/g, '').trim()

export const extensionDe = (nom: string): string => {
  const i = nom.lastIndexOf('.')
  return i <= 0 ? '' : nom.slice(i).toLowerCase()
}

/**
 * Noms réservés aux sources de schéma écrites par le code (`schema-<niveau>-<ID>.source.md`, cible comprise) : un dépôt à la main sous ce nom
 * deviendrait le schéma de l'application ou de l'initiative sans passer par `enregistrerSchemaApplication` / `enregistrerSchema` (droit
 * d'architecte, révision). Refusé sur une application (UX-E22-F08) et sur une initiative (porteur, 14 décembre).
 */
const NOM_RESERVE = /^schema-[^.]*\.(?:cible\.)?source\.md$/i

/** Joint un document à un objet : type en liste blanche, taille bornée, nom de stockage régénéré, noms des sources de schéma refusés sur une application ou une initiative. */
export const joindreDocument =
  (deps: DepsDocuments) =>
  async (entree: { id: ObjetId; nom: string; contenu: Uint8Array }): Promise<Result<PieceJointe, ErreurCommande>> => {
    const acces = autoriser(deps, 'joindreDocument', entree.id)
    if (!acces.ok) return acces
    const nom = nomAffichable(entree.nom)
    if (nom === '') return err({ code: 'piece_jointe_refusee', raison: 'nom' })
    const extension = extensionDe(nom)
    const type = TYPES_AUTORISES[extension]
    if (type === undefined) return err({ code: 'piece_jointe_refusee', raison: 'type' })
    if (entree.contenu.byteLength === 0) return err({ code: 'piece_jointe_refusee', raison: 'vide' })
    if (entree.contenu.byteLength > (deps.tailleMax ?? TAILLE_MAX_PAR_DEFAUT)) return err({ code: 'piece_jointe_refusee', raison: 'taille' })
    const objetType = SchemaObjetId.safeParse(entree.id).success ? typeDepuisId(entree.id) : null
    if (objetType === null) return err(validation('id', 'id_invalide'))
    if ((objetType === 'application' || objetType === 'initiative') && NOM_RESERVE.test(nom)) return err({ code: 'piece_jointe_refusee', raison: 'nom' })
    return enEcriture(async () => {
      const objet = await charger(deps.depot, entree.id, objetType)
      if (!objet.ok) return objet
      const chemin = await deps.documents.deposer(entree.id, extension, entree.contenu)
      const piece: PieceJointe = { nom, chemin, type, ajoutePar: acces.valeur.id, date: deps.horloge.aujourdhui() }
      const ecrit = await enregistrer(deps, { ...objet.valeur, piecesJointes: [...objet.valeur.piecesJointes, piece] }, acces.valeur.id)
      if (!ecrit.ok) {
        // Pas de fichier orphelin : le dépôt a refusé l'objet, le fichier déposé part avec.
        await deps.documents.supprimer(chemin)
        return ecrit
      }
      return ok(piece)
    })
  }

export type DepsTelechargement = Pick<DepsDocuments, 'depot' | 'documents' | 'identite' | 'journal'>

/**
 * Lit une pièce jointe. Le chemin demandé doit figurer parmi celles de l'objet : aucun chemin libre n'atteint le disque.
 * L'appelant répond en `Content-Disposition: attachment`.
 */
export const telechargerPieceJointe =
  (deps: DepsTelechargement) =>
  async (entree: { id: ObjetId; chemin: string }): Promise<Result<{ nom: string; type: string; contenu: Uint8Array }, ErreurMetier | ErreurCommande>> => {
    const acces = autoriser(deps, 'telechargerPieceJointe', entree.id)
    if (!acces.ok) return acces
    const lu = await deps.depot.lire(entree.id)
    if (!lu.ok) return lu
    // Idée archivée : ses documents n'existent que pour l'architecte et le demandeur (LLD idéation § 5 bis.1).
    if (lu.valeur.type === 'idee' && lu.valeur.statut === 'archivee' && !voitArchivee(acces.valeur, lu.valeur)) return err({ code: 'objet_introuvable', id: entree.id })
    const piece = lu.valeur.piecesJointes.find((p) => p.chemin === entree.chemin)
    if (piece === undefined) return err({ code: 'objet_introuvable', id: entree.id })
    const contenu = await deps.documents.lire(piece.chemin)
    if (contenu === undefined) return err({ code: 'objet_introuvable', id: entree.id })
    // Le type vient de l'extension du chemin, pas du fichier markdown (modifiable à la main).
    return ok({ nom: piece.nom, type: TYPES_AUTORISES[extensionDe(piece.chemin)] ?? 'application/octet-stream', contenu })
  }
