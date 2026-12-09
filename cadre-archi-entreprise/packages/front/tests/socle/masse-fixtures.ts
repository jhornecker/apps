// Généré par packages/application/tests/chat-masse-fixtures.test.ts (mise à jour en masse par segment, UX-E13-L4) : ne pas modifier à la main.
import type { ConversationVueApi, CorrespondanceVueApi, PageLignesMasseApi, PropositionVueApi } from '~/utils/chat'

/** Scénario 17 : « passe toutes les priorités du portefeuille Digital à P2 » : 12 lignes, 9 modifiées, 2 inchangées, 1 refusée (statut final). */
export const enAttente: PropositionVueApi = {
  "id": "PRO-1",
  "creeLe": "2026-12-08T10:00:00.000Z",
  "expireLe": "2026-12-08T10:30:00.000Z",
  "statut": "en_attente",
  "fondeeSurDonnees": true,
  "synthese": [],
  "resultat": [],
  "erreur": null,
  "collecte": null,
  "modifiable": false,
  "masse": {
    "origine": {
      "genre": "segment",
      "segment": {
        "origine": "page",
        "type": "initiative",
        "statut": null,
        "filtres": {
          "portefeuille": "digital"
        }
      },
      "consigne": [
        {
          "champ": "priorite",
          "regle": {
            "genre": "valeur"
          },
          "valeur": "p2"
        }
      ]
    },
    "comptes": {
      "lignes": 12,
      "modifiees": 9,
      "inchangees": 2,
      "refusees": 1
    },
    "alertes": [],
    "infos": [
      {
        "code": "consigne_valeur",
        "parametres": {
          "champ": "priorite"
        }
      },
      {
        "code": "lignes_refusees_non_tentees",
        "parametres": {}
      },
      {
        "code": "segment_fige",
        "parametres": {
          "nombre": 12
        }
      }
    ],
    "traitees": 0,
    "bilan": null,
    "arretDemande": false,
    "gestes": {
      "arreter": false,
      "reprendre": false,
      "telecharger": false
    },
    "lignes": [
      {
        "cible": "INI-005",
        "rang": null,
        "titre": "SSO sur les applications SaaS",
        "issue": "refusee",
        "raison": "statut_final",
        "motif": null,
        "champ": "priorite",
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p1"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": null
      },
      {
        "cible": "INI-101",
        "rang": null,
        "titre": "Portail partenaires",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p3"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": null
      },
      {
        "cible": "INI-102",
        "rang": null,
        "titre": "Référentiel client unique",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p1"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": null
      },
      {
        "cible": "INI-103",
        "rang": null,
        "titre": "Entrepôt de données cloud",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p3"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": null
      },
      {
        "cible": "INI-104",
        "rang": null,
        "titre": "SSO sur les applications SaaS",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p1"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": null
      },
      {
        "cible": "INI-105",
        "rang": null,
        "titre": "Application mobile terrain v2",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p3"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": null
      },
      {
        "cible": "INI-106",
        "rang": null,
        "titre": "Facturation électronique",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p1"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": null
      },
      {
        "cible": "INI-107",
        "rang": null,
        "titre": "Supervision applicative",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p3"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": null
      },
      {
        "cible": "INI-108",
        "rang": null,
        "titre": "Catalogue produits",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p1"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": null
      },
      {
        "cible": "INI-109",
        "rang": null,
        "titre": "Gestion des contrats",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p3"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": null
      },
      {
        "cible": "INI-110",
        "rang": null,
        "titre": "Facturation électronique",
        "issue": "inchangee",
        "raison": null,
        "motif": "deja_a_cette_valeur",
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p2"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": null
      },
      {
        "cible": "INI-111",
        "rang": null,
        "titre": "Supervision applicative",
        "issue": "inchangee",
        "raison": null,
        "motif": "deja_a_cette_valeur",
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p2"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": null
      }
    ],
    "pages": 1,
    "effectifs": {
      "toutes": 12,
      "echec": 0,
      "refusee": 1,
      "non_tentee": 0,
      "modifiee": 9,
      "inchangee": 2
    },
    "affichage": "complet"
  },
  "jeton": "111111111111111111111111111111111111111111111111",
  "prealables": [],
  "creation": null,
  "modification": null
}

/** Scénario 17, variante : « à P1 », le plafond du portefeuille serait dépassé (alerte agrégée en tête, « Oui, appliquer quand même »). */
export const avecAlertePlafond: PropositionVueApi = {
  "id": "PRO-2",
  "creeLe": "2026-12-08T10:00:00.000Z",
  "expireLe": "2026-12-08T10:30:00.000Z",
  "statut": "en_attente",
  "fondeeSurDonnees": true,
  "synthese": [],
  "resultat": [],
  "erreur": null,
  "collecte": null,
  "modifiable": false,
  "masse": {
    "origine": {
      "genre": "segment",
      "segment": {
        "origine": "page",
        "type": "initiative",
        "statut": null,
        "filtres": {
          "portefeuille": "digital"
        }
      },
      "consigne": [
        {
          "champ": "priorite",
          "regle": {
            "genre": "valeur"
          },
          "valeur": "p1"
        }
      ]
    },
    "comptes": {
      "lignes": 12,
      "modifiees": 9,
      "inchangees": 2,
      "refusees": 1
    },
    "alertes": [
      {
        "code": "plafond_p1_depasse_masse",
        "parametres": {
          "portefeuille": "digital",
          "plafond": 3,
          "nombre": 14,
          "ajoutees": 9
        }
      }
    ],
    "infos": [
      {
        "code": "consigne_valeur",
        "parametres": {
          "champ": "priorite"
        }
      },
      {
        "code": "lignes_refusees_non_tentees",
        "parametres": {}
      },
      {
        "code": "segment_fige",
        "parametres": {
          "nombre": 12
        }
      }
    ],
    "traitees": 0,
    "bilan": null,
    "arretDemande": false,
    "gestes": {
      "arreter": false,
      "reprendre": false,
      "telecharger": false
    },
    "lignes": [
      {
        "cible": "INI-005",
        "rang": null,
        "titre": "SSO sur les applications SaaS",
        "issue": "refusee",
        "raison": "statut_final",
        "motif": null,
        "champ": "priorite",
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p1"
            },
            "apres": {
              "genre": "code",
              "code": "p1"
            }
          }
        ],
        "bilan": null
      },
      {
        "cible": "INI-101",
        "rang": null,
        "titre": "Portail partenaires",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p3"
            },
            "apres": {
              "genre": "code",
              "code": "p1"
            }
          }
        ],
        "bilan": null
      },
      {
        "cible": "INI-102",
        "rang": null,
        "titre": "Référentiel client unique",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p2"
            },
            "apres": {
              "genre": "code",
              "code": "p1"
            }
          }
        ],
        "bilan": null
      },
      {
        "cible": "INI-103",
        "rang": null,
        "titre": "Entrepôt de données cloud",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p3"
            },
            "apres": {
              "genre": "code",
              "code": "p1"
            }
          }
        ],
        "bilan": null
      },
      {
        "cible": "INI-104",
        "rang": null,
        "titre": "SSO sur les applications SaaS",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p2"
            },
            "apres": {
              "genre": "code",
              "code": "p1"
            }
          }
        ],
        "bilan": null
      },
      {
        "cible": "INI-105",
        "rang": null,
        "titre": "Application mobile terrain v2",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p3"
            },
            "apres": {
              "genre": "code",
              "code": "p1"
            }
          }
        ],
        "bilan": null
      },
      {
        "cible": "INI-106",
        "rang": null,
        "titre": "Facturation électronique",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p2"
            },
            "apres": {
              "genre": "code",
              "code": "p1"
            }
          }
        ],
        "bilan": null
      },
      {
        "cible": "INI-107",
        "rang": null,
        "titre": "Supervision applicative",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p3"
            },
            "apres": {
              "genre": "code",
              "code": "p1"
            }
          }
        ],
        "bilan": null
      },
      {
        "cible": "INI-108",
        "rang": null,
        "titre": "Catalogue produits",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p2"
            },
            "apres": {
              "genre": "code",
              "code": "p1"
            }
          }
        ],
        "bilan": null
      },
      {
        "cible": "INI-109",
        "rang": null,
        "titre": "Gestion des contrats",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p3"
            },
            "apres": {
              "genre": "code",
              "code": "p1"
            }
          }
        ],
        "bilan": null
      },
      {
        "cible": "INI-110",
        "rang": null,
        "titre": "Facturation électronique",
        "issue": "inchangee",
        "raison": null,
        "motif": "deja_a_cette_valeur",
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p1"
            },
            "apres": {
              "genre": "code",
              "code": "p1"
            }
          }
        ],
        "bilan": null
      },
      {
        "cible": "INI-111",
        "rang": null,
        "titre": "Supervision applicative",
        "issue": "inchangee",
        "raison": null,
        "motif": "deja_a_cette_valeur",
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p1"
            },
            "apres": {
              "genre": "code",
              "code": "p1"
            }
          }
        ],
        "bilan": null
      }
    ],
    "pages": 1,
    "effectifs": {
      "toutes": 12,
      "echec": 0,
      "refusee": 1,
      "non_tentee": 0,
      "modifiee": 9,
      "inchangee": 2
    },
    "affichage": "complet"
  },
  "jeton": "222222222222222222222222222222222222222222222222",
  "prealables": [],
  "creation": null,
  "modification": null
}

/** Scénario 18 : après le « oui », 8 modifiées, 1 en conflit (modifiée entre-temps), 2 inchangées, 1 refusée à l'aperçu ; lignes dans l'ordre servi (échec ou conflit d'abord). */
export const executee: PropositionVueApi = {
  "id": "PRO-1",
  "creeLe": "2026-12-08T10:00:00.000Z",
  "expireLe": "2026-12-08T10:30:00.000Z",
  "statut": "executee",
  "fondeeSurDonnees": true,
  "synthese": [],
  "resultat": [],
  "erreur": null,
  "collecte": null,
  "modifiable": false,
  "masse": {
    "origine": {
      "genre": "segment",
      "segment": {
        "origine": "page",
        "type": "initiative",
        "statut": null,
        "filtres": {
          "portefeuille": "digital"
        }
      },
      "consigne": [
        {
          "champ": "priorite",
          "regle": {
            "genre": "valeur"
          },
          "valeur": "p2"
        }
      ]
    },
    "comptes": {
      "lignes": 12,
      "modifiees": 9,
      "inchangees": 2,
      "refusees": 1
    },
    "alertes": [],
    "infos": [
      {
        "code": "consigne_valeur",
        "parametres": {
          "champ": "priorite"
        }
      },
      {
        "code": "segment_fige",
        "parametres": {
          "nombre": 12
        }
      }
    ],
    "traitees": 9,
    "bilan": {
      "appliquees": 8,
      "inchangees": 2,
      "conflits": 1,
      "echecs": 0,
      "nonTentees": 0,
      "refusees": 1,
      "nonAppliquees": 1
    },
    "arretDemande": false,
    "gestes": {
      "arreter": false,
      "reprendre": false,
      "telecharger": false
    },
    "lignes": [
      {
        "cible": "INI-103",
        "rang": null,
        "titre": "Entrepôt de données cloud",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p3"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": {
          "statut": "conflit",
          "etapes": [],
          "erreur": {
            "code": "conflit_modification"
          }
        }
      },
      {
        "cible": "INI-005",
        "rang": null,
        "titre": "SSO sur les applications SaaS",
        "issue": "refusee",
        "raison": "statut_final",
        "motif": null,
        "champ": "priorite",
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p1"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": null
      },
      {
        "cible": "INI-101",
        "rang": null,
        "titre": "Portail partenaires",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p3"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": {
          "statut": "appliquee",
          "etapes": [],
          "erreur": null
        }
      },
      {
        "cible": "INI-102",
        "rang": null,
        "titre": "Référentiel client unique",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p1"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": {
          "statut": "appliquee",
          "etapes": [],
          "erreur": null
        }
      },
      {
        "cible": "INI-104",
        "rang": null,
        "titre": "SSO sur les applications SaaS",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p1"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": {
          "statut": "appliquee",
          "etapes": [],
          "erreur": null
        }
      },
      {
        "cible": "INI-105",
        "rang": null,
        "titre": "Application mobile terrain v2",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p3"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": {
          "statut": "appliquee",
          "etapes": [],
          "erreur": null
        }
      },
      {
        "cible": "INI-106",
        "rang": null,
        "titre": "Facturation électronique",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p1"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": {
          "statut": "appliquee",
          "etapes": [],
          "erreur": null
        }
      },
      {
        "cible": "INI-107",
        "rang": null,
        "titre": "Supervision applicative",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p3"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": {
          "statut": "appliquee",
          "etapes": [],
          "erreur": null
        }
      },
      {
        "cible": "INI-108",
        "rang": null,
        "titre": "Catalogue produits",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p1"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": {
          "statut": "appliquee",
          "etapes": [],
          "erreur": null
        }
      },
      {
        "cible": "INI-109",
        "rang": null,
        "titre": "Gestion des contrats",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p3"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": {
          "statut": "appliquee",
          "etapes": [],
          "erreur": null
        }
      },
      {
        "cible": "INI-110",
        "rang": null,
        "titre": "Facturation électronique",
        "issue": "inchangee",
        "raison": null,
        "motif": "deja_a_cette_valeur",
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p2"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": {
          "statut": "inchangee",
          "etapes": [],
          "erreur": null
        }
      },
      {
        "cible": "INI-111",
        "rang": null,
        "titre": "Supervision applicative",
        "issue": "inchangee",
        "raison": null,
        "motif": "deja_a_cette_valeur",
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p2"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": {
          "statut": "inchangee",
          "etapes": [],
          "erreur": null
        }
      }
    ],
    "pages": 1,
    "effectifs": {
      "toutes": 12,
      "echec": 1,
      "refusee": 1,
      "non_tentee": 0,
      "modifiee": 8,
      "inchangee": 2
    },
    "affichage": "complet"
  },
  "jeton": null,
  "prealables": [],
  "creation": null,
  "modification": null
}

/** Scénario 19 : un porteur dont 2 initiatives sur 12 sont les siennes : 2 modifiées, 10 refusées « initiative d'un autre porteur ». */
export const porteur: PropositionVueApi = {
  "id": "PRO-3",
  "creeLe": "2026-12-08T10:00:00.000Z",
  "expireLe": "2026-12-08T10:30:00.000Z",
  "statut": "en_attente",
  "fondeeSurDonnees": true,
  "synthese": [],
  "resultat": [],
  "erreur": null,
  "collecte": null,
  "modifiable": false,
  "masse": {
    "origine": {
      "genre": "segment",
      "segment": {
        "origine": "page",
        "type": "initiative",
        "statut": null,
        "filtres": {
          "portefeuille": "digital"
        }
      },
      "consigne": [
        {
          "champ": "priorite",
          "regle": {
            "genre": "valeur"
          },
          "valeur": "p2"
        }
      ]
    },
    "comptes": {
      "lignes": 12,
      "modifiees": 2,
      "inchangees": 0,
      "refusees": 10
    },
    "alertes": [],
    "infos": [
      {
        "code": "consigne_valeur",
        "parametres": {
          "champ": "priorite"
        }
      },
      {
        "code": "lignes_refusees_non_tentees",
        "parametres": {}
      },
      {
        "code": "segment_fige",
        "parametres": {
          "nombre": 12
        }
      }
    ],
    "traitees": 0,
    "bilan": null,
    "arretDemande": false,
    "gestes": {
      "arreter": false,
      "reprendre": false,
      "telecharger": false
    },
    "lignes": [
      {
        "cible": "INI-110",
        "rang": null,
        "titre": "Entrepôt de données cloud",
        "issue": "refusee",
        "raison": "pas_sur_cet_objet",
        "motif": null,
        "champ": "priorite",
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p3"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": null
      },
      {
        "cible": "INI-111",
        "rang": null,
        "titre": "SSO sur les applications SaaS",
        "issue": "refusee",
        "raison": "pas_sur_cet_objet",
        "motif": null,
        "champ": "priorite",
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p3"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": null
      },
      {
        "cible": "INI-112",
        "rang": null,
        "titre": "Application mobile terrain v2",
        "issue": "refusee",
        "raison": "pas_sur_cet_objet",
        "motif": null,
        "champ": "priorite",
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p3"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": null
      },
      {
        "cible": "INI-113",
        "rang": null,
        "titre": "Facturation électronique",
        "issue": "refusee",
        "raison": "pas_sur_cet_objet",
        "motif": null,
        "champ": "priorite",
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p3"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": null
      },
      {
        "cible": "INI-114",
        "rang": null,
        "titre": "Supervision applicative",
        "issue": "refusee",
        "raison": "pas_sur_cet_objet",
        "motif": null,
        "champ": "priorite",
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p3"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": null
      },
      {
        "cible": "INI-115",
        "rang": null,
        "titre": "Catalogue produits",
        "issue": "refusee",
        "raison": "pas_sur_cet_objet",
        "motif": null,
        "champ": "priorite",
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p3"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": null
      },
      {
        "cible": "INI-116",
        "rang": null,
        "titre": "Gestion des contrats",
        "issue": "refusee",
        "raison": "pas_sur_cet_objet",
        "motif": null,
        "champ": "priorite",
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p3"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": null
      },
      {
        "cible": "INI-117",
        "rang": null,
        "titre": "Portail RH",
        "issue": "refusee",
        "raison": "pas_sur_cet_objet",
        "motif": null,
        "champ": "priorite",
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p3"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": null
      },
      {
        "cible": "INI-118",
        "rang": null,
        "titre": "Rationalisation des API",
        "issue": "refusee",
        "raison": "pas_sur_cet_objet",
        "motif": null,
        "champ": "priorite",
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p3"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": null
      },
      {
        "cible": "INI-119",
        "rang": null,
        "titre": "Migration de la messagerie",
        "issue": "refusee",
        "raison": "pas_sur_cet_objet",
        "motif": null,
        "champ": "priorite",
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p3"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": null
      },
      {
        "cible": "INI-101",
        "rang": null,
        "titre": "Portail partenaires",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p3"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": null
      },
      {
        "cible": "INI-102",
        "rang": null,
        "titre": "Référentiel client unique",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p1"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": null
      }
    ],
    "pages": 1,
    "effectifs": {
      "toutes": 12,
      "echec": 0,
      "refusee": 10,
      "non_tentee": 0,
      "modifiee": 2,
      "inchangee": 0
    },
    "affichage": "complet"
  },
  "jeton": "333333333333333333333333333333333333333333333333",
  "prealables": [],
  "creation": null,
  "modification": null
}

/** Scénario 20 : « augmente les budgets de 10 % » : sous-enveloppes capex +10 % (montants avant / après sommés par le serveur), une ligne sans valeur, une refusée. */
export const pourcentage: PropositionVueApi = {
  "id": "PRO-4",
  "creeLe": "2026-12-08T10:00:00.000Z",
  "expireLe": "2026-12-08T10:30:00.000Z",
  "statut": "en_attente",
  "fondeeSurDonnees": true,
  "synthese": [],
  "resultat": [],
  "erreur": null,
  "collecte": null,
  "modifiable": false,
  "masse": {
    "origine": {
      "genre": "segment",
      "segment": {
        "origine": "page",
        "type": "initiative",
        "statut": null,
        "filtres": {
          "portefeuille": "digital"
        }
      },
      "consigne": [
        {
          "champ": "sousEnveloppes",
          "regle": {
            "genre": "pourcentage",
            "pct": 10,
            "nature": "capex"
          },
          "valeur": null
        }
      ]
    },
    "comptes": {
      "lignes": 12,
      "modifiees": 10,
      "inchangees": 1,
      "refusees": 1
    },
    "alertes": [],
    "infos": [
      {
        "code": "consigne_pourcentage",
        "parametres": {
          "champ": "sousEnveloppes",
          "pct": 10,
          "nature": "capex"
        }
      },
      {
        "code": "segment_fige",
        "parametres": {
          "nombre": 12
        }
      }
    ],
    "traitees": 0,
    "bilan": null,
    "arretDemande": false,
    "gestes": {
      "arreter": false,
      "reprendre": false,
      "telecharger": false
    },
    "lignes": [
      {
        "cible": "INI-112",
        "rang": null,
        "titre": "Migration de la messagerie",
        "issue": "refusee",
        "raison": "statut_final",
        "motif": null,
        "champ": "sousEnveloppes",
        "valeurs": [
          {
            "champ": "sousEnveloppes",
            "avant": {
              "genre": "montant",
              "euros": 50000
            },
            "apres": {
              "genre": "montant",
              "euros": 55000
            }
          }
        ],
        "bilan": null
      },
      {
        "cible": "INI-101",
        "rang": null,
        "titre": "Portail partenaires",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "sousEnveloppes",
            "avant": {
              "genre": "montant",
              "euros": 120000
            },
            "apres": {
              "genre": "montant",
              "euros": 132000
            }
          }
        ],
        "bilan": null
      },
      {
        "cible": "INI-102",
        "rang": null,
        "titre": "Référentiel client unique",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "sousEnveloppes",
            "avant": {
              "genre": "montant",
              "euros": 80000
            },
            "apres": {
              "genre": "montant",
              "euros": 88000
            }
          }
        ],
        "bilan": null
      },
      {
        "cible": "INI-103",
        "rang": null,
        "titre": "Entrepôt de données cloud",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "sousEnveloppes",
            "avant": {
              "genre": "montant",
              "euros": 250000
            },
            "apres": {
              "genre": "montant",
              "euros": 275000
            }
          }
        ],
        "bilan": null
      },
      {
        "cible": "INI-104",
        "rang": null,
        "titre": "SSO sur les applications SaaS",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "sousEnveloppes",
            "avant": {
              "genre": "montant",
              "euros": 40000
            },
            "apres": {
              "genre": "montant",
              "euros": 44000
            }
          }
        ],
        "bilan": null
      },
      {
        "cible": "INI-105",
        "rang": null,
        "titre": "Application mobile terrain v2",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "sousEnveloppes",
            "avant": {
              "genre": "montant",
              "euros": 300000
            },
            "apres": {
              "genre": "montant",
              "euros": 330000
            }
          }
        ],
        "bilan": null
      },
      {
        "cible": "INI-106",
        "rang": null,
        "titre": "Facturation électronique",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "sousEnveloppes",
            "avant": {
              "genre": "montant",
              "euros": 60000
            },
            "apres": {
              "genre": "montant",
              "euros": 66000
            }
          }
        ],
        "bilan": null
      },
      {
        "cible": "INI-107",
        "rang": null,
        "titre": "Supervision applicative",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "sousEnveloppes",
            "avant": {
              "genre": "montant",
              "euros": 90000
            },
            "apres": {
              "genre": "montant",
              "euros": 99000
            }
          }
        ],
        "bilan": null
      },
      {
        "cible": "INI-108",
        "rang": null,
        "titre": "Catalogue produits",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "sousEnveloppes",
            "avant": {
              "genre": "montant",
              "euros": 150000
            },
            "apres": {
              "genre": "montant",
              "euros": 165000
            }
          }
        ],
        "bilan": null
      },
      {
        "cible": "INI-109",
        "rang": null,
        "titre": "Gestion des contrats",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "sousEnveloppes",
            "avant": {
              "genre": "montant",
              "euros": 200000
            },
            "apres": {
              "genre": "montant",
              "euros": 220000
            }
          }
        ],
        "bilan": null
      },
      {
        "cible": "INI-110",
        "rang": null,
        "titre": "Portail RH",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "sousEnveloppes",
            "avant": {
              "genre": "montant",
              "euros": 30000
            },
            "apres": {
              "genre": "montant",
              "euros": 33000
            }
          }
        ],
        "bilan": null
      },
      {
        "cible": "INI-111",
        "rang": null,
        "titre": "Rationalisation des API",
        "issue": "inchangee",
        "raison": null,
        "motif": "sans_valeur",
        "champ": null,
        "valeurs": [
          {
            "champ": "sousEnveloppes",
            "avant": {
              "genre": "vide"
            },
            "apres": {
              "genre": "vide"
            }
          }
        ],
        "bilan": null
      }
    ],
    "pages": 1,
    "effectifs": {
      "toutes": 12,
      "echec": 0,
      "refusee": 1,
      "non_tentee": 0,
      "modifiee": 10,
      "inchangee": 1
    },
    "affichage": "complet"
  },
  "jeton": "444444444444444444444444444444444444444444444444",
  "prealables": [],
  "creation": null,
  "modification": null
}

