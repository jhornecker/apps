/**
 * Chemins par ressource des commandes (UX-E18-F11, LLD `catalogue-api-tools` § 2.5) : le chemin nomme la ressource, plus de `/commandes/<nom>` qui la masque.
 * `PATCH` pour modifier, `POST /<ressource>/{id}::<geste>` pour un geste métier (deux-points littéral écrit `::`), `DELETE` pour retirer.
 * Les noms de paramètres du chemin sont ceux des champs de l'entrée : la valeur du chemin est reversée dans l'entrée (elle l'emporte sur le corps), puis validée comme avant.
 * Une commande absente de cette table garde son chemin `/commandes/<nom>` ; une commande présente garde AUSSI cet ancien chemin en alias déprécié.
 */
export type MethodeCommande = 'POST' | 'PATCH' | 'DELETE'
export type CheminCommande = { readonly methode: MethodeCommande; readonly chemin: string }

export const CHEMINS: Readonly<Record<string, CheminCommande>> = {
  // Lots d'une initiative : l'identifiant d'un lot (`INI-001-L1`) contient celui de l'initiative, le lot a donc son propre chemin.
  ajouterLot: { methode: 'POST', chemin: '/initiatives/:initiative/lots' },
  modifierLot: { methode: 'PATCH', chemin: '/lots/:lot' },
  changerStatutLot: { methode: 'POST', chemin: '/lots/:lot::changer-statut' },
  supprimerLot: { methode: 'DELETE', chemin: '/lots/:lot' },
}

/** Ancien chemin d'une commande. */
export const cheminAlias = (nom: string): string => `/commandes/${nom}`

/** Forme que Fastify enregistre : un paramètre suivi d'un deux-points littéral doit dire ce qu'il accepte (sinon sa valeur est perdue). */
export const cheminFastify = (chemin: string): string => chemin.replaceAll(/:([A-Za-z]+)::/g, ':$1([^/:]+)::')

/** Noms des paramètres d'un chemin du catalogue (`::` est un deux-points littéral, pas un paramètre). */
export const parametresDe = (chemin: string): string[] => [...chemin.matchAll(/(?<!:):([A-Za-z_]+)/g)].map((m) => m[1] ?? '')

/** Forme d'URL réelle d'un chemin du catalogue : `::` devient `:`. */
export const cheminUrl = (chemin: string): string => chemin.replaceAll('::', ':')
