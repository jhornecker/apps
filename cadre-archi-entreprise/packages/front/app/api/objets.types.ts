// Types de réponse du domaine « objets » (fiche, liste, historique, liens, références, recherche, capacités, validation) : les types `*Api`
// de la fiche restent dans `utils/` pour l'instant (le client les importe en `import type`), seuls les types anonymes des composants sont nommés ici.
// Aucune règle ici.

/** Fichier rendu en base64 par un export ou un document généré. */
export type FichierBase64Api = { nom: string; type: string; contenuBase64: string }
/** `POST /exports/liste` : le fichier et le nombre de lignes exportées. */
export type ExportListeApi = FichierBase64Api & { lignes: number }
/** `GET /objets/:id/alertes` : codes d'alerte de rattachement d'une initiative (RG-PF-01). */
export type AlertesRattachementApi = { alertes: string[] }
/** `GET /moi` : rôles de la personne connectée. */
export type MoiApi = { roles: readonly string[] }
/** `genererDossier` : dossier d'architecture complet d'une initiative. */
export type ResultatDossierApi = { degrade: boolean; version: number; piece: { nom: string } }
/** `preparerDossierPorte` : dossier de porte préparé. */
export type ResultatDossierPorteApi = { degrade: boolean; piece: { nom: string } }
/** `proposerPorte` : la décision ouverte, si elle l'est. */
export type ResultatProposerPorteApi = { id?: string }
/** `proposerComplexite` : niveau proposé, justification et mode de l'assistant. */
export type ComplexiteProposeeApi = { propose: string | null; justification: string | null; mode: string }
/** Création rapide d'un objet (gap, application) : son identifiant. */
export type ObjetCreeApi = { id: string }
/** Lien à ajouter ou à retirer : type et cible, plus les attributs propres au type de lien. */
export type LienEcritApi = { type: string; cible: string } & Record<string, unknown>
/** Un résultat de la recherche globale (`GET /recherche`). */
export type ResultatRecherche = { id: string; type: 'regle' | 'enjeu' | 'capacite' | 'gap' | 'application' | 'initiative' | 'decision' | 'instance' | 'nc'; titre: string; statut: string }

/** Saisie du calendrier d'une initiative : par le début, par la fin avec une durée, ou par la fin seule (durée tirée du budget). */
export type SaisieCalendrierApi =
  | { mode: 'debut'; debut: string; duree: number }
  | { mode: 'fin'; fin: string; duree: number | null }
/** `GET /initiatives/:id/calendrier/apercu` et réponse de `definirCalendrier` : calendrier calculé par le serveur, rien n'est recalculé dans le front. */
export type SortieCalendrierApi = {
  calendrier: { debut: string | null; duree: number; fin: string | null; provisoire: boolean; lotsFinissentLe: string | null }
  origineDuree: 'saisie' | 'budget'
  /** Rendu seulement à qui voit le budget. */
  coutTrimestriel?: number
}