/** Décalage d'un trimestre du démarrage : une règle sans valeur à calculer et une règle inapplicable (refus). */
export const decalage: PropositionVueApi = {
  "id": "PRO-5",
  "creeLe": "2026-12-08T10:00:00.000Z",
  "expireLe": "2026-12-08T10:30:00.000Z",
  "statut": "en_attente",
  "fondeeSurDonnees": true,
  "synthese": [],
  "resultat": [],
  "erreur": null,
  "collecte": null,
  "modifiable": false,
  "masse": {
    "origine": {
      "genre": "segment",
      "segment": {
        "origine": "page",
        "type": "initiative",
        "statut": null,
        "filtres": {
          "portefeuille": "digital"
        }
      },
      "consigne": [
        {
          "champ": "demarrage",
          "regle": {
            "genre": "decalage",
            "trimestres": 1
          },
          "valeur": null
        }
      ]
    },
    "comptes": {
      "lignes": 4,
      "modifiees": 2,
      "inchangees": 1,
      "refusees": 1
    },
    "alertes": [],
    "infos": [
      {
        "code": "consigne_decalage",
        "parametres": {
          "champ": "demarrage",
          "trimestres": 1
        }
      },
      {
        "code": "segment_fige",
        "parametres": {
          "nombre": 4
        }
      }
    ],
    "traitees": 0,
    "bilan": null,
    "arretDemande": false,
    "gestes": {
      "arreter": false,
      "reprendre": false,
      "telecharger": false
    },
    "lignes": [
      {
        "cible": "INI-104",
        "rang": null,
        "titre": "Supervision applicative",
        "issue": "refusee",
        "raison": "regle_inapplicable",
        "motif": null,
        "champ": "demarrage",
        "valeurs": [
          {
            "champ": "demarrage",
            "avant": {
              "genre": "trimestre",
              "trimestre": "2029-T4"
            },
            "apres": {
              "genre": "vide"
            }
          }
        ],
        "bilan": null
      },
      {
        "cible": "INI-101",
        "rang": null,
        "titre": "Portail partenaires",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "demarrage",
            "avant": {
              "genre": "trimestre",
              "trimestre": "2027-T1"
            },
            "apres": {
              "genre": "trimestre",
              "trimestre": "2027-T2"
            }
          }
        ],
        "bilan": null
      },
      {
        "cible": "INI-102",
        "rang": null,
        "titre": "Référentiel client unique",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "demarrage",
            "avant": {
              "genre": "trimestre",
              "trimestre": "2027-T4"
            },
            "apres": {
              "genre": "trimestre",
              "trimestre": "2028-T1"
            }
          }
        ],
        "bilan": null
      },
      {
        "cible": "INI-103",
        "rang": null,
        "titre": "Entrepôt de données cloud",
        "issue": "inchangee",
        "raison": null,
        "motif": "sans_valeur",
        "champ": null,
        "valeurs": [
          {
            "champ": "demarrage",
            "avant": {
              "genre": "vide"
            },
            "apres": {
              "genre": "vide"
            }
          }
        ],
        "bilan": null
      }
    ],
    "pages": 1,
    "effectifs": {
      "toutes": 4,
      "echec": 0,
      "refusee": 1,
      "non_tentee": 0,
      "modifiee": 2,
      "inchangee": 1
    },
    "affichage": "complet"
  },
  "jeton": "555555555555555555555555555555555555555555555555",
  "prealables": [],
  "creation": null,
  "modification": null
}

/** Scénario 21 : 150 lignes (liste entière) : première page de 100, deux pages, effectifs par classe. */
export const grande: PropositionVueApi = {
  "id": "PRO-6",
  "creeLe": "2026-12-08T10:00:00.000Z",
  "expireLe": "2026-12-08T10:30:00.000Z",
  "statut": "en_attente",
  "fondeeSurDonnees": true,
  "synthese": [],
  "resultat": [],
  "erreur": null,
  "collecte": null,
  "modifiable": false,
  "masse": {
    "origine": {
      "genre": "segment",
      "segment": {
        "origine": "liste",
        "type": "initiative",
        "statut": null,
        "filtres": {}
      },
      "consigne": [
        {
          "champ": "priorite",
          "regle": {
            "genre": "valeur"
          },
          "valeur": "p2"
        }
      ]
    },
    "comptes": {
      "lignes": 150,
      "modifiees": 140,
      "inchangees": 6,
      "refusees": 4
    },
    "alertes": [],
    "infos": [
      {
        "code": "consigne_valeur",
        "parametres": {
          "champ": "priorite"
        }
      },
      {
        "code": "lignes_refusees_non_tentees",
        "parametres": {}
      },
      {
        "code": "segment_fige",
        "parametres": {
          "nombre": 150
        }
      }
    ],
    "traitees": 0,
    "bilan": null,
    "arretDemande": false,
    "gestes": {
      "arreter": false,
      "reprendre": false,
      "telecharger": false
    },
    "lignes": [
      {
        "cible": "INI-500",
        "rang": null,
        "titre": "Portail partenaires",
        "issue": "refusee",
        "raison": "statut_final",
        "motif": null,
        "champ": "priorite",
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p1"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": null
      },
      {
        "cible": "INI-501",
        "rang": null,
        "titre": "Référentiel client unique",
        "issue": "refusee",
        "raison": "statut_final",
        "motif": null,
        "champ": "priorite",
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p1"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": null
      },
      {
        "cible": "INI-502",
        "rang": null,
        "titre": "Entrepôt de données cloud",
        "issue": "refusee",
        "raison": "statut_final",
        "motif": null,
        "champ": "priorite",
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p1"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": null
      },
      {
        "cible": "INI-503",
        "rang": null,
        "titre": "SSO sur les applications SaaS",
        "issue": "refusee",
        "raison": "statut_final",
        "motif": null,
        "champ": "priorite",
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p1"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": null
      },
      {
        "cible": "INI-200",
        "rang": null,
        "titre": "Portail partenaires",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p3"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": null
      },
      {
        "cible": "INI-201",
        "rang": null,
        "titre": "Référentiel client unique",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p1"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": null
      },
      {
        "cible": "INI-202",
        "rang": null,
        "titre": "Entrepôt de données cloud",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p3"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": null
      },
      {
        "cible": "INI-203",
        "rang": null,
        "titre": "SSO sur les applications SaaS",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p1"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": null
      },
      {
        "cible": "INI-204",
        "rang": null,
        "titre": "Application mobile terrain v2",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p3"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": null
      },
      {
        "cible": "INI-205",
        "rang": null,
        "titre": "Facturation électronique",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p1"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": null
      },
      {
        "cible": "INI-206",
        "rang": null,
        "titre": "Supervision applicative",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p3"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": null
      },
      {
        "cible": "INI-207",
        "rang": null,
        "titre": "Catalogue produits",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p1"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": null
      },
      {
        "cible": "INI-208",
        "rang": null,
        "titre": "Gestion des contrats",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p3"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": null
      },
      {
        "cible": "INI-209",
        "rang": null,
        "titre": "Portail RH",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p1"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": null
      },
      {
        "cible": "INI-210",
        "rang": null,
        "titre": "Rationalisation des API",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p3"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": null
      },
      {
        "cible": "INI-211",
        "rang": null,
        "titre": "Migration de la messagerie",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p1"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": null
      },
      {
        "cible": "INI-212",
        "rang": null,
        "titre": "Portail partenaires",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p3"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": null
      },
      {
        "cible": "INI-213",
        "rang": null,
        "titre": "Référentiel client unique",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p1"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": null
      },
      {
        "cible": "INI-214",
        "rang": null,
        "titre": "Entrepôt de données cloud",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p3"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": null
      },
      {
        "cible": "INI-215",
        "rang": null,
        "titre": "SSO sur les applications SaaS",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p1"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": null
      },
      {
        "cible": "INI-216",
        "rang": null,
        "titre": "Application mobile terrain v2",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p3"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": null
      },
      {
        "cible": "INI-217",
        "rang": null,
        "titre": "Facturation électronique",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p1"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": null
      },
      {
        "cible": "INI-218",
        "rang": null,
        "titre": "Supervision applicative",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p3"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": null
      },
      {
        "cible": "INI-219",
        "rang": null,
        "titre": "Catalogue produits",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p1"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": null
      },
      {
        "cible": "INI-220",
        "rang": null,
        "titre": "Gestion des contrats",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p3"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": null
      },
      {
        "cible": "INI-221",
        "rang": null,
        "titre": "Portail RH",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p1"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": null
      },
      {
        "cible": "INI-222",
        "rang": null,
        "titre": "Rationalisation des API",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p3"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": null
      },
      {
        "cible": "INI-223",
        "rang": null,
        "titre": "Migration de la messagerie",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p1"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": null
      },
      {
        "cible": "INI-224",
        "rang": null,
        "titre": "Portail partenaires",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p3"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": null
      },
      {
        "cible": "INI-225",
        "rang": null,
        "titre": "Référentiel client unique",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p1"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": null
      },
      {
        "cible": "INI-226",
        "rang": null,
        "titre": "Entrepôt de données cloud",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p3"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": null
      },
      {
        "cible": "INI-227",
        "rang": null,
        "titre": "SSO sur les applications SaaS",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p1"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": null
      },
      {
        "cible": "INI-228",
        "rang": null,
        "titre": "Application mobile terrain v2",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p3"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": null
      },
      {
        "cible": "INI-229",
        "rang": null,
        "titre": "Facturation électronique",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p1"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": null
      },
      {
        "cible": "INI-230",
        "rang": null,
        "titre": "Supervision applicative",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p3"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": null
      },
      {
        "cible": "INI-231",
        "rang": null,
        "titre": "Catalogue produits",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p1"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": null
      },
      {
        "cible": "INI-232",
        "rang": null,
        "titre": "Gestion des contrats",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p3"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": null
      },
      {
        "cible": "INI-233",
        "rang": null,
        "titre": "Portail RH",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p1"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": null
      },
      {
        "cible": "INI-234",
        "rang": null,
        "titre": "Rationalisation des API",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p3"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": null
      },
      {
        "cible": "INI-235",
        "rang": null,
        "titre": "Migration de la messagerie",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p1"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": null
      },
      {
        "cible": "INI-236",
        "rang": null,
        "titre": "Portail partenaires",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p3"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": null
      },
      {
        "cible": "INI-237",
        "rang": null,
        "titre": "Référentiel client unique",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p1"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": null
      },
      {
        "cible": "INI-238",
        "rang": null,
        "titre": "Entrepôt de données cloud",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p3"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": null
      },
      {
        "cible": "INI-239",
        "rang": null,
        "titre": "SSO sur les applications SaaS",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p1"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": null
      },
      {
        "cible": "INI-240",
        "rang": null,
        "titre": "Application mobile terrain v2",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p3"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": null
      },
      {
        "cible": "INI-241",
        "rang": null,
        "titre": "Facturation électronique",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p1"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": null
      },
      {
        "cible": "INI-242",
        "rang": null,
        "titre": "Supervision applicative",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p3"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": null
      },
      {
        "cible": "INI-243",
        "rang": null,
        "titre": "Catalogue produits",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p1"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": null
      },
      {
        "cible": "INI-244",
        "rang": null,
        "titre": "Gestion des contrats",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p3"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": null
      },
      {
        "cible": "INI-245",
        "rang": null,
        "titre": "Portail RH",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p1"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": null
      },
      {
        "cible": "INI-246",
        "rang": null,
        "titre": "Rationalisation des API",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p3"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": null
      },
      {
        "cible": "INI-247",
        "rang": null,
        "titre": "Migration de la messagerie",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p1"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": null
      },
      {
        "cible": "INI-248",
        "rang": null,
        "titre": "Portail partenaires",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p3"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": null
      },
      {
        "cible": "INI-249",
        "rang": null,
        "titre": "Référentiel client unique",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p1"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": null
      },
      {
        "cible": "INI-250",
        "rang": null,
        "titre": "Entrepôt de données cloud",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p3"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": null
      },
      {
        "cible": "INI-251",
        "rang": null,
        "titre": "SSO sur les applications SaaS",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p1"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": null
      },
      {
        "cible": "INI-252",
        "rang": null,
        "titre": "Application mobile terrain v2",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p3"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": null
      },
      {
        "cible": "INI-253",
        "rang": null,
        "titre": "Facturation électronique",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p1"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": null
      },
      {
        "cible": "INI-254",
        "rang": null,
        "titre": "Supervision applicative",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p3"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": null
      },
      {
        "cible": "INI-255",
        "rang": null,
        "titre": "Catalogue produits",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p1"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": null
      },
      {
        "cible": "INI-256",
        "rang": null,
        "titre": "Gestion des contrats",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p3"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": null
      },
      {
        "cible": "INI-257",
        "rang": null,
        "titre": "Portail RH",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p1"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": null
      },
      {
        "cible": "INI-258",
        "rang": null,
        "titre": "Rationalisation des API",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p3"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": null
      },
      {
        "cible": "INI-259",
        "rang": null,
        "titre": "Migration de la messagerie",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p1"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": null
      },
      {
        "cible": "INI-260",
        "rang": null,
        "titre": "Portail partenaires",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p3"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": null
      },
      {
        "cible": "INI-261",
        "rang": null,
        "titre": "Référentiel client unique",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p1"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": null
      },
      {
        "cible": "INI-262",
        "rang": null,
        "titre": "Entrepôt de données cloud",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p3"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": null
      },
      {
        "cible": "INI-263",
        "rang": null,
        "titre": "SSO sur les applications SaaS",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p1"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": null
      },
      {
        "cible": "INI-264",
        "rang": null,
        "titre": "Application mobile terrain v2",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p3"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": null
      },
      {
        "cible": "INI-265",
        "rang": null,
        "titre": "Facturation électronique",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p1"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": null
      },
      {
        "cible": "INI-266",
        "rang": null,
        "titre": "Supervision applicative",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p3"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": null
      },
      {
        "cible": "INI-267",
        "rang": null,
        "titre": "Catalogue produits",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p1"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": null
      },
      {
        "cible": "INI-268",
        "rang": null,
        "titre": "Gestion des contrats",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p3"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": null
      },
      {
        "cible": "INI-269",
        "rang": null,
        "titre": "Portail RH",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p1"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": null
      },
      {
        "cible": "INI-270",
        "rang": null,
        "titre": "Rationalisation des API",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p3"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": null
      },
      {
        "cible": "INI-271",
        "rang": null,
        "titre": "Migration de la messagerie",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p1"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": null
      },
      {
        "cible": "INI-272",
        "rang": null,
        "titre": "Portail partenaires",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p3"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": null
      },
      {
        "cible": "INI-273",
        "rang": null,
        "titre": "Référentiel client unique",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p1"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": null
      },
      {
        "cible": "INI-274",
        "rang": null,
        "titre": "Entrepôt de données cloud",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p3"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": null
      },
      {
        "cible": "INI-275",
        "rang": null,
        "titre": "SSO sur les applications SaaS",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p1"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": null
      },
      {
        "cible": "INI-276",
        "rang": null,
        "titre": "Application mobile terrain v2",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p3"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": null
      },
      {
        "cible": "INI-277",
        "rang": null,
        "titre": "Facturation électronique",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p1"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": null
      },
      {
        "cible": "INI-278",
        "rang": null,
        "titre": "Supervision applicative",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p3"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": null
      },
      {
        "cible": "INI-279",
        "rang": null,
        "titre": "Catalogue produits",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p1"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": null
      },
      {
        "cible": "INI-280",
        "rang": null,
        "titre": "Gestion des contrats",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p3"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": null
      },
      {
        "cible": "INI-281",
        "rang": null,
        "titre": "Portail RH",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p1"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": null
      },
      {
        "cible": "INI-282",
        "rang": null,
        "titre": "Rationalisation des API",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p3"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": null
      },
      {
        "cible": "INI-283",
        "rang": null,
        "titre": "Migration de la messagerie",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p1"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": null
      },
      {
        "cible": "INI-284",
        "rang": null,
        "titre": "Portail partenaires",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p3"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": null
      },
      {
        "cible": "INI-285",
        "rang": null,
        "titre": "Référentiel client unique",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p1"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": null
      },
      {
        "cible": "INI-286",
        "rang": null,
        "titre": "Entrepôt de données cloud",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p3"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": null
      },
      {
        "cible": "INI-287",
        "rang": null,
        "titre": "SSO sur les applications SaaS",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p1"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": null
      },
      {
        "cible": "INI-288",
        "rang": null,
        "titre": "Application mobile terrain v2",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p3"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": null
      },
      {
        "cible": "INI-289",
        "rang": null,
        "titre": "Facturation électronique",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p1"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": null
      },
      {
        "cible": "INI-290",
        "rang": null,
        "titre": "Supervision applicative",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p3"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": null
      },
      {
        "cible": "INI-291",
        "rang": null,
        "titre": "Catalogue produits",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p1"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": null
      },
      {
        "cible": "INI-292",
        "rang": null,
        "titre": "Gestion des contrats",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p3"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": null
      },
      {
        "cible": "INI-293",
        "rang": null,
        "titre": "Portail RH",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p1"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": null
      },
      {
        "cible": "INI-294",
        "rang": null,
        "titre": "Rationalisation des API",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p3"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": null
      },
      {
        "cible": "INI-295",
        "rang": null,
        "titre": "Migration de la messagerie",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p1"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": null
      }
    ],
    "pages": 2,
    "effectifs": {
      "toutes": 150,
      "echec": 0,
      "refusee": 4,
      "non_tentee": 0,
      "modifiee": 140,
      "inchangee": 6
    },
    "affichage": "resume"
  },
  "jeton": "666666666666666666666666666666666666666666666666",
  "prealables": [],
  "creation": null,
  "modification": null
}

