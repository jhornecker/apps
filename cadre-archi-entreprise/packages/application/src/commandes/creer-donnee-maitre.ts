import { BORNES_DONNEE_MAITRE, circulationInitiale, err, ok, type DmId, type Result } from '@cadre/domaine'
import { autoriser } from '../securite/autoriser.ts'
import { enEcriture, enregistrer, noteAction, prochainId, validation, type DepsEcriture, type ErreurCommande } from './commun.ts'
import { exigerArchitecture, refusPlafond, refusTitrePris, toutesLesDonnees } from './donnees-maitres-commun.ts'

export type EntreeCreerDonneeMaitre = { titre: string; domaine: string; description?: string | undefined; resume?: string | undefined }

/**
 * Crée une donnée maître (UX-E23, § 3.2) : architecte, extension Architecture. Titre unique parmi les actives (`titre_deja_pris`), plafond de 10 actives
 * (`plafond_donnees_maitres`), ID suivant (`DM-01`…), graphe = la seule boîte centrale.
 */
export const creerDonneeMaitre =
  (deps: DepsEcriture) =>
  async (entree: EntreeCreerDonneeMaitre): Promise<Result<{ id: DmId }, ErreurCommande>> => {
    const acces = autoriser(deps, 'creerDonneeMaitre')
    if (!acces.ok) return acces
    const extension = exigerArchitecture(deps)
    if (!extension.ok) return extension
    const titre = typeof entree.titre === 'string' ? entree.titre.trim() : ''
    if (titre === '' || titre.length > BORNES_DONNEE_MAITRE.titreMax) return err(validation('titre', 'valeur_invalide'))
    const domaine = typeof entree.domaine === 'string' ? entree.domaine.trim() : ''
    if (domaine === '' || domaine.length > BORNES_DONNEE_MAITRE.domaineMax) return err(validation('domaine', 'valeur_invalide'))
    const description = (entree.description ?? '').trim()
    if (description.length > BORNES_DONNEE_MAITRE.descriptionMax) return err(validation('description', 'valeur_invalide'))
    const resume = (entree.resume ?? '').trim()
    if (resume.length > BORNES_DONNEE_MAITRE.resumeMax) return err(validation('resume', 'valeur_invalide'))
    const auteur = acces.valeur.id
    return enEcriture(async () => {
      const donnees = await toutesLesDonnees(deps.depot)
      const plafond = refusPlafond(donnees)
      if (plafond !== null) return err(plafond)
      const pris = refusTitrePris(donnees, titre)
      if (pris !== null) return err(pris)
      const id = await prochainId(deps.depot, 'donnee_maitre')
      const jour = deps.horloge.aujourdhui()
      const candidat = {
        id, type: 'donnee_maitre', statut: 'active', titre, domaine, description, resume,
        circulation: circulationInitiale(titre, jour, auteur), circulationCible: null, creeLe: jour, creePar: auteur,
      }
      const ecrit = await enregistrer(deps, candidat, auteur, noteAction('creerDonneeMaitre'))
      if (!ecrit.ok) return ecrit
      return ok({ id: ecrit.valeur.id as DmId })
    })
  }
