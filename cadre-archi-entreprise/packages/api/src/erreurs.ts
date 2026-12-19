import type { ErreurCommande } from '@cadre/application'

/** Traduction unique des erreurs métier et de stockage en statuts HTTP ; le corps reprend le code neutre et ses paramètres. */
export const statutHttp = (erreur: ErreurCommande): number => {
  switch (erreur.code) {
    case 'non_authentifie':
      return 401
    case 'non_autorise':
      return 403
    case 'objet_introuvable':
    case 'version_introuvable':
      return 404
    case 'validation':
    case 'nc_obligatoire_au_rejet':
    case 'url_invalide':
    case 'option_titre_double':
    case 'critere_libelle_double':
    case 'piece_inconnue':
    case 'chemin_hors_racine':
    case 'piece_jointe_refusee':
      return erreur.code === 'piece_jointe_refusee' && erreur.raison === 'taille' ? 413 : 400
    case 'import_refuse':
      return erreur.raison === 'taille' ? 413 : 422
    case 'objet_deja_existant':
    case 'etat_incompatible':
    case 'capacite_referencee':
    case 'conflit_modification':
    case 'conflit_version':
    case 'snapshot_sans_budget':
    case 'annuelle_existante':
    case 'campagne_existante':
    case 'chevauchement_campagne':
    case 'campagne_non_vide':
    case 'campagne_incompatible':
    case 'retenue_dans_une_campagne':
    case 'campagnes_de_periode_ouvertes':
    case 'snapshot_non_actable':
    case 'snapshot_deja_acte':
    case 'nc_bloquante_ouverte':
    case 'version_deja_utilisee':
    case 'decision_figee':
    case 'maximum_strategiques_atteint':
    case 'choix_operationnels_requis':
    case 'enjeu_rattache':
    case 'transition_par_commande_dediee':
    case 'titre_deja_pris':
    case 'plafond_donnees_maitres':
    case 'paire_deja_decidee':
      return 409
    case 'revue_refusee':
      return 422
    case 'fichier_invalide':
    case 'transformation_interrompue':
      return 500
    case 'notification_indisponible':
    case 'transcription_indisponible':
      return 503
    case 'transcription_introuvable':
      return 404
    case 'transcription_refusee':
      return 422
    case 'personne_refusee':
      if (erreur.raison === 'dernier_architecte' || erreur.raison === 'propre_role' || erreur.raison === 'deja_present') return 409
      return erreur.raison === 'personne_inconnue' ? 404 : 422
    case 'annuaire_indisponible':
      return 503
    case 'notification_refusee':
    case 'rendu_indisponible':
      return 503
    case 'rendu_refuse':
      return 502
    case 'referentiel_en_chargement':
      return 503
    case 'chargement_refuse':
      switch (erreur.raison) {
        case 'en_cours':
          return 429
        case 'trop_gros':
          return 413
        case 'archive_invalide':
        case 'archive_dangereuse':
        case 'manifeste_absent':
        case 'manifeste_invalide':
        case 'version_plus_recente':
        case 'migration_impossible':
        case 'jeu_invalide':
          return 422
        case 'echec_remplacement':
          return 500
        default:
          return 503
      }
    case 'export_refuse':
      if (erreur.raison === 'volume') return 413
      if (erreur.raison === 'en_cours') return 429
      return 503
    case 'transition_interdite':
    case 'transition_lot_interdite':
    case 'lot_incoherent':
    case 'lien_couple_interdit':
    case 'lien_vers_soi_meme':
    case 'lien_en_double':
    case 'extension_inactive':
    case 'adr_bloquant_non_tranche':
    case 'nc_acceptee_sans_adr':
    case 'accepte_hors_adr':
    case 'nc_remediation_sans_gap':
    case 'initiative_transitoire_sans_echeance':
    case 'calendrier_incomplet':
    case 'duree_hors_bornes':
    case 'tjm_non_renseigne':
      return 422
  }
}

/** Corps d'erreur : jamais de détail technique pour un fichier invalide (le chemin disque ne sort pas). */
export const corpsErreur = (erreur: ErreurCommande): { erreur: unknown } =>
  erreur.code === 'fichier_invalide' ? { erreur: { code: 'fichier_invalide', id: erreur.id } } : { erreur }