/** Scénario 21, la page 2 de la grande masse (50 lignes), puis la page 1 filtrée sur les refusées. */
export const grandePage2: PageLignesMasseApi = {
  "page": 2,
  "pages": 2,
  "total": 150,
  "lignes": [
    {
      "cible": "INI-296",
      "rang": null,
      "titre": "Portail partenaires",
      "issue": "modifiee",
      "raison": null,
      "motif": null,
      "champ": null,
      "valeurs": [
        {
          "champ": "priorite",
          "avant": {
            "genre": "code",
            "code": "p3"
          },
          "apres": {
            "genre": "code",
            "code": "p2"
          }
        }
      ],
      "bilan": null
    },
    {
      "cible": "INI-297",
      "rang": null,
      "titre": "Référentiel client unique",
      "issue": "modifiee",
      "raison": null,
      "motif": null,
      "champ": null,
      "valeurs": [
        {
          "champ": "priorite",
          "avant": {
            "genre": "code",
            "code": "p1"
          },
          "apres": {
            "genre": "code",
            "code": "p2"
          }
        }
      ],
      "bilan": null
    },
    {
      "cible": "INI-298",
      "rang": null,
      "titre": "Entrepôt de données cloud",
      "issue": "modifiee",
      "raison": null,
      "motif": null,
      "champ": null,
      "valeurs": [
        {
          "champ": "priorite",
          "avant": {
            "genre": "code",
            "code": "p3"
          },
          "apres": {
            "genre": "code",
            "code": "p2"
          }
        }
      ],
      "bilan": null
    },
    {
      "cible": "INI-299",
      "rang": null,
      "titre": "SSO sur les applications SaaS",
      "issue": "modifiee",
      "raison": null,
      "motif": null,
      "champ": null,
      "valeurs": [
        {
          "champ": "priorite",
          "avant": {
            "genre": "code",
            "code": "p1"
          },
          "apres": {
            "genre": "code",
            "code": "p2"
          }
        }
      ],
      "bilan": null
    },
    {
      "cible": "INI-300",
      "rang": null,
      "titre": "Application mobile terrain v2",
      "issue": "modifiee",
      "raison": null,
      "motif": null,
      "champ": null,
      "valeurs": [
        {
          "champ": "priorite",
          "avant": {
            "genre": "code",
            "code": "p3"
          },
          "apres": {
            "genre": "code",
            "code": "p2"
          }
        }
      ],
      "bilan": null
    },
    {
      "cible": "INI-301",
      "rang": null,
      "titre": "Facturation électronique",
      "issue": "modifiee",
      "raison": null,
      "motif": null,
      "champ": null,
      "valeurs": [
        {
          "champ": "priorite",
          "avant": {
            "genre": "code",
            "code": "p1"
          },
          "apres": {
            "genre": "code",
            "code": "p2"
          }
        }
      ],
      "bilan": null
    },
    {
      "cible": "INI-302",
      "rang": null,
      "titre": "Supervision applicative",
      "issue": "modifiee",
      "raison": null,
      "motif": null,
      "champ": null,
      "valeurs": [
        {
          "champ": "priorite",
          "avant": {
            "genre": "code",
            "code": "p3"
          },
          "apres": {
            "genre": "code",
            "code": "p2"
          }
        }
      ],
      "bilan": null
    },
    {
      "cible": "INI-303",
      "rang": null,
      "titre": "Catalogue produits",
      "issue": "modifiee",
      "raison": null,
      "motif": null,
      "champ": null,
      "valeurs": [
        {
          "champ": "priorite",
          "avant": {
            "genre": "code",
            "code": "p1"
          },
          "apres": {
            "genre": "code",
            "code": "p2"
          }
        }
      ],
      "bilan": null
    },
    {
      "cible": "INI-304",
      "rang": null,
      "titre": "Gestion des contrats",
      "issue": "modifiee",
      "raison": null,
      "motif": null,
      "champ": null,
      "valeurs": [
        {
          "champ": "priorite",
          "avant": {
            "genre": "code",
            "code": "p3"
          },
          "apres": {
            "genre": "code",
            "code": "p2"
          }
        }
      ],
      "bilan": null
    },
    {
      "cible": "INI-305",
      "rang": null,
      "titre": "Portail RH",
      "issue": "modifiee",
      "raison": null,
      "motif": null,
      "champ": null,
      "valeurs": [
        {
          "champ": "priorite",
          "avant": {
            "genre": "code",
            "code": "p1"
          },
          "apres": {
            "genre": "code",
            "code": "p2"
          }
        }
      ],
      "bilan": null
    },
    {
      "cible": "INI-306",
      "rang": null,
      "titre": "Rationalisation des API",
      "issue": "modifiee",
      "raison": null,
      "motif": null,
      "champ": null,
      "valeurs": [
        {
          "champ": "priorite",
          "avant": {
            "genre": "code",
            "code": "p3"
          },
          "apres": {
            "genre": "code",
            "code": "p2"
          }
        }
      ],
      "bilan": null
    },
    {
      "cible": "INI-307",
      "rang": null,
      "titre": "Migration de la messagerie",
      "issue": "modifiee",
      "raison": null,
      "motif": null,
      "champ": null,
      "valeurs": [
        {
          "champ": "priorite",
          "avant": {
            "genre": "code",
            "code": "p1"
          },
          "apres": {
            "genre": "code",
            "code": "p2"
          }
        }
      ],
      "bilan": null
    },
    {
      "cible": "INI-308",
      "rang": null,
      "titre": "Portail partenaires",
      "issue": "modifiee",
      "raison": null,
      "motif": null,
      "champ": null,
      "valeurs": [
        {
          "champ": "priorite",
          "avant": {
            "genre": "code",
            "code": "p3"
          },
          "apres": {
            "genre": "code",
            "code": "p2"
          }
        }
      ],
      "bilan": null
    },
    {
      "cible": "INI-309",
      "rang": null,
      "titre": "Référentiel client unique",
      "issue": "modifiee",
      "raison": null,
      "motif": null,
      "champ": null,
      "valeurs": [
        {
          "champ": "priorite",
          "avant": {
            "genre": "code",
            "code": "p1"
          },
          "apres": {
            "genre": "code",
            "code": "p2"
          }
        }
      ],
      "bilan": null
    },
    {
      "cible": "INI-310",
      "rang": null,
      "titre": "Entrepôt de données cloud",
      "issue": "modifiee",
      "raison": null,
      "motif": null,
      "champ": null,
      "valeurs": [
        {
          "champ": "priorite",
          "avant": {
            "genre": "code",
            "code": "p3"
          },
          "apres": {
            "genre": "code",
            "code": "p2"
          }
        }
      ],
      "bilan": null
    },
    {
      "cible": "INI-311",
      "rang": null,
      "titre": "SSO sur les applications SaaS",
      "issue": "modifiee",
      "raison": null,
      "motif": null,
      "champ": null,
      "valeurs": [
        {
          "champ": "priorite",
          "avant": {
            "genre": "code",
            "code": "p1"
          },
          "apres": {
            "genre": "code",
            "code": "p2"
          }
        }
      ],
      "bilan": null
    },
    {
      "cible": "INI-312",
      "rang": null,
      "titre": "Application mobile terrain v2",
      "issue": "modifiee",
      "raison": null,
      "motif": null,
      "champ": null,
      "valeurs": [
        {
          "champ": "priorite",
          "avant": {
            "genre": "code",
            "code": "p3"
          },
          "apres": {
            "genre": "code",
            "code": "p2"
          }
        }
      ],
      "bilan": null
    },
    {
      "cible": "INI-313",
      "rang": null,
      "titre": "Facturation électronique",
      "issue": "modifiee",
      "raison": null,
      "motif": null,
      "champ": null,
      "valeurs": [
        {
          "champ": "priorite",
          "avant": {
            "genre": "code",
            "code": "p1"
          },
          "apres": {
            "genre": "code",
            "code": "p2"
          }
        }
      ],
      "bilan": null
    },
    {
      "cible": "INI-314",
      "rang": null,
      "titre": "Supervision applicative",
      "issue": "modifiee",
      "raison": null,
      "motif": null,
      "champ": null,
      "valeurs": [
        {
          "champ": "priorite",
          "avant": {
            "genre": "code",
            "code": "p3"
          },
          "apres": {
            "genre": "code",
            "code": "p2"
          }
        }
      ],
      "bilan": null
    },
    {
      "cible": "INI-315",
      "rang": null,
      "titre": "Catalogue produits",
      "issue": "modifiee",
      "raison": null,
      "motif": null,
      "champ": null,
      "valeurs": [
        {
          "champ": "priorite",
          "avant": {
            "genre": "code",
            "code": "p1"
          },
          "apres": {
            "genre": "code",
            "code": "p2"
          }
        }
      ],
      "bilan": null
    },
    {
      "cible": "INI-316",
      "rang": null,
      "titre": "Gestion des contrats",
      "issue": "modifiee",
      "raison": null,
      "motif": null,
      "champ": null,
      "valeurs": [
        {
          "champ": "priorite",
          "avant": {
            "genre": "code",
            "code": "p3"
          },
          "apres": {
            "genre": "code",
            "code": "p2"
          }
        }
      ],
      "bilan": null
    },
    {
      "cible": "INI-317",
      "rang": null,
      "titre": "Portail RH",
      "issue": "modifiee",
      "raison": null,
      "motif": null,
      "champ": null,
      "valeurs": [
        {
          "champ": "priorite",
          "avant": {
            "genre": "code",
            "code": "p1"
          },
          "apres": {
            "genre": "code",
            "code": "p2"
          }
        }
      ],
      "bilan": null
    },
    {
      "cible": "INI-318",
      "rang": null,
      "titre": "Rationalisation des API",
      "issue": "modifiee",
      "raison": null,
      "motif": null,
      "champ": null,
      "valeurs": [
        {
          "champ": "priorite",
          "avant": {
            "genre": "code",
            "code": "p3"
          },
          "apres": {
            "genre": "code",
            "code": "p2"
          }
        }
      ],
      "bilan": null
    },
    {
      "cible": "INI-319",
      "rang": null,
      "titre": "Migration de la messagerie",
      "issue": "modifiee",
      "raison": null,
      "motif": null,
      "champ": null,
      "valeurs": [
        {
          "champ": "priorite",
          "avant": {
            "genre": "code",
            "code": "p1"
          },
          "apres": {
            "genre": "code",
            "code": "p2"
          }
        }
      ],
      "bilan": null
    },
    {
      "cible": "INI-320",
      "rang": null,
      "titre": "Portail partenaires",
      "issue": "modifiee",
      "raison": null,
      "motif": null,
      "champ": null,
      "valeurs": [
        {
          "champ": "priorite",
          "avant": {
            "genre": "code",
            "code": "p3"
          },
          "apres": {
            "genre": "code",
            "code": "p2"
          }
        }
      ],
      "bilan": null
    },
    {
      "cible": "INI-321",
      "rang": null,
      "titre": "Référentiel client unique",
      "issue": "modifiee",
      "raison": null,
      "motif": null,
      "champ": null,
      "valeurs": [
        {
          "champ": "priorite",
          "avant": {
            "genre": "code",
            "code": "p1"
          },
          "apres": {
            "genre": "code",
            "code": "p2"
          }
        }
      ],
      "bilan": null
    },
    {
      "cible": "INI-322",
      "rang": null,
      "titre": "Entrepôt de données cloud",
      "issue": "modifiee",
      "raison": null,
      "motif": null,
      "champ": null,
      "valeurs": [
        {
          "champ": "priorite",
          "avant": {
            "genre": "code",
            "code": "p3"
          },
          "apres": {
            "genre": "code",
            "code": "p2"
          }
        }
      ],
      "bilan": null
    },
    {
      "cible": "INI-323",
      "rang": null,
      "titre": "SSO sur les applications SaaS",
      "issue": "modifiee",
      "raison": null,
      "motif": null,
      "champ": null,
      "valeurs": [
        {
          "champ": "priorite",
          "avant": {
            "genre": "code",
            "code": "p1"
          },
          "apres": {
            "genre": "code",
            "code": "p2"
          }
        }
      ],
      "bilan": null
    },
    {
      "cible": "INI-324",
      "rang": null,
      "titre": "Application mobile terrain v2",
      "issue": "modifiee",
      "raison": null,
      "motif": null,
      "champ": null,
      "valeurs": [
        {
          "champ": "priorite",
          "avant": {
            "genre": "code",
            "code": "p3"
          },
          "apres": {
            "genre": "code",
            "code": "p2"
          }
        }
      ],
      "bilan": null
    },
    {
      "cible": "INI-325",
      "rang": null,
      "titre": "Facturation électronique",
      "issue": "modifiee",
      "raison": null,
      "motif": null,
      "champ": null,
      "valeurs": [
        {
          "champ": "priorite",
          "avant": {
            "genre": "code",
            "code": "p1"
          },
          "apres": {
            "genre": "code",
            "code": "p2"
          }
        }
      ],
      "bilan": null
    },
    {
      "cible": "INI-326",
      "rang": null,
      "titre": "Supervision applicative",
      "issue": "modifiee",
      "raison": null,
      "motif": null,
      "champ": null,
      "valeurs": [
        {
          "champ": "priorite",
          "avant": {
            "genre": "code",
            "code": "p3"
          },
          "apres": {
            "genre": "code",
            "code": "p2"
          }
        }
      ],
      "bilan": null
    },
    {
      "cible": "INI-327",
      "rang": null,
      "titre": "Catalogue produits",
      "issue": "modifiee",
      "raison": null,
      "motif": null,
      "champ": null,
      "valeurs": [
        {
          "champ": "priorite",
          "avant": {
            "genre": "code",
            "code": "p1"
          },
          "apres": {
            "genre": "code",
            "code": "p2"
          }
        }
      ],
      "bilan": null
    },
    {
      "cible": "INI-328",
      "rang": null,
      "titre": "Gestion des contrats",
      "issue": "modifiee",
      "raison": null,
      "motif": null,
      "champ": null,
      "valeurs": [
        {
          "champ": "priorite",
          "avant": {
            "genre": "code",
            "code": "p3"
          },
          "apres": {
            "genre": "code",
            "code": "p2"
          }
        }
      ],
      "bilan": null
    },
    {
      "cible": "INI-329",
      "rang": null,
      "titre": "Portail RH",
      "issue": "modifiee",
      "raison": null,
      "motif": null,
      "champ": null,
      "valeurs": [
        {
          "champ": "priorite",
          "avant": {
            "genre": "code",
            "code": "p1"
          },
          "apres": {
            "genre": "code",
            "code": "p2"
          }
        }
      ],
      "bilan": null
    },
    {
      "cible": "INI-330",
      "rang": null,
      "titre": "Rationalisation des API",
      "issue": "modifiee",
      "raison": null,
      "motif": null,
      "champ": null,
      "valeurs": [
        {
          "champ": "priorite",
          "avant": {
            "genre": "code",
            "code": "p3"
          },
          "apres": {
            "genre": "code",
            "code": "p2"
          }
        }
      ],
      "bilan": null
    },
    {
      "cible": "INI-331",
      "rang": null,
      "titre": "Migration de la messagerie",
      "issue": "modifiee",
      "raison": null,
      "motif": null,
      "champ": null,
      "valeurs": [
        {
          "champ": "priorite",
          "avant": {
            "genre": "code",
            "code": "p1"
          },
          "apres": {
            "genre": "code",
            "code": "p2"
          }
        }
      ],
      "bilan": null
    },
    {
      "cible": "INI-332",
      "rang": null,
      "titre": "Portail partenaires",
      "issue": "modifiee",
      "raison": null,
      "motif": null,
      "champ": null,
      "valeurs": [
        {
          "champ": "priorite",
          "avant": {
            "genre": "code",
            "code": "p3"
          },
          "apres": {
            "genre": "code",
            "code": "p2"
          }
        }
      ],
      "bilan": null
    },
    {
      "cible": "INI-333",
      "rang": null,
      "titre": "Référentiel client unique",
      "issue": "modifiee",
      "raison": null,
      "motif": null,
      "champ": null,
      "valeurs": [
        {
          "champ": "priorite",
          "avant": {
            "genre": "code",
            "code": "p1"
          },
          "apres": {
            "genre": "code",
            "code": "p2"
          }
        }
      ],
      "bilan": null
    },
    {
      "cible": "INI-334",
      "rang": null,
      "titre": "Entrepôt de données cloud",
      "issue": "modifiee",
      "raison": null,
      "motif": null,
      "champ": null,
      "valeurs": [
        {
          "champ": "priorite",
          "avant": {
            "genre": "code",
            "code": "p3"
          },
          "apres": {
            "genre": "code",
            "code": "p2"
          }
        }
      ],
      "bilan": null
    },
    {
      "cible": "INI-335",
      "rang": null,
      "titre": "SSO sur les applications SaaS",
      "issue": "modifiee",
      "raison": null,
      "motif": null,
      "champ": null,
      "valeurs": [
        {
          "champ": "priorite",
          "avant": {
            "genre": "code",
            "code": "p1"
          },
          "apres": {
            "genre": "code",
            "code": "p2"
          }
        }
      ],
      "bilan": null
    },
    {
      "cible": "INI-336",
      "rang": null,
      "titre": "Application mobile terrain v2",
      "issue": "modifiee",
      "raison": null,
      "motif": null,
      "champ": null,
      "valeurs": [
        {
          "champ": "priorite",
          "avant": {
            "genre": "code",
            "code": "p3"
          },
          "apres": {
            "genre": "code",
            "code": "p2"
          }
        }
      ],
      "bilan": null
    },
    {
      "cible": "INI-337",
      "rang": null,
      "titre": "Facturation électronique",
      "issue": "modifiee",
      "raison": null,
      "motif": null,
      "champ": null,
      "valeurs": [
        {
          "champ": "priorite",
          "avant": {
            "genre": "code",
            "code": "p1"
          },
          "apres": {
            "genre": "code",
            "code": "p2"
          }
        }
      ],
      "bilan": null
    },
    {
      "cible": "INI-338",
      "rang": null,
      "titre": "Supervision applicative",
      "issue": "modifiee",
      "raison": null,
      "motif": null,
      "champ": null,
      "valeurs": [
        {
          "champ": "priorite",
          "avant": {
            "genre": "code",
            "code": "p3"
          },
          "apres": {
            "genre": "code",
            "code": "p2"
          }
        }
      ],
      "bilan": null
    },
    {
      "cible": "INI-339",
      "rang": null,
      "titre": "Catalogue produits",
      "issue": "modifiee",
      "raison": null,
      "motif": null,
      "champ": null,
      "valeurs": [
        {
          "champ": "priorite",
          "avant": {
            "genre": "code",
            "code": "p1"
          },
          "apres": {
            "genre": "code",
            "code": "p2"
          }
        }
      ],
      "bilan": null
    },
    {
      "cible": "INI-400",
      "rang": null,
      "titre": "Portail partenaires",
      "issue": "inchangee",
      "raison": null,
      "motif": "deja_a_cette_valeur",
      "champ": null,
      "valeurs": [
        {
          "champ": "priorite",
          "avant": {
            "genre": "code",
            "code": "p2"
          },
          "apres": {
            "genre": "code",
            "code": "p2"
          }
        }
      ],
      "bilan": null
    },
    {
      "cible": "INI-401",
      "rang": null,
      "titre": "Référentiel client unique",
      "issue": "inchangee",
      "raison": null,
      "motif": "deja_a_cette_valeur",
      "champ": null,
      "valeurs": [
        {
          "champ": "priorite",
          "avant": {
            "genre": "code",
            "code": "p2"
          },
          "apres": {
            "genre": "code",
            "code": "p2"
          }
        }
      ],
      "bilan": null
    },
    {
      "cible": "INI-402",
      "rang": null,
      "titre": "Entrepôt de données cloud",
      "issue": "inchangee",
      "raison": null,
      "motif": "deja_a_cette_valeur",
      "champ": null,
      "valeurs": [
        {
          "champ": "priorite",
          "avant": {
            "genre": "code",
            "code": "p2"
          },
          "apres": {
            "genre": "code",
            "code": "p2"
          }
        }
      ],
      "bilan": null
    },
    {
      "cible": "INI-403",
      "rang": null,
      "titre": "SSO sur les applications SaaS",
      "issue": "inchangee",
      "raison": null,
      "motif": "deja_a_cette_valeur",
      "champ": null,
      "valeurs": [
        {
          "champ": "priorite",
          "avant": {
            "genre": "code",
            "code": "p2"
          },
          "apres": {
            "genre": "code",
            "code": "p2"
          }
        }
      ],
      "bilan": null
    },
    {
      "cible": "INI-404",
      "rang": null,
      "titre": "Application mobile terrain v2",
      "issue": "inchangee",
      "raison": null,
      "motif": "deja_a_cette_valeur",
      "champ": null,
      "valeurs": [
        {
          "champ": "priorite",
          "avant": {
            "genre": "code",
            "code": "p2"
          },
          "apres": {
            "genre": "code",
            "code": "p2"
          }
        }
      ],
      "bilan": null
    },
    {
      "cible": "INI-405",
      "rang": null,
      "titre": "Facturation électronique",
      "issue": "inchangee",
      "raison": null,
      "motif": "deja_a_cette_valeur",
      "champ": null,
      "valeurs": [
        {
          "champ": "priorite",
          "avant": {
            "genre": "code",
            "code": "p2"
          },
          "apres": {
            "genre": "code",
            "code": "p2"
          }
        }
      ],
      "bilan": null
    }
  ]
}

export const grandeRefusees: PageLignesMasseApi = {
  "page": 1,
  "pages": 1,
  "total": 4,
  "lignes": [
    {
      "cible": "INI-500",
      "rang": null,
      "titre": "Portail partenaires",
      "issue": "refusee",
      "raison": "statut_final",
      "motif": null,
      "champ": "priorite",
      "valeurs": [
        {
          "champ": "priorite",
          "avant": {
            "genre": "code",
            "code": "p1"
          },
          "apres": {
            "genre": "code",
            "code": "p2"
          }
        }
      ],
      "bilan": null
    },
    {
      "cible": "INI-501",
      "rang": null,
      "titre": "Référentiel client unique",
      "issue": "refusee",
      "raison": "statut_final",
      "motif": null,
      "champ": "priorite",
      "valeurs": [
        {
          "champ": "priorite",
          "avant": {
            "genre": "code",
            "code": "p1"
          },
          "apres": {
            "genre": "code",
            "code": "p2"
          }
        }
      ],
      "bilan": null
    },
    {
      "cible": "INI-502",
      "rang": null,
      "titre": "Entrepôt de données cloud",
      "issue": "refusee",
      "raison": "statut_final",
      "motif": null,
      "champ": "priorite",
      "valeurs": [
        {
          "champ": "priorite",
          "avant": {
            "genre": "code",
            "code": "p1"
          },
          "apres": {
            "genre": "code",
            "code": "p2"
          }
        }
      ],
      "bilan": null
    },
    {
      "cible": "INI-503",
      "rang": null,
      "titre": "SSO sur les applications SaaS",
      "issue": "refusee",
      "raison": "statut_final",
      "motif": null,
      "champ": "priorite",
      "valeurs": [
        {
          "champ": "priorite",
          "avant": {
            "genre": "code",
            "code": "p1"
          },
          "apres": {
            "genre": "code",
            "code": "p2"
          }
        }
      ],
      "bilan": null
    }
  ]
}

