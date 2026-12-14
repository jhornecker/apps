import { err, ok, MAX_DONNEES_MAITRES, nomNormalise, plafondAtteint, type DmId, type DonneeMaitre, type Result, type ErreurMetier } from '@cadre/domaine'
import { extensionsActives, type DepsExtensions } from '../extensions.ts'
import type { DepotObjets } from '../ports/depot-objets.ts'
import { charger, type ErreurCommande } from './commun.ts'

// Socle des commandes de données maîtres (UX-E23, LLD docs/lld/donnees-maitres.md § 3). Aucun droit ici : chaque use case appelle `autoriser` d'abord.

/** Chaque use case de données maîtres exige l'extension Architecture (comme la rubrique du menu) : sinon `extension_inactive`. */
export const exigerArchitecture = (deps: DepsExtensions): Result<true, ErreurMetier> =>
  extensionsActives(deps).includes('architecture') ? ok(true) : err({ code: 'extension_inactive', extension: 'architecture' })

/** Toutes les données du dépôt, typées. */
export const toutesLesDonnees = async (depot: DepotObjets): Promise<readonly DonneeMaitre[]> =>
  (await depot.lister('donnee_maitre')).filter((o): o is DonneeMaitre => o.type === 'donnee_maitre')

/** Lit une donnée (l'ID est validé par son motif avant toute lecture). */
export const chargerDonnee = (depot: DepotObjets, id: string): Promise<Result<DonneeMaitre, ErreurCommande>> => charger(depot, id, 'donnee_maitre')

/** RG-DM-03 : refus si le plafond de données actives est atteint. */
export const refusPlafond = (donnees: readonly DonneeMaitre[]): ErreurMetier | null =>
  plafondAtteint(donnees.filter((d) => d.statut === 'active').length) ? { code: 'plafond_donnees_maitres', max: MAX_DONNEES_MAITRES } : null

/** Titre unique parmi les données actives, sans casse ni accents (`titre_deja_pris`) ; `sauf` : la donnée elle-même. */
export const refusTitrePris = (donnees: readonly DonneeMaitre[], titre: string, sauf?: DmId): ErreurMetier | null =>
  donnees.some((d) => d.statut === 'active' && d.id !== sauf && nomNormalise(d.titre) === nomNormalise(titre)) ? { code: 'titre_deja_pris', titre } : null
