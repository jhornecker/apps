// Généré par packages/application/tests/chat-saisie-l2-fixtures.test.ts (valeurs sans correspondance et création alignée, UX-E13-L2) : ne pas modifier à la main.
import type { ConversationVueApi, CorrespondanceVueApi, PropositionVueApi } from '~/utils/chat'

/** F04 : portefeuille « Digital » inconnu ; l'architecte peut le créer (code `digital`). */
export const correspondanceCreer: CorrespondanceVueApi = {
  "id": "COR-1",
  "type": "initiative",
  "champ": "portefeuille",
  "brut": "Digital",
  "famille": "parametrable",
  "parametre": "portefeuilles",
  "objet": {
    "type": "initiative",
    "id": null,
    "titre": "Portail revendeurs"
  },
  "proche": null,
  "existantes": [
    {
      "code": "data",
      "nombre": 4
    },
    {
      "code": "finance",
      "nombre": 4
    },
    {
      "code": "logistique",
      "nombre": 3
    },
    {
      "code": "socle",
      "nombre": 5
    }
  ],
  "creation": {
    "possible": true,
    "raison": null,
    "code": "digital",
    "libelle": "Digital"
  },
  "occurrences": 1,
  "statut": "en_attente",
  "choix": null,
  "creeLe": "2026-12-08T10:00:00.000Z"
}

/** F04 : le porteur ne peut pas créer la valeur (raison `non_autorise`) : aucun bouton de création. */
export const correspondancePorteur: CorrespondanceVueApi = {
  "id": "COR-2",
  "type": "initiative",
  "champ": "portefeuille",
  "brut": "Digital",
  "famille": "parametrable",
  "parametre": "portefeuilles",
  "objet": {
    "type": "initiative",
    "id": "INI-007",
    "titre": "Entrepôt de données cloud"
  },
  "proche": null,
  "existantes": [
    {
      "code": "data",
      "nombre": 4
    },
    {
      "code": "finance",
      "nombre": 4
    },
    {
      "code": "logistique",
      "nombre": 3
    },
    {
      "code": "socle",
      "nombre": 5
    }
  ],
  "creation": {
    "possible": false,
    "raison": "non_autorise",
    "code": null,
    "libelle": null
  },
  "occurrences": 1,
  "statut": "en_attente",
  "choix": null,
  "creeLe": "2026-12-08T10:00:00.000Z"
}

/** F04 : origine inconnue, aucune commande de création (raison `sans_commande`). */
export const correspondanceOrigine: CorrespondanceVueApi = {
  "id": "COR-3",
  "type": "initiative",
  "champ": "origine",
  "brut": "Comité de direction",
  "famille": "parametrable",
  "parametre": "origines",
  "objet": {
    "type": "initiative",
    "id": "INI-007",
    "titre": "Entrepôt de données cloud"
  },
  "proche": null,
  "existantes": [
    {
      "code": "demande_metier",
      "nombre": 3
    },
    {
      "code": "revue_strategique",
      "nombre": 2
    }
  ],
  "creation": {
    "possible": false,
    "raison": "sans_commande",
    "code": null,
    "libelle": null
  },
  "occurrences": 1,
  "statut": "en_attente",
  "choix": null,
  "creeLe": "2026-12-08T10:00:00.000Z"
}

/** F04 : liste fixe, « C'est bien Haute ? » (valeur la plus proche calculée par le serveur). */
export const correspondanceFixe: CorrespondanceVueApi = {
  "id": "COR-4",
  "type": "application",
  "champ": "criticite",
  "brut": "très haute",
  "famille": "fixe",
  "parametre": null,
  "objet": {
    "type": "application",
    "id": "APP-004",
    "titre": "Gestion des contrats"
  },
  "proche": "haute",
  "existantes": [
    {
      "code": "haute",
      "nombre": null
    },
    {
      "code": "basse",
      "nombre": null
    },
    {
      "code": "moyenne",
      "nombre": null
    }
  ],
  "creation": null,
  "occurrences": 1,
  "statut": "en_attente",
  "choix": null,
  "creeLe": "2026-12-08T10:00:00.000Z"
}

/** F04 : états retenus (valeur existante, création) et refusé, question remplacée. */
export const correspondanceRetenueExistante: CorrespondanceVueApi = {
  "id": "COR-5",
  "type": "initiative",
  "champ": "portefeuille",
  "brut": "Digital",
  "famille": "parametrable",
  "parametre": "portefeuilles",
  "objet": {
    "type": "initiative",
    "id": null,
    "titre": "Portail revendeurs"
  },
  "proche": null,
  "existantes": [
    {
      "code": "data",
      "nombre": 4
    },
    {
      "code": "finance",
      "nombre": 4
    },
    {
      "code": "logistique",
      "nombre": 3
    },
    {
      "code": "socle",
      "nombre": 5
    }
  ],
  "creation": {
    "possible": true,
    "raison": null,
    "code": "digital",
    "libelle": "Digital"
  },
  "occurrences": 1,
  "statut": "retenue",
  "choix": {
    "genre": "existante",
    "code": "socle"
  },
  "creeLe": "2026-12-08T10:00:00.000Z"
}

