import { AppId, err, ok, type Evaluation, type Result } from '@cadre/domaine'
import { autoriser } from '../securite/autoriser.ts'
import { charger, enEcriture, enregistrer, noteAction, prochainId, validation, type DepsEcriture, type ErreurCommande } from './commun.ts'

export type EntreeLancerEvaluation = { application: string; titre?: string | undefined }

const TITRE_MAX = 200

/**
 * Lance une évaluation d'architecture datée depuis la fiche application (UX-E10-F07, LLD N7-1, N7-2, N7-13) : brouillon, graphe vide,
 * lien `porte_sur` posé ici. Titre par défaut : celui de l'application et la date. Une nouvelle évaluation est une nouvelle fiche.
 */
export const lancerEvaluation =
  (deps: DepsEcriture) =>
  async (entree: EntreeLancerEvaluation): Promise<Result<Evaluation, ErreurCommande>> => {
    const acces = autoriser(deps, 'lancerEvaluation', entree.application)
    if (!acces.ok) return acces
    const auteur = acces.valeur.id
    if (!AppId.safeParse(entree.application).success) return err(validation('application', 'id_invalide'))
    const saisi = typeof entree.titre === 'string' ? entree.titre.trim() : ''
    if (saisi.length > TITRE_MAX) return err(validation('titre', 'trop_long'))
    return enEcriture(async () => {
      const app = await charger(deps.depot, entree.application, 'application')
      if (!app.ok) return app
      const jour = deps.horloge.aujourdhui()
      const titre = saisi !== '' ? saisi : `${app.valeur.titre.slice(0, TITRE_MAX - 13)} · ${jour}`
      const id = await prochainId(deps.depot, 'evaluation')
      const ecrit = await enregistrer(
        deps,
        { id, type: 'evaluation', statut: 'brouillon', titre, corps: '', liens: [{ type: 'porte_sur', cible: app.valeur.id }], creeLe: jour, creePar: auteur },
        auteur,
        noteAction('lancerEvaluation'),
      )
      return ecrit.ok ? ok(ecrit.valeur as Evaluation) : ecrit
    })
  }
