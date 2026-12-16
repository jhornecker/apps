/** Plafonds du chat (L3-E01) : coût, surface d'injection et abus. Chaque dépassement est une erreur explicite, jamais une coupure silencieuse. */
/** Décision du porteur (8 décembre 2026) : au-delà de ce nombre de lignes, la carte de masse montre un résumé et le tableau replié (`MasseVue.affichage`, servi par le code). */
export const SEUIL_RESUME_MASSE = 20

export const LIMITES_CHAT = {
  /** Longueur d'un message de l'utilisateur. */
  messageCaracteres: 4000,
  messagesUtilisateur: 60,
  /** Tours de modèle et appels d'outil par message de l'utilisateur. */
  // 8 depuis le rejeu du 14 décembre (soir) : 6 coupait après 3 à 5 appels de tools.
  // 12 depuis le rejeu du 15 décembre : préparer un comité demande plus de 8 tours (liste, séance, initiatives, retards, portes).
  toursModele: 12,
  // 12 depuis le rejeu du 14 décembre : 8 coupait des questions ordinaires (liste puis deux ou trois lectures groupées).
  // 18 au plus : une réponse d'outils porte 20 résultats (conversation-base), et le test en pose 2 de plus que le plafond.
  appelsOutils: 18,
  conversations: 50,
  /** Taille d'un résultat d'outil rendu au modèle (au-delà : tronqué et signalé). 16 000 depuis le rejeu du 16 décembre (Q4, Q48) : 12 000 résumait des fiches lues par lots de cinq. */
  resultatOutil: 16_000,
  /** Budget de contexte, en jetons (estimés à 3 caractères) ; surchargeable par `CADRE_CHAT_CONTEXTE_JETONS`. */
  contexteJetons: 24_000,
  /** Part du budget réservée aux fichiers déposés, et plafond de texte d'un fichier dans le contexte. */
  partFichiers: 0.5,
  fichierContexte: 30_000,
  /** Texte extrait conservé d'un fichier. */
  fichierTexte: 200_000,
  fichiers: 3,
  /** Objets d'une proposition de création, et validité d'une proposition. */
  propositionObjets: 10,
  propositionValiditeMin: 30,
  /** Champs d'une proposition de modification (UX-E13-L1). */
  changementsSaisie: 12,
  /** Questions de correspondance d'une conversation et valeurs existantes proposées par question (UX-E13-L2). */
  correspondancesConversation: 50,
  valeursExistantes: 100,
  /**
   * Remplir depuis une source (UX-E13-L3) : texte de la source (refusée au-delà, jamais tronquée), lectures d'une conversation, extrait cité,
   * réponse de la Qualification qui peut fonder une note, champs cherchés dans une source.
   */
  sourceCaracteres: 30_000,
  lecturesConversation: 20,
  extraitSource: 200,
  reponseAppuiMin: 15,
  champsSource: 40,
  /**
   * Mise à jour en masse par segment (UX-E13-L4) : lignes d'un segment (refus au-delà, avec le nombre : jamais tronqué ; égal à `LIGNES_MASSE_MAX` du domaine),
   * identifiants dits dans la phrase, champs d'une consigne, lignes rendues par page et lignes enregistrées par paquet pendant l'application.
   */
  lignesMasse: 2000,
  idsMasse: 50,
  champsMasse: 3,
  pageMasse: 100,
  paquetMasse: 100,
  /**
   * Masse depuis une source libre (UX-E13-L5) : au-delà de `problemesChat` décisions, le fichier d'arbitrage remplace les questions du chat (compte du domaine :
   * `SEUIL_PROBLEMES_CHAT`) ; lectures de tableau par conversation ; en-têtes envoyés au modèle d'analyse ; champs que la feuille peut viser.
   */
  problemesChat: 5,
  lecturesTableau: 10,
  entetesEnvoyes: 150,
  champsSourceTableau: 12,
  /**
   * Tableau lu cellule par cellule (UX-E13-L6, LLD § 5.2) : paquets lus en parallèle, appels `tableau_lignes` par lecture, délai après lequel aucun paquet n'est
   * **lancé** (150 s, puis les paquets en vol finissent : 240 s d'appel au plus, sous les 600 s du flux du chat), lignes et caractères de l'aperçu du plan,
   * caractères d'une cellule transcrite.
   */
  paquetsParalleles: 4,
  paquetsLecture: 60,
  lectureLancementMs: 150_000,
  apercuLignes: 40,
  apercuCaracteres: 60_000,
  celluleTranscrite: 200,
  /** Conservation des conversations (jours) ; surchargeable par `CADRE_CHAT_CONSERVATION_JOURS`. */
  conservationJours: 7,
  /** Un tour « en cours » plus vieux que cela est considéré comme mort (reprise). */
  tourPerimeMin: 10,
  caracteresParJeton: 3,
} as const

/** Limites que le front affiche (`GET /chat/etat`) : lues dans `LIMITES_CHAT`, jamais recopiées ailleurs (serveur et maquette partagent cette vue). */
export const limitesAffichees = (): { messageCaracteres: number; messagesUtilisateur: number; fichiers: number; conversations: number } => {
  const { messageCaracteres, messagesUtilisateur, fichiers, conversations } = LIMITES_CHAT
  return { messageCaracteres, messagesUtilisateur, fichiers, conversations }
}
