/**
 * Chat assistant (L3-E01) : types du contrat d'API (le front n'importe pas le domaine), analyse du flux SSE, mémorisation de
 * l'état du panneau. Logique pure : testée sans navigateur.
 */

/** Choix regroupés d'une question (ex. « capex » → « Capex · interne », « Capex · externe ») ; chaque choix du groupe figure aussi dans `choix`. */
export type GroupeChoixApi = { libelle: string; choix: readonly string[] }
/**
 * `extrait` : le passage de la source qui motive la question (retrouvé littéralement par le serveur, à afficher échappé) ; `groupes` : les choix regroupés
 * (UX-E13-L3). Absents d'une conversation d'avant : sans extrait, sans groupe.
 */
export type BlocQuestion = { type: 'question'; question: string; choix: readonly string[]; extrait?: ExtraitAppuiApi | null; groupes?: readonly GroupeChoixApi[] }
/**
 * Un geste proposé par le serveur (UX-E13-L3) : code neutre (`ouvrir_qualification`) et initiative concernée ; le texte du bouton est dans `locales/fr`.
 * `FilChat` le rend en lien vers l'onglet Qualification de la fiche.
 */
export type BlocAction = { type: 'action'; code: 'ouvrir_qualification'; objet: string }
export type BlocProposition = { type: 'proposition'; proposition: string }
/** Résultat d'une saisie confirmée (« C'est enregistré … ») : posé par le serveur, jamais par le modèle (UX-E13-L1). */
export type BlocResultat = { type: 'resultat'; proposition: string }
/** Question de correspondance posée par le serveur pour une valeur inconnue (UX-E13-L2, F04) : `correspondance` est un `COR-n` de `ConversationVueApi.correspondances`. */
export type BlocCorrespondance = { type: 'correspondance'; correspondance: string }
/**
 * Question directe posée par le serveur sur un tableau (UX-E13-L5) : `question` est un `QST-n` de `ConversationVueApi.questions`, `lecture` le `TAB-n` qui la porte.
 * Le texte vient de `chat.question.*` (code et choix neutres), jamais du serveur.
 */
export type BlocQuestionTableau = { type: 'question_tableau'; lecture: string; question: string }
export type BlocChat = BlocQuestion | BlocAction | BlocProposition | BlocResultat | BlocCorrespondance | BlocQuestionTableau

/**
 * Contexte de la page envoyé avec un message (UX-E13-L1, F01) : miroir de `ContextePageEntree`. Le serveur le revalide ; rien d'autre n'est
 * envoyé (aucun texte libre de la page).
 */
export type ContextePageApi =
  | { page: 'fiche'; objet: string; onglet?: string }
  | { page: 'liste'; type: string; statut?: string; filtres?: Record<string, string> }
  | { page: 'campagne'; campagne: string }
  | { page: 'autre' }

/** Valeur montrée sur une carte de modification : typée, mise en forme par le front (Intl, i18n), jamais un libellé du serveur. */
export type ValeurAfficheeApi =
  | { genre: 'vide' }
  | { genre: 'texte'; texte: string }
  | { genre: 'texte_long'; extrait: string; longueur: number }
  | { genre: 'code'; code: string }
  | { genre: 'codes'; codes: readonly string[] }
  | { genre: 'nombre'; nombre: number }
  | { genre: 'montant'; euros: number }
  | { genre: 'trimestre'; trimestre: string }
  | { genre: 'date'; date: string }
  | { genre: 'liste'; elements: readonly string[] }
  | { genre: 'sous_enveloppes'; lignes: readonly { montant: number; nature: 'capex' | 'opex'; source: 'interne' | 'externe'; libelle: string | null }[]; total: number }
  | { genre: 'run'; annuel: number; nature: 'licences' | 'tma' | 'hebergement' | 'autre'; debut: 'livraison' | 'demarrage' }
  | { genre: 'reference'; id: string; titre: string | null }