export const correspondanceRetenueCreer: CorrespondanceVueApi = {
  "id": "COR-6",
  "type": "initiative",
  "champ": "portefeuille",
  "brut": "Digital",
  "famille": "parametrable",
  "parametre": "portefeuilles",
  "objet": {
    "type": "initiative",
    "id": null,
    "titre": "Portail revendeurs"
  },
  "proche": null,
  "existantes": [
    {
      "code": "data",
      "nombre": 4
    },
    {
      "code": "finance",
      "nombre": 4
    },
    {
      "code": "logistique",
      "nombre": 3
    },
    {
      "code": "socle",
      "nombre": 5
    }
  ],
  "creation": {
    "possible": true,
    "raison": null,
    "code": "digital",
    "libelle": "Digital"
  },
  "occurrences": 1,
  "statut": "retenue",
  "choix": {
    "genre": "creer"
  },
  "creeLe": "2026-12-08T10:00:00.000Z"
}

export const correspondanceRefusee: CorrespondanceVueApi = {
  "id": "COR-7",
  "type": "initiative",
  "champ": "portefeuille",
  "brut": "RH",
  "famille": "parametrable",
  "parametre": "portefeuilles",
  "objet": {
    "type": "initiative",
    "id": null,
    "titre": "Portail revendeurs"
  },
  "proche": null,
  "existantes": [
    {
      "code": "data",
      "nombre": 4
    },
    {
      "code": "finance",
      "nombre": 4
    },
    {
      "code": "logistique",
      "nombre": 3
    },
    {
      "code": "socle",
      "nombre": 5
    }
  ],
  "creation": {
    "possible": true,
    "raison": null,
    "code": "digital",
    "libelle": "Digital"
  },
  "occurrences": 1,
  "statut": "refusee",
  "choix": {
    "genre": "aucune"
  },
  "creeLe": "2026-12-08T10:00:00.000Z"
}

export const correspondanceRemplacee: CorrespondanceVueApi = {
  "id": "COR-8",
  "type": "initiative",
  "champ": "portefeuille",
  "brut": "Digital",
  "famille": "parametrable",
  "parametre": "portefeuilles",
  "objet": {
    "type": "initiative",
    "id": null,
    "titre": "Portail revendeurs"
  },
  "proche": null,
  "existantes": [
    {
      "code": "data",
      "nombre": 4
    },
    {
      "code": "finance",
      "nombre": 4
    },
    {
      "code": "logistique",
      "nombre": 3
    },
    {
      "code": "socle",
      "nombre": 5
    }
  ],
  "creation": {
    "possible": true,
    "raison": null,
    "code": "digital",
    "libelle": "Digital"
  },
  "occurrences": 1,
  "statut": "remplacee",
  "choix": null,
  "creeLe": "2026-12-08T10:00:00.000Z"
}

/** F04, cas limite : douze valeurs existantes, le filtre apparaît au-delà de huit. */
export const correspondanceDouze: CorrespondanceVueApi = {
  "id": "COR-9",
  "type": "initiative",
  "champ": "portefeuille",
  "brut": "Digital",
  "famille": "parametrable",
  "parametre": "portefeuilles",
  "objet": {
    "type": "initiative",
    "id": null,
    "titre": "Portail revendeurs"
  },
  "proche": null,
  "existantes": [
    {
      "code": "achats",
      "nombre": 2
    },
    {
      "code": "commerce",
      "nombre": 6
    },
    {
      "code": "data",
      "nombre": 4
    },
    {
      "code": "finance",
      "nombre": 4
    },
    {
      "code": "juridique",
      "nombre": 1
    },
    {
      "code": "logistique",
      "nombre": 3
    },
    {
      "code": "production",
      "nombre": 3
    },
    {
      "code": "qualite",
      "nombre": 1
    },
    {
      "code": "rh",
      "nombre": 2
    },
    {
      "code": "securite",
      "nombre": 0
    },
    {
      "code": "socle",
      "nombre": 5
    },
    {
      "code": "support",
      "nombre": 2
    }
  ],
  "creation": {
    "possible": true,
    "raison": null,
    "code": "digital",
    "libelle": "Digital"
  },
  "occurrences": 1,
  "statut": "en_attente",
  "choix": null,
  "creeLe": "2026-12-08T10:00:00.000Z"
}

