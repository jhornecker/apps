import { err, ok, typeDepuisId, ObjetId as SchemaObjetId, type Commentaire, type ObjetId, type Result } from '@cadre/domaine'
import { avecVerrou, charger, enregistrer, validation, type DepsEcriture, type ErreurCommande } from './commun.ts'
import { autoriser } from '../securite/autoriser.ts'

/** Ajoute un commentaire manuel dans l'objet lui-même ; l'auteur est l'utilisateur courant. */
export const ajouterCommentaire =
  (deps: DepsEcriture) =>
  async (entree: { id: ObjetId; texte: string }): Promise<Result<Commentaire, ErreurCommande>> => {
    const acces = autoriser(deps, 'ajouterCommentaire', entree.id)
    if (!acces.ok) return acces
    const type = SchemaObjetId.safeParse(entree.id).success ? typeDepuisId(entree.id) : null
    if (type === null) return err(validation('id', 'id_invalide'))
    return avecVerrou(entree.id, async () => {
      const objet = await charger(deps.depot, entree.id, type)
      if (!objet.ok) return objet
      const commentaire: Commentaire = { auteur: acces.valeur.id, date: deps.horloge.aujourdhui(), source: 'manuel', texte: entree.texte }
      const ecrit = await enregistrer(deps, { ...objet.valeur, commentaires: [...objet.valeur.commentaires, commentaire] }, acces.valeur.id)
      return ecrit.ok ? ok(commentaire) : ecrit
    })
  }