/** Remplir depuis une source (UX-E13-L3) : le genre de la source (texte collé, document déposé, réponses de la Qualification). */
export type GenreSourceApi = 'texte_colle' | 'document' | 'qualification'
/** Les questions de la Qualification (serveur : `QUESTIONS_QUALIFICATION`) ; libellé `qualification.question.<q>`. */
export type QuestionQualificationApi = 'enjeu' | 'sponsor' | 'nature' | 'perimetre' | 'donnees' | 'utilisateurs' | 'realisation' | 'integrations' | 'contraintes' | 'dureeDeVie'
/** Où le serveur a retrouvé l'extrait : le message, un passage du document (« diapositive 3 », « § Budget »), ou une réponse de la Qualification (`validee` : réponse validée par un humain). */
export type RepereSourceApi = { genre: 'message' } | { genre: 'passage'; repere: string } | { genre: 'question'; question: QuestionQualificationApi; validee: boolean }
/** Un extrait **retrouvé littéralement** dans la source par le serveur : une donnée, à afficher échappée (jamais `v-html`). */
export type ExtraitAppuiApi = { extrait: string; repere: RepereSourceApi }
/** Ce qui fonde une ligne remplie depuis une source ; `motif` (F07 : pourquoi cette note) nul pour F06 ; `remplace` : la ligne remplace une valeur déjà saisie. */
export type AppuiSaisieApi = { extraits: readonly ExtraitAppuiApi[]; motif: string | null; remplace: boolean }
/** Pourquoi le serveur a écarté un champ lu dans la source ; libellé `chat.source.ecartee.<raison>`. */
export type RaisonEcartSourceApi = 'extrait_introuvable' | 'champ_hors_cible' | 'valeur_illisible' | 'appui_insuffisant' | 'a_preciser' | 'contradiction' | 'deja_a_cette_valeur'
/** Source d'une modification : posée par le serveur, sans le texte de la source. `nonTrouves`, `ecartees` et `contradictions` sont déjà triés et bornés. */
export type SourceSaisieApi = {
  lecture: string
  genre: GenreSourceApi
  fichier: string | null
  nom: string | null
  nonTrouves: readonly string[]
  ecartees: readonly { champ: string; raison: RaisonEcartSourceApi }[]
  contradictions: readonly { champ: string; extraits: readonly ExtraitAppuiApi[] }[]
  /** Ce qui a été lu, en nombres (diapositives, paragraphes, réponses) : « 8 diapositives lues » ; jamais un texte de la source. */
  lus: number
  /** Dont réponses de la Qualification non validées (0 hors Qualification) : « 10 réponses lues, dont 1 non validée ». */
  nonValidees: number
}

/** Une ligne « avant → après » ; `derive` : ligne calculée par le serveur (ex. coût total demandé), pas demandée. `appui` : les extraits de la source (UX-E13-L3), nul hors source. */
export type LigneSaisieApi = { champ: string; avant: ValeurAfficheeApi; apres: ValeurAfficheeApi; derive: boolean; note: SignalSaisieApi | null; appui: AppuiSaisieApi | null }
/** Alerte, information ou note de ligne : code neutre et paramètres ; le texte est dans `locales/fr` (`chat.modification.signal.<code>`). */
export type SignalSaisieApi = { code: string; parametres: Readonly<Record<string, string | number>> }
export type BilanEtapeApi = { commande: string; statut: 'appliquee' | 'inchangee' | 'echec' | 'non_tentee'; erreur: { code: string; chemin?: string; detail?: string } | null }
/** Modification proposée telle que le front la lit (sans l'empreinte ni les changements normalisés, qui restent au serveur). */
export type ModificationVueApi = {
  cible: string
  type: string
  titre: string
  lignes: readonly LigneSaisieApi[]
  alertes: readonly SignalSaisieApi[]
  infos: readonly SignalSaisieApi[]
  bilan: readonly BilanEtapeApi[]
  /** Source de la modification (UX-E13-L3) ; nulle pour une saisie par consigne. */
  source: SourceSaisieApi | null
}

/** Choix de l'utilisateur à une question de correspondance (UX-E13-L2) : une valeur existante, la création de la valeur dite, ou rien. */
export type ChoixCorrespondanceApi = { genre: 'existante'; code: string } | { genre: 'creer' } | { genre: 'aucune' }
/** Valeur inconnue et choix retenu, rendus par le serveur (UX-E13-L2) : le front n'en calcule rien. */
export type CorrespondanceVueApi = {
  id: string
  type: string
  champ: string
  /** La valeur telle qu'elle a été dite : une donnée, affichée échappée. */
  brut: string
  famille: 'parametrable' | 'fixe'
  parametre: 'portefeuilles' | 'origines' | null
  /** Objet visé : visible et chargé, ou, pour une création, l'objet proposé (`id` nul : la question vient d'une création). */
  objet: { type: string; id: string | null; titre: string | null }
  /** La valeur la plus proche calculée par le serveur (liste fixe : proximité ; paramétrable : rapprochement lexical, sinon nulle), toujours dans `existantes`, en tête. */
  proche: string | null
  /** Valeurs au choix, 100 au plus (alphabétique pour une liste paramétrable, énumération pour une liste fixe, la proche en tête) ; `nombre` : initiatives visibles qui la portent, nul pour une liste fixe ou un autre type. */
  existantes: readonly { code: string; nombre: number | null }[]
  /** Paramétrable seulement : création offerte (`code`, `libelle`) ou raison (`chat.correspondance.raison.<raison>`). Liste fixe : nulle. */
  creation: { possible: boolean; raison: 'non_autorise' | 'sans_commande' | 'parametrage_non_modifiable' | 'libelle_invalide' | null; code: string | null; libelle: string | null } | null
  occurrences: number
  statut: 'en_attente' | 'retenue' | 'refusee' | 'remplacee'
  choix: ChoixCorrespondanceApi | null
  creeLe: string
}
/** Écriture faite avant les commandes de la saisie (création d'un portefeuille retenue par une correspondance). */
export type PrealableApi = { genre: 'creer_portefeuille'; code: string; libelle: string; correspondance: string }
/** Un objet de la carte de création : champs demandés puis valeurs posées par le serveur (`derive`), `avant` toujours `vide`. */
export type ObjetCreeApi = {
  cle: string
  type: string
  titre: string
  lignes: readonly LigneSaisieApi[]
  liens: readonly { type: string; cible: string; titre: string | null }[]
  alertes: readonly SignalSaisieApi[]
  infos: readonly SignalSaisieApi[]
}
/** Création proposée telle que le front la lit (sans les compléments normalisés, qui restent au serveur) ; `bilan` : préalables, créations, compléments. */
export type CreationVueApi = { objets: readonly ObjetCreeApi[]; bilan: readonly BilanEtapeApi[] }