/** Application en cours : 40 lignes traitées sur 140 (la session relit toutes les 2 s). */
export const enCours: PropositionVueApi = {
  "id": "PRO-6",
  "creeLe": "2026-12-08T10:00:00.000Z",
  "expireLe": "2026-12-08T10:30:00.000Z",
  "statut": "en_cours",
  "fondeeSurDonnees": true,
  "synthese": [],
  "resultat": [],
  "erreur": null,
  "collecte": null,
  "modifiable": false,
  "masse": {
    "origine": {
      "genre": "segment",
      "segment": {
        "origine": "liste",
        "type": "initiative",
        "statut": null,
        "filtres": {}
      },
      "consigne": [
        {
          "champ": "priorite",
          "regle": {
            "genre": "valeur"
          },
          "valeur": "p2"
        }
      ]
    },
    "comptes": {
      "lignes": 150,
      "modifiees": 140,
      "inchangees": 6,
      "refusees": 4
    },
    "alertes": [],
    "infos": [],
    "traitees": 40,
    "bilan": null,
    "arretDemande": false,
    "gestes": {
      "arreter": true,
      "reprendre": false,
      "telecharger": false
    },
    "lignes": [
      {
        "cible": "INI-500",
        "rang": null,
        "titre": "Portail partenaires",
        "issue": "refusee",
        "raison": "statut_final",
        "motif": null,
        "champ": "priorite",
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p1"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": null
      },
      {
        "cible": "INI-501",
        "rang": null,
        "titre": "Référentiel client unique",
        "issue": "refusee",
        "raison": "statut_final",
        "motif": null,
        "champ": "priorite",
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p1"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": null
      },
      {
        "cible": "INI-502",
        "rang": null,
        "titre": "Entrepôt de données cloud",
        "issue": "refusee",
        "raison": "statut_final",
        "motif": null,
        "champ": "priorite",
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p1"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": null
      },
      {
        "cible": "INI-503",
        "rang": null,
        "titre": "SSO sur les applications SaaS",
        "issue": "refusee",
        "raison": "statut_final",
        "motif": null,
        "champ": "priorite",
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p1"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": null
      },
      {
        "cible": "INI-200",
        "rang": null,
        "titre": "Portail partenaires",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p3"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": {
          "statut": "appliquee",
          "etapes": [],
          "erreur": null
        }
      },
      {
        "cible": "INI-201",
        "rang": null,
        "titre": "Référentiel client unique",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p1"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": {
          "statut": "appliquee",
          "etapes": [],
          "erreur": null
        }
      },
      {
        "cible": "INI-202",
        "rang": null,
        "titre": "Entrepôt de données cloud",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p3"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": {
          "statut": "appliquee",
          "etapes": [],
          "erreur": null
        }
      },
      {
        "cible": "INI-203",
        "rang": null,
        "titre": "SSO sur les applications SaaS",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p1"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": {
          "statut": "appliquee",
          "etapes": [],
          "erreur": null
        }
      },
      {
        "cible": "INI-204",
        "rang": null,
        "titre": "Application mobile terrain v2",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p3"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": {
          "statut": "appliquee",
          "etapes": [],
          "erreur": null
        }
      },
      {
        "cible": "INI-205",
        "rang": null,
        "titre": "Facturation électronique",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p1"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": {
          "statut": "appliquee",
          "etapes": [],
          "erreur": null
        }
      },
      {
        "cible": "INI-206",
        "rang": null,
        "titre": "Supervision applicative",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p3"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": {
          "statut": "appliquee",
          "etapes": [],
          "erreur": null
        }
      },
      {
        "cible": "INI-207",
        "rang": null,
        "titre": "Catalogue produits",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p1"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": {
          "statut": "appliquee",
          "etapes": [],
          "erreur": null
        }
      },
      {
        "cible": "INI-208",
        "rang": null,
        "titre": "Gestion des contrats",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p3"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": {
          "statut": "appliquee",
          "etapes": [],
          "erreur": null
        }
      },
      {
        "cible": "INI-209",
        "rang": null,
        "titre": "Portail RH",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p1"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": {
          "statut": "appliquee",
          "etapes": [],
          "erreur": null
        }
      },
      {
        "cible": "INI-210",
        "rang": null,
        "titre": "Rationalisation des API",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p3"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": {
          "statut": "appliquee",
          "etapes": [],
          "erreur": null
        }
      },
      {
        "cible": "INI-211",
        "rang": null,
        "titre": "Migration de la messagerie",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p1"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": {
          "statut": "appliquee",
          "etapes": [],
          "erreur": null
        }
      },
      {
        "cible": "INI-212",
        "rang": null,
        "titre": "Portail partenaires",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p3"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": {
          "statut": "appliquee",
          "etapes": [],
          "erreur": null
        }
      },
      {
        "cible": "INI-213",
        "rang": null,
        "titre": "Référentiel client unique",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p1"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": {
          "statut": "appliquee",
          "etapes": [],
          "erreur": null
        }
      },
      {
        "cible": "INI-214",
        "rang": null,
        "titre": "Entrepôt de données cloud",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p3"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": {
          "statut": "appliquee",
          "etapes": [],
          "erreur": null
        }
      },
      {
        "cible": "INI-215",
        "rang": null,
        "titre": "SSO sur les applications SaaS",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p1"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": {
          "statut": "appliquee",
          "etapes": [],
          "erreur": null
        }
      },
      {
        "cible": "INI-216",
        "rang": null,
        "titre": "Application mobile terrain v2",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p3"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": {
          "statut": "appliquee",
          "etapes": [],
          "erreur": null
        }
      },
      {
        "cible": "INI-217",
        "rang": null,
        "titre": "Facturation électronique",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p1"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": {
          "statut": "appliquee",
          "etapes": [],
          "erreur": null
        }
      },
      {
        "cible": "INI-218",
        "rang": null,
        "titre": "Supervision applicative",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p3"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": {
          "statut": "appliquee",
          "etapes": [],
          "erreur": null
        }
      },
      {
        "cible": "INI-219",
        "rang": null,
        "titre": "Catalogue produits",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p1"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": {
          "statut": "appliquee",
          "etapes": [],
          "erreur": null
        }
      },
      {
        "cible": "INI-220",
        "rang": null,
        "titre": "Gestion des contrats",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p3"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": {
          "statut": "appliquee",
          "etapes": [],
          "erreur": null
        }
      },
      {
        "cible": "INI-221",
        "rang": null,
        "titre": "Portail RH",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p1"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": {
          "statut": "appliquee",
          "etapes": [],
          "erreur": null
        }
      },
      {
        "cible": "INI-222",
        "rang": null,
        "titre": "Rationalisation des API",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p3"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": {
          "statut": "appliquee",
          "etapes": [],
          "erreur": null
        }
      },
      {
        "cible": "INI-223",
        "rang": null,
        "titre": "Migration de la messagerie",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p1"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": {
          "statut": "appliquee",
          "etapes": [],
          "erreur": null
        }
      },
      {
        "cible": "INI-224",
        "rang": null,
        "titre": "Portail partenaires",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p3"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": {
          "statut": "appliquee",
          "etapes": [],
          "erreur": null
        }
      },
      {
        "cible": "INI-225",
        "rang": null,
        "titre": "Référentiel client unique",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p1"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": {
          "statut": "appliquee",
          "etapes": [],
          "erreur": null
        }
      },
      {
        "cible": "INI-226",
        "rang": null,
        "titre": "Entrepôt de données cloud",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p3"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": {
          "statut": "appliquee",
          "etapes": [],
          "erreur": null
        }
      },
      {
        "cible": "INI-227",
        "rang": null,
        "titre": "SSO sur les applications SaaS",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p1"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": {
          "statut": "appliquee",
          "etapes": [],
          "erreur": null
        }
      },
      {
        "cible": "INI-228",
        "rang": null,
        "titre": "Application mobile terrain v2",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p3"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": {
          "statut": "appliquee",
          "etapes": [],
          "erreur": null
        }
      },
      {
        "cible": "INI-229",
        "rang": null,
        "titre": "Facturation électronique",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p1"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": {
          "statut": "appliquee",
          "etapes": [],
          "erreur": null
        }
      },
      {
        "cible": "INI-230",
        "rang": null,
        "titre": "Supervision applicative",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p3"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": {
          "statut": "appliquee",
          "etapes": [],
          "erreur": null
        }
      },
      {
        "cible": "INI-231",
        "rang": null,
        "titre": "Catalogue produits",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p1"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": {
          "statut": "appliquee",
          "etapes": [],
          "erreur": null
        }
      },
      {
        "cible": "INI-232",
        "rang": null,
        "titre": "Gestion des contrats",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p3"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": {
          "statut": "appliquee",
          "etapes": [],
          "erreur": null
        }
      },
      {
        "cible": "INI-233",
        "rang": null,
        "titre": "Portail RH",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p1"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": {
          "statut": "appliquee",
          "etapes": [],
          "erreur": null
        }
      },
      {
        "cible": "INI-234",
        "rang": null,
        "titre": "Rationalisation des API",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p3"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": {
          "statut": "appliquee",
          "etapes": [],
          "erreur": null
        }
      },
      {
        "cible": "INI-235",
        "rang": null,
        "titre": "Migration de la messagerie",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p1"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": {
          "statut": "appliquee",
          "etapes": [],
          "erreur": null
        }
      },
      {
        "cible": "INI-236",
        "rang": null,
        "titre": "Portail partenaires",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p3"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": {
          "statut": "appliquee",
          "etapes": [],
          "erreur": null
        }
      },
      {
        "cible": "INI-237",
        "rang": null,
        "titre": "Référentiel client unique",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p1"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": {
          "statut": "appliquee",
          "etapes": [],
          "erreur": null
        }
      },
      {
        "cible": "INI-238",
        "rang": null,
        "titre": "Entrepôt de données cloud",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p3"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": {
          "statut": "appliquee",
          "etapes": [],
          "erreur": null
        }
      },
      {
        "cible": "INI-239",
        "rang": null,
        "titre": "SSO sur les applications SaaS",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p1"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": {
          "statut": "appliquee",
          "etapes": [],
          "erreur": null
        }
      },
      {
        "cible": "INI-240",
        "rang": null,
        "titre": "Application mobile terrain v2",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p3"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": null
      },
      {
        "cible": "INI-241",
        "rang": null,
        "titre": "Facturation électronique",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p1"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": null
      },
      {
        "cible": "INI-242",
        "rang": null,
        "titre": "Supervision applicative",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p3"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": null
      },
      {
        "cible": "INI-243",
        "rang": null,
        "titre": "Catalogue produits",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p1"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": null
      },
      {
        "cible": "INI-244",
        "rang": null,
        "titre": "Gestion des contrats",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p3"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": null
      },
      {
        "cible": "INI-245",
        "rang": null,
        "titre": "Portail RH",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p1"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": null
      },
      {
        "cible": "INI-246",
        "rang": null,
        "titre": "Rationalisation des API",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p3"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": null
      },
      {
        "cible": "INI-247",
        "rang": null,
        "titre": "Migration de la messagerie",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p1"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": null
      },
      {
        "cible": "INI-248",
        "rang": null,
        "titre": "Portail partenaires",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p3"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": null
      },
      {
        "cible": "INI-249",
        "rang": null,
        "titre": "Référentiel client unique",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p1"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": null
      },
      {
        "cible": "INI-250",
        "rang": null,
        "titre": "Entrepôt de données cloud",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p3"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": null
      },
      {
        "cible": "INI-251",
        "rang": null,
        "titre": "SSO sur les applications SaaS",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p1"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": null
      },
      {
        "cible": "INI-252",
        "rang": null,
        "titre": "Application mobile terrain v2",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p3"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": null
      },
      {
        "cible": "INI-253",
        "rang": null,
        "titre": "Facturation électronique",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p1"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": null
      },
      {
        "cible": "INI-254",
        "rang": null,
        "titre": "Supervision applicative",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p3"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": null
      },
      {
        "cible": "INI-255",
        "rang": null,
        "titre": "Catalogue produits",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p1"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": null
      },
      {
        "cible": "INI-256",
        "rang": null,
        "titre": "Gestion des contrats",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p3"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": null
      },
      {
        "cible": "INI-257",
        "rang": null,
        "titre": "Portail RH",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p1"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": null
      },
      {
        "cible": "INI-258",
        "rang": null,
        "titre": "Rationalisation des API",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p3"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": null
      },
      {
        "cible": "INI-259",
        "rang": null,
        "titre": "Migration de la messagerie",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p1"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": null
      },
      {
        "cible": "INI-260",
        "rang": null,
        "titre": "Portail partenaires",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p3"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": null
      },
      {
        "cible": "INI-261",
        "rang": null,
        "titre": "Référentiel client unique",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p1"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": null
      },
      {
        "cible": "INI-262",
        "rang": null,
        "titre": "Entrepôt de données cloud",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p3"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": null
      },
      {
        "cible": "INI-263",
        "rang": null,
        "titre": "SSO sur les applications SaaS",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p1"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": null
      },
      {
        "cible": "INI-264",
        "rang": null,
        "titre": "Application mobile terrain v2",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p3"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": null
      },
      {
        "cible": "INI-265",
        "rang": null,
        "titre": "Facturation électronique",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p1"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": null
      },
      {
        "cible": "INI-266",
        "rang": null,
        "titre": "Supervision applicative",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p3"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": null
      },
      {
        "cible": "INI-267",
        "rang": null,
        "titre": "Catalogue produits",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p1"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": null
      },
      {
        "cible": "INI-268",
        "rang": null,
        "titre": "Gestion des contrats",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p3"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": null
      },
      {
        "cible": "INI-269",
        "rang": null,
        "titre": "Portail RH",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p1"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": null
      },
      {
        "cible": "INI-270",
        "rang": null,
        "titre": "Rationalisation des API",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p3"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": null
      },
      {
        "cible": "INI-271",
        "rang": null,
        "titre": "Migration de la messagerie",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p1"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": null
      },
      {
        "cible": "INI-272",
        "rang": null,
        "titre": "Portail partenaires",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p3"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": null
      },
      {
        "cible": "INI-273",
        "rang": null,
        "titre": "Référentiel client unique",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p1"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": null
      },
      {
        "cible": "INI-274",
        "rang": null,
        "titre": "Entrepôt de données cloud",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p3"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": null
      },
      {
        "cible": "INI-275",
        "rang": null,
        "titre": "SSO sur les applications SaaS",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p1"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": null
      },
      {
        "cible": "INI-276",
        "rang": null,
        "titre": "Application mobile terrain v2",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p3"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": null
      },
      {
        "cible": "INI-277",
        "rang": null,
        "titre": "Facturation électronique",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p1"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": null
      },
      {
        "cible": "INI-278",
        "rang": null,
        "titre": "Supervision applicative",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p3"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": null
      },
      {
        "cible": "INI-279",
        "rang": null,
        "titre": "Catalogue produits",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p1"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": null
      },
      {
        "cible": "INI-280",
        "rang": null,
        "titre": "Gestion des contrats",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p3"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": null
      },
      {
        "cible": "INI-281",
        "rang": null,
        "titre": "Portail RH",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p1"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": null
      },
      {
        "cible": "INI-282",
        "rang": null,
        "titre": "Rationalisation des API",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p3"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": null
      },
      {
        "cible": "INI-283",
        "rang": null,
        "titre": "Migration de la messagerie",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p1"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": null
      },
      {
        "cible": "INI-284",
        "rang": null,
        "titre": "Portail partenaires",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p3"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": null
      },
      {
        "cible": "INI-285",
        "rang": null,
        "titre": "Référentiel client unique",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p1"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": null
      },
      {
        "cible": "INI-286",
        "rang": null,
        "titre": "Entrepôt de données cloud",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p3"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": null
      },
      {
        "cible": "INI-287",
        "rang": null,
        "titre": "SSO sur les applications SaaS",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p1"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": null
      },
      {
        "cible": "INI-288",
        "rang": null,
        "titre": "Application mobile terrain v2",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p3"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": null
      },
      {
        "cible": "INI-289",
        "rang": null,
        "titre": "Facturation électronique",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p1"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": null
      },
      {
        "cible": "INI-290",
        "rang": null,
        "titre": "Supervision applicative",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p3"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": null
      },
      {
        "cible": "INI-291",
        "rang": null,
        "titre": "Catalogue produits",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p1"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": null
      },
      {
        "cible": "INI-292",
        "rang": null,
        "titre": "Gestion des contrats",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p3"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": null
      },
      {
        "cible": "INI-293",
        "rang": null,
        "titre": "Portail RH",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p1"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": null
      },
      {
        "cible": "INI-294",
        "rang": null,
        "titre": "Rationalisation des API",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p3"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": null
      },
      {
        "cible": "INI-295",
        "rang": null,
        "titre": "Migration de la messagerie",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p1"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": null
      }
    ],
    "pages": 2,
    "effectifs": {
      "toutes": 150,
      "echec": 0,
      "refusee": 4,
      "non_tentee": 0,
      "modifiee": 140,
      "inchangee": 6
    },
    "affichage": "resume"
  },
  "jeton": null,
  "prealables": [],
  "creation": null,
  "modification": null
}

