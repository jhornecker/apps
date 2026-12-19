// Types de réponse communs à plusieurs domaines (LLD clients d'API § 2.2).

/** Raisons d'un geste refusé (serveur : `RaisonGeste`) ; libellés `notation.geste.raison.<code>`. */
export type RaisonGeste =
  | 'role' | 'a_venir' | 'desactivee' | 'validee' | 'contradictions' | 'graphe_vide' | 'graphe_valide' | 'graphe_non_valide' | 'extension_inactive' | 'aucune_nc' | 'aucun_point' | 'adr_deja_redige'
  | 'assistant_inactif' | 'valeur_non_declaree' | 'qualification_vide' | 'statut' | 'perimetre' | 'sans_perimetre' | 'incorporee'
  // Revues d'engagement (UX-E21-R6)
  | 'revue_tranchee' | 'decision_ouverte' | 'decision_soumise' | 'avis_deja_demande' | 'forcage_sans_cause' | 'decision_rendue' | 'decision_non_soumise' | 'decision_figee' | 'role_rendre'
  | 'revue_non_tranchee' | 'aucune_decision_en_vigueur' | 'aucun_dossier' | 'etat' | 'decision_sans_texte'
  | 'chiffre_manquant' | 'partiel_sans_budget' | 'choix_hors_type' | 'issue_non_parametree' | 'budget_non_visible'
  // Suivi des technologies (UX-E43) : geste sans objet pour cette version (rien à garder, technologie retirée)
  | 'sans_objet'

export type Geste = { permis: boolean; raison: RaisonGeste | null }