/** F04 : liste paramétrable avec une valeur proche lexicale (D1) : « Data platform » → Data, jamais confirmée par un « oui » tapé. */
export const correspondanceProcheParametrable: CorrespondanceVueApi = {
  "id": "COR-10",
  "type": "initiative",
  "champ": "portefeuille",
  "brut": "Data platform",
  "famille": "parametrable",
  "parametre": "portefeuilles",
  "objet": {
    "type": "initiative",
    "id": "INI-007",
    "titre": "Entrepôt de données cloud"
  },
  "proche": "data",
  "existantes": [
    {
      "code": "data",
      "nombre": 4
    },
    {
      "code": "finance",
      "nombre": 4
    },
    {
      "code": "logistique",
      "nombre": 3
    },
    {
      "code": "socle",
      "nombre": 5
    }
  ],
  "creation": {
    "possible": true,
    "raison": null,
    "code": "digital",
    "libelle": "Digital"
  },
  "occurrences": 1,
  "statut": "en_attente",
  "choix": null,
  "creeLe": "2026-12-08T10:00:00.000Z"
}

/** F05 : création d'une NC sur la fiche INI-004 (défaut du contexte, lien montré). */
export const creationContexte: PropositionVueApi = {
  "id": "PRO-1",
  "creeLe": "2026-12-08T10:00:00.000Z",
  "expireLe": "2026-12-08T10:30:00.000Z",
  "statut": "en_attente",
  "fondeeSurDonnees": false,
  "synthese": [],
  "resultat": [],
  "erreur": null,
  "collecte": null,
  "raisonAnnulation": null,
  "modifiable": false,
  "commande": null,
  "masse": null,
  "jeton": "111111111111111111111111111111111111111111111111",
  "prealables": [],
  "creation": {
    "objets": [
      {
        "cle": "o1",
        "type": "nc",
        "titre": "Chiffrement des sauvegardes",
        "lignes": [
          {
            "champ": "titre",
            "avant": {
              "genre": "vide"
            },
            "apres": {
              "genre": "texte",
              "texte": "Chiffrement des sauvegardes"
            },
            "derive": false,
            "note": null,
            "appui": null
          },
          {
            "champ": "gravite",
            "avant": {
              "genre": "vide"
            },
            "apres": {
              "genre": "code",
              "code": "majeure"
            },
            "derive": false,
            "note": null,
            "appui": null
          },
          {
            "champ": "concerne",
            "avant": {
              "genre": "vide"
            },
            "apres": {
              "genre": "reference",
              "id": "INI-004",
              "titre": "Facturation électronique"
            },
            "derive": false,
            "note": null,
            "appui": null
          },
          {
            "champ": "source",
            "avant": {
              "genre": "vide"
            },
            "apres": {
              "genre": "code",
              "code": "revue"
            },
            "derive": false,
            "note": null,
            "appui": null
          },
          {
            "champ": "statut",
            "avant": {
              "genre": "vide"
            },
            "apres": {
              "genre": "code",
              "code": "ouverte"
            },
            "derive": true,
            "note": null,
            "appui": null
          }
        ],
        "liens": [
          {
            "type": "regle",
            "cible": "REG-INT-03",
            "titre": "Chiffrement au repos"
          }
        ],
        "alertes": [],
        "infos": [
          {
            "code": "valeur_du_contexte",
            "parametres": {
              "champ": "concerne"
            }
          },
          {
            "code": "identifiant_a_la_creation",
            "parametres": {}
          },
          {
            "code": "autres_champs_vides",
            "parametres": {}
          }
        ]
      }
    ],
    "bilan": []
  },
  "modification": null
}

/** F05 : titre déjà pris (alerte `titre_existant`), « Oui, créer quand même ». */
export const creationDoublon: PropositionVueApi = {
  "id": "PRO-2",
  "creeLe": "2026-12-08T10:00:00.000Z",
  "expireLe": "2026-12-08T10:30:00.000Z",
  "statut": "en_attente",
  "fondeeSurDonnees": false,
  "synthese": [],
  "resultat": [],
  "erreur": null,
  "collecte": null,
  "raisonAnnulation": null,
  "modifiable": false,
  "commande": null,
  "masse": null,
  "jeton": "222222222222222222222222222222222222222222222222",
  "prealables": [],
  "creation": {
    "objets": [
      {
        "cle": "o1",
        "type": "initiative",
        "titre": "Portail revendeurs",
        "lignes": [
          {
            "champ": "titre",
            "avant": {
              "genre": "vide"
            },
            "apres": {
              "genre": "texte",
              "texte": "Portail revendeurs"
            },
            "derive": false,
            "note": null,
            "appui": null
          },
          {
            "champ": "categorie",
            "avant": {
              "genre": "vide"
            },
            "apres": {
              "genre": "code",
              "code": "evolution"
            },
            "derive": false,
            "note": null,
            "appui": null
          },
          {
            "champ": "portefeuille",
            "avant": {
              "genre": "vide"
            },
            "apres": {
              "genre": "code",
              "code": "finance"
            },
            "derive": false,
            "note": null,
            "appui": null
          },
          {
            "champ": "statut",
            "avant": {
              "genre": "vide"
            },
            "apres": {
              "genre": "code",
              "code": "brouillon"
            },
            "derive": true,
            "note": null,
            "appui": null
          },
          {
            "champ": "porteur",
            "avant": {
              "genre": "vide"
            },
            "apres": {
              "genre": "texte",
              "texte": "a.durand"
            },
            "derive": true,
            "note": null,
            "appui": null
          }
        ],
        "liens": [],
        "alertes": [
          {
            "code": "titre_existant",
            "parametres": {
              "id": "INI-002",
              "statut": "brouillon",
              "portefeuille": "Data"
            }
          }
        ],
        "infos": [
          {
            "code": "identifiant_a_la_creation",
            "parametres": {}
          },
          {
            "code": "alerte_non_bloquante_creation",
            "parametres": {}
          },
          {
            "code": "autres_champs_vides",
            "parametres": {}
          }
        ]
      }
    ],
    "bilan": []
  },
  "modification": null
}

