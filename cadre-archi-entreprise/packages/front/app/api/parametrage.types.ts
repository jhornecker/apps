// Types de réponse du domaine « paramétrage » (personnes, équipes, portefeuilles, notifications, licence, extensions, export) : déplacés de `utils/` et des composants (LLD clients d'API § 2.2). Aucune règle ici.
import type { EntreeAnnuaire } from '../utils/annuaire'

/** Rôle d'un utilisateur de Cadre (codes neutres de l'IdP). */
export type RoleUtilisateur = 'architecte' | 'decideur' | 'responsable_production' | 'porteur' | 'lecteur'

/** Référentiel des équipes tel que `GET /equipes` le rend, et ce que les écrans en lisent (le serveur calcule capacités, usages et niveaux). */
export type EquipeApi = { code: string; libelle: string; portefeuille: string | null; personnes: number; active: boolean; initiatives: number; lots: number
  /** Enveloppe de coût (euros) et période (« AAAA-Tn »), nulles tant qu'elles ne sont pas renseignées ; `coutTrimestriel` est calculé par le serveur. */
  internes: number | null; coutInternes: number | null; externes: number | null; coutExternes: number | null; coutTrimestriel: number | null; debut: string | null; fin: string | null
  /** UX-E34 : TJM moyens propres de l'équipe (nul : hérite du portefeuille, puis du global) ; la valeur résolue vient de `GET /daily-rates`. */
  tjmInterne: number | null; tjmExterne: number | null }
export type GroupeEquipesApi = { portefeuille: string | null; libelle: string | null; capacite: number; equipes: readonly EquipeApi[] }
export type TexteNonReconnuApi = { texte: string; lots: number; initiatives: number }
export type EquipesApi = {
  groupes: readonly GroupeEquipesApi[]
  nonReconnues: readonly TexteNonReconnuApi[]
  droits: { declarer: boolean; rattacher: boolean }
  erreur: string | null
  source: 'fichier' | 'defaut'
}
/** Ce que dit la valeur d'équipe stockée sur une initiative ou un lot : une équipe déclarée, ou un ancien texte libre « non reconnu ». */
export type EquipeLueApi =
  | { genre: 'declaree'; code: string; libelle: string; portefeuille: string | null; active: boolean }
  | { genre: 'non_reconnue'; texte: string }
/** Équipe proposée à la saisie ; le serveur dit dans quel groupe elle tombe. */
export type ChoixEquipeApi = { code: string; libelle: string; portefeuille: string | null; groupe: 'portefeuille' | 'transverse' | 'autre' }
/** Écart entre la capacité fixée (Budget et Arbitrage) et le coût des équipes actives d'un trimestre, tel que `GET /equipes/ecart` le rend : un signal, calculé par le serveur. */
export type StatutEcartEquipes = 'aucune_equipe' | 'cout_non_renseigne' | 'capacite_non_fixee' | 'disponible' | 'depassement' | 'equilibre'
export type LigneEcartEquipesApi = { portefeuille: string; libelle: string; coutTrimestre: number | null; equipesSansCout: number; etpStaffes: number; coutAnnuel: number | null; capaciteAnnuelle: number | null; ecartAnnuel: number | null; statutAnnuel: StatutEcartEquipes; capaciteTrimestre: number | null; ecart: number | null; statut: StatutEcartEquipes }
/** Aperçu du voyant de la fenêtre d'enveloppe (`GET /equipes/ecart/apercu`) : calculé par le serveur, rien n'est stocké. */
export type ApercuEcartEquipesApi = { ligne: LigneEcartEquipesApi; voyant: 'vert' | 'rouge' | 'gris' }
/** Aperçu du coût facial de la fenêtre d'équipe (`GET /equipes/apercu-cout`). */
export type ApercuCoutEquipeApi = { coutTrimestriel: number | null }
export type EcartEquipesApi = { trimestre: string; portefeuilles: readonly LigneEcartEquipesApi[]; horsTrimestre: readonly string[] }
export type GesteUtilisateurApi = { permis: boolean; raison?: 'dernier_architecte' | 'propre_role' | 'sans_role' }
export type LignePersonneApi = {
  id: string
  nom: string
  adresse: string
  role: RoleUtilisateur | null
  origine: 'sso' | 'invite'
  derniereConnexion: string | null
  invitationEnvoyeeLe: string | null
  moi: boolean
  gestes: { changerRole: GesteUtilisateurApi; retirer: GesteUtilisateurApi }
}
export type LecturePersonnesApi = {
  client: string | null
  /** Instant du serveur : il fixe le « hier » et le « il y a 3 jours » (le navigateur ne lit pas sa propre horloge). */
  maintenant: string
  moi: string
  domaines: string[]
  aTraiter: LignePersonneApi[]
  personnes: LignePersonneApi[]
  total: number
  filtres: { role: RoleUtilisateur; nombre: number }[]
  roles: RoleUtilisateur[]
  roleParDefaut: RoleUtilisateur
}
export type AccesUtilisateursApi = { ouvert: boolean }
/** Paramétrage des portefeuilles et des origines tel que `GET /portefeuilles` le rend (L4-E01-F01). */
/** `instanceLien` : l'instance du portefeuille résolue en objet par le serveur (ID connu), sinon `null` : le texte `instance` reste affiché. */
export type PortefeuilleApi = { code: string; libelle: string; proprietaire: string | null; instance: string | null; instanceLien?: { id: string; titre: string } | null; plafondP1: number | null
  /** UX-E34 : TJM moyens propres du portefeuille (nul : hérite du global). */
  tjmInterne: number | null; tjmExterne: number | null }
