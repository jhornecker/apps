import { ok, type Objet, type ObjetId, type PieceJointe, type Result, type TypeObjet } from '@cadre/domaine'
import { charger, enEcriture, enregistrer, type DepsEcriture, type ErreurCommande } from '../commandes/commun.ts'
import type { StockageDocuments } from '../ports/stockage-documents.ts'
import { TYPES_AUTORISES } from './pieces-jointes.ts'

export type FichierGenere = { readonly nom: string; readonly extension: string; readonly contenu: Uint8Array }

/**
 * Joint des fichiers produits par l'outil (schémas, dossiers) à un objet, en une seule écriture de l'objet.
 * Une pièce de même nom est remplacée (l'ancien fichier part une fois l'écriture réussie) ; les autres sont conservées.
 * L'objet est relu sous verrou : le rendu, lent, se fait avant. Aucun fichier orphelin si l'écriture échoue.
 */
export const joindrePiecesGenerees = (
  deps: DepsEcriture & { documents: StockageDocuments },
  id: ObjetId,
  type: TypeObjet,
  fichiers: readonly FichierGenere[],
  auteur: string,
  avant?: (objet: Objet) => Result<null, ErreurCommande> | Promise<Result<null, ErreurCommande>>,
): Promise<Result<readonly PieceJointe[], ErreurCommande>> =>
  enEcriture(async () => {
    const objet = await charger(deps.depot, id, type)
    if (!objet.ok) return objet
    const refus = await avant?.(objet.valeur)
    if (refus !== undefined && !refus.ok) return refus
    const deposes: string[] = []
    const pieces: PieceJointe[] = []
    for (const f of fichiers) {
      const chemin = await deps.documents.deposer(id, f.extension, f.contenu)
      deposes.push(chemin)
      pieces.push({ nom: f.nom, chemin, type: TYPES_AUTORISES[f.extension] ?? 'application/octet-stream', ajoutePar: auteur, date: deps.horloge.aujourdhui() })
    }
    const noms = new Set(fichiers.map((f) => f.nom))
    const remplacees = objet.valeur.piecesJointes.filter((p) => noms.has(p.nom))
    const conservees = objet.valeur.piecesJointes.filter((p) => !noms.has(p.nom))
    const ecrit = await enregistrer(deps, { ...objet.valeur, piecesJointes: [...conservees, ...pieces] }, auteur)
    if (!ecrit.ok) {
      for (const c of deposes) await deps.documents.supprimer(c)
      return ecrit
    }
    for (const p of remplacees) await deps.documents.supprimer(p.chemin)
    return ok(pieces)
  })