/** F05 : priorité P1 en complément, alerte de plafond. */
export const creationComplement: PropositionVueApi = {
  "id": "PRO-3",
  "creeLe": "2026-12-08T10:00:00.000Z",
  "expireLe": "2026-12-08T10:30:00.000Z",
  "statut": "en_attente",
  "fondeeSurDonnees": false,
  "synthese": [],
  "resultat": [],
  "erreur": null,
  "collecte": null,
  "raisonAnnulation": null,
  "modifiable": false,
  "commande": null,
  "masse": null,
  "jeton": "333333333333333333333333333333333333333333333333",
  "prealables": [],
  "creation": {
    "objets": [
      {
        "cle": "o1",
        "type": "initiative",
        "titre": "Portail revendeurs",
        "lignes": [
          {
            "champ": "titre",
            "avant": {
              "genre": "vide"
            },
            "apres": {
              "genre": "texte",
              "texte": "Portail revendeurs"
            },
            "derive": false,
            "note": null,
            "appui": null
          },
          {
            "champ": "categorie",
            "avant": {
              "genre": "vide"
            },
            "apres": {
              "genre": "code",
              "code": "evolution"
            },
            "derive": false,
            "note": null,
            "appui": null
          },
          {
            "champ": "portefeuille",
            "avant": {
              "genre": "vide"
            },
            "apres": {
              "genre": "code",
              "code": "socle"
            },
            "derive": false,
            "note": null,
            "appui": null
          },
          {
            "champ": "priorite",
            "avant": {
              "genre": "vide"
            },
            "apres": {
              "genre": "code",
              "code": "p1"
            },
            "derive": false,
            "note": null,
            "appui": null
          },
          {
            "champ": "statut",
            "avant": {
              "genre": "vide"
            },
            "apres": {
              "genre": "code",
              "code": "brouillon"
            },
            "derive": true,
            "note": null,
            "appui": null
          },
          {
            "champ": "porteur",
            "avant": {
              "genre": "vide"
            },
            "apres": {
              "genre": "texte",
              "texte": "a.durand"
            },
            "derive": true,
            "note": null,
            "appui": null
          }
        ],
        "liens": [],
        "alertes": [
          {
            "code": "plafond_p1_depasse_creation",
            "parametres": {
              "portefeuille": "Socle technique",
              "plafond": 4,
              "nombre": 5
            }
          }
        ],
        "infos": [
          {
            "code": "valeur_du_contexte",
            "parametres": {
              "champ": "portefeuille"
            }
          },
          {
            "code": "identifiant_a_la_creation",
            "parametres": {}
          },
          {
            "code": "alerte_non_bloquante_creation",
            "parametres": {}
          },
          {
            "code": "autres_champs_vides",
            "parametres": {}
          }
        ]
      }
    ],
    "bilan": []
  },
  "modification": null
}

/** F04 + F05 : portefeuille créé avec la saisie (préalable), en attente, exécutée, échec partiel, expirée. */
export const creationPrealable: PropositionVueApi = {
  "id": "PRO-4",
  "creeLe": "2026-12-08T10:00:00.000Z",
  "expireLe": "2026-12-08T10:30:00.000Z",
  "statut": "en_attente",
  "fondeeSurDonnees": false,
  "synthese": [],
  "resultat": [],
  "erreur": null,
  "collecte": null,
  "raisonAnnulation": null,
  "modifiable": false,
  "commande": null,
  "masse": null,
  "jeton": "444444444444444444444444444444444444444444444444",
  "prealables": [
    {
      "genre": "creer_portefeuille",
      "code": "digital",
      "libelle": "Digital",
      "correspondance": "COR-1"
    }
  ],
  "creation": {
    "objets": [
      {
        "cle": "o1",
        "type": "initiative",
        "titre": "Portail revendeurs",
        "lignes": [
          {
            "champ": "titre",
            "avant": {
              "genre": "vide"
            },
            "apres": {
              "genre": "texte",
              "texte": "Portail revendeurs"
            },
            "derive": false,
            "note": null,
            "appui": null
          },
          {
            "champ": "categorie",
            "avant": {
              "genre": "vide"
            },
            "apres": {
              "genre": "code",
              "code": "evolution"
            },
            "derive": false,
            "note": null,
            "appui": null
          },
          {
            "champ": "portefeuille",
            "avant": {
              "genre": "vide"
            },
            "apres": {
              "genre": "code",
              "code": "digital"
            },
            "derive": false,
            "note": {
              "code": "nouveau_portefeuille",
              "parametres": {
                "code": "digital",
                "libelle": "Digital"
              }
            },
            "appui": null
          },
          {
            "champ": "statut",
            "avant": {
              "genre": "vide"
            },
            "apres": {
              "genre": "code",
              "code": "brouillon"
            },
            "derive": true,
            "note": null,
            "appui": null
          },
          {
            "champ": "porteur",
            "avant": {
              "genre": "vide"
            },
            "apres": {
              "genre": "texte",
              "texte": "a.durand"
            },
            "derive": true,
            "note": null,
            "appui": null
          }
        ],
        "liens": [],
        "alertes": [],
        "infos": [
          {
            "code": "portefeuille_a_completer",
            "parametres": {}
          },
          {
            "code": "identifiant_a_la_creation",
            "parametres": {}
          },
          {
            "code": "autres_champs_vides",
            "parametres": {}
          }
        ]
      }
    ],
    "bilan": []
  },
  "modification": null
}