export type ParametrageApi = { origines: readonly string[]; portefeuilles: readonly PortefeuilleApi[]; erreur: string | null; source: 'fichier' | 'defaut' }
/** Contrat de `GET /licence` (voir `VueLicence` côté API) : le front n'importe jamais le domaine. Aucun champ ne désigne une personne. */
export type AlerteLicenceApi = { code: string; gravite: 'information' | 'avertissement'; valeur?: number; seuil?: number }
export type PointHistoriqueApi = { mois: string; jour: string; nombre: number; palier: number; encours: boolean }
export type VueLicenceApi = {
  jour: string
  fenetreJours: number
  depuis: string
  courant: number
  palier: { rang: number; min: number; plafond: number | null; horsPaliers: boolean }
  paliers: readonly number[]
  historique: readonly PointHistoriqueApi[]
  alertes: readonly AlerteLicenceApi[]
  objetsExamines: number
  objetsIllisibles: number
}
/** Suggestion de `GET /personnes/recherche` : jamais d'adresse ni de rôle. */
export type PersonneTrouvee = { readonly id: string; readonly nom: string; readonly direction: string | null }
export type ResultatRecherchePersonnes = { readonly personnes: readonly PersonneTrouvee[]; readonly annuaireActif: boolean }

// --- Notifications (UX-E15) ---
export type RegleNotificationApi = { actif: boolean; delaiJours: number; destinataires: string[] }
export type ReglagesNotificationsApi = {
  adrAvantRevue: RegleNotificationApi
  revueProche: RegleNotificationApi
  dossierIncomplet: RegleNotificationApi & { seuil: number }
  resumeHebdo: { actif: boolean; jour: number }
  domaineMail: string | null
  annuaire: EntreeAnnuaire[]
}
export type PreferencesNotificationsApi = { alertes: boolean; mode: 'immediat' | 'hebdomadaire' }
export type BilanEnvoiAlertesApi = { alertesEnvoyees: number; resumesEnvoyes: number; coupes: number; sansAdresse: string[]; echecs: number; interrompu: boolean }

// --- Extensions, export du référentiel ---
export type ExtensionsActivesApi = { actives: readonly string[] }
export type ResumeExportReferentielApi = { nom: string; type: string; contenuBase64: string; taille: number; genereLe: string; totalObjets: number; fichiers: number; ignores: number }

/** Aperçu d'un jeu de données à charger (UX-E19) : effectifs actuels et après chargement ; rien n'est modifié. */
export type ApercuJeuDonneesApi = { nom: string; taille: number; valide: boolean; totalAvant: number; totalApres: number; rejetes: number; lignes: { type: string; avant: number; apres: number }[] }
/** Résultat du remplacement : objets chargés et supprimés, et la sauvegarde de l'existant (zip) si elle a été demandée. */
export type ResultatChargementJeuApi = { charges: number; supprimes: number; sauvegarde?: ResumeExportReferentielApi | undefined }
