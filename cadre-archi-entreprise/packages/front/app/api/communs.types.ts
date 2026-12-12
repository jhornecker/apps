// Types de réponse communs à plusieurs domaines (LLD clients d'API § 2.2).

/** Raisons d'un geste refusé (serveur : `RaisonGeste`) ; libellés `notation.geste.raison.<code>`. */
export type RaisonGeste =
  | 'role' | 'a_venir' | 'desactivee' | 'validee' | 'contradictions' | 'graphe_vide' | 'graphe_valide' | 'graphe_non_valide' | 'extension_inactive' | 'aucune_nc' | 'aucun_point' | 'adr_deja_redige'
  | 'assistant_inactif' | 'valeur_non_declaree' | 'qualification_vide' | 'statut' | 'perimetre' | 'sans_perimetre' | 'incorporee'

export type Geste = { permis: boolean; raison: RaisonGeste | null }