export const creationExecutee: PropositionVueApi = {
  "id": "PRO-5",
  "creeLe": "2026-12-08T10:00:00.000Z",
  "expireLe": "2026-12-08T10:30:00.000Z",
  "statut": "executee",
  "fondeeSurDonnees": false,
  "synthese": [],
  "resultat": [
    {
      "cle": "o1",
      "id": "INI-123"
    }
  ],
  "erreur": null,
  "collecte": null,
  "raisonAnnulation": null,
  "modifiable": false,
  "commande": null,
  "masse": null,
  "jeton": null,
  "prealables": [
    {
      "genre": "creer_portefeuille",
      "code": "digital",
      "libelle": "Digital",
      "correspondance": "COR-1"
    }
  ],
  "creation": {
    "objets": [
      {
        "cle": "o1",
        "type": "initiative",
        "titre": "Portail revendeurs",
        "lignes": [
          {
            "champ": "titre",
            "avant": {
              "genre": "vide"
            },
            "apres": {
              "genre": "texte",
              "texte": "Portail revendeurs"
            },
            "derive": false,
            "note": null,
            "appui": null
          },
          {
            "champ": "categorie",
            "avant": {
              "genre": "vide"
            },
            "apres": {
              "genre": "code",
              "code": "evolution"
            },
            "derive": false,
            "note": null,
            "appui": null
          },
          {
            "champ": "portefeuille",
            "avant": {
              "genre": "vide"
            },
            "apres": {
              "genre": "code",
              "code": "digital"
            },
            "derive": false,
            "note": {
              "code": "nouveau_portefeuille",
              "parametres": {
                "code": "digital",
                "libelle": "Digital"
              }
            },
            "appui": null
          },
          {
            "champ": "statut",
            "avant": {
              "genre": "vide"
            },
            "apres": {
              "genre": "code",
              "code": "brouillon"
            },
            "derive": true,
            "note": null,
            "appui": null
          },
          {
            "champ": "porteur",
            "avant": {
              "genre": "vide"
            },
            "apres": {
              "genre": "texte",
              "texte": "a.durand"
            },
            "derive": true,
            "note": null,
            "appui": null
          }
        ],
        "liens": [],
        "alertes": [],
        "infos": [
          {
            "code": "portefeuille_a_completer",
            "parametres": {}
          },
          {
            "code": "identifiant_a_la_creation",
            "parametres": {}
          },
          {
            "code": "autres_champs_vides",
            "parametres": {}
          }
        ]
      }
    ],
    "bilan": [
      {
        "commande": "creerPortefeuille",
        "statut": "appliquee",
        "erreur": null
      }
    ]
  },
  "modification": null
}