/** Scénario 22 : application interrompue après 100 lignes (`masse_interrompue`), 40 lignes non tentées ; « Reprendre » dans les 30 minutes. */
export const interrompue: PropositionVueApi = {
  "id": "PRO-6",
  "creeLe": "2026-12-08T10:00:00.000Z",
  "expireLe": "2026-12-08T10:30:00.000Z",
  "statut": "echec",
  "fondeeSurDonnees": true,
  "synthese": [],
  "resultat": [],
  "erreur": {
    "code": "masse_interrompue"
  },
  "collecte": null,
  "modifiable": false,
  "masse": {
    "origine": {
      "genre": "segment",
      "segment": {
        "origine": "liste",
        "type": "initiative",
        "statut": null,
        "filtres": {}
      },
      "consigne": [
        {
          "champ": "priorite",
          "regle": {
            "genre": "valeur"
          },
          "valeur": "p2"
        }
      ]
    },
    "comptes": {
      "lignes": 150,
      "modifiees": 140,
      "inchangees": 6,
      "refusees": 4
    },
    "alertes": [],
    "infos": [],
    "traitees": 100,
    "bilan": {
      "appliquees": 100,
      "inchangees": 6,
      "conflits": 0,
      "echecs": 0,
      "nonTentees": 40,
      "refusees": 4,
      "nonAppliquees": 40
    },
    "arretDemande": false,
    "gestes": {
      "arreter": false,
      "reprendre": true,
      "telecharger": false
    },
    "lignes": [
      {
        "cible": "INI-500",
        "rang": null,
        "titre": "Portail partenaires",
        "issue": "refusee",
        "raison": "statut_final",
        "motif": null,
        "champ": "priorite",
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p1"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": null
      },
      {
        "cible": "INI-501",
        "rang": null,
        "titre": "Référentiel client unique",
        "issue": "refusee",
        "raison": "statut_final",
        "motif": null,
        "champ": "priorite",
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p1"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": null
      },
      {
        "cible": "INI-502",
        "rang": null,
        "titre": "Entrepôt de données cloud",
        "issue": "refusee",
        "raison": "statut_final",
        "motif": null,
        "champ": "priorite",
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p1"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": null
      },
      {
        "cible": "INI-503",
        "rang": null,
        "titre": "SSO sur les applications SaaS",
        "issue": "refusee",
        "raison": "statut_final",
        "motif": null,
        "champ": "priorite",
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p1"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": null
      },
      {
        "cible": "INI-300",
        "rang": null,
        "titre": "Application mobile terrain v2",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p3"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": {
          "statut": "non_tentee",
          "etapes": [],
          "erreur": null
        }
      },
      {
        "cible": "INI-301",
        "rang": null,
        "titre": "Facturation électronique",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p1"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": {
          "statut": "non_tentee",
          "etapes": [],
          "erreur": null
        }
      },
      {
        "cible": "INI-302",
        "rang": null,
        "titre": "Supervision applicative",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p3"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": {
          "statut": "non_tentee",
          "etapes": [],
          "erreur": null
        }
      },
      {
        "cible": "INI-303",
        "rang": null,
        "titre": "Catalogue produits",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p1"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": {
          "statut": "non_tentee",
          "etapes": [],
          "erreur": null
        }
      },
      {
        "cible": "INI-304",
        "rang": null,
        "titre": "Gestion des contrats",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p3"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": {
          "statut": "non_tentee",
          "etapes": [],
          "erreur": null
        }
      },
      {
        "cible": "INI-305",
        "rang": null,
        "titre": "Portail RH",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p1"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": {
          "statut": "non_tentee",
          "etapes": [],
          "erreur": null
        }
      },
      {
        "cible": "INI-306",
        "rang": null,
        "titre": "Rationalisation des API",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p3"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": {
          "statut": "non_tentee",
          "etapes": [],
          "erreur": null
        }
      },
      {
        "cible": "INI-307",
        "rang": null,
        "titre": "Migration de la messagerie",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p1"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": {
          "statut": "non_tentee",
          "etapes": [],
          "erreur": null
        }
      },
      {
        "cible": "INI-308",
        "rang": null,
        "titre": "Portail partenaires",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p3"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": {
          "statut": "non_tentee",
          "etapes": [],
          "erreur": null
        }
      },
      {
        "cible": "INI-309",
        "rang": null,
        "titre": "Référentiel client unique",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p1"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": {
          "statut": "non_tentee",
          "etapes": [],
          "erreur": null
        }
      },
      {
        "cible": "INI-310",
        "rang": null,
        "titre": "Entrepôt de données cloud",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p3"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": {
          "statut": "non_tentee",
          "etapes": [],
          "erreur": null
        }
      },
      {
        "cible": "INI-311",
        "rang": null,
        "titre": "SSO sur les applications SaaS",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p1"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": {
          "statut": "non_tentee",
          "etapes": [],
          "erreur": null
        }
      },
      {
        "cible": "INI-312",
        "rang": null,
        "titre": "Application mobile terrain v2",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p3"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": {
          "statut": "non_tentee",
          "etapes": [],
          "erreur": null
        }
      },
      {
        "cible": "INI-313",
        "rang": null,
        "titre": "Facturation électronique",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p1"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": {
          "statut": "non_tentee",
          "etapes": [],
          "erreur": null
        }
      },
      {
        "cible": "INI-314",
        "rang": null,
        "titre": "Supervision applicative",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p3"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": {
          "statut": "non_tentee",
          "etapes": [],
          "erreur": null
        }
      },
      {
        "cible": "INI-315",
        "rang": null,
        "titre": "Catalogue produits",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p1"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": {
          "statut": "non_tentee",
          "etapes": [],
          "erreur": null
        }
      },
      {
        "cible": "INI-316",
        "rang": null,
        "titre": "Gestion des contrats",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p3"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": {
          "statut": "non_tentee",
          "etapes": [],
          "erreur": null
        }
      },
      {
        "cible": "INI-317",
        "rang": null,
        "titre": "Portail RH",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p1"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": {
          "statut": "non_tentee",
          "etapes": [],
          "erreur": null
        }
      },
      {
        "cible": "INI-318",
        "rang": null,
        "titre": "Rationalisation des API",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p3"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": {
          "statut": "non_tentee",
          "etapes": [],
          "erreur": null
        }
      },
      {
        "cible": "INI-319",
        "rang": null,
        "titre": "Migration de la messagerie",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p1"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": {
          "statut": "non_tentee",
          "etapes": [],
          "erreur": null
        }
      },
      {
        "cible": "INI-320",
        "rang": null,
        "titre": "Portail partenaires",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p3"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": {
          "statut": "non_tentee",
          "etapes": [],
          "erreur": null
        }
      },
      {
        "cible": "INI-321",
        "rang": null,
        "titre": "Référentiel client unique",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p1"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": {
          "statut": "non_tentee",
          "etapes": [],
          "erreur": null
        }
      },
      {
        "cible": "INI-322",
        "rang": null,
        "titre": "Entrepôt de données cloud",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p3"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": {
          "statut": "non_tentee",
          "etapes": [],
          "erreur": null
        }
      },
      {
        "cible": "INI-323",
        "rang": null,
        "titre": "SSO sur les applications SaaS",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p1"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": {
          "statut": "non_tentee",
          "etapes": [],
          "erreur": null
        }
      },
      {
        "cible": "INI-324",
        "rang": null,
        "titre": "Application mobile terrain v2",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p3"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": {
          "statut": "non_tentee",
          "etapes": [],
          "erreur": null
        }
      },
      {
        "cible": "INI-325",
        "rang": null,
        "titre": "Facturation électronique",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p1"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": {
          "statut": "non_tentee",
          "etapes": [],
          "erreur": null
        }
      },
      {
        "cible": "INI-326",
        "rang": null,
        "titre": "Supervision applicative",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p3"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": {
          "statut": "non_tentee",
          "etapes": [],
          "erreur": null
        }
      },
      {
        "cible": "INI-327",
        "rang": null,
        "titre": "Catalogue produits",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p1"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": {
          "statut": "non_tentee",
          "etapes": [],
          "erreur": null
        }
      },
      {
        "cible": "INI-328",
        "rang": null,
        "titre": "Gestion des contrats",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p3"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": {
          "statut": "non_tentee",
          "etapes": [],
          "erreur": null
        }
      },
      {
        "cible": "INI-329",
        "rang": null,
        "titre": "Portail RH",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p1"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": {
          "statut": "non_tentee",
          "etapes": [],
          "erreur": null
        }
      },
      {
        "cible": "INI-330",
        "rang": null,
        "titre": "Rationalisation des API",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p3"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": {
          "statut": "non_tentee",
          "etapes": [],
          "erreur": null
        }
      },
      {
        "cible": "INI-331",
        "rang": null,
        "titre": "Migration de la messagerie",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p1"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": {
          "statut": "non_tentee",
          "etapes": [],
          "erreur": null
        }
      },
      {
        "cible": "INI-332",
        "rang": null,
        "titre": "Portail partenaires",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p3"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": {
          "statut": "non_tentee",
          "etapes": [],
          "erreur": null
        }
      },
      {
        "cible": "INI-333",
        "rang": null,
        "titre": "Référentiel client unique",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p1"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": {
          "statut": "non_tentee",
          "etapes": [],
          "erreur": null
        }
      },
      {
        "cible": "INI-334",
        "rang": null,
        "titre": "Entrepôt de données cloud",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p3"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": {
          "statut": "non_tentee",
          "etapes": [],
          "erreur": null
        }
      },
      {
        "cible": "INI-335",
        "rang": null,
        "titre": "SSO sur les applications SaaS",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p1"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": {
          "statut": "non_tentee",
          "etapes": [],
          "erreur": null
        }
      },
      {
        "cible": "INI-336",
        "rang": null,
        "titre": "Application mobile terrain v2",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p3"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": {
          "statut": "non_tentee",
          "etapes": [],
          "erreur": null
        }
      },
      {
        "cible": "INI-337",
        "rang": null,
        "titre": "Facturation électronique",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p1"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": {
          "statut": "non_tentee",
          "etapes": [],
          "erreur": null
        }
      },
      {
        "cible": "INI-338",
        "rang": null,
        "titre": "Supervision applicative",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p3"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": {
          "statut": "non_tentee",
          "etapes": [],
          "erreur": null
        }
      },
      {
        "cible": "INI-339",
        "rang": null,
        "titre": "Catalogue produits",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p1"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": {
          "statut": "non_tentee",
          "etapes": [],
          "erreur": null
        }
      },
      {
        "cible": "INI-200",
        "rang": null,
        "titre": "Portail partenaires",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p3"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": {
          "statut": "appliquee",
          "etapes": [],
          "erreur": null
        }
      },
      {
        "cible": "INI-201",
        "rang": null,
        "titre": "Référentiel client unique",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p1"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": {
          "statut": "appliquee",
          "etapes": [],
          "erreur": null
        }
      },
      {
        "cible": "INI-202",
        "rang": null,
        "titre": "Entrepôt de données cloud",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p3"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": {
          "statut": "appliquee",
          "etapes": [],
          "erreur": null
        }
      },
      {
        "cible": "INI-203",
        "rang": null,
        "titre": "SSO sur les applications SaaS",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p1"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": {
          "statut": "appliquee",
          "etapes": [],
          "erreur": null
        }
      },
      {
        "cible": "INI-204",
        "rang": null,
        "titre": "Application mobile terrain v2",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p3"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": {
          "statut": "appliquee",
          "etapes": [],
          "erreur": null
        }
      },
      {
        "cible": "INI-205",
        "rang": null,
        "titre": "Facturation électronique",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p1"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": {
          "statut": "appliquee",
          "etapes": [],
          "erreur": null
        }
      },
      {
        "cible": "INI-206",
        "rang": null,
        "titre": "Supervision applicative",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p3"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": {
          "statut": "appliquee",
          "etapes": [],
          "erreur": null
        }
      },
      {
        "cible": "INI-207",
        "rang": null,
        "titre": "Catalogue produits",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p1"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": {
          "statut": "appliquee",
          "etapes": [],
          "erreur": null
        }
      },
      {
        "cible": "INI-208",
        "rang": null,
        "titre": "Gestion des contrats",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p3"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": {
          "statut": "appliquee",
          "etapes": [],
          "erreur": null
        }
      },
      {
        "cible": "INI-209",
        "rang": null,
        "titre": "Portail RH",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p1"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": {
          "statut": "appliquee",
          "etapes": [],
          "erreur": null
        }
      },
      {
        "cible": "INI-210",
        "rang": null,
        "titre": "Rationalisation des API",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p3"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": {
          "statut": "appliquee",
          "etapes": [],
          "erreur": null
        }
      },
      {
        "cible": "INI-211",
        "rang": null,
        "titre": "Migration de la messagerie",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p1"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": {
          "statut": "appliquee",
          "etapes": [],
          "erreur": null
        }
      },
      {
        "cible": "INI-212",
        "rang": null,
        "titre": "Portail partenaires",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p3"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": {
          "statut": "appliquee",
          "etapes": [],
          "erreur": null
        }
      },
      {
        "cible": "INI-213",
        "rang": null,
        "titre": "Référentiel client unique",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p1"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": {
          "statut": "appliquee",
          "etapes": [],
          "erreur": null
        }
      },
      {
        "cible": "INI-214",
        "rang": null,
        "titre": "Entrepôt de données cloud",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p3"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": {
          "statut": "appliquee",
          "etapes": [],
          "erreur": null
        }
      },
      {
        "cible": "INI-215",
        "rang": null,
        "titre": "SSO sur les applications SaaS",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p1"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": {
          "statut": "appliquee",
          "etapes": [],
          "erreur": null
        }
      },
      {
        "cible": "INI-216",
        "rang": null,
        "titre": "Application mobile terrain v2",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p3"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": {
          "statut": "appliquee",
          "etapes": [],
          "erreur": null
        }
      },
      {
        "cible": "INI-217",
        "rang": null,
        "titre": "Facturation électronique",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p1"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": {
          "statut": "appliquee",
          "etapes": [],
          "erreur": null
        }
      },
      {
        "cible": "INI-218",
        "rang": null,
        "titre": "Supervision applicative",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p3"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": {
          "statut": "appliquee",
          "etapes": [],
          "erreur": null
        }
      },
      {
        "cible": "INI-219",
        "rang": null,
        "titre": "Catalogue produits",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p1"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": {
          "statut": "appliquee",
          "etapes": [],
          "erreur": null
        }
      },
      {
        "cible": "INI-220",
        "rang": null,
        "titre": "Gestion des contrats",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p3"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": {
          "statut": "appliquee",
          "etapes": [],
          "erreur": null
        }
      },
      {
        "cible": "INI-221",
        "rang": null,
        "titre": "Portail RH",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p1"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": {
          "statut": "appliquee",
          "etapes": [],
          "erreur": null
        }
      },
      {
        "cible": "INI-222",
        "rang": null,
        "titre": "Rationalisation des API",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p3"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": {
          "statut": "appliquee",
          "etapes": [],
          "erreur": null
        }
      },
      {
        "cible": "INI-223",
        "rang": null,
        "titre": "Migration de la messagerie",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p1"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": {
          "statut": "appliquee",
          "etapes": [],
          "erreur": null
        }
      },
      {
        "cible": "INI-224",
        "rang": null,
        "titre": "Portail partenaires",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p3"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": {
          "statut": "appliquee",
          "etapes": [],
          "erreur": null
        }
      },
      {
        "cible": "INI-225",
        "rang": null,
        "titre": "Référentiel client unique",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p1"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": {
          "statut": "appliquee",
          "etapes": [],
          "erreur": null
        }
      },
      {
        "cible": "INI-226",
        "rang": null,
        "titre": "Entrepôt de données cloud",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p3"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": {
          "statut": "appliquee",
          "etapes": [],
          "erreur": null
        }
      },
      {
        "cible": "INI-227",
        "rang": null,
        "titre": "SSO sur les applications SaaS",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p1"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": {
          "statut": "appliquee",
          "etapes": [],
          "erreur": null
        }
      },
      {
        "cible": "INI-228",
        "rang": null,
        "titre": "Application mobile terrain v2",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p3"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": {
          "statut": "appliquee",
          "etapes": [],
          "erreur": null
        }
      },
      {
        "cible": "INI-229",
        "rang": null,
        "titre": "Facturation électronique",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p1"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": {
          "statut": "appliquee",
          "etapes": [],
          "erreur": null
        }
      },
      {
        "cible": "INI-230",
        "rang": null,
        "titre": "Supervision applicative",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p3"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": {
          "statut": "appliquee",
          "etapes": [],
          "erreur": null
        }
      },
      {
        "cible": "INI-231",
        "rang": null,
        "titre": "Catalogue produits",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p1"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": {
          "statut": "appliquee",
          "etapes": [],
          "erreur": null
        }
      },
      {
        "cible": "INI-232",
        "rang": null,
        "titre": "Gestion des contrats",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p3"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": {
          "statut": "appliquee",
          "etapes": [],
          "erreur": null
        }
      },
      {
        "cible": "INI-233",
        "rang": null,
        "titre": "Portail RH",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p1"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": {
          "statut": "appliquee",
          "etapes": [],
          "erreur": null
        }
      },
      {
        "cible": "INI-234",
        "rang": null,
        "titre": "Rationalisation des API",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p3"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": {
          "statut": "appliquee",
          "etapes": [],
          "erreur": null
        }
      },
      {
        "cible": "INI-235",
        "rang": null,
        "titre": "Migration de la messagerie",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p1"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": {
          "statut": "appliquee",
          "etapes": [],
          "erreur": null
        }
      },
      {
        "cible": "INI-236",
        "rang": null,
        "titre": "Portail partenaires",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p3"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": {
          "statut": "appliquee",
          "etapes": [],
          "erreur": null
        }
      },
      {
        "cible": "INI-237",
        "rang": null,
        "titre": "Référentiel client unique",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p1"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": {
          "statut": "appliquee",
          "etapes": [],
          "erreur": null
        }
      },
      {
        "cible": "INI-238",
        "rang": null,
        "titre": "Entrepôt de données cloud",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p3"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": {
          "statut": "appliquee",
          "etapes": [],
          "erreur": null
        }
      },
      {
        "cible": "INI-239",
        "rang": null,
        "titre": "SSO sur les applications SaaS",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p1"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": {
          "statut": "appliquee",
          "etapes": [],
          "erreur": null
        }
      },
      {
        "cible": "INI-240",
        "rang": null,
        "titre": "Application mobile terrain v2",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p3"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": {
          "statut": "appliquee",
          "etapes": [],
          "erreur": null
        }
      },
      {
        "cible": "INI-241",
        "rang": null,
        "titre": "Facturation électronique",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p1"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": {
          "statut": "appliquee",
          "etapes": [],
          "erreur": null
        }
      },
      {
        "cible": "INI-242",
        "rang": null,
        "titre": "Supervision applicative",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p3"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": {
          "statut": "appliquee",
          "etapes": [],
          "erreur": null
        }
      },
      {
        "cible": "INI-243",
        "rang": null,
        "titre": "Catalogue produits",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p1"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": {
          "statut": "appliquee",
          "etapes": [],
          "erreur": null
        }
      },
      {
        "cible": "INI-244",
        "rang": null,
        "titre": "Gestion des contrats",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p3"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": {
          "statut": "appliquee",
          "etapes": [],
          "erreur": null
        }
      },
      {
        "cible": "INI-245",
        "rang": null,
        "titre": "Portail RH",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p1"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": {
          "statut": "appliquee",
          "etapes": [],
          "erreur": null
        }
      },
      {
        "cible": "INI-246",
        "rang": null,
        "titre": "Rationalisation des API",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p3"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": {
          "statut": "appliquee",
          "etapes": [],
          "erreur": null
        }
      },
      {
        "cible": "INI-247",
        "rang": null,
        "titre": "Migration de la messagerie",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p1"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": {
          "statut": "appliquee",
          "etapes": [],
          "erreur": null
        }
      },
      {
        "cible": "INI-248",
        "rang": null,
        "titre": "Portail partenaires",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p3"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": {
          "statut": "appliquee",
          "etapes": [],
          "erreur": null
        }
      },
      {
        "cible": "INI-249",
        "rang": null,
        "titre": "Référentiel client unique",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p1"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": {
          "statut": "appliquee",
          "etapes": [],
          "erreur": null
        }
      },
      {
        "cible": "INI-250",
        "rang": null,
        "titre": "Entrepôt de données cloud",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p3"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": {
          "statut": "appliquee",
          "etapes": [],
          "erreur": null
        }
      },
      {
        "cible": "INI-251",
        "rang": null,
        "titre": "SSO sur les applications SaaS",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p1"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": {
          "statut": "appliquee",
          "etapes": [],
          "erreur": null
        }
      },
      {
        "cible": "INI-252",
        "rang": null,
        "titre": "Application mobile terrain v2",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p3"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": {
          "statut": "appliquee",
          "etapes": [],
          "erreur": null
        }
      },
      {
        "cible": "INI-253",
        "rang": null,
        "titre": "Facturation électronique",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p1"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": {
          "statut": "appliquee",
          "etapes": [],
          "erreur": null
        }
      },
      {
        "cible": "INI-254",
        "rang": null,
        "titre": "Supervision applicative",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p3"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": {
          "statut": "appliquee",
          "etapes": [],
          "erreur": null
        }
      },
      {
        "cible": "INI-255",
        "rang": null,
        "titre": "Catalogue produits",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p1"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": {
          "statut": "appliquee",
          "etapes": [],
          "erreur": null
        }
      }
    ],
    "pages": 2,
    "effectifs": {
      "toutes": 150,
      "echec": 0,
      "refusee": 4,
      "non_tentee": 40,
      "modifiee": 100,
      "inchangee": 6
    },
    "affichage": "resume"
  },
  "jeton": null,
  "prealables": [],
  "creation": null,
  "modification": null
}

