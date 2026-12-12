import type { EnjeuIdee, FicheIdee, MatchIdee, ReglagesIdeesApi, SortieListeIdees, CarteIdee } from './idees.types'
import type { TransportApi } from './transport'

/** Client d'API de l'idéation (UX-E17) : seul endroit où les chemins `idees…`, `parametrage/idees` et les commandes ci-dessous sont écrits. */
export const PREFIXES = ['idees', 'parametrage/idees'] as const

type Fichier = { nom: string; contenuBase64: string }

export const creerApiIdees = (t: TransportApi) => ({
  /** `requete` : critères de la liste déjà encodés (`statut=…&tri=…`). */
  lireListeIdees: (e: { requete: string }): Promise<SortieListeIdees> => t.lire<SortieListeIdees>(`idees?${e.requete}`),
  lireFicheIdee: (e: { id: string }): Promise<FicheIdee> => t.lire<FicheIdee>(`idees/${encodeURIComponent(e.id)}`),
  lireEnjeuxIdees: (): Promise<EnjeuIdee[]> => t.lire<EnjeuIdee[]>('idees/enjeux'),
  lireMatchsIdees: (): Promise<{ matchs: MatchIdee[] }> => t.lire<{ matchs: MatchIdee[] }>('idees/mes-matchs'),
  lireCartesMatcher: (e: { nombre: number }): Promise<{ cartes: CarteIdee[]; restantes: number }> =>
    t.lire<{ cartes: CarteIdee[]; restantes: number }>(`idees/matcher?nombre=${e.nombre}`),
  lireParametrageIdees: (): Promise<ReglagesIdeesApi> => t.lire<ReglagesIdeesApi>('parametrage/idees'),
  deposerIdee: (e: { titre: string; corps: string; enjeux: string[]; gains?: { texte: string | null; montantAnnuel: number | null }; visuel?: Fichier }): Promise<{ id: string }> =>
    t.ecrire<{ id: string }>('commandes/deposerIdee', 'POST', e),
  soutenirIdee: (e: { id: string }): Promise<void> => t.ecrire<undefined>('commandes/soutenirIdee', 'POST', e),
  passerIdee: (e: { id: string; passee: boolean }): Promise<void> => t.ecrire<undefined>('commandes/passerIdee', 'POST', e),
  commenterIdee: (e: { id: string; texte: string }): Promise<void> => t.ecrire<undefined>('commandes/commenterIdee', 'POST', e),
  incorporerIdee: (e: { id: string; titre: string; portefeuille: string; categorie: string }): Promise<{ initiative: string }> =>
    t.ecrire<{ initiative: string }>('commandes/incorporerIdee', 'POST', e),
  ecarterIdee: (e: { id: string; motif: string; explication: string | null; rattacheeA: string | null }): Promise<void> => t.ecrire<undefined>('commandes/ecarterIdee', 'POST', e),
  remettreALEtude: (e: { id: string }): Promise<void> => t.ecrire<undefined>('commandes/remettreALEtude', 'POST', e),
  archiverIdees: (e: { ids: string[]; motif?: string }): Promise<void> => t.ecrire<undefined>('commandes/archiverIdees', 'POST', e),
  restaurerIdee: (e: { id: string }): Promise<void> => t.ecrire<undefined>('commandes/restaurerIdee', 'POST', e),
  supprimerIdee: (e: { id: string; motif: string }): Promise<void> => t.ecrire<undefined>('commandes/supprimerIdee', 'POST', e),
  modifierParametrageIdees: (e: { dureeVieJours: number; rappelJours: number }): Promise<void> => t.ecrire<undefined>('commandes/modifierParametrageIdees', 'POST', e),
})
export type ApiIdees = ReturnType<typeof creerApiIdees>
export const useApiIdees = (): ApiIdees => creerApiIdees(useApi())