export const creationEchecPartiel: PropositionVueApi = {
  "id": "PRO-6",
  "creeLe": "2026-12-08T10:00:00.000Z",
  "expireLe": "2026-12-08T10:30:00.000Z",
  "statut": "echec",
  "fondeeSurDonnees": false,
  "synthese": [],
  "resultat": [
    {
      "cle": "o1",
      "id": "INI-123"
    }
  ],
  "erreur": {
    "code": "non_autorise",
    "cle": "o1"
  },
  "collecte": null,
  "raisonAnnulation": null,
  "modifiable": false,
  "commande": null,
  "masse": null,
  "jeton": null,
  "prealables": [],
  "creation": {
    "objets": [
      {
        "cle": "o1",
        "type": "initiative",
        "titre": "Portail revendeurs",
        "lignes": [
          {
            "champ": "titre",
            "avant": {
              "genre": "vide"
            },
            "apres": {
              "genre": "texte",
              "texte": "Portail revendeurs"
            },
            "derive": false,
            "note": null,
            "appui": null
          },
          {
            "champ": "categorie",
            "avant": {
              "genre": "vide"
            },
            "apres": {
              "genre": "code",
              "code": "evolution"
            },
            "derive": false,
            "note": null,
            "appui": null
          },
          {
            "champ": "portefeuille",
            "avant": {
              "genre": "vide"
            },
            "apres": {
              "genre": "code",
              "code": "socle"
            },
            "derive": false,
            "note": null,
            "appui": null
          },
          {
            "champ": "priorite",
            "avant": {
              "genre": "vide"
            },
            "apres": {
              "genre": "code",
              "code": "p1"
            },
            "derive": false,
            "note": null,
            "appui": null
          },
          {
            "champ": "statut",
            "avant": {
              "genre": "vide"
            },
            "apres": {
              "genre": "code",
              "code": "brouillon"
            },
            "derive": true,
            "note": null,
            "appui": null
          },
          {
            "champ": "porteur",
            "avant": {
              "genre": "vide"
            },
            "apres": {
              "genre": "texte",
              "texte": "a.durand"
            },
            "derive": true,
            "note": null,
            "appui": null
          }
        ],
        "liens": [],
        "alertes": [
          {
            "code": "plafond_p1_depasse_creation",
            "parametres": {
              "portefeuille": "Socle technique",
              "plafond": 4,
              "nombre": 5
            }
          }
        ],
        "infos": [
          {
            "code": "valeur_du_contexte",
            "parametres": {
              "champ": "portefeuille"
            }
          },
          {
            "code": "identifiant_a_la_creation",
            "parametres": {}
          },
          {
            "code": "alerte_non_bloquante_creation",
            "parametres": {}
          },
          {
            "code": "autres_champs_vides",
            "parametres": {}
          }
        ]
      }
    ],
    "bilan": [
      {
        "commande": "definirPriorite",
        "statut": "echec",
        "erreur": {
          "code": "non_autorise"
        }
      }
    ]
  },
  "modification": null
}

export const creationExpiree: PropositionVueApi = {
  "id": "PRO-7",
  "creeLe": "2026-12-08T10:00:00.000Z",
  "expireLe": "2026-12-08T10:30:00.000Z",
  "statut": "expiree",
  "fondeeSurDonnees": false,
  "synthese": [],
  "resultat": [],
  "erreur": null,
  "collecte": null,
  "raisonAnnulation": null,
  "modifiable": false,
  "commande": null,
  "masse": null,
  "jeton": null,
  "prealables": [],
  "creation": {
    "objets": [
      {
        "cle": "o1",
        "type": "nc",
        "titre": "Chiffrement des sauvegardes",
        "lignes": [
          {
            "champ": "titre",
            "avant": {
              "genre": "vide"
            },
            "apres": {
              "genre": "texte",
              "texte": "Chiffrement des sauvegardes"
            },
            "derive": false,
            "note": null,
            "appui": null
          },
          {
            "champ": "gravite",
            "avant": {
              "genre": "vide"
            },
            "apres": {
              "genre": "code",
              "code": "majeure"
            },
            "derive": false,
            "note": null,
            "appui": null
          },
          {
            "champ": "concerne",
            "avant": {
              "genre": "vide"
            },
            "apres": {
              "genre": "reference",
              "id": "INI-004",
              "titre": "Facturation électronique"
            },
            "derive": false,
            "note": null,
            "appui": null
          },
          {
            "champ": "source",
            "avant": {
              "genre": "vide"
            },
            "apres": {
              "genre": "code",
              "code": "revue"
            },
            "derive": false,
            "note": null,
            "appui": null
          },
          {
            "champ": "statut",
            "avant": {
              "genre": "vide"
            },
            "apres": {
              "genre": "code",
              "code": "ouverte"
            },
            "derive": true,
            "note": null,
            "appui": null
          }
        ],
        "liens": [
          {
            "type": "regle",
            "cible": "REG-INT-03",
            "titre": "Chiffrement au repos"
          }
        ],
        "alertes": [],
        "infos": [
          {
            "code": "valeur_du_contexte",
            "parametres": {
              "champ": "concerne"
            }
          },
          {
            "code": "identifiant_a_la_creation",
            "parametres": {}
          },
          {
            "code": "autres_champs_vides",
            "parametres": {}
          }
        ]
      }
    ],
    "bilan": []
  },
  "modification": null
}