/** Application arrêtée par l'utilisateur après 100 lignes (`masse_arretee`), 40 lignes non tentées ; « Reprendre » dans les 30 minutes. */
export const arretee: PropositionVueApi = {
  "id": "PRO-6",
  "creeLe": "2026-12-08T10:00:00.000Z",
  "expireLe": "2026-12-08T10:30:00.000Z",
  "statut": "echec",
  "fondeeSurDonnees": true,
  "synthese": [],
  "resultat": [],
  "erreur": {
    "code": "masse_arretee"
  },
  "collecte": null,
  "modifiable": false,
  "masse": {
    "origine": {
      "genre": "segment",
      "segment": {
        "origine": "liste",
        "type": "initiative",
        "statut": null,
        "filtres": {}
      },
      "consigne": [
        {
          "champ": "priorite",
          "regle": {
            "genre": "valeur"
          },
          "valeur": "p2"
        }
      ]
    },
    "comptes": {
      "lignes": 150,
      "modifiees": 140,
      "inchangees": 6,
      "refusees": 4
    },
    "alertes": [],
    "infos": [],
    "traitees": 100,
    "bilan": {
      "appliquees": 100,
      "inchangees": 6,
      "conflits": 0,
      "echecs": 0,
      "nonTentees": 40,
      "refusees": 4,
      "nonAppliquees": 40
    },
    "arretDemande": false,
    "gestes": {
      "arreter": false,
      "reprendre": true,
      "telecharger": false
    },
    "lignes": [
      {
        "cible": "INI-500",
        "rang": null,
        "titre": "Portail partenaires",
        "issue": "refusee",
        "raison": "statut_final",
        "motif": null,
        "champ": "priorite",
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p1"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": null
      },
      {
        "cible": "INI-501",
        "rang": null,
        "titre": "Référentiel client unique",
        "issue": "refusee",
        "raison": "statut_final",
        "motif": null,
        "champ": "priorite",
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p1"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": null
      },
      {
        "cible": "INI-502",
        "rang": null,
        "titre": "Entrepôt de données cloud",
        "issue": "refusee",
        "raison": "statut_final",
        "motif": null,
        "champ": "priorite",
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p1"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": null
      },
      {
        "cible": "INI-503",
        "rang": null,
        "titre": "SSO sur les applications SaaS",
        "issue": "refusee",
        "raison": "statut_final",
        "motif": null,
        "champ": "priorite",
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p1"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": null
      },
      {
        "cible": "INI-300",
        "rang": null,
        "titre": "Application mobile terrain v2",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p3"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": {
          "statut": "non_tentee",
          "etapes": [],
          "erreur": null
        }
      },
      {
        "cible": "INI-301",
        "rang": null,
        "titre": "Facturation électronique",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p1"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": {
          "statut": "non_tentee",
          "etapes": [],
          "erreur": null
        }
      },
      {
        "cible": "INI-302",
        "rang": null,
        "titre": "Supervision applicative",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p3"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": {
          "statut": "non_tentee",
          "etapes": [],
          "erreur": null
        }
      },
      {
        "cible": "INI-303",
        "rang": null,
        "titre": "Catalogue produits",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p1"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": {
          "statut": "non_tentee",
          "etapes": [],
          "erreur": null
        }
      },
      {
        "cible": "INI-304",
        "rang": null,
        "titre": "Gestion des contrats",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p3"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": {
          "statut": "non_tentee",
          "etapes": [],
          "erreur": null
        }
      },
      {
        "cible": "INI-305",
        "rang": null,
        "titre": "Portail RH",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p1"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": {
          "statut": "non_tentee",
          "etapes": [],
          "erreur": null
        }
      },
      {
        "cible": "INI-306",
        "rang": null,
        "titre": "Rationalisation des API",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p3"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": {
          "statut": "non_tentee",
          "etapes": [],
          "erreur": null
        }
      },
      {
        "cible": "INI-307",
        "rang": null,
        "titre": "Migration de la messagerie",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p1"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": {
          "statut": "non_tentee",
          "etapes": [],
          "erreur": null
        }
      },
      {
        "cible": "INI-308",
        "rang": null,
        "titre": "Portail partenaires",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p3"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": {
          "statut": "non_tentee",
          "etapes": [],
          "erreur": null
        }
      },
      {
        "cible": "INI-309",
        "rang": null,
        "titre": "Référentiel client unique",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p1"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": {
          "statut": "non_tentee",
          "etapes": [],
          "erreur": null
        }
      },
      {
        "cible": "INI-310",
        "rang": null,
        "titre": "Entrepôt de données cloud",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p3"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": {
          "statut": "non_tentee",
          "etapes": [],
          "erreur": null
        }
      },
      {
        "cible": "INI-311",
        "rang": null,
        "titre": "SSO sur les applications SaaS",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p1"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": {
          "statut": "non_tentee",
          "etapes": [],
          "erreur": null
        }
      },
      {
        "cible": "INI-312",
        "rang": null,
        "titre": "Application mobile terrain v2",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p3"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": {
          "statut": "non_tentee",
          "etapes": [],
          "erreur": null
        }
      },
      {
        "cible": "INI-313",
        "rang": null,
        "titre": "Facturation électronique",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p1"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": {
          "statut": "non_tentee",
          "etapes": [],
          "erreur": null
        }
      },
      {
        "cible": "INI-314",
        "rang": null,
        "titre": "Supervision applicative",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p3"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": {
          "statut": "non_tentee",
          "etapes": [],
          "erreur": null
        }
      },
      {
        "cible": "INI-315",
        "rang": null,
        "titre": "Catalogue produits",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p1"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": {
          "statut": "non_tentee",
          "etapes": [],
          "erreur": null
        }
      },
      {
        "cible": "INI-316",
        "rang": null,
        "titre": "Gestion des contrats",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p3"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": {
          "statut": "non_tentee",
          "etapes": [],
          "erreur": null
        }
      },
      {
        "cible": "INI-317",
        "rang": null,
        "titre": "Portail RH",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p1"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": {
          "statut": "non_tentee",
          "etapes": [],
          "erreur": null
        }
      },
      {
        "cible": "INI-318",
        "rang": null,
        "titre": "Rationalisation des API",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p3"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": {
          "statut": "non_tentee",
          "etapes": [],
          "erreur": null
        }
      },
      {
        "cible": "INI-319",
        "rang": null,
        "titre": "Migration de la messagerie",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p1"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": {
          "statut": "non_tentee",
          "etapes": [],
          "erreur": null
        }
      },
      {
        "cible": "INI-320",
        "rang": null,
        "titre": "Portail partenaires",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p3"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": {
          "statut": "non_tentee",
          "etapes": [],
          "erreur": null
        }
      },
      {
        "cible": "INI-321",
        "rang": null,
        "titre": "Référentiel client unique",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p1"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": {
          "statut": "non_tentee",
          "etapes": [],
          "erreur": null
        }
      },
      {
        "cible": "INI-322",
        "rang": null,
        "titre": "Entrepôt de données cloud",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p3"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": {
          "statut": "non_tentee",
          "etapes": [],
          "erreur": null
        }
      },
      {
        "cible": "INI-323",
        "rang": null,
        "titre": "SSO sur les applications SaaS",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p1"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": {
          "statut": "non_tentee",
          "etapes": [],
          "erreur": null
        }
      },
      {
        "cible": "INI-324",
        "rang": null,
        "titre": "Application mobile terrain v2",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p3"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": {
          "statut": "non_tentee",
          "etapes": [],
          "erreur": null
        }
      },
      {
        "cible": "INI-325",
        "rang": null,
        "titre": "Facturation électronique",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p1"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": {
          "statut": "non_tentee",
          "etapes": [],
          "erreur": null
        }
      },
      {
        "cible": "INI-326",
        "rang": null,
        "titre": "Supervision applicative",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p3"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": {
          "statut": "non_tentee",
          "etapes": [],
          "erreur": null
        }
      },
      {
        "cible": "INI-327",
        "rang": null,
        "titre": "Catalogue produits",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p1"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": {
          "statut": "non_tentee",
          "etapes": [],
          "erreur": null
        }
      },
      {
        "cible": "INI-328",
        "rang": null,
        "titre": "Gestion des contrats",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p3"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": {
          "statut": "non_tentee",
          "etapes": [],
          "erreur": null
        }
      },
      {
        "cible": "INI-329",
        "rang": null,
        "titre": "Portail RH",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p1"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": {
          "statut": "non_tentee",
          "etapes": [],
          "erreur": null
        }
      },
      {
        "cible": "INI-330",
        "rang": null,
        "titre": "Rationalisation des API",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p3"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": {
          "statut": "non_tentee",
          "etapes": [],
          "erreur": null
        }
      },
      {
        "cible": "INI-331",
        "rang": null,
        "titre": "Migration de la messagerie",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p1"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": {
          "statut": "non_tentee",
          "etapes": [],
          "erreur": null
        }
      },
      {
        "cible": "INI-332",
        "rang": null,
        "titre": "Portail partenaires",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p3"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": {
          "statut": "non_tentee",
          "etapes": [],
          "erreur": null
        }
      },
      {
        "cible": "INI-333",
        "rang": null,
        "titre": "Référentiel client unique",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p1"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": {
          "statut": "non_tentee",
          "etapes": [],
          "erreur": null
        }
      },
      {
        "cible": "INI-334",
        "rang": null,
        "titre": "Entrepôt de données cloud",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p3"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": {
          "statut": "non_tentee",
          "etapes": [],
          "erreur": null
        }
      },
      {
        "cible": "INI-335",
        "rang": null,
        "titre": "SSO sur les applications SaaS",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p1"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": {
          "statut": "non_tentee",
          "etapes": [],
          "erreur": null
        }
      },
      {
        "cible": "INI-336",
        "rang": null,
        "titre": "Application mobile terrain v2",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p3"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": {
          "statut": "non_tentee",
          "etapes": [],
          "erreur": null
        }
      },
      {
        "cible": "INI-337",
        "rang": null,
        "titre": "Facturation électronique",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p1"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": {
          "statut": "non_tentee",
          "etapes": [],
          "erreur": null
        }
      },
      {
        "cible": "INI-338",
        "rang": null,
        "titre": "Supervision applicative",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p3"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": {
          "statut": "non_tentee",
          "etapes": [],
          "erreur": null
        }
      },
      {
        "cible": "INI-339",
        "rang": null,
        "titre": "Catalogue produits",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p1"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": {
          "statut": "non_tentee",
          "etapes": [],
          "erreur": null
        }
      },
      {
        "cible": "INI-200",
        "rang": null,
        "titre": "Portail partenaires",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p3"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": {
          "statut": "appliquee",
          "etapes": [],
          "erreur": null
        }
      },
      {
        "cible": "INI-201",
        "rang": null,
        "titre": "Référentiel client unique",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p1"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": {
          "statut": "appliquee",
          "etapes": [],
          "erreur": null
        }
      },
      {
        "cible": "INI-202",
        "rang": null,
        "titre": "Entrepôt de données cloud",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p3"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": {
          "statut": "appliquee",
          "etapes": [],
          "erreur": null
        }
      },
      {
        "cible": "INI-203",
        "rang": null,
        "titre": "SSO sur les applications SaaS",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p1"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": {
          "statut": "appliquee",
          "etapes": [],
          "erreur": null
        }
      },
      {
        "cible": "INI-204",
        "rang": null,
        "titre": "Application mobile terrain v2",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p3"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": {
          "statut": "appliquee",
          "etapes": [],
          "erreur": null
        }
      },
      {
        "cible": "INI-205",
        "rang": null,
        "titre": "Facturation électronique",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p1"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": {
          "statut": "appliquee",
          "etapes": [],
          "erreur": null
        }
      },
      {
        "cible": "INI-206",
        "rang": null,
        "titre": "Supervision applicative",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p3"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": {
          "statut": "appliquee",
          "etapes": [],
          "erreur": null
        }
      },
      {
        "cible": "INI-207",
        "rang": null,
        "titre": "Catalogue produits",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p1"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": {
          "statut": "appliquee",
          "etapes": [],
          "erreur": null
        }
      },
      {
        "cible": "INI-208",
        "rang": null,
        "titre": "Gestion des contrats",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p3"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": {
          "statut": "appliquee",
          "etapes": [],
          "erreur": null
        }
      },
      {
        "cible": "INI-209",
        "rang": null,
        "titre": "Portail RH",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p1"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": {
          "statut": "appliquee",
          "etapes": [],
          "erreur": null
        }
      },
      {
        "cible": "INI-210",
        "rang": null,
        "titre": "Rationalisation des API",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p3"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": {
          "statut": "appliquee",
          "etapes": [],
          "erreur": null
        }
      },
      {
        "cible": "INI-211",
        "rang": null,
        "titre": "Migration de la messagerie",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p1"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": {
          "statut": "appliquee",
          "etapes": [],
          "erreur": null
        }
      },
      {
        "cible": "INI-212",
        "rang": null,
        "titre": "Portail partenaires",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p3"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": {
          "statut": "appliquee",
          "etapes": [],
          "erreur": null
        }
      },
      {
        "cible": "INI-213",
        "rang": null,
        "titre": "Référentiel client unique",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p1"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": {
          "statut": "appliquee",
          "etapes": [],
          "erreur": null
        }
      },
      {
        "cible": "INI-214",
        "rang": null,
        "titre": "Entrepôt de données cloud",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p3"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": {
          "statut": "appliquee",
          "etapes": [],
          "erreur": null
        }
      },
      {
        "cible": "INI-215",
        "rang": null,
        "titre": "SSO sur les applications SaaS",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p1"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": {
          "statut": "appliquee",
          "etapes": [],
          "erreur": null
        }
      },
      {
        "cible": "INI-216",
        "rang": null,
        "titre": "Application mobile terrain v2",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p3"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": {
          "statut": "appliquee",
          "etapes": [],
          "erreur": null
        }
      },
      {
        "cible": "INI-217",
        "rang": null,
        "titre": "Facturation électronique",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p1"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": {
          "statut": "appliquee",
          "etapes": [],
          "erreur": null
        }
      },
      {
        "cible": "INI-218",
        "rang": null,
        "titre": "Supervision applicative",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p3"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": {
          "statut": "appliquee",
          "etapes": [],
          "erreur": null
        }
      },
      {
        "cible": "INI-219",
        "rang": null,
        "titre": "Catalogue produits",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p1"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": {
          "statut": "appliquee",
          "etapes": [],
          "erreur": null
        }
      },
      {
        "cible": "INI-220",
        "rang": null,
        "titre": "Gestion des contrats",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p3"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": {
          "statut": "appliquee",
          "etapes": [],
          "erreur": null
        }
      },
      {
        "cible": "INI-221",
        "rang": null,
        "titre": "Portail RH",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p1"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": {
          "statut": "appliquee",
          "etapes": [],
          "erreur": null
        }
      },
      {
        "cible": "INI-222",
        "rang": null,
        "titre": "Rationalisation des API",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p3"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": {
          "statut": "appliquee",
          "etapes": [],
          "erreur": null
        }
      },
      {
        "cible": "INI-223",
        "rang": null,
        "titre": "Migration de la messagerie",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p1"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": {
          "statut": "appliquee",
          "etapes": [],
          "erreur": null
        }
      },
      {
        "cible": "INI-224",
        "rang": null,
        "titre": "Portail partenaires",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p3"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": {
          "statut": "appliquee",
          "etapes": [],
          "erreur": null
        }
      },
      {
        "cible": "INI-225",
        "rang": null,
        "titre": "Référentiel client unique",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p1"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": {
          "statut": "appliquee",
          "etapes": [],
          "erreur": null
        }
      },
      {
        "cible": "INI-226",
        "rang": null,
        "titre": "Entrepôt de données cloud",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p3"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": {
          "statut": "appliquee",
          "etapes": [],
          "erreur": null
        }
      },
      {
        "cible": "INI-227",
        "rang": null,
        "titre": "SSO sur les applications SaaS",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p1"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": {
          "statut": "appliquee",
          "etapes": [],
          "erreur": null
        }
      },
      {
        "cible": "INI-228",
        "rang": null,
        "titre": "Application mobile terrain v2",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p3"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": {
          "statut": "appliquee",
          "etapes": [],
          "erreur": null
        }
      },
      {
        "cible": "INI-229",
        "rang": null,
        "titre": "Facturation électronique",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p1"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": {
          "statut": "appliquee",
          "etapes": [],
          "erreur": null
        }
      },
      {
        "cible": "INI-230",
        "rang": null,
        "titre": "Supervision applicative",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p3"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": {
          "statut": "appliquee",
          "etapes": [],
          "erreur": null
        }
      },
      {
        "cible": "INI-231",
        "rang": null,
        "titre": "Catalogue produits",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p1"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": {
          "statut": "appliquee",
          "etapes": [],
          "erreur": null
        }
      },
      {
        "cible": "INI-232",
        "rang": null,
        "titre": "Gestion des contrats",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p3"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": {
          "statut": "appliquee",
          "etapes": [],
          "erreur": null
        }
      },
      {
        "cible": "INI-233",
        "rang": null,
        "titre": "Portail RH",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p1"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": {
          "statut": "appliquee",
          "etapes": [],
          "erreur": null
        }
      },
      {
        "cible": "INI-234",
        "rang": null,
        "titre": "Rationalisation des API",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p3"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": {
          "statut": "appliquee",
          "etapes": [],
          "erreur": null
        }
      },
      {
        "cible": "INI-235",
        "rang": null,
        "titre": "Migration de la messagerie",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p1"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": {
          "statut": "appliquee",
          "etapes": [],
          "erreur": null
        }
      },
      {
        "cible": "INI-236",
        "rang": null,
        "titre": "Portail partenaires",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p3"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": {
          "statut": "appliquee",
          "etapes": [],
          "erreur": null
        }
      },
      {
        "cible": "INI-237",
        "rang": null,
        "titre": "Référentiel client unique",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p1"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": {
          "statut": "appliquee",
          "etapes": [],
          "erreur": null
        }
      },
      {
        "cible": "INI-238",
        "rang": null,
        "titre": "Entrepôt de données cloud",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p3"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": {
          "statut": "appliquee",
          "etapes": [],
          "erreur": null
        }
      },
      {
        "cible": "INI-239",
        "rang": null,
        "titre": "SSO sur les applications SaaS",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p1"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": {
          "statut": "appliquee",
          "etapes": [],
          "erreur": null
        }
      },
      {
        "cible": "INI-240",
        "rang": null,
        "titre": "Application mobile terrain v2",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p3"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": {
          "statut": "appliquee",
          "etapes": [],
          "erreur": null
        }
      },
      {
        "cible": "INI-241",
        "rang": null,
        "titre": "Facturation électronique",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p1"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": {
          "statut": "appliquee",
          "etapes": [],
          "erreur": null
        }
      },
      {
        "cible": "INI-242",
        "rang": null,
        "titre": "Supervision applicative",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p3"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": {
          "statut": "appliquee",
          "etapes": [],
          "erreur": null
        }
      },
      {
        "cible": "INI-243",
        "rang": null,
        "titre": "Catalogue produits",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p1"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": {
          "statut": "appliquee",
          "etapes": [],
          "erreur": null
        }
      },
      {
        "cible": "INI-244",
        "rang": null,
        "titre": "Gestion des contrats",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p3"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": {
          "statut": "appliquee",
          "etapes": [],
          "erreur": null
        }
      },
      {
        "cible": "INI-245",
        "rang": null,
        "titre": "Portail RH",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p1"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": {
          "statut": "appliquee",
          "etapes": [],
          "erreur": null
        }
      },
      {
        "cible": "INI-246",
        "rang": null,
        "titre": "Rationalisation des API",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p3"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": {
          "statut": "appliquee",
          "etapes": [],
          "erreur": null
        }
      },
      {
        "cible": "INI-247",
        "rang": null,
        "titre": "Migration de la messagerie",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p1"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": {
          "statut": "appliquee",
          "etapes": [],
          "erreur": null
        }
      },
      {
        "cible": "INI-248",
        "rang": null,
        "titre": "Portail partenaires",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p3"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": {
          "statut": "appliquee",
          "etapes": [],
          "erreur": null
        }
      },
      {
        "cible": "INI-249",
        "rang": null,
        "titre": "Référentiel client unique",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p1"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": {
          "statut": "appliquee",
          "etapes": [],
          "erreur": null
        }
      },
      {
        "cible": "INI-250",
        "rang": null,
        "titre": "Entrepôt de données cloud",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p3"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": {
          "statut": "appliquee",
          "etapes": [],
          "erreur": null
        }
      },
      {
        "cible": "INI-251",
        "rang": null,
        "titre": "SSO sur les applications SaaS",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p1"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": {
          "statut": "appliquee",
          "etapes": [],
          "erreur": null
        }
      },
      {
        "cible": "INI-252",
        "rang": null,
        "titre": "Application mobile terrain v2",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p3"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": {
          "statut": "appliquee",
          "etapes": [],
          "erreur": null
        }
      },
      {
        "cible": "INI-253",
        "rang": null,
        "titre": "Facturation électronique",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p1"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": {
          "statut": "appliquee",
          "etapes": [],
          "erreur": null
        }
      },
      {
        "cible": "INI-254",
        "rang": null,
        "titre": "Supervision applicative",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p3"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": {
          "statut": "appliquee",
          "etapes": [],
          "erreur": null
        }
      },
      {
        "cible": "INI-255",
        "rang": null,
        "titre": "Catalogue produits",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p1"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": {
          "statut": "appliquee",
          "etapes": [],
          "erreur": null
        }
      }
    ],
    "pages": 2,
    "effectifs": {
      "toutes": 150,
      "echec": 0,
      "refusee": 4,
      "non_tentee": 40,
      "modifiee": 100,
      "inchangee": 6
    },
    "affichage": "resume"
  },
  "jeton": null,
  "prealables": [],
  "creation": null,
  "modification": null
}

