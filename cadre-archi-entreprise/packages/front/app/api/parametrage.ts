import type { Transformation } from '~/utils/tags'
import type { RoleUtilisateur } from '~/utils/utilisateurs'
import type {
  AccesUtilisateursApi, ApercuCoutEquipeApi, ApercuEcartEquipesApi, BilanEnvoiAlertesApi, EcartEquipesApi, EquipesApi, ExtensionsActivesApi, LecturePersonnesApi,
  ApercuJeuDonneesApi, ParametrageApi, PortefeuilleApi, PreferencesNotificationsApi, ReglagesNotificationsApi, ResultatChargementJeuApi, ResultatRecherchePersonnes, ResumeExportReferentielApi, VueLicenceApi,
} from './parametrage.types'
import type { TransportApi } from './transport'

/**
 * Client d'API du paramétrage : personnes, équipes, portefeuilles, notifications, licence, extensions, export du référentiel et transformation des tags.
 * Seul endroit où ces chemins et ces commandes sont écrits.
 */
export const PREFIXES = ['parametrage/personnes', 'parametrage/perimetres', 'personnes/', 'equipes', 'portefeuilles', 'notifications/', 'licence', 'extensions'] as const

/** Enveloppe et période d'une équipe : un champ nul est effacé (modification) ou omis (création). */
export type EnveloppeEquipe = {
  internes: number | null; coutInternes: number | null; externes: number | null; coutExternes: number | null; debut: string | null; fin: string | null
}
export type CommunEquipe = { libelle: string; portefeuille: string | null; personnes: number }
export type EntreeCreerEquipe = CommunEquipe & { [C in keyof EnveloppeEquipe]?: NonNullable<EnveloppeEquipe[C]> }
export type EntreeModifierEquipe = CommunEquipe & EnveloppeEquipe & { code: string; active: boolean }
export type EntreePortefeuille = { code: string; libelle: string; proprietaire: string | null; instance: string | null; plafondP1: number | null }