/** F05 : création avec un choix retenu (« Infra » lu comme Socle technique, à votre choix), priorité P2 : plafond de P1 non concerné. */
export const creationChoix: PropositionVueApi = {
  "id": "PRO-9",
  "creeLe": "2026-12-08T10:00:00.000Z",
  "expireLe": "2026-12-08T10:30:00.000Z",
  "statut": "en_attente",
  "fondeeSurDonnees": false,
  "synthese": [],
  "resultat": [],
  "erreur": null,
  "collecte": null,
  "raisonAnnulation": null,
  "modifiable": false,
  "commande": null,
  "masse": null,
  "jeton": "999999999999999999999999999999999999999999999999",
  "prealables": [],
  "creation": {
    "objets": [
      {
        "cle": "o1",
        "type": "initiative",
        "titre": "Portail revendeurs",
        "lignes": [
          {
            "champ": "titre",
            "avant": {
              "genre": "vide"
            },
            "apres": {
              "genre": "texte",
              "texte": "Portail revendeurs"
            },
            "derive": false,
            "note": null,
            "appui": null
          },
          {
            "champ": "categorie",
            "avant": {
              "genre": "vide"
            },
            "apres": {
              "genre": "code",
              "code": "evolution"
            },
            "derive": false,
            "note": null,
            "appui": null
          },
          {
            "champ": "portefeuille",
            "avant": {
              "genre": "vide"
            },
            "apres": {
              "genre": "code",
              "code": "socle"
            },
            "derive": false,
            "note": {
              "code": "lu_comme_choix",
              "parametres": {
                "brut": "Infra",
                "code": "socle"
              }
            },
            "appui": null
          },
          {
            "champ": "priorite",
            "avant": {
              "genre": "vide"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            },
            "derive": false,
            "note": null,
            "appui": null
          },
          {
            "champ": "statut",
            "avant": {
              "genre": "vide"
            },
            "apres": {
              "genre": "code",
              "code": "brouillon"
            },
            "derive": true,
            "note": null,
            "appui": null
          },
          {
            "champ": "porteur",
            "avant": {
              "genre": "vide"
            },
            "apres": {
              "genre": "texte",
              "texte": "a.durand"
            },
            "derive": true,
            "note": null,
            "appui": null
          }
        ],
        "liens": [],
        "alertes": [],
        "infos": [
          {
            "code": "plafond_p1_non_concerne",
            "parametres": {
              "priorite": "P2"
            }
          },
          {
            "code": "identifiant_a_la_creation",
            "parametres": {}
          },
          {
            "code": "autres_champs_vides",
            "parametres": {}
          }
        ]
      }
    ],
    "bilan": []
  },
  "modification": null
}

/** F04 : une modification qui crée aussi un portefeuille (préalable sur la carte de modification). */
export const modificationPrealable: PropositionVueApi = {
  "id": "PRO-8",
  "creeLe": "2026-12-08T10:00:00.000Z",
  "expireLe": "2026-12-08T10:30:00.000Z",
  "statut": "en_attente",
  "fondeeSurDonnees": false,
  "synthese": [],
  "resultat": [],
  "erreur": null,
  "collecte": null,
  "raisonAnnulation": null,
  "modifiable": false,
  "commande": null,
  "masse": null,
  "jeton": "888888888888888888888888888888888888888888888888",
  "prealables": [
    {
      "genre": "creer_portefeuille",
      "code": "digital",
      "libelle": "Digital",
      "correspondance": "COR-1"
    }
  ],
  "creation": null,
  "modification": {
    "cible": "INI-001",
    "type": "initiative",
    "titre": "Portail self-service distributeurs",
    "lignes": [
      {
        "champ": "portefeuille",
        "avant": {
          "genre": "code",
          "code": "finance"
        },
        "apres": {
          "genre": "code",
          "code": "digital"
        },
        "derive": false,
        "note": {
          "code": "nouveau_portefeuille",
          "parametres": {
            "code": "digital",
            "libelle": "Digital"
          }
        },
        "appui": null
      }
    ],
    "alertes": [],
    "infos": [
      {
        "code": "portefeuille_a_completer",
        "parametres": {}
      },
      {
        "code": "plafond_p1_non_concerne",
        "parametres": {
          "priorite": "P2"
        }
      }
    ],
    "bilan": [],
    "source": null
  }
}