export type MessageVueApi =
  /** `tableauMasque` : le message porte un tableau collé, lu par le serveur et non transmis au modèle (mention « tableau lu par Cadre, non transmis à l'assistant »). */
  | { role: 'utilisateur'; date: string; texte: string; fichiers: readonly string[]; tableauMasque: boolean }
  | { role: 'assistant'; date: string; texte: string; outils: readonly string[]; blocs: readonly BlocChat[]; coupee: boolean }

/** `retireLe` (UX-E13-L6, § 22) : non nul, le fichier est retiré : il garde son rang et son nom, son contenu n'est plus lu ; la puce dit « fichier retiré » et n'offre plus de geste. */
export type FichierVueApi = { id: string; nom: string; format: string; taille: number; caracteres: number; deposeLe: string; retireLe: string | null }

export type ChampSynthese = { nom: string; valeur: string; genre: 'texte' | 'texte_long' | 'choix' | 'nombre' | 'liste'; choix?: readonly string[]; obligatoire: boolean }
export type ObjetSynthese = {
  cle: string
  type: string
  titre: string
  champs: readonly ChampSynthese[]
  liens: readonly { type: string; cible: string; titre: string | null }[]
  defauts: readonly { nom: string; valeur: string }[]
  avertissements: readonly { code: string; detail?: string }[]
}
// --- Mise à jour en masse par segment (UX-E13-L4) : miroir de `MasseVue` côté serveur ---------------------------------------

/** Règle de la consigne : une valeur fixe, un pourcentage (montant, run, sous-enveloppes), ou un décalage en trimestres. Calculée par le serveur, jamais par le front. */
export type RegleMasseApi =
  | { genre: 'valeur' }
  | { genre: 'pourcentage'; pct: number; nature: 'capex' | 'opex' | 'toutes' | null }
  | { genre: 'decalage'; trimestres: number }

/** Valeur normalisée d'une consigne : code, nombre, euros, trimestre `AAAA-Tn`, liste, sous-enveloppes ou run. Sa mise en forme suit `ValeurSaisie`. */
export type ValeurNormaliseeApi = string | number | boolean | null | readonly string[] | Readonly<Record<string, unknown>> | readonly Readonly<Record<string, unknown>>[]

/** Un champ de la consigne ; `valeur` est nulle pour une règle (et pour effacer le champ). */
export type ConsigneChampApi = { champ: string; regle: RegleMasseApi; valeur: ValeurNormaliseeApi }

/** Le segment tel que le serveur l'a résolu : d'où il vient (page, filtre, liste), le type, le statut et les filtres (codes). */
export type SegmentMasseApi = { origine: 'page' | 'filtre' | 'liste'; type: string; statut: string | null; filtres: Readonly<Record<string, string>> }

// --- Mise à jour en masse depuis une source libre (UX-E13-L5) : miroir de `SourceMasseVue` et des questions ---------------------

export type RoleColonneApi = 'identifiant' | 'titre' | 'champ' | 'ignoree'
export type EtatColonneApi = 'sure' | 'incertaine' | 'refusee'
/** Pourquoi une colonne est incertaine (une question directe) ou non utilisée (dite en détail) ; le texte est `chat.masse.source.colonne.<raison>`. */
export type RaisonColonneApi =
  | 'unite_contradictoire' | 'jour_mois_indecidable' | 'sous_enveloppes_a_preciser' | 'entete_incertain' | 'type_a_confirmer'
  | 'champ_inconnu' | 'champ_en_double' | 'trop_de_champs' | 'valeurs_illisibles' | 'colonne_sensible' | 'colonne_masquee' | 'sans_champ' | 'trop_de_colonnes_douteuses'