export const creerApiParametrage = (t: TransportApi) => ({
  // Personnes
  lirePersonnes: (): Promise<LecturePersonnesApi> => t.lire<LecturePersonnesApi>('parametrage/personnes'),
  lireAccesPersonnes: (): Promise<AccesUtilisateursApi> => t.lire<AccesUtilisateursApi>('parametrage/personnes/acces'),
  rechercherPersonnes: (e: { q: string }): Promise<ResultatRecherchePersonnes> => t.lire<ResultatRecherchePersonnes>(`personnes/recherche?q=${encodeURIComponent(e.q)}`),
  inviterPersonne: (e: { adresse: string; nom: string; role: RoleUtilisateur }): Promise<void> => t.ecrire<undefined>('parametrage/personnes', 'POST', e),
  changerRolePersonne: (e: { id: string; role: RoleUtilisateur }): Promise<void> => t.ecrire<undefined>(`parametrage/personnes/${encodeURIComponent(e.id)}`, 'PATCH', { role: e.role }),
  retirerPersonne: (e: { id: string }): Promise<void> => t.ecrire<undefined>(`parametrage/personnes/${encodeURIComponent(e.id)}`, 'DELETE'),

  // Équipes
  lireEquipes: (): Promise<EquipesApi> => t.lire<EquipesApi>('equipes'),
  lireEcartEquipes: (e: { trimestre: string }): Promise<EcartEquipesApi> => t.lire<EcartEquipesApi>(`equipes/ecart?trimestre=${encodeURIComponent(e.trimestre)}`),
  /** `requete` : paramètres déjà encodés (`trimestre=…&portefeuille=…&enveloppe=…`). */
  lireApercuEcartEquipes: (e: { requete: string }): Promise<ApercuEcartEquipesApi> => t.lire<ApercuEcartEquipesApi>(`equipes/ecart/apercu?${e.requete}`),
  /** `requete` : paramètres déjà encodés (`coutInternes=…&coutExternes=…`). */
  lireApercuCoutEquipe: (e: { requete: string }): Promise<ApercuCoutEquipeApi> => t.lire<ApercuCoutEquipeApi>(`equipes/apercu-cout?${e.requete}`),
  /** Rend le code que le serveur dérive du nom : l'écriture du TJM de l'équipe créée s'y adresse. */
  creerEquipe: (e: EntreeCreerEquipe): Promise<{ code: string }> => t.ecrire<{ code: string }>('commandes/creerEquipe', 'POST', e),
  modifierEquipe: (e: EntreeModifierEquipe): Promise<void> => t.ecrire<undefined>('commandes/modifierEquipe', 'POST', e),
  rattacherEquipe: (e: { texte: string; equipe: string }): Promise<{ lots: number }> => t.ecrire<{ lots: number }>('commandes/rattacherEquipe', 'POST', e),
  affecterEquipeInitiative: (e: { initiative: string; equipe: string | null }): Promise<void> => t.ecrire<undefined>('commandes/affecterEquipeInitiative', 'POST', e),

  // Portefeuilles
  lirePortefeuilles: (): Promise<ParametrageApi> => t.lire<ParametrageApi>('portefeuilles'),
  creerPortefeuille: (e: EntreePortefeuille): Promise<PortefeuilleApi> => t.ecrire<PortefeuilleApi>('commandes/creerPortefeuille', 'POST', e),
  modifierPortefeuille: (e: EntreePortefeuille): Promise<PortefeuilleApi> => t.ecrire<PortefeuilleApi>('commandes/modifierPortefeuille', 'POST', e),
  rattacherInitiative: (e: { id: string; portefeuille: string | null }): Promise<void> => t.ecrire<undefined>('commandes/rattacherInitiative', 'POST', e),

  // Notifications
  lireReglagesNotifications: (): Promise<ReglagesNotificationsApi> => t.lire<ReglagesNotificationsApi>('notifications/reglages'),
  lirePreferencesNotifications: (): Promise<PreferencesNotificationsApi> => t.lire<PreferencesNotificationsApi>('notifications/preferences'),
  configurerNotifications: (e: ReglagesNotificationsApi): Promise<ReglagesNotificationsApi> => t.ecrire<ReglagesNotificationsApi>('commandes/configurerNotifications', 'POST', e),
  definirPreferencesNotifications: (e: PreferencesNotificationsApi): Promise<PreferencesNotificationsApi> =>
    t.ecrire<PreferencesNotificationsApi>('commandes/definirPreferencesNotifications', 'POST', e),
  envoyerAlertes: (): Promise<BilanEnvoiAlertesApi> => t.ecrire<BilanEnvoiAlertesApi>('commandes/envoyerAlertes', 'POST', {}),

  // Licence, extensions, export, tags
  lireLicence: (): Promise<VueLicenceApi> => t.lire<VueLicenceApi>('licence'),
  lireExtensions: (): Promise<ExtensionsActivesApi> => t.lire<ExtensionsActivesApi>('extensions'),
  exporterReferentiel: (): Promise<ResumeExportReferentielApi> => t.ecrire<ResumeExportReferentielApi>('commandes/exporterReferentiel', 'POST', {}),
  /** Chargement d'un jeu de données (UX-E19) : aperçu sans rien modifier, puis remplacement complet du référentiel. */
  analyserJeuDonnees: (e: { nom: string; contenuBase64: string }): Promise<ApercuJeuDonneesApi> => t.ecrire<ApercuJeuDonneesApi>('commandes/analyserJeuDonnees', 'POST', e),
  chargerJeuDonnees: (e: { nom: string; contenuBase64: string; sauvegarde: boolean }): Promise<ResultatChargementJeuApi> => t.ecrire<ResultatChargementJeuApi>('commandes/chargerJeuDonnees', 'POST', e),
  transformerTags: (e: { type: 'initiative'; transformation: Transformation }): Promise<{ modifies: number }> => t.ecrire<{ modifies: number }>('commandes/transformerTags', 'POST', e),
})
export type ApiParametrage = ReturnType<typeof creerApiParametrage>
export const useApiParametrage = (): ApiParametrage => creerApiParametrage(useApi())