/** Conversation relue : message avec la liste, question de correspondance, réponse, carte, « oui », bloc `resultat` d'une création. */
export const conversationCreation: ConversationVueApi = {
  "id": "CNV-0123456789ab",
  "titre": "Crée une initiative Portail revendeurs",
  "creeLe": "2026-12-08T10:00:00.000Z",
  "modifieLe": "2026-12-08T10:00:00.000Z",
  "enCours": false,
  "messages": [
    {
      "role": "utilisateur",
      "date": "2026-12-08T10:00:00.000Z",
      "texte": "crée une initiative Portail revendeurs au portefeuille Digital",
      "fichiers": [],
      "tableauMasque": false
    },
    {
      "role": "assistant",
      "date": "2026-12-08T10:00:00.000Z",
      "texte": "",
      "outils": [],
      "blocs": [
        {
          "type": "correspondance",
          "correspondance": "COR-1"
        }
      ],
      "coupee": false
    },
    {
      "role": "utilisateur",
      "date": "2026-12-08T10:00:00.000Z",
      "texte": "Créer le portefeuille « Digital »",
      "fichiers": [],
      "tableauMasque": false
    },
    {
      "role": "assistant",
      "date": "2026-12-08T10:00:00.000Z",
      "texte": "Je crée le portefeuille Digital, puis l'initiative Portail revendeurs. Je confirme ?",
      "outils": [],
      "blocs": [
        {
          "type": "proposition",
          "proposition": "PRO-5"
        }
      ],
      "coupee": false
    },
    {
      "role": "utilisateur",
      "date": "2026-12-08T10:00:00.000Z",
      "texte": "oui",
      "fichiers": [],
      "tableauMasque": false
    },
    {
      "role": "assistant",
      "date": "2026-12-08T10:00:00.000Z",
      "texte": "",
      "outils": [],
      "blocs": [
        {
          "type": "resultat",
          "proposition": "PRO-5"
        }
      ],
      "coupee": false
    }
  ],
  "fichiers": [],
  "propositions": [
    {
      "id": "PRO-5",
      "creeLe": "2026-12-08T10:00:00.000Z",
      "expireLe": "2026-12-08T10:30:00.000Z",
      "statut": "executee",
      "fondeeSurDonnees": false,
      "synthese": [],
      "resultat": [
        {
          "cle": "o1",
          "id": "INI-123"
        }
      ],
      "erreur": null,
      "collecte": null,
      "raisonAnnulation": null,
      "modifiable": false,
      "commande": null,
      "masse": null,
      "jeton": null,
      "prealables": [
        {
          "genre": "creer_portefeuille",
          "code": "digital",
          "libelle": "Digital",
          "correspondance": "COR-1"
        }
      ],
      "creation": {
        "objets": [
          {
            "cle": "o1",
            "type": "initiative",
            "titre": "Portail revendeurs",
            "lignes": [
              {
                "champ": "titre",
                "avant": {
                  "genre": "vide"
                },
                "apres": {
                  "genre": "texte",
                  "texte": "Portail revendeurs"
                },
                "derive": false,
                "note": null,
                "appui": null
              },
              {
                "champ": "categorie",
                "avant": {
                  "genre": "vide"
                },
                "apres": {
                  "genre": "code",
                  "code": "evolution"
                },
                "derive": false,
                "note": null,
                "appui": null
              },
              {
                "champ": "portefeuille",
                "avant": {
                  "genre": "vide"
                },
                "apres": {
                  "genre": "code",
                  "code": "digital"
                },
                "derive": false,
                "note": {
                  "code": "nouveau_portefeuille",
                  "parametres": {
                    "code": "digital",
                    "libelle": "Digital"
                  }
                },
                "appui": null
              },
              {
                "champ": "statut",
                "avant": {
                  "genre": "vide"
                },
                "apres": {
                  "genre": "code",
                  "code": "brouillon"
                },
                "derive": true,
                "note": null,
                "appui": null
              },
              {
                "champ": "porteur",
                "avant": {
                  "genre": "vide"
                },
                "apres": {
                  "genre": "texte",
                  "texte": "a.durand"
                },
                "derive": true,
                "note": null,
                "appui": null
              }
            ],
            "liens": [],
            "alertes": [],
            "infos": [
              {
                "code": "portefeuille_a_completer",
                "parametres": {}
              },
              {
                "code": "identifiant_a_la_creation",
                "parametres": {}
              },
              {
                "code": "autres_champs_vides",
                "parametres": {}
              }
            ]
          }
        ],
        "bilan": [
          {
            "commande": "creerPortefeuille",
            "statut": "appliquee",
            "erreur": null
          }
        ]
      },
      "modification": null
    }
  ],
  "correspondances": [
    {
      "id": "COR-6",
      "type": "initiative",
      "champ": "portefeuille",
      "brut": "Digital",
      "famille": "parametrable",
      "parametre": "portefeuilles",
      "objet": {
        "type": "initiative",
        "id": null,
        "titre": "Portail revendeurs"
      },
      "proche": null,
      "existantes": [
        {
          "code": "data",
          "nombre": 4
        },
        {
          "code": "finance",
          "nombre": 4
        },
        {
          "code": "logistique",
          "nombre": 3
        },
        {
          "code": "socle",
          "nombre": 5
        }
      ],
      "creation": {
        "possible": true,
        "raison": null,
        "code": "digital",
        "libelle": "Digital"
      },
      "occurrences": 1,
      "statut": "retenue",
      "choix": {
        "genre": "creer"
      },
      "creeLe": "2026-12-08T10:00:00.000Z"
    }
  ],
  "questions": []
}

/** Codes de signal émis par les fixtures : chacun doit avoir son texte (`chat.modification.signal`). */
export const SIGNAUX_EMIS: readonly string[] = [
  "alerte_non_bloquante_creation",
  "autres_champs_vides",
  "identifiant_a_la_creation",
  "lu_comme_choix",
  "nouveau_portefeuille",
  "plafond_p1_depasse_creation",
  "plafond_p1_non_concerne",
  "portefeuille_a_completer",
  "titre_existant",
  "valeur_du_contexte"
]