/** Une colonne de la source : un en-tête (donnée de l'utilisateur, affichée échappée), jamais une cellule ni un profil. */
export type ColonneSourceApi = {
  rang: number
  entete: string
  role: RoleColonneApi
  champ: string | null
  etat: EtatColonneApi
  raison: RaisonColonneApi | null
  unite: 'euros' | 'milliers_euros' | 'millions_euros' | null
  format: 'jour_mois' | 'mois_jour' | 'iso' | 'trimestre' | null
}
/** Comptes **servis** : `lues = sures + problemes + nonModifiables + inchangees + sansCorrespondance` ; le front ne somme jamais. */
export type ComptesSourceApi = {
  lues: number
  sures: number
  problemes: number
  decisions: number
  nonModifiables: number
  inchangees: number
  sansCorrespondance: number
  /** Lignes que l'utilisateur a choisi d'ignorer (comptées à part de « sans objet dans Cadre »). */
  ignorees: number
  /** UX-E13-L6 : lignes à créer (`MasseVueApi.creations`) ; valeurs écartées faute de preuve ; lignes non reprises ; lignes de données des feuilles retenues (servis par le code). */
  aCreer: number
  ecartees: number
  nonReprises: number
  lignesFeuille: number
  /** UX-E13-L6 (§ 6.6) : les comptes **par type**, dans l'ordre des dépendances (vide pour une source d'avant) ; les liens sont comptés à part. Le front ne somme rien. */
  parType: readonly { type: TypeTableauApi; comptes: Omit<ComptesSourceApi, 'parType' | 'liens'> }[]
  liens: { aCreer: number; existants: number; ecartes: number; nonTentes: number }
  /** Lignes du fichier d'arbitrage (à arbitrer et sans correspondance) : le n de « Télécharger le fichier (n lignes) ». */
  lignesFichier: number
  colonnesUtilisees: number
  colonnesIncertainesIgnorees: number
}
/** La source d'une masse telle que le client la lit : **sans** les lignes à arbitrer (elles ne sortent que dans le fichier d'arbitrage). */
export type SourceMasseApi = {
  lecture: string
  genre: 'texte_colle' | 'document'
  fichier: string | null
  nom: string | null
  feuille: string | null
  type: string
  colonnes: readonly ColonneSourceApi[]
  comptes: ComptesSourceApi
  /** « En-tête → champ » des colonnes utilisées (l'accord a été vérifié par le serveur). */
  associations: readonly { rang: number; entete: string; champ: string }[]
  /** `fichier` : plus de 5 décisions, le fichier à modifier est proposé (`gestes.telecharger`) ; `chat` : des questions directes ; `aucun` sinon, ou pour un fichier d'arbitrage redéposé. */
  arbitrage: 'aucun' | 'chat' | 'fichier'
  depuisArbitrage: boolean
  /** UX-E13-L6 : `cellules` (preuve par cellule) ; `profils` (L5). Une source `cellules` n'a ni colonnes ni profils : ses associations viennent du plan prouvé. */
  methode: 'profils' | 'cellules'
  /** Valeurs écartées faute de preuve : cellule, champ, raison (jamais le texte du modèle ni celui de la cellule). */
  ecartees: readonly ValeurEcarteeApi[]
  /** Plages de lignes non reprises, avec leur raison ; `selonAssistant` : non vérifiée par le code. */
  nonReprises: readonly PlageNonRepriseApi[]
  /** Feuilles vues et non utilisées, avec leur nombre de lignes. */
  feuillesIgnorees: readonly { nom: string; lignes: number }[]
  /** Types traités, dans l'ordre des dépendances (la carte a une section par type) ; vide pour une source d'avant. */
  types: readonly TypeTableauApi[]
}

/** Types qu'un tableau peut porter (UX-E13-L6, § 6.1) ; le texte est `fiche.type.<type>`. */
export type TypeTableauApi = 'initiative' | 'application' | 'decision' | 'nc' | 'capacite' | 'regle' | 'enjeu' | 'gap' | 'instance' | 'lot' | 'portefeuille'
export type CelluleRefApi = { feuille: string; colonne: number; ligne: number }
export type RaisonEcartCelluleApi = 'cellule_hors_source' | 'cellule_vide' | 'brut_different' | 'hors_ligne' | 'calcul_non_permis' | 'champ_inconnu' | 'sans_identite'
export type RaisonNonRepriseApi = 'total' | 'titre' | 'vide' | 'type_non_pris' | 'hors_sujet' | 'non_lue' | 'sans_objet' | 'deja_dans_cadre' | 'dependance_non_creee'
export type ValeurEcarteeApi = { cellule: CelluleRefApi | null; champ: string | null; raison: RaisonEcartCelluleApi }
export type PlageNonRepriseApi = { feuille: string; de: number; a: number; raison: RaisonNonRepriseApi | null; selonAssistant: boolean }

/** Un choix d'une question directe : une clé neutre dont le front tire le libellé ; un candidat porte son objet et son titre (objets visibles seulement). */
export type ChoixQuestionApi = { cle: string; objet: string | null; titre: string | null }
/**
 * Question directe posée par le serveur (D-L5-9) : une phrase en clair (`chat.question.<code>`), des boutons (`chat.question.<code>.choix.<cle>`), une à la fois.
 * `colonne` : une colonne douteuse (code parmi les raisons incertaines) ; `ligne` : un problème de ligne. Réponse : `ReponseQuestionApi`.
 */
