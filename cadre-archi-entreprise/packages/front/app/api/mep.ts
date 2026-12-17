import type { DecisionComite, EtatPointApi, RubriqueMepApi, TypeDocument } from '~/utils/mep'
import type { ReleaseApi, VueInitiativeMepApi, VueSeanceApi } from './mep.types'
import type { TransportApi } from './transport'

/** Client d'API des mises en production et du comité de mise en production (UX-E16). Les chemins `objets/:id/mises-en-production` et `instances/:seance/mises-en-production` ne se distinguent pas par un préfixe : aucun préfixe à garder. */
export const PREFIXES = [] as const

/** Champs d'une release à écrire ; `null` efface un champ, une clé absente est inchangée (à la modification). */
export type ChampsRelease = { version?: string; lot?: string | null; prevue?: string | null; reelle?: string | null; heureBascule?: string | null; commentaire?: string }
export type EntreeDeciderRelease = {
  release: string; seance: string; decision: DecisionComite
  /** Non-conformité ouverte par un rejet. */
  nc?: { intitule: string; description: string; bloquante: boolean }
  /** Réserves d'une acceptation sous réserve : chacune devient une action suivie de la séance. */
  reserves?: { libelle: string; responsable: string | { annuaire: string }; echeance: string }[]
}

export const creerApiMep = (t: TransportApi) => ({
  lireMisesEnProduction: (e: { id: string }): Promise<VueInitiativeMepApi> => t.lire<VueInitiativeMepApi>(`objets/${encodeURIComponent(e.id)}/mises-en-production`),
  lireSeanceMep: (e: { seance: string }): Promise<VueSeanceApi> => t.lire<VueSeanceApi>(`instances/${encodeURIComponent(e.seance)}/mises-en-production`),
  definirDocumentGouvernance: (e: { initiative: string; type: TypeDocument; url: string; libelle: string }): Promise<void> =>
    t.ecrire<undefined>('commandes/definirDocumentGouvernance', 'POST', e),
  /** Rend l'initiative écrite : l'identifiant de la release ajoutée est celui de la dernière. */
  ajouterRelease: (e: { initiative: string; version: string } & Omit<ChampsRelease, 'version'>): Promise<{ releases?: Pick<ReleaseApi, 'id'>[] }> =>
    t.ecrire<{ releases?: Pick<ReleaseApi, 'id'>[] }>('commandes/ajouterRelease', 'POST', e),
  modifierRelease: (e: { release: string } & ChampsRelease): Promise<void> => t.ecrire<undefined>('commandes/modifierRelease', 'POST', e),
  inscrireRelease: (e: { release: string; seance: string }): Promise<void> => t.ecrire<undefined>('commandes/inscrireRelease', 'POST', e),
  retirerInscription: (e: { release: string }): Promise<void> => t.ecrire<undefined>('commandes/retirerInscription', 'POST', e),
  deciderRelease: (e: EntreeDeciderRelease): Promise<void> => t.ecrire<undefined>('commandes/deciderRelease', 'POST', e),
  requalifierNc: (e: { nc: string; bloquante: boolean }): Promise<void> => t.ecrire<undefined>('commandes/requalifierNc', 'POST', e),
  /** Le comité ouvre une non-conformité sur l'initiative, hors rejet (bloquante : refuse toute nouvelle inscription tant qu'elle n'est pas levée). */
  ouvrirNcComite: (e: { initiative: string; release?: string; intitule: string; description?: string; bloquante: boolean }): Promise<void> => t.ecrire<undefined>('commandes/ouvrirNcComite', 'POST', e),
  /** Fiche de passage (UX-E37) : `etat: null` retire la réponse ; `point` est l'id du point ou la clé de ligne `<id>.<document>`. */
  marquerPointPassage: (e: { release: string; seance: string; point: string; etat: EtatPointApi | null; note?: string }): Promise<void> => t.ecrire<undefined>('commandes/marquerPointPassage', 'POST', e),
  ajouterEntreePassage: (e: { release: string; seance: string; rubrique: RubriqueMepApi; libelle: string; etat?: EtatPointApi }): Promise<void> => t.ecrire<undefined>('commandes/ajouterEntreePassage', 'POST', e),
  retirerEntreePassage: (e: { release: string; seance: string; entree: string }): Promise<void> => t.ecrire<undefined>('commandes/retirerEntreePassage', 'POST', e),
  leverNcComite: (e: { nc: string }): Promise<void> => t.ecrire<undefined>('commandes/leverNcComite', 'POST', e),
})
export type ApiMep = ReturnType<typeof creerApiMep>
export const useApiMep = (): ApiMep => creerApiMep(useApi())
