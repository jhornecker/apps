import type { LigneMasse, SignalSaisie, TypeMasse } from '@cadre/domaine'
import type { DepsChat } from '../deps.ts'

/**
 * RG-SEG-06 : alertes et infos **agrégées**, calculées sur l'état après application complète des lignes `modifiee`, jamais bloquantes :
 * `plafond_p1_depasse_masse { portefeuille, plafond, nombre, ajoutees }` (un par portefeuille dépassé, `etatPlafond` sur **toutes** les initiatives visibles, Budget
 * actif seulement), `plafond_p1_respecte_masse { portefeuilles }` (si la priorité ou le portefeuille change), `statut_budget_incoherent_masse { nombre }`,
 * `lots_avant_demarrage_masse { nombre }`, puis `fondee_sur_donnees` et `alerte_non_bloquante` dès une alerte. Infos : `segment_fige { nombre }`,
 * `lignes_refusees_non_tentees`, `montants_arrondis` (une règle de pourcentage), `objets_disparus { nombre }`. **Bouchon du contrat** : le corps est écrit par dev-back.
 */
export const alertesMasse = async (
  deps: DepsChat, type: TypeMasse, lignes: readonly LigneMasse[], fondee: boolean,
): Promise<{ readonly alertes: SignalSaisie[]; readonly infos: SignalSaisie[] }> => {
  void deps
  void type
  void lignes
  void fondee
  return { alertes: [], infos: [] }
}
