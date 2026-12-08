/** Plafonds du chat (L3-E01) : coût, surface d'injection et abus. Chaque dépassement est une erreur explicite, jamais une coupure silencieuse. */
export const LIMITES_CHAT = {
  /** Longueur d'un message de l'utilisateur. */
  messageCaracteres: 4000,
  messagesUtilisateur: 60,
  /** Tours de modèle et appels d'outil par message de l'utilisateur. */
  toursModele: 6,
  appelsOutils: 8,
  conversations: 50,
  /** Taille d'un résultat d'outil rendu au modèle (au-delà : tronqué et signalé). */
  resultatOutil: 12_000,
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
  /** Conservation des conversations (jours) ; surchargeable par `CADRE_CHAT_CONSERVATION_JOURS`. */
  conservationJours: 30,
  /** Un tour « en cours » plus vieux que cela est considéré comme mort (reprise). */
  tourPerimeMin: 10,
  caracteresParJeton: 3,
} as const