export type QuestionTableauApi = {
  id: string
  lecture: string
  /** `lecture` (UX-E13-L6) : une question sur la lecture elle-même, ni colonne ni ligne. */
  nature: 'colonne' | 'ligne' | 'lecture'
  code: 'lecture_partielle' | 'sans_objet' | 'unite_contradictoire' | 'jour_mois_indecidable' | 'sous_enveloppes_a_preciser' | 'entete_incertain' | 'type_a_confirmer' | 'nom_ambigu' | 'nom_proche' | 'id_nom_incoherents' | 'valeur_illisible' | 'double_dans_source'
  colonne: number | null
  entete: string | null
  ligne: number | null
  champ: string | null
  brut: string | null
  /** Type d'objet des lignes (problème d'identité), nul pour une colonne : pour dire « quelle initiative ? ». */
  type: string | null
  choix: readonly ChoixQuestionApi[]
  /** La clé retenue ; nulle tant que la question attend. */
  reponse: string | null
  /** `lecture_partielle` : « 800 lignes lues sur 2 000. » (servi) ; nul sinon. */
  progression: { lues: number; total: number } | null
  /** `sans_objet` : lignes sans objet dans Cadre, par type, dans l'ordre des dépendances (servi : le front ne somme rien) ; vide sinon. */
  parType: readonly { type: TypeTableauApi; nombre: number }[]
}
/** Réponse cliquée à une question directe : `choix` est une clé de `QuestionTableauApi.choix`. Part avec `POST chat/messages` (champ `reponseQuestion`). */
export type ReponseQuestionApi = { lecture: string; question: string; choix: string }

/** D'où vient la masse : un segment (L4) ou un tableau lu par le serveur (L5). */
export type OrigineMasseApi =
  | { genre: 'segment'; segment: SegmentMasseApi; consigne: readonly ConsigneChampApi[] }
  | { genre: 'source'; source: SourceMasseApi }

export type RaisonLigneMasseApi =
  | 'non_autorise' | 'pas_sur_cet_objet' | 'statut_final' | 'etat_incompatible' | 'exercice_clos' | 'champ_non_modifiable' | 'transition_interdite'
  | 'regle_inapplicable' | 'valeur_refusee' | 'valeur_illisible'
export type MotifInchangeApi = 'deja_a_cette_valeur' | 'sans_valeur'

/** Ce que devient une ligne à la confirmation ; nul à l'aperçu. */
export type BilanLigneMasseApi = { statut: 'appliquee' | 'inchangee' | 'conflit' | 'echec' | 'non_tentee'; etapes: readonly BilanEtapeApi[]; erreur: { code: string; chemin?: string; detail?: string } | null }

/** Une ligne de la masse, sans l'empreinte ni les valeurs cibles (qui restent au serveur). `rang` : nul pour un segment. */
export type LigneMasseApi = {
  cible: string
  /** UX-E13-L6 : type de l'objet de la ligne ; nul pour une ligne d'avant (le préfixe de `cible` le dit). */
  type: TypeTableauApi | null
  rang: number | null
  titre: string
  issue: 'modifiee' | 'inchangee' | 'refusee'
  raison: RaisonLigneMasseApi | null
  motif: MotifInchangeApi | null
  champ: string | null
  valeurs: readonly { champ: string; avant: ValeurAfficheeApi; apres: ValeurAfficheeApi }[]
  bilan: BilanLigneMasseApi | null
}

export type ComptesMasseApi = { lignes: number; modifiees: number; inchangees: number; refusees: number; /** UX-E13-L6 : objets à créer (`MasseVueApi.creations`). */ creations: number }
export type BilanMasseApi = { appliquees: number; inchangees: number; conflits: number; echecs: number; nonTentees: number; refusees: number; /** Servi : conflits + échecs + non tentées ; le client ne somme pas. */ nonAppliquees: number; /** UX-E13-L6 : objets créés et liens ajoutés à l'application. */ creees: number; liensCrees: number }

/** Classe d'une ligne pour le filtre : celle que l'écran montre (échec ou conflit, refusée, non tentée, modifiée, inchangée). */
export type ClasseLigneMasseApi = 'echec' | 'refusee' | 'non_tentee' | 'modifiee' | 'inchangee'
export type EffectifsMasseApi = Readonly<Record<ClasseLigneMasseApi | 'toutes', number>>