/** Application en cours, arrêt demandé : `gestes.arreter` est faux, le texte dit que l'arrêt aura lieu à la fin du paquet. */
export const arretDemandee: PropositionVueApi = {
  "id": "PRO-6",
  "creeLe": "2026-12-08T10:00:00.000Z",
  "expireLe": "2026-12-08T10:30:00.000Z",
  "statut": "en_cours",
  "fondeeSurDonnees": true,
  "synthese": [],
  "resultat": [],
  "erreur": null,
  "collecte": null,
  "modifiable": false,
  "masse": {
    "origine": {
      "genre": "segment",
      "segment": {
        "origine": "liste",
        "type": "initiative",
        "statut": null,
        "filtres": {}
      },
      "consigne": [
        {
          "champ": "priorite",
          "regle": {
            "genre": "valeur"
          },
          "valeur": "p2"
        }
      ]
    },
    "comptes": {
      "lignes": 150,
      "modifiees": 140,
      "inchangees": 6,
      "refusees": 4
    },
    "alertes": [],
    "infos": [],
    "traitees": 40,
    "bilan": null,
    "arretDemande": true,
    "gestes": {
      "arreter": false,
      "reprendre": false,
      "telecharger": false
    },
    "lignes": [
      {
        "cible": "INI-500",
        "rang": null,
        "titre": "Portail partenaires",
        "issue": "refusee",
        "raison": "statut_final",
        "motif": null,
        "champ": "priorite",
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p1"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": null
      },
      {
        "cible": "INI-501",
        "rang": null,
        "titre": "Référentiel client unique",
        "issue": "refusee",
        "raison": "statut_final",
        "motif": null,
        "champ": "priorite",
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p1"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": null
      },
      {
        "cible": "INI-502",
        "rang": null,
        "titre": "Entrepôt de données cloud",
        "issue": "refusee",
        "raison": "statut_final",
        "motif": null,
        "champ": "priorite",
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p1"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": null
      },
      {
        "cible": "INI-503",
        "rang": null,
        "titre": "SSO sur les applications SaaS",
        "issue": "refusee",
        "raison": "statut_final",
        "motif": null,
        "champ": "priorite",
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p1"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": null
      },
      {
        "cible": "INI-200",
        "rang": null,
        "titre": "Portail partenaires",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p3"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": {
          "statut": "appliquee",
          "etapes": [],
          "erreur": null
        }
      },
      {
        "cible": "INI-201",
        "rang": null,
        "titre": "Référentiel client unique",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p1"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": {
          "statut": "appliquee",
          "etapes": [],
          "erreur": null
        }
      },
      {
        "cible": "INI-202",
        "rang": null,
        "titre": "Entrepôt de données cloud",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p3"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": {
          "statut": "appliquee",
          "etapes": [],
          "erreur": null
        }
      },
      {
        "cible": "INI-203",
        "rang": null,
        "titre": "SSO sur les applications SaaS",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p1"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": {
          "statut": "appliquee",
          "etapes": [],
          "erreur": null
        }
      },
      {
        "cible": "INI-204",
        "rang": null,
        "titre": "Application mobile terrain v2",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p3"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": {
          "statut": "appliquee",
          "etapes": [],
          "erreur": null
        }
      },
      {
        "cible": "INI-205",
        "rang": null,
        "titre": "Facturation électronique",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p1"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": {
          "statut": "appliquee",
          "etapes": [],
          "erreur": null
        }
      },
      {
        "cible": "INI-206",
        "rang": null,
        "titre": "Supervision applicative",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p3"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": {
          "statut": "appliquee",
          "etapes": [],
          "erreur": null
        }
      },
      {
        "cible": "INI-207",
        "rang": null,
        "titre": "Catalogue produits",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p1"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": {
          "statut": "appliquee",
          "etapes": [],
          "erreur": null
        }
      },
      {
        "cible": "INI-208",
        "rang": null,
        "titre": "Gestion des contrats",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p3"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": {
          "statut": "appliquee",
          "etapes": [],
          "erreur": null
        }
      },
      {
        "cible": "INI-209",
        "rang": null,
        "titre": "Portail RH",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p1"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": {
          "statut": "appliquee",
          "etapes": [],
          "erreur": null
        }
      },
      {
        "cible": "INI-210",
        "rang": null,
        "titre": "Rationalisation des API",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p3"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": {
          "statut": "appliquee",
          "etapes": [],
          "erreur": null
        }
      },
      {
        "cible": "INI-211",
        "rang": null,
        "titre": "Migration de la messagerie",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p1"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": {
          "statut": "appliquee",
          "etapes": [],
          "erreur": null
        }
      },
      {
        "cible": "INI-212",
        "rang": null,
        "titre": "Portail partenaires",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p3"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": {
          "statut": "appliquee",
          "etapes": [],
          "erreur": null
        }
      },
      {
        "cible": "INI-213",
        "rang": null,
        "titre": "Référentiel client unique",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p1"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": {
          "statut": "appliquee",
          "etapes": [],
          "erreur": null
        }
      },
      {
        "cible": "INI-214",
        "rang": null,
        "titre": "Entrepôt de données cloud",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p3"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": {
          "statut": "appliquee",
          "etapes": [],
          "erreur": null
        }
      },
      {
        "cible": "INI-215",
        "rang": null,
        "titre": "SSO sur les applications SaaS",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p1"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": {
          "statut": "appliquee",
          "etapes": [],
          "erreur": null
        }
      },
      {
        "cible": "INI-216",
        "rang": null,
        "titre": "Application mobile terrain v2",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p3"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": {
          "statut": "appliquee",
          "etapes": [],
          "erreur": null
        }
      },
      {
        "cible": "INI-217",
        "rang": null,
        "titre": "Facturation électronique",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p1"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": {
          "statut": "appliquee",
          "etapes": [],
          "erreur": null
        }
      },
      {
        "cible": "INI-218",
        "rang": null,
        "titre": "Supervision applicative",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p3"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": {
          "statut": "appliquee",
          "etapes": [],
          "erreur": null
        }
      },
      {
        "cible": "INI-219",
        "rang": null,
        "titre": "Catalogue produits",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p1"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": {
          "statut": "appliquee",
          "etapes": [],
          "erreur": null
        }
      },
      {
        "cible": "INI-220",
        "rang": null,
        "titre": "Gestion des contrats",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p3"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": {
          "statut": "appliquee",
          "etapes": [],
          "erreur": null
        }
      },
      {
        "cible": "INI-221",
        "rang": null,
        "titre": "Portail RH",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p1"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": {
          "statut": "appliquee",
          "etapes": [],
          "erreur": null
        }
      },
      {
        "cible": "INI-222",
        "rang": null,
        "titre": "Rationalisation des API",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p3"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": {
          "statut": "appliquee",
          "etapes": [],
          "erreur": null
        }
      },
      {
        "cible": "INI-223",
        "rang": null,
        "titre": "Migration de la messagerie",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p1"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": {
          "statut": "appliquee",
          "etapes": [],
          "erreur": null
        }
      },
      {
        "cible": "INI-224",
        "rang": null,
        "titre": "Portail partenaires",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p3"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": {
          "statut": "appliquee",
          "etapes": [],
          "erreur": null
        }
      },
      {
        "cible": "INI-225",
        "rang": null,
        "titre": "Référentiel client unique",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p1"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": {
          "statut": "appliquee",
          "etapes": [],
          "erreur": null
        }
      },
      {
        "cible": "INI-226",
        "rang": null,
        "titre": "Entrepôt de données cloud",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p3"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": {
          "statut": "appliquee",
          "etapes": [],
          "erreur": null
        }
      },
      {
        "cible": "INI-227",
        "rang": null,
        "titre": "SSO sur les applications SaaS",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p1"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": {
          "statut": "appliquee",
          "etapes": [],
          "erreur": null
        }
      },
      {
        "cible": "INI-228",
        "rang": null,
        "titre": "Application mobile terrain v2",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p3"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": {
          "statut": "appliquee",
          "etapes": [],
          "erreur": null
        }
      },
      {
        "cible": "INI-229",
        "rang": null,
        "titre": "Facturation électronique",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p1"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": {
          "statut": "appliquee",
          "etapes": [],
          "erreur": null
        }
      },
      {
        "cible": "INI-230",
        "rang": null,
        "titre": "Supervision applicative",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p3"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": {
          "statut": "appliquee",
          "etapes": [],
          "erreur": null
        }
      },
      {
        "cible": "INI-231",
        "rang": null,
        "titre": "Catalogue produits",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p1"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": {
          "statut": "appliquee",
          "etapes": [],
          "erreur": null
        }
      },
      {
        "cible": "INI-232",
        "rang": null,
        "titre": "Gestion des contrats",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p3"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": {
          "statut": "appliquee",
          "etapes": [],
          "erreur": null
        }
      },
      {
        "cible": "INI-233",
        "rang": null,
        "titre": "Portail RH",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p1"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": {
          "statut": "appliquee",
          "etapes": [],
          "erreur": null
        }
      },
      {
        "cible": "INI-234",
        "rang": null,
        "titre": "Rationalisation des API",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p3"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": {
          "statut": "appliquee",
          "etapes": [],
          "erreur": null
        }
      },
      {
        "cible": "INI-235",
        "rang": null,
        "titre": "Migration de la messagerie",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p1"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": {
          "statut": "appliquee",
          "etapes": [],
          "erreur": null
        }
      },
      {
        "cible": "INI-236",
        "rang": null,
        "titre": "Portail partenaires",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p3"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": {
          "statut": "appliquee",
          "etapes": [],
          "erreur": null
        }
      },
      {
        "cible": "INI-237",
        "rang": null,
        "titre": "Référentiel client unique",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p1"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": {
          "statut": "appliquee",
          "etapes": [],
          "erreur": null
        }
      },
      {
        "cible": "INI-238",
        "rang": null,
        "titre": "Entrepôt de données cloud",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p3"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": {
          "statut": "appliquee",
          "etapes": [],
          "erreur": null
        }
      },
      {
        "cible": "INI-239",
        "rang": null,
        "titre": "SSO sur les applications SaaS",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p1"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": {
          "statut": "appliquee",
          "etapes": [],
          "erreur": null
        }
      },
      {
        "cible": "INI-240",
        "rang": null,
        "titre": "Application mobile terrain v2",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p3"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": null
      },
      {
        "cible": "INI-241",
        "rang": null,
        "titre": "Facturation électronique",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p1"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": null
      },
      {
        "cible": "INI-242",
        "rang": null,
        "titre": "Supervision applicative",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p3"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": null
      },
      {
        "cible": "INI-243",
        "rang": null,
        "titre": "Catalogue produits",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p1"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": null
      },
      {
        "cible": "INI-244",
        "rang": null,
        "titre": "Gestion des contrats",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p3"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": null
      },
      {
        "cible": "INI-245",
        "rang": null,
        "titre": "Portail RH",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p1"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": null
      },
      {
        "cible": "INI-246",
        "rang": null,
        "titre": "Rationalisation des API",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p3"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": null
      },
      {
        "cible": "INI-247",
        "rang": null,
        "titre": "Migration de la messagerie",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p1"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": null
      },
      {
        "cible": "INI-248",
        "rang": null,
        "titre": "Portail partenaires",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p3"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": null
      },
      {
        "cible": "INI-249",
        "rang": null,
        "titre": "Référentiel client unique",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p1"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": null
      },
      {
        "cible": "INI-250",
        "rang": null,
        "titre": "Entrepôt de données cloud",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p3"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": null
      },
      {
        "cible": "INI-251",
        "rang": null,
        "titre": "SSO sur les applications SaaS",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p1"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": null
      },
      {
        "cible": "INI-252",
        "rang": null,
        "titre": "Application mobile terrain v2",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p3"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": null
      },
      {
        "cible": "INI-253",
        "rang": null,
        "titre": "Facturation électronique",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p1"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": null
      },
      {
        "cible": "INI-254",
        "rang": null,
        "titre": "Supervision applicative",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p3"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": null
      },
      {
        "cible": "INI-255",
        "rang": null,
        "titre": "Catalogue produits",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p1"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": null
      },
      {
        "cible": "INI-256",
        "rang": null,
        "titre": "Gestion des contrats",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p3"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": null
      },
      {
        "cible": "INI-257",
        "rang": null,
        "titre": "Portail RH",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p1"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": null
      },
      {
        "cible": "INI-258",
        "rang": null,
        "titre": "Rationalisation des API",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p3"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": null
      },
      {
        "cible": "INI-259",
        "rang": null,
        "titre": "Migration de la messagerie",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p1"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": null
      },
      {
        "cible": "INI-260",
        "rang": null,
        "titre": "Portail partenaires",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p3"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": null
      },
      {
        "cible": "INI-261",
        "rang": null,
        "titre": "Référentiel client unique",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p1"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": null
      },
      {
        "cible": "INI-262",
        "rang": null,
        "titre": "Entrepôt de données cloud",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p3"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": null
      },
      {
        "cible": "INI-263",
        "rang": null,
        "titre": "SSO sur les applications SaaS",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p1"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": null
      },
      {
        "cible": "INI-264",
        "rang": null,
        "titre": "Application mobile terrain v2",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p3"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": null
      },
      {
        "cible": "INI-265",
        "rang": null,
        "titre": "Facturation électronique",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p1"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": null
      },
      {
        "cible": "INI-266",
        "rang": null,
        "titre": "Supervision applicative",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p3"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": null
      },
      {
        "cible": "INI-267",
        "rang": null,
        "titre": "Catalogue produits",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p1"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": null
      },
      {
        "cible": "INI-268",
        "rang": null,
        "titre": "Gestion des contrats",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p3"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": null
      },
      {
        "cible": "INI-269",
        "rang": null,
        "titre": "Portail RH",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p1"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": null
      },
      {
        "cible": "INI-270",
        "rang": null,
        "titre": "Rationalisation des API",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p3"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": null
      },
      {
        "cible": "INI-271",
        "rang": null,
        "titre": "Migration de la messagerie",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p1"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": null
      },
      {
        "cible": "INI-272",
        "rang": null,
        "titre": "Portail partenaires",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p3"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": null
      },
      {
        "cible": "INI-273",
        "rang": null,
        "titre": "Référentiel client unique",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p1"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": null
      },
      {
        "cible": "INI-274",
        "rang": null,
        "titre": "Entrepôt de données cloud",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p3"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": null
      },
      {
        "cible": "INI-275",
        "rang": null,
        "titre": "SSO sur les applications SaaS",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p1"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": null
      },
      {
        "cible": "INI-276",
        "rang": null,
        "titre": "Application mobile terrain v2",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p3"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": null
      },
      {
        "cible": "INI-277",
        "rang": null,
        "titre": "Facturation électronique",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p1"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": null
      },
      {
        "cible": "INI-278",
        "rang": null,
        "titre": "Supervision applicative",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p3"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": null
      },
      {
        "cible": "INI-279",
        "rang": null,
        "titre": "Catalogue produits",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p1"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": null
      },
      {
        "cible": "INI-280",
        "rang": null,
        "titre": "Gestion des contrats",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p3"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": null
      },
      {
        "cible": "INI-281",
        "rang": null,
        "titre": "Portail RH",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p1"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": null
      },
      {
        "cible": "INI-282",
        "rang": null,
        "titre": "Rationalisation des API",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p3"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": null
      },
      {
        "cible": "INI-283",
        "rang": null,
        "titre": "Migration de la messagerie",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p1"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": null
      },
      {
        "cible": "INI-284",
        "rang": null,
        "titre": "Portail partenaires",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p3"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": null
      },
      {
        "cible": "INI-285",
        "rang": null,
        "titre": "Référentiel client unique",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p1"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": null
      },
      {
        "cible": "INI-286",
        "rang": null,
        "titre": "Entrepôt de données cloud",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p3"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": null
      },
      {
        "cible": "INI-287",
        "rang": null,
        "titre": "SSO sur les applications SaaS",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p1"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": null
      },
      {
        "cible": "INI-288",
        "rang": null,
        "titre": "Application mobile terrain v2",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p3"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": null
      },
      {
        "cible": "INI-289",
        "rang": null,
        "titre": "Facturation électronique",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p1"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": null
      },
      {
        "cible": "INI-290",
        "rang": null,
        "titre": "Supervision applicative",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p3"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": null
      },
      {
        "cible": "INI-291",
        "rang": null,
        "titre": "Catalogue produits",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p1"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": null
      },
      {
        "cible": "INI-292",
        "rang": null,
        "titre": "Gestion des contrats",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p3"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": null
      },
      {
        "cible": "INI-293",
        "rang": null,
        "titre": "Portail RH",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p1"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": null
      },
      {
        "cible": "INI-294",
        "rang": null,
        "titre": "Rationalisation des API",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p3"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": null
      },
      {
        "cible": "INI-295",
        "rang": null,
        "titre": "Migration de la messagerie",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p1"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": null
      }
    ],
    "pages": 2,
    "effectifs": {
      "toutes": 150,
      "echec": 0,
      "refusee": 4,
      "non_tentee": 0,
      "modifiee": 140,
      "inchangee": 6
    },
    "affichage": "resume"
  },
  "jeton": null,
  "prealables": [],
  "creation": null,
  "modification": null
}

/** Application orpheline : `en_cours` sans progrès depuis plus de 5 minutes ; le serveur sert `gestes.reprendre` vrai (le front ne mesure aucun délai). */
export const orpheline: PropositionVueApi = {
  "id": "PRO-6",
  "creeLe": "2026-12-08T10:00:00.000Z",
  "expireLe": "2026-12-08T10:30:00.000Z",
  "statut": "en_cours",
  "fondeeSurDonnees": true,
  "synthese": [],
  "resultat": [],
  "erreur": null,
  "collecte": null,
  "modifiable": false,
  "masse": {
    "origine": {
      "genre": "segment",
      "segment": {
        "origine": "liste",
        "type": "initiative",
        "statut": null,
        "filtres": {}
      },
      "consigne": [
        {
          "champ": "priorite",
          "regle": {
            "genre": "valeur"
          },
          "valeur": "p2"
        }
      ]
    },
    "comptes": {
      "lignes": 150,
      "modifiees": 140,
      "inchangees": 6,
      "refusees": 4
    },
    "alertes": [],
    "infos": [],
    "traitees": 40,
    "bilan": null,
    "arretDemande": false,
    "gestes": {
      "arreter": false,
      "reprendre": true,
      "telecharger": false
    },
    "lignes": [
      {
        "cible": "INI-500",
        "rang": null,
        "titre": "Portail partenaires",
        "issue": "refusee",
        "raison": "statut_final",
        "motif": null,
        "champ": "priorite",
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p1"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": null
      },
      {
        "cible": "INI-501",
        "rang": null,
        "titre": "Référentiel client unique",
        "issue": "refusee",
        "raison": "statut_final",
        "motif": null,
        "champ": "priorite",
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p1"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": null
      },
      {
        "cible": "INI-502",
        "rang": null,
        "titre": "Entrepôt de données cloud",
        "issue": "refusee",
        "raison": "statut_final",
        "motif": null,
        "champ": "priorite",
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p1"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": null
      },
      {
        "cible": "INI-503",
        "rang": null,
        "titre": "SSO sur les applications SaaS",
        "issue": "refusee",
        "raison": "statut_final",
        "motif": null,
        "champ": "priorite",
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p1"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": null
      },
      {
        "cible": "INI-200",
        "rang": null,
        "titre": "Portail partenaires",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p3"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": {
          "statut": "appliquee",
          "etapes": [],
          "erreur": null
        }
      },
      {
        "cible": "INI-201",
        "rang": null,
        "titre": "Référentiel client unique",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p1"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": {
          "statut": "appliquee",
          "etapes": [],
          "erreur": null
        }
      },
      {
        "cible": "INI-202",
        "rang": null,
        "titre": "Entrepôt de données cloud",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p3"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": {
          "statut": "appliquee",
          "etapes": [],
          "erreur": null
        }
      },
      {
        "cible": "INI-203",
        "rang": null,
        "titre": "SSO sur les applications SaaS",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p1"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": {
          "statut": "appliquee",
          "etapes": [],
          "erreur": null
        }
      },
      {
        "cible": "INI-204",
        "rang": null,
        "titre": "Application mobile terrain v2",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p3"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": {
          "statut": "appliquee",
          "etapes": [],
          "erreur": null
        }
      },
      {
        "cible": "INI-205",
        "rang": null,
        "titre": "Facturation électronique",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p1"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": {
          "statut": "appliquee",
          "etapes": [],
          "erreur": null
        }
      },
      {
        "cible": "INI-206",
        "rang": null,
        "titre": "Supervision applicative",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p3"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": {
          "statut": "appliquee",
          "etapes": [],
          "erreur": null
        }
      },
      {
        "cible": "INI-207",
        "rang": null,
        "titre": "Catalogue produits",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p1"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": {
          "statut": "appliquee",
          "etapes": [],
          "erreur": null
        }
      },
      {
        "cible": "INI-208",
        "rang": null,
        "titre": "Gestion des contrats",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p3"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": {
          "statut": "appliquee",
          "etapes": [],
          "erreur": null
        }
      },
      {
        "cible": "INI-209",
        "rang": null,
        "titre": "Portail RH",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p1"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": {
          "statut": "appliquee",
          "etapes": [],
          "erreur": null
        }
      },
      {
        "cible": "INI-210",
        "rang": null,
        "titre": "Rationalisation des API",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p3"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": {
          "statut": "appliquee",
          "etapes": [],
          "erreur": null
        }
      },
      {
        "cible": "INI-211",
        "rang": null,
        "titre": "Migration de la messagerie",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p1"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": {
          "statut": "appliquee",
          "etapes": [],
          "erreur": null
        }
      },
      {
        "cible": "INI-212",
        "rang": null,
        "titre": "Portail partenaires",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p3"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": {
          "statut": "appliquee",
          "etapes": [],
          "erreur": null
        }
      },
      {
        "cible": "INI-213",
        "rang": null,
        "titre": "Référentiel client unique",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p1"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": {
          "statut": "appliquee",
          "etapes": [],
          "erreur": null
        }
      },
      {
        "cible": "INI-214",
        "rang": null,
        "titre": "Entrepôt de données cloud",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p3"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": {
          "statut": "appliquee",
          "etapes": [],
          "erreur": null
        }
      },
      {
        "cible": "INI-215",
        "rang": null,
        "titre": "SSO sur les applications SaaS",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p1"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": {
          "statut": "appliquee",
          "etapes": [],
          "erreur": null
        }
      },
      {
        "cible": "INI-216",
        "rang": null,
        "titre": "Application mobile terrain v2",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p3"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": {
          "statut": "appliquee",
          "etapes": [],
          "erreur": null
        }
      },
      {
        "cible": "INI-217",
        "rang": null,
        "titre": "Facturation électronique",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p1"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": {
          "statut": "appliquee",
          "etapes": [],
          "erreur": null
        }
      },
      {
        "cible": "INI-218",
        "rang": null,
        "titre": "Supervision applicative",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p3"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": {
          "statut": "appliquee",
          "etapes": [],
          "erreur": null
        }
      },
      {
        "cible": "INI-219",
        "rang": null,
        "titre": "Catalogue produits",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p1"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": {
          "statut": "appliquee",
          "etapes": [],
          "erreur": null
        }
      },
      {
        "cible": "INI-220",
        "rang": null,
        "titre": "Gestion des contrats",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p3"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": {
          "statut": "appliquee",
          "etapes": [],
          "erreur": null
        }
      },
      {
        "cible": "INI-221",
        "rang": null,
        "titre": "Portail RH",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p1"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": {
          "statut": "appliquee",
          "etapes": [],
          "erreur": null
        }
      },
      {
        "cible": "INI-222",
        "rang": null,
        "titre": "Rationalisation des API",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p3"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": {
          "statut": "appliquee",
          "etapes": [],
          "erreur": null
        }
      },
      {
        "cible": "INI-223",
        "rang": null,
        "titre": "Migration de la messagerie",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p1"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": {
          "statut": "appliquee",
          "etapes": [],
          "erreur": null
        }
      },
      {
        "cible": "INI-224",
        "rang": null,
        "titre": "Portail partenaires",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p3"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": {
          "statut": "appliquee",
          "etapes": [],
          "erreur": null
        }
      },
      {
        "cible": "INI-225",
        "rang": null,
        "titre": "Référentiel client unique",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p1"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": {
          "statut": "appliquee",
          "etapes": [],
          "erreur": null
        }
      },
      {
        "cible": "INI-226",
        "rang": null,
        "titre": "Entrepôt de données cloud",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p3"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": {
          "statut": "appliquee",
          "etapes": [],
          "erreur": null
        }
      },
      {
        "cible": "INI-227",
        "rang": null,
        "titre": "SSO sur les applications SaaS",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p1"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": {
          "statut": "appliquee",
          "etapes": [],
          "erreur": null
        }
      },
      {
        "cible": "INI-228",
        "rang": null,
        "titre": "Application mobile terrain v2",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p3"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": {
          "statut": "appliquee",
          "etapes": [],
          "erreur": null
        }
      },
      {
        "cible": "INI-229",
        "rang": null,
        "titre": "Facturation électronique",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p1"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": {
          "statut": "appliquee",
          "etapes": [],
          "erreur": null
        }
      },
      {
        "cible": "INI-230",
        "rang": null,
        "titre": "Supervision applicative",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p3"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": {
          "statut": "appliquee",
          "etapes": [],
          "erreur": null
        }
      },
      {
        "cible": "INI-231",
        "rang": null,
        "titre": "Catalogue produits",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p1"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": {
          "statut": "appliquee",
          "etapes": [],
          "erreur": null
        }
      },
      {
        "cible": "INI-232",
        "rang": null,
        "titre": "Gestion des contrats",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p3"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": {
          "statut": "appliquee",
          "etapes": [],
          "erreur": null
        }
      },
      {
        "cible": "INI-233",
        "rang": null,
        "titre": "Portail RH",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p1"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": {
          "statut": "appliquee",
          "etapes": [],
          "erreur": null
        }
      },
      {
        "cible": "INI-234",
        "rang": null,
        "titre": "Rationalisation des API",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p3"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": {
          "statut": "appliquee",
          "etapes": [],
          "erreur": null
        }
      },
      {
        "cible": "INI-235",
        "rang": null,
        "titre": "Migration de la messagerie",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p1"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": {
          "statut": "appliquee",
          "etapes": [],
          "erreur": null
        }
      },
      {
        "cible": "INI-236",
        "rang": null,
        "titre": "Portail partenaires",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p3"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": {
          "statut": "appliquee",
          "etapes": [],
          "erreur": null
        }
      },
      {
        "cible": "INI-237",
        "rang": null,
        "titre": "Référentiel client unique",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p1"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": {
          "statut": "appliquee",
          "etapes": [],
          "erreur": null
        }
      },
      {
        "cible": "INI-238",
        "rang": null,
        "titre": "Entrepôt de données cloud",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p3"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": {
          "statut": "appliquee",
          "etapes": [],
          "erreur": null
        }
      },
      {
        "cible": "INI-239",
        "rang": null,
        "titre": "SSO sur les applications SaaS",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p1"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": {
          "statut": "appliquee",
          "etapes": [],
          "erreur": null
        }
      },
      {
        "cible": "INI-240",
        "rang": null,
        "titre": "Application mobile terrain v2",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p3"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": null
      },
      {
        "cible": "INI-241",
        "rang": null,
        "titre": "Facturation électronique",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p1"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": null
      },
      {
        "cible": "INI-242",
        "rang": null,
        "titre": "Supervision applicative",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p3"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": null
      },
      {
        "cible": "INI-243",
        "rang": null,
        "titre": "Catalogue produits",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p1"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": null
      },
      {
        "cible": "INI-244",
        "rang": null,
        "titre": "Gestion des contrats",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p3"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": null
      },
      {
        "cible": "INI-245",
        "rang": null,
        "titre": "Portail RH",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p1"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": null
      },
      {
        "cible": "INI-246",
        "rang": null,
        "titre": "Rationalisation des API",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p3"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": null
      },
      {
        "cible": "INI-247",
        "rang": null,
        "titre": "Migration de la messagerie",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p1"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": null
      },
      {
        "cible": "INI-248",
        "rang": null,
        "titre": "Portail partenaires",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p3"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": null
      },
      {
        "cible": "INI-249",
        "rang": null,
        "titre": "Référentiel client unique",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p1"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": null
      },
      {
        "cible": "INI-250",
        "rang": null,
        "titre": "Entrepôt de données cloud",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p3"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": null
      },
      {
        "cible": "INI-251",
        "rang": null,
        "titre": "SSO sur les applications SaaS",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p1"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": null
      },
      {
        "cible": "INI-252",
        "rang": null,
        "titre": "Application mobile terrain v2",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p3"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": null
      },
      {
        "cible": "INI-253",
        "rang": null,
        "titre": "Facturation électronique",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p1"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": null
      },
      {
        "cible": "INI-254",
        "rang": null,
        "titre": "Supervision applicative",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p3"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": null
      },
      {
        "cible": "INI-255",
        "rang": null,
        "titre": "Catalogue produits",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p1"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": null
      },
      {
        "cible": "INI-256",
        "rang": null,
        "titre": "Gestion des contrats",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p3"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": null
      },
      {
        "cible": "INI-257",
        "rang": null,
        "titre": "Portail RH",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p1"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": null
      },
      {
        "cible": "INI-258",
        "rang": null,
        "titre": "Rationalisation des API",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p3"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": null
      },
      {
        "cible": "INI-259",
        "rang": null,
        "titre": "Migration de la messagerie",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p1"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": null
      },
      {
        "cible": "INI-260",
        "rang": null,
        "titre": "Portail partenaires",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p3"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": null
      },
      {
        "cible": "INI-261",
        "rang": null,
        "titre": "Référentiel client unique",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p1"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": null
      },
      {
        "cible": "INI-262",
        "rang": null,
        "titre": "Entrepôt de données cloud",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p3"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": null
      },
      {
        "cible": "INI-263",
        "rang": null,
        "titre": "SSO sur les applications SaaS",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p1"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": null
      },
      {
        "cible": "INI-264",
        "rang": null,
        "titre": "Application mobile terrain v2",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p3"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": null
      },
      {
        "cible": "INI-265",
        "rang": null,
        "titre": "Facturation électronique",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p1"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": null
      },
      {
        "cible": "INI-266",
        "rang": null,
        "titre": "Supervision applicative",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p3"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": null
      },
      {
        "cible": "INI-267",
        "rang": null,
        "titre": "Catalogue produits",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p1"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": null
      },
      {
        "cible": "INI-268",
        "rang": null,
        "titre": "Gestion des contrats",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p3"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": null
      },
      {
        "cible": "INI-269",
        "rang": null,
        "titre": "Portail RH",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p1"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": null
      },
      {
        "cible": "INI-270",
        "rang": null,
        "titre": "Rationalisation des API",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p3"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": null
      },
      {
        "cible": "INI-271",
        "rang": null,
        "titre": "Migration de la messagerie",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p1"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": null
      },
      {
        "cible": "INI-272",
        "rang": null,
        "titre": "Portail partenaires",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p3"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": null
      },
      {
        "cible": "INI-273",
        "rang": null,
        "titre": "Référentiel client unique",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p1"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": null
      },
      {
        "cible": "INI-274",
        "rang": null,
        "titre": "Entrepôt de données cloud",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p3"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": null
      },
      {
        "cible": "INI-275",
        "rang": null,
        "titre": "SSO sur les applications SaaS",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p1"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": null
      },
      {
        "cible": "INI-276",
        "rang": null,
        "titre": "Application mobile terrain v2",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p3"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": null
      },
      {
        "cible": "INI-277",
        "rang": null,
        "titre": "Facturation électronique",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p1"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": null
      },
      {
        "cible": "INI-278",
        "rang": null,
        "titre": "Supervision applicative",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p3"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": null
      },
      {
        "cible": "INI-279",
        "rang": null,
        "titre": "Catalogue produits",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p1"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": null
      },
      {
        "cible": "INI-280",
        "rang": null,
        "titre": "Gestion des contrats",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p3"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": null
      },
      {
        "cible": "INI-281",
        "rang": null,
        "titre": "Portail RH",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p1"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": null
      },
      {
        "cible": "INI-282",
        "rang": null,
        "titre": "Rationalisation des API",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p3"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": null
      },
      {
        "cible": "INI-283",
        "rang": null,
        "titre": "Migration de la messagerie",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p1"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": null
      },
      {
        "cible": "INI-284",
        "rang": null,
        "titre": "Portail partenaires",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p3"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": null
      },
      {
        "cible": "INI-285",
        "rang": null,
        "titre": "Référentiel client unique",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p1"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": null
      },
      {
        "cible": "INI-286",
        "rang": null,
        "titre": "Entrepôt de données cloud",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p3"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": null
      },
      {
        "cible": "INI-287",
        "rang": null,
        "titre": "SSO sur les applications SaaS",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p1"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": null
      },
      {
        "cible": "INI-288",
        "rang": null,
        "titre": "Application mobile terrain v2",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p3"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": null
      },
      {
        "cible": "INI-289",
        "rang": null,
        "titre": "Facturation électronique",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p1"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": null
      },
      {
        "cible": "INI-290",
        "rang": null,
        "titre": "Supervision applicative",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p3"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": null
      },
      {
        "cible": "INI-291",
        "rang": null,
        "titre": "Catalogue produits",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p1"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": null
      },
      {
        "cible": "INI-292",
        "rang": null,
        "titre": "Gestion des contrats",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p3"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": null
      },
      {
        "cible": "INI-293",
        "rang": null,
        "titre": "Portail RH",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p1"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": null
      },
      {
        "cible": "INI-294",
        "rang": null,
        "titre": "Rationalisation des API",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p3"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": null
      },
      {
        "cible": "INI-295",
        "rang": null,
        "titre": "Migration de la messagerie",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p1"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": null
      }
    ],
    "pages": 2,
    "effectifs": {
      "toutes": 150,
      "echec": 0,
      "refusee": 4,
      "non_tentee": 0,
      "modifiee": 140,
      "inchangee": 6
    },
    "affichage": "resume"
  },
  "jeton": null,
  "prealables": [],
  "creation": null,
  "modification": null
}