/** Masse telle que le front la lit : première page de lignes (100, dans l'ordre servi), nombre de pages, effectifs par classe. */
export type MasseVueApi = {
  origine: OrigineMasseApi
  comptes: ComptesMasseApi
  alertes: readonly SignalSaisieApi[]
  infos: readonly SignalSaisieApi[]
  traitees: number
  bilan: BilanMasseApi | null
  /** L'arrêt a été demandé (`arreterMasse`) : l'application s'arrête à la fin du paquet en cours. */
  arretDemande: boolean
  /** Gestes servis : `arreter` permis seulement quand la proposition est `en_cours` et que l'arrêt n'est pas déjà demandé ; `reprendre` quand le serveur accepterait « Reprendre » (interrompue ou arrêtée reprenable, ou orpheline). Le front ne les déduit pas. */
  gestes: { arreter: boolean; reprendre: boolean; /** Le fichier d'arbitrage est prêt (`GET chat/conversations/:id/propositions/:p/arbitrage.xlsx`) ; jamais vrai pour un segment. */ telecharger: boolean }
  lignes: readonly LigneMasseApi[]
  /** UX-E13-L6 : première page des objets à créer (100, dans l'ordre servi : une section par type, dans l'ordre des dépendances) ; le reste par `GET …/lignes?issue=a_creer`. */
  creations: readonly LigneCreationApi[]
  pagesCreations: number
  /** UX-E13-L6 : liens à ajouter (section « Liens », en dernier) ; jamais retirés. */
  liens: readonly LigneLienApi[]
  pages: number
  effectifs: EffectifsMasseApi
  /** Servi : `resume` au-delà de 20 lignes (tableau replié sous « Voir le détail »), sinon `complet`. Le front ne décide pas. */
  affichage: 'resume' | 'complet'
}

/** Une page de lignes (`GET /chat/conversations/:id/propositions/:proposition/lignes?page=&issue=`). `total` : lignes du filtre ; `pages` : 1 au moins. */
export type PageLignesMasseApi = { page: number; pages: number; total: number; lignes: readonly LigneMasseApi[]; /** UX-E13-L6 : les objets à créer de la page (filtre `issue=a_creer`) ; vide pour les autres filtres. */ creations: readonly LigneCreationApi[] }

/** UX-E13-L6 (§ 7.3) : une ligne à créer, sans ses valeurs cibles. `cree` : ID de l'objet créé (nul tant qu'elle n'est pas appliquée). */
export type LigneCreationApi = {
  type: TypeTableauApi
  feuille: string
  rang: number
  titre: string
  valeurs: readonly { champ: string; apres: ValeurAfficheeApi }[]
  alertes: readonly SignalSaisieApi[]
  cree: string | null
  bilan: BilanLigneMasseApi | null
}
/** Extrémité d'un lien : un objet de Cadre (ID) ou un objet à créer par le même fichier. */
export type ExtremiteLienApi = string | { type: TypeTableauApi; feuille: string; rang: number }
/** UX-E13-L6 (§ 6.4) : un lien à ajouter ; `bilan` dit `non_tentee` (`dependance_non_creee`) si une extrémité n'est pas créée. */
export type LigneLienApi = { source: ExtremiteLienApi; lien: string; cible: ExtremiteLienApi; attributs: Readonly<Record<string, string | number | null>>; rang: number; bilan: BilanLigneMasseApi | null }

export type PropositionVueApi = {
  id: string
  creeLe: string
  expireLe: string
  statut: 'en_attente' | 'en_cours' | 'executee' | 'echec' | 'annulee' | 'remplacee' | 'expiree'
  fondeeSurDonnees: boolean
  synthese: readonly ObjetSynthese[]
  resultat: readonly { cle: string; id: string }[]
  erreur: { code: string; chemin?: string; detail?: string; cle?: string } | null
  jeton: string | null
  /** Faux pour une collecte (UX-E11), une modification et toute création nouvelle ; vrai seulement pour une création d'avant L2 (sans `creation`). */
  modifiable: boolean
  /** Collecte en masse (UX-E11) : classeur déposé et lignes par issue ; nulle pour une création proposée. */
  collecte: { fichier: string; comptes: { cree: number; mis_a_jour: number; inchange: number; erreur: number } } | null
  /** Modification d'un objet existant par consigne (UX-E13-L1) ; nulle pour une création et une collecte. Jamais modifiable à la main : « Corriger » passe par le chat. */
  modification: ModificationVueApi | null
  /** Carte de création alignée sur la modification (UX-E13-L2) ; nulle pour une collecte, une modification et une création d'avant (alors `synthese` et `modifiable`). */
  creation: CreationVueApi | null
  /** Mise à jour en masse par segment (UX-E13-L4) ; nulle pour une création, une collecte et une modification. Jamais modifiable à la main. */
  masse: MasseVueApi | null
  /** Écritures faites avant les commandes de la saisie, dites sur la carte. */
  prealables: readonly PrealableApi[]
  /** UX-E13-L6 (§ 22) : posée par le code quand il annule la proposition (`fichier_retire`) ; nulle sinon. */
  raisonAnnulation: 'fichier_retire' | null
}

export type ConversationVueApi = {
  id: string
  titre: string
  creeLe: string
  modifieLe: string
  enCours: boolean
  messages: readonly MessageVueApi[]
  fichiers: readonly FichierVueApi[]
  propositions: readonly PropositionVueApi[]
  correspondances: readonly CorrespondanceVueApi[]
  /** Questions directes en attente et réglées (UX-E13-L5), avec la lecture qui les porte ; un bloc `question_tableau` du fil y renvoie. */
  questions: readonly QuestionTableauApi[]
}
export type ResumeConversationApi = { id: string; titre: string; modifieLe: string; messages: number }
export type EtatChatApi = { actif: boolean; limites: { messageCaracteres: number; messagesUtilisateur: number; fichiers: number; conversations: number } }

/** Événements du flux (miroir de `EvenementChat` côté serveur). */
export type EvenementFlux =
  | { type: 'debut'; conversation: string }
  | { type: 'outil'; nom: string; statut: 'en_cours' | 'ok' | 'erreur' | 'refuse' }
  | { type: 'texte'; fragment: string }
  | { type: 'question'; question: string; choix: readonly string[]; extrait?: ExtraitAppuiApi; groupes?: readonly GroupeChoixApi[] }
  | { type: 'proposition'; proposition: string }
  | { type: 'resultat'; proposition: string }
  | { type: 'correspondance'; correspondance: string }
  /** Une question directe a été posée sur un tableau (UX-E13-L5) : le bloc est rangé, le tour s'arrête. */
  | { type: 'question_tableau'; lecture: string; question: string }
  | { type: 'action'; code: 'ouvrir_qualification'; objet: string }
  /** Progression de la lecture d'un tableau (UX-E13-L6) : « Lecture du tableau : 300 / 2 000 lignes ». */
  | { type: 'progression'; lecture: string; lues: number; total: number }
  /** Le fichier d'une lecture en cours a été retiré (UX-E13-L6, § 22) : la lecture est arrêtée. */
  | { type: 'fichier_retire'; fichier: string }
  | { type: 'fin'; degrade: boolean }
  /** `parametres` : les nombres ou textes que le message de l'erreur cite (ex. `segment_trop_grand { nombre, plafond }`), servis par le serveur. */
  | { type: 'erreur'; code: string; parametres?: Readonly<Record<string, string | number>> }

const estChaine = (v: unknown): v is string => typeof v === 'string'

/** Extrait de source d'une question (UX-E13-L3) : une forme inattendue est ignorée (la question reste posée, sans extrait). */
const lireExtrait = (brut: unknown): ExtraitAppuiApi | undefined => {
  if (typeof brut !== 'object' || brut === null) return undefined
  const { extrait, repere } = brut as Record<string, unknown>
  if (!estChaine(extrait) || typeof repere !== 'object' || repere === null) return undefined
  const r = repere as Record<string, unknown>
  if (r['genre'] === 'message') return { extrait, repere: { genre: 'message' } }
  if (r['genre'] === 'passage' && estChaine(r['repere'])) return { extrait, repere: { genre: 'passage', repere: r['repere'] } }
  if (r['genre'] === 'question' && estChaine(r['question']) && typeof r['validee'] === 'boolean') return { extrait, repere: { genre: 'question', question: r['question'] as QuestionQualificationApi, validee: r['validee'] } }
  return undefined
}

const lireGroupes = (brut: unknown): GroupeChoixApi[] =>
  (Array.isArray(brut) ? brut : []).flatMap((g: unknown) => {
    if (typeof g !== 'object' || g === null) return []
    const { libelle, choix } = g as Record<string, unknown>
    return estChaine(libelle) && Array.isArray(choix) ? [{ libelle, choix: choix.filter(estChaine) }] : []
  })

/** Paramètres d'une erreur du flux : seuls les textes et les nombres finis sont gardés ; une autre forme est ignorée. */
const lireParametres = (brut: unknown): Record<string, string | number> | undefined => {
  if (typeof brut !== 'object' || brut === null || Array.isArray(brut)) return undefined
  const gardes = Object.entries(brut).filter((e): e is [string, string | number] => estChaine(e[1]) || (typeof e[1] === 'number' && Number.isFinite(e[1])))
  return gardes.length === 0 ? undefined : Object.fromEntries(gardes)
}

type Brut = Record<string, unknown>
type LecteurEvenement = (e: Brut) => EvenementFlux | undefined

const lireQuestionEvenement: LecteurEvenement = (e) => {
  if (!estChaine(e['question']) || !Array.isArray(e['choix'])) return undefined
  const extrait = lireExtrait(e['extrait'])
  const groupes = lireGroupes(e['groupes'])
  return { type: 'question', question: e['question'], choix: e['choix'].filter(estChaine), ...(extrait === undefined ? {} : { extrait }), ...(groupes.length === 0 ? {} : { groupes }) }
}

const lireErreurEvenement: LecteurEvenement = (e) => {
  if (!estChaine(e['code'])) return undefined
  const parametres = lireParametres(e['parametres'])
  return { type: 'erreur', code: e['code'], ...(parametres === undefined ? {} : { parametres }) }
}