export const annulee: PropositionVueApi = {
  "id": "PRO-1",
  "creeLe": "2026-12-08T10:00:00.000Z",
  "expireLe": "2026-12-08T10:30:00.000Z",
  "statut": "annulee",
  "fondeeSurDonnees": true,
  "synthese": [],
  "resultat": [],
  "erreur": null,
  "collecte": null,
  "modifiable": false,
  "masse": {
    "origine": {
      "genre": "segment",
      "segment": {
        "origine": "page",
        "type": "initiative",
        "statut": null,
        "filtres": {
          "portefeuille": "digital"
        }
      },
      "consigne": [
        {
          "champ": "priorite",
          "regle": {
            "genre": "valeur"
          },
          "valeur": "p2"
        }
      ]
    },
    "comptes": {
      "lignes": 12,
      "modifiees": 9,
      "inchangees": 2,
      "refusees": 1
    },
    "alertes": [],
    "infos": [],
    "traitees": 0,
    "bilan": null,
    "arretDemande": false,
    "gestes": {
      "arreter": false,
      "reprendre": false,
      "telecharger": false
    },
    "lignes": [
      {
        "cible": "INI-005",
        "rang": null,
        "titre": "SSO sur les applications SaaS",
        "issue": "refusee",
        "raison": "statut_final",
        "motif": null,
        "champ": "priorite",
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p1"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": null
      },
      {
        "cible": "INI-101",
        "rang": null,
        "titre": "Portail partenaires",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p3"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": null
      },
      {
        "cible": "INI-102",
        "rang": null,
        "titre": "Référentiel client unique",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p1"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": null
      },
      {
        "cible": "INI-103",
        "rang": null,
        "titre": "Entrepôt de données cloud",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p3"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": null
      },
      {
        "cible": "INI-104",
        "rang": null,
        "titre": "SSO sur les applications SaaS",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p1"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": null
      },
      {
        "cible": "INI-105",
        "rang": null,
        "titre": "Application mobile terrain v2",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p3"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": null
      },
      {
        "cible": "INI-106",
        "rang": null,
        "titre": "Facturation électronique",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p1"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": null
      },
      {
        "cible": "INI-107",
        "rang": null,
        "titre": "Supervision applicative",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p3"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": null
      },
      {
        "cible": "INI-108",
        "rang": null,
        "titre": "Catalogue produits",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p1"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": null
      },
      {
        "cible": "INI-109",
        "rang": null,
        "titre": "Gestion des contrats",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p3"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": null
      },
      {
        "cible": "INI-110",
        "rang": null,
        "titre": "Facturation électronique",
        "issue": "inchangee",
        "raison": null,
        "motif": "deja_a_cette_valeur",
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p2"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": null
      },
      {
        "cible": "INI-111",
        "rang": null,
        "titre": "Supervision applicative",
        "issue": "inchangee",
        "raison": null,
        "motif": "deja_a_cette_valeur",
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p2"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": null
      }
    ],
    "pages": 1,
    "effectifs": {
      "toutes": 12,
      "echec": 0,
      "refusee": 1,
      "non_tentee": 0,
      "modifiee": 9,
      "inchangee": 2
    },
    "affichage": "complet"
  },
  "jeton": null,
  "prealables": [],
  "creation": null,
  "modification": null
}

export const expiree: PropositionVueApi = {
  "id": "PRO-1",
  "creeLe": "2026-12-08T10:00:00.000Z",
  "expireLe": "2026-12-08T10:30:00.000Z",
  "statut": "expiree",
  "fondeeSurDonnees": true,
  "synthese": [],
  "resultat": [],
  "erreur": null,
  "collecte": null,
  "modifiable": false,
  "masse": {
    "origine": {
      "genre": "segment",
      "segment": {
        "origine": "page",
        "type": "initiative",
        "statut": null,
        "filtres": {
          "portefeuille": "digital"
        }
      },
      "consigne": [
        {
          "champ": "priorite",
          "regle": {
            "genre": "valeur"
          },
          "valeur": "p2"
        }
      ]
    },
    "comptes": {
      "lignes": 12,
      "modifiees": 9,
      "inchangees": 2,
      "refusees": 1
    },
    "alertes": [],
    "infos": [],
    "traitees": 0,
    "bilan": null,
    "arretDemande": false,
    "gestes": {
      "arreter": false,
      "reprendre": false,
      "telecharger": false
    },
    "lignes": [
      {
        "cible": "INI-005",
        "rang": null,
        "titre": "SSO sur les applications SaaS",
        "issue": "refusee",
        "raison": "statut_final",
        "motif": null,
        "champ": "priorite",
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p1"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": null
      },
      {
        "cible": "INI-101",
        "rang": null,
        "titre": "Portail partenaires",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p3"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": null
      },
      {
        "cible": "INI-102",
        "rang": null,
        "titre": "Référentiel client unique",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p1"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": null
      },
      {
        "cible": "INI-103",
        "rang": null,
        "titre": "Entrepôt de données cloud",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p3"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": null
      },
      {
        "cible": "INI-104",
        "rang": null,
        "titre": "SSO sur les applications SaaS",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p1"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": null
      },
      {
        "cible": "INI-105",
        "rang": null,
        "titre": "Application mobile terrain v2",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p3"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": null
      },
      {
        "cible": "INI-106",
        "rang": null,
        "titre": "Facturation électronique",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p1"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": null
      },
      {
        "cible": "INI-107",
        "rang": null,
        "titre": "Supervision applicative",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p3"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": null
      },
      {
        "cible": "INI-108",
        "rang": null,
        "titre": "Catalogue produits",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p1"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": null
      },
      {
        "cible": "INI-109",
        "rang": null,
        "titre": "Gestion des contrats",
        "issue": "modifiee",
        "raison": null,
        "motif": null,
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p3"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": null
      },
      {
        "cible": "INI-110",
        "rang": null,
        "titre": "Facturation électronique",
        "issue": "inchangee",
        "raison": null,
        "motif": "deja_a_cette_valeur",
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p2"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": null
      },
      {
        "cible": "INI-111",
        "rang": null,
        "titre": "Supervision applicative",
        "issue": "inchangee",
        "raison": null,
        "motif": "deja_a_cette_valeur",
        "champ": null,
        "valeurs": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p2"
            },
            "apres": {
              "genre": "code",
              "code": "p2"
            }
          }
        ],
        "bilan": null
      }
    ],
    "pages": 1,
    "effectifs": {
      "toutes": 12,
      "echec": 0,
      "refusee": 1,
      "non_tentee": 0,
      "modifiee": 9,
      "inchangee": 2
    },
    "affichage": "complet"
  },
  "jeton": null,
  "prealables": [],
  "creation": null,
  "modification": null
}

/** Scénario 23 : « Digital » n'existe pas, dit sur 12 lignes (`occurrences` 12, objet sans identifiant) ; la création est offerte avec le « oui ». */
export const correspondanceMasse: CorrespondanceVueApi = {
  "id": "COR-1",
  "type": "initiative",
  "champ": "portefeuille",
  "brut": "Digital",
  "famille": "parametrable",
  "parametre": "portefeuilles",
  "objet": {
    "type": "initiative",
    "id": null,
    "titre": null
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
  "occurrences": 12,
  "statut": "en_attente",
  "choix": null,
  "creeLe": "2026-12-08T10:00:00.000Z"
}

/** Conversation relue : la demande, la carte (relue après le « oui »), le « oui », le résultat. */
export const conversationMasse: ConversationVueApi = {
  "id": "CNV-0123456789ab",
  "titre": "Passe les priorités du portefeuille Digital à P2",
  "creeLe": "2026-12-08T10:00:00.000Z",
  "modifieLe": "2026-12-08T10:00:00.000Z",
  "enCours": false,
  "messages": [
    {
      "role": "utilisateur",
      "date": "2026-12-08T10:00:00.000Z",
      "texte": "Passe toutes les priorités du portefeuille Digital à P2.",
      "fichiers": [],
      "tableauMasque": false
    },
    {
      "role": "assistant",
      "date": "2026-12-08T10:00:00.000Z",
      "texte": "J'ai préparé la mise à jour de 12 initiatives : 9 changent, 2 sont déjà à P2, 1 est refusée. Rien n'est écrit tant que vous ne confirmez pas.",
      "outils": [],
      "blocs": [
        {
          "type": "proposition",
          "proposition": "PRO-1"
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
          "proposition": "PRO-1"
        }
      ],
      "coupee": false
    }
  ],
  "fichiers": [],
  "propositions": [
    {
      "id": "PRO-1",
      "creeLe": "2026-12-08T10:00:00.000Z",
      "expireLe": "2026-12-08T10:30:00.000Z",
      "statut": "executee",
      "fondeeSurDonnees": true,
      "synthese": [],
      "resultat": [],
      "erreur": null,
      "collecte": null,
      "modifiable": false,
      "masse": {
        "origine": {
          "genre": "segment",
          "segment": {
            "origine": "page",
            "type": "initiative",
            "statut": null,
            "filtres": {
              "portefeuille": "digital"
            }
          },
          "consigne": [
            {
              "champ": "priorite",
              "regle": {
                "genre": "valeur"
              },
              "valeur": "p2"
            }
          ]
        },
        "comptes": {
          "lignes": 12,
          "modifiees": 9,
          "inchangees": 2,
          "refusees": 1
        },
        "alertes": [],
        "infos": [
          {
            "code": "consigne_valeur",
            "parametres": {
              "champ": "priorite"
            }
          },
          {
            "code": "segment_fige",
            "parametres": {
              "nombre": 12
            }
          }
        ],
        "traitees": 9,
        "bilan": {
          "appliquees": 8,
          "inchangees": 2,
          "conflits": 1,
          "echecs": 0,
          "nonTentees": 0,
          "refusees": 1,
          "nonAppliquees": 1
        },
        "arretDemande": false,
        "gestes": {
          "arreter": false,
          "reprendre": false,
          "telecharger": false
        },
        "lignes": [
          {
            "cible": "INI-103",
            "rang": null,
            "titre": "Entrepôt de données cloud",
            "issue": "modifiee",
            "raison": null,
            "motif": null,
            "champ": null,
            "valeurs": [
              {
                "champ": "priorite",
                "avant": {
                  "genre": "code",
                  "code": "p3"
                },
                "apres": {
                  "genre": "code",
                  "code": "p2"
                }
              }
            ],
            "bilan": {
              "statut": "conflit",
              "etapes": [],
              "erreur": {
                "code": "conflit_modification"
              }
            }
          },
          {
            "cible": "INI-005",
            "rang": null,
            "titre": "SSO sur les applications SaaS",
            "issue": "refusee",
            "raison": "statut_final",
            "motif": null,
            "champ": "priorite",
            "valeurs": [
              {
                "champ": "priorite",
                "avant": {
                  "genre": "code",
                  "code": "p1"
                },
                "apres": {
                  "genre": "code",
                  "code": "p2"
                }
              }
            ],
            "bilan": null
          },
          {
            "cible": "INI-101",
            "rang": null,
            "titre": "Portail partenaires",
            "issue": "modifiee",
            "raison": null,
            "motif": null,
            "champ": null,
            "valeurs": [
              {
                "champ": "priorite",
                "avant": {
                  "genre": "code",
                  "code": "p3"
                },
                "apres": {
                  "genre": "code",
                  "code": "p2"
                }
              }
            ],
            "bilan": {
              "statut": "appliquee",
              "etapes": [],
              "erreur": null
            }
          },
          {
            "cible": "INI-102",
            "rang": null,
            "titre": "Référentiel client unique",
            "issue": "modifiee",
            "raison": null,
            "motif": null,
            "champ": null,
            "valeurs": [
              {
                "champ": "priorite",
                "avant": {
                  "genre": "code",
                  "code": "p1"
                },
                "apres": {
                  "genre": "code",
                  "code": "p2"
                }
              }
            ],
            "bilan": {
              "statut": "appliquee",
              "etapes": [],
              "erreur": null
            }
          },
          {
            "cible": "INI-104",
            "rang": null,
            "titre": "SSO sur les applications SaaS",
            "issue": "modifiee",
            "raison": null,
            "motif": null,
            "champ": null,
            "valeurs": [
              {
                "champ": "priorite",
                "avant": {
                  "genre": "code",
                  "code": "p1"
                },
                "apres": {
                  "genre": "code",
                  "code": "p2"
                }
              }
            ],
            "bilan": {
              "statut": "appliquee",
              "etapes": [],
              "erreur": null
            }
          },
          {
            "cible": "INI-105",
            "rang": null,
            "titre": "Application mobile terrain v2",
            "issue": "modifiee",
            "raison": null,
            "motif": null,
            "champ": null,
            "valeurs": [
              {
                "champ": "priorite",
                "avant": {
                  "genre": "code",
                  "code": "p3"
                },
                "apres": {
                  "genre": "code",
                  "code": "p2"
                }
              }
            ],
            "bilan": {
              "statut": "appliquee",
              "etapes": [],
              "erreur": null
            }
          },
          {
            "cible": "INI-106",
            "rang": null,
            "titre": "Facturation électronique",
            "issue": "modifiee",
            "raison": null,
            "motif": null,
            "champ": null,
            "valeurs": [
              {
                "champ": "priorite",
                "avant": {
                  "genre": "code",
                  "code": "p1"
                },
                "apres": {
                  "genre": "code",
                  "code": "p2"
                }
              }
            ],
            "bilan": {
              "statut": "appliquee",
              "etapes": [],
              "erreur": null
            }
          },
          {
            "cible": "INI-107",
            "rang": null,
            "titre": "Supervision applicative",
            "issue": "modifiee",
            "raison": null,
            "motif": null,
            "champ": null,
            "valeurs": [
              {
                "champ": "priorite",
                "avant": {
                  "genre": "code",
                  "code": "p3"
                },
                "apres": {
                  "genre": "code",
                  "code": "p2"
                }
              }
            ],
            "bilan": {
              "statut": "appliquee",
              "etapes": [],
              "erreur": null
            }
          },
          {
            "cible": "INI-108",
            "rang": null,
            "titre": "Catalogue produits",
            "issue": "modifiee",
            "raison": null,
            "motif": null,
            "champ": null,
            "valeurs": [
              {
                "champ": "priorite",
                "avant": {
                  "genre": "code",
                  "code": "p1"
                },
                "apres": {
                  "genre": "code",
                  "code": "p2"
                }
              }
            ],
            "bilan": {
              "statut": "appliquee",
              "etapes": [],
              "erreur": null
            }
          },
          {
            "cible": "INI-109",
            "rang": null,
            "titre": "Gestion des contrats",
            "issue": "modifiee",
            "raison": null,
            "motif": null,
            "champ": null,
            "valeurs": [
              {
                "champ": "priorite",
                "avant": {
                  "genre": "code",
                  "code": "p3"
                },
                "apres": {
                  "genre": "code",
                  "code": "p2"
                }
              }
            ],
            "bilan": {
              "statut": "appliquee",
              "etapes": [],
              "erreur": null
            }
          },
          {
            "cible": "INI-110",
            "rang": null,
            "titre": "Facturation électronique",
            "issue": "inchangee",
            "raison": null,
            "motif": "deja_a_cette_valeur",
            "champ": null,
            "valeurs": [
              {
                "champ": "priorite",
                "avant": {
                  "genre": "code",
                  "code": "p2"
                },
                "apres": {
                  "genre": "code",
                  "code": "p2"
                }
              }
            ],
            "bilan": {
              "statut": "inchangee",
              "etapes": [],
              "erreur": null
            }
          },
          {
            "cible": "INI-111",
            "rang": null,
            "titre": "Supervision applicative",
            "issue": "inchangee",
            "raison": null,
            "motif": "deja_a_cette_valeur",
            "champ": null,
            "valeurs": [
              {
                "champ": "priorite",
                "avant": {
                  "genre": "code",
                  "code": "p2"
                },
                "apres": {
                  "genre": "code",
                  "code": "p2"
                }
              }
            ],
            "bilan": {
              "statut": "inchangee",
              "etapes": [],
              "erreur": null
            }
          }
        ],
        "pages": 1,
        "effectifs": {
          "toutes": 12,
          "echec": 1,
          "refusee": 1,
          "non_tentee": 0,
          "modifiee": 8,
          "inchangee": 2
        },
        "affichage": "complet"
      },
      "jeton": null,
      "prealables": [],
      "creation": null,
      "modification": null
    }
  ],
  "correspondances": [],
  "questions": []
}

/** Ce que les fixtures émettent : chaque code doit avoir son texte (états, raisons, motifs, statuts de ligne, règles, signaux, erreurs). */
export const STATUTS_EMIS: readonly string[] = [
  "annulee",
  "echec",
  "en_attente",
  "en_cours",
  "executee",
  "expiree"
]

export const RAISONS_EMISES: readonly string[] = [
  "pas_sur_cet_objet",
  "regle_inapplicable",
  "statut_final"
]

export const MOTIFS_EMIS: readonly string[] = [
  "deja_a_cette_valeur",
  "sans_valeur"
]

export const ISSUES_EMISES: readonly string[] = [
  "inchangee",
  "modifiee",
  "refusee"
]

export const BILANS_LIGNE_EMIS: readonly string[] = [
  "appliquee",
  "conflit",
  "inchangee",
  "non_tentee"
]

export const REGLES_EMISES: readonly string[] = [
  "decalage",
  "pourcentage",
  "valeur"
]

export const SIGNAUX_EMIS: readonly string[] = [
  "consigne_decalage",
  "consigne_pourcentage",
  "consigne_valeur",
  "lignes_refusees_non_tentees",
  "plafond_p1_depasse_masse",
  "segment_fige"
]

export const ERREURS_EMISES: readonly string[] = [
  "masse_arretee",
  "masse_interrompue"
]