/** Un lecteur par type d'événement du flux. */
const LECTEURS_EVENEMENT: ReadonlyMap<string, LecteurEvenement> = new Map<string, LecteurEvenement>([
  ['debut', (e) => (estChaine(e['conversation']) ? { type: 'debut', conversation: e['conversation'] } : undefined)],
  ['outil', (e) => (estChaine(e['nom']) && ['en_cours', 'ok', 'erreur', 'refuse'].includes(String(e['statut'])) ? { type: 'outil', nom: e['nom'], statut: e['statut'] as 'ok' } : undefined)],
  ['texte', (e) => (estChaine(e['fragment']) ? { type: 'texte', fragment: e['fragment'] } : undefined)],
  ['question', lireQuestionEvenement],
  ['action', (e) => (e['code'] === 'ouvrir_qualification' && estChaine(e['objet']) ? { type: 'action', code: 'ouvrir_qualification', objet: e['objet'] } : undefined)],
  ['proposition', (e) => (estChaine(e['proposition']) ? { type: 'proposition', proposition: e['proposition'] } : undefined)],
  ['resultat', (e) => (estChaine(e['proposition']) ? { type: 'resultat', proposition: e['proposition'] } : undefined)],
  ['correspondance', (e) => (estChaine(e['correspondance']) ? { type: 'correspondance', correspondance: e['correspondance'] } : undefined)],
  ['question_tableau', (e) => (estChaine(e['lecture']) && estChaine(e['question']) ? { type: 'question_tableau', lecture: e['lecture'], question: e['question'] } : undefined)],
  ['progression', (e) => (estChaine(e['lecture']) && typeof e['lues'] === 'number' && typeof e['total'] === 'number' ? { type: 'progression', lecture: e['lecture'], lues: e['lues'], total: e['total'] } : undefined)],
  ['fichier_retire', (e) => (estChaine(e['fichier']) ? { type: 'fichier_retire', fichier: e['fichier'] } : undefined)],
  ['fin', (e) => ({ type: 'fin', degrade: e['degrade'] === true })],
  ['erreur', lireErreurEvenement],
])

/** Valide un événement lu dans le flux : une forme inattendue est ignorée, jamais interprétée. */
export const lireEvenement = (brut: unknown): EvenementFlux | undefined => {
  if (typeof brut !== 'object' || brut === null) return undefined
  const e = brut as Brut
  const type = e['type']
  return typeof type === 'string' ? LECTEURS_EVENEMENT.get(type)?.(e) : undefined
}

/**
 * Analyseur incrémental de Server-Sent Events : on lui donne les morceaux décodés au fil de l'eau, il rend les événements complets.
 * Les commentaires (`: ping`) et les blocs mal formés sont ignorés.
 */
export const creerAnalyseurSse = (): ((morceau: string) => EvenementFlux[]) => {
  let tampon = ''
  return (morceau) => {
    tampon += morceau.replaceAll('\r\n', '\n')
    const evenements: EvenementFlux[] = []
    for (let i = tampon.indexOf('\n\n'); i >= 0; i = tampon.indexOf('\n\n')) {
      const bloc = tampon.slice(0, i)
      tampon = tampon.slice(i + 2)
      const donnees = bloc.split('\n').filter((l) => l.startsWith('data:')).map((l) => l.slice(5).replace(/^ /, '')).join('\n')
      if (donnees === '') continue
      try {
        const e = lireEvenement(JSON.parse(donnees))
        if (e !== undefined) evenements.push(e)
      } catch {
        // Bloc illisible : ignoré.
      }
    }
    return evenements
  }
}

// --- État du panneau mémorisé -------------------------------------------------------------------------------------

export const CLE_STOCKAGE_CHAT = 'cadre_chat'
export type EtatPanneau = { ouvert: boolean; conversation: string | null }

/** Lecture tolérante : le stockage peut manquer ou lever (navigation privée, stockage bloqué) ; valeur par défaut alors. */
export const lireEtatPanneau = (stockage: Pick<Storage, 'getItem'> | undefined): EtatPanneau => {
  try {
    const brut = stockage?.getItem(CLE_STOCKAGE_CHAT)
    if (brut === null || brut === undefined) return { ouvert: false, conversation: null }
    const v = JSON.parse(brut) as { ouvert?: unknown; conversation?: unknown }
    return { ouvert: v.ouvert === true, conversation: typeof v.conversation === 'string' && /^CNV-[0-9a-f]{12}$/.test(v.conversation) ? v.conversation : null }
  } catch {
    return { ouvert: false, conversation: null }
  }
}

export const ecrireEtatPanneau = (stockage: Pick<Storage, 'setItem'> | undefined, etat: EtatPanneau): void => {
  try {
    stockage?.setItem(CLE_STOCKAGE_CHAT, JSON.stringify(etat))
  } catch {
    // Stockage indisponible : l'état n'est simplement pas mémorisé.
  }
}

/** Entrée de saisie : Entrée envoie, Maj+Entrée saute une ligne (et pendant une composition IME, Entrée valide la composition). */
export const touchePourEnvoyer = (e: { key: string; shiftKey: boolean; isComposing?: boolean; ctrlKey?: boolean; metaKey?: boolean; altKey?: boolean }): boolean =>
  e.key === 'Enter' && !e.shiftKey && e.isComposing !== true && e.altKey !== true

export const estRaccourciOuverture = (e: { key: string; ctrlKey: boolean; metaKey: boolean }): boolean => (e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'j'
