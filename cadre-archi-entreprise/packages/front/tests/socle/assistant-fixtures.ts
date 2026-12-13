// Généré par packages/application/tests/assistant-fixtures.test.ts (sorties des requêtes après une demande à l'assistant factice) : ne pas modifier à la main.
import type { ApercuNotation, NotationParcApi, OngletNotationApi, SyntheseNotationApi } from '~/utils/notation'

export const onglet: OngletNotationApi = {
  "application": {
    "id": "APP-001",
    "titre": "Gestion des contrats",
    "criticite": "haute"
  },
  "notation": {
    "application": "APP-001",
    "criteres": {
      "dette": null,
      "stabilite": null,
      "completude": null,
      "satisfaction": null,
      "contournements": null
    },
    "nombreUtilisateurs": null,
    "sante": {
      "proposition": {
        "note": null,
        "moyenne": null,
        "comptes": [],
        "plafonnee": false,
        "criteresAuPlusBas": []
      },
      "retenue": null,
      "mode": null,
      "implicite": false,
      "motif": null,
      "proposeeAuGeste": null,
      "provenance": null,
      "par": null,
      "le": null,
      "nouvelleProposition": null
    },
    "adequation": {
      "proposition": {
        "note": null,
        "moyenne": null,
        "comptes": [],
        "plafonnee": false,
        "criteresAuPlusBas": []
      },
      "retenue": null,
      "mode": null,
      "implicite": false,
      "motif": null,
      "proposeeAuGeste": null,
      "provenance": null,
      "par": null,
      "le": null,
      "nouvelleProposition": null
    },
    "time": {
      "propose": null,
      "decide": null,
      "justification": null,
      "ecart": false
    },
    "marques": {
      "placeeALaMain": false,
      "forcee": false,
      "sansMotif": false
    },
    "prioriteRefonte": null,
    "finDeSupport": null,
    "revue": {
      "statut": "a_noter",
      "aRevoir": false,
      "revueLe": null,
      "revueImplicite": false,
      "prochaineRevue": null,
      "motifs": []
    },
    "seuils": {
      "prioriteRefonte": {
        "adequationMax": 3,
        "utilisateursHaute": 1000,
        "utilisateursMoyenne": 300
      },
      "delaiRevueMois": 12,
      "horizonFinSupportMois": 6,
      "synchronisationAuto": true
    }
  },
  "apercu": {
    "sante": {
      "proposition": {
        "note": null,
        "moyenne": null,
        "comptes": [],
        "plafonnee": false,
        "criteresAuPlusBas": []
      },
      "options": [
        {
          "valeur": "1",
          "note": 1,
          "mode": "manuelle"
        },
        {
          "valeur": "2",
          "note": 2,
          "mode": "manuelle"
        },
        {
          "valeur": "3",
          "note": 3,
          "mode": "manuelle"
        },
        {
          "valeur": "4",
          "note": 4,
          "mode": "manuelle"
        },
        {
          "valeur": "5",
          "note": 5,
          "mode": "manuelle"
        }
      ],
      "choix": null,
      "motifDemande": false
    },
    "adequation": {
      "proposition": {
        "note": null,
        "moyenne": null,
        "comptes": [],
        "plafonnee": false,
        "criteresAuPlusBas": []
      },
      "options": [
        {
          "valeur": "1",
          "note": 1,
          "mode": "manuelle"
        },
        {
          "valeur": "2",
          "note": 2,
          "mode": "manuelle"
        },
        {
          "valeur": "3",
          "note": 3,
          "mode": "manuelle"
        },
        {
          "valeur": "4",
          "note": 4,
          "mode": "manuelle"
        },
        {
          "valeur": "5",
          "note": 5,
          "mode": "manuelle"
        }
      ],
      "choix": null,
      "motifDemande": false
    },
    "architecture": {
      "note": null,
      "niveau": null
    },
    "finDeSupport": null,
    "time": {
      "propose": null,
      "decide": null,
      "ecart": false
    },
    "prioriteRefonte": null
  },
  "choix": {
    "sante": null,
    "adequation": null
  },
  "technologies": [],
  "ajoutables": [],
  "signaux": [],
  "architecture": {
    "application": "APP-001",
    "note": null,
    "niveau": null,
    "architecte": null,
    "familles": null,
    "regles": null,
    "cibles": [
      "donnees",
      "integration",
      "build",
      "saas",
      "code",
      "securite",
      "REG-INT-01"
    ],
    "comptesParFamille": [],
    "evaluation": null
  },
  "propositions": {
    "demandeeLe": "2026-11-29",
    "sources": [
      {
        "nom": "fiche",
        "nature": "fiche",
        "objet": "APP-001",
        "titre": "Gestion des contrats",
        "date": null
      },
      {
        "nom": "initiative_INI_004",
        "nature": "initiative",
        "objet": "INI-004",
        "titre": "Refonte du portail",
        "date": null
      }
    ],
    "liste": [
      {
        "critere": "dette",
        "valeur": "forte",
        "motif": "Module de tarification sans tests.",
        "citations": [
          {
            "source": {
              "nom": "initiative_INI_004",
              "nature": "initiative",
              "objet": "INI-004",
              "titre": "Refonte du portail",
              "date": null
            },
            "repere": null,
            "locuteur": null,
            "extrait": "aucun test automatisé"
          }
        ],
        "etat": "propose",
        "effet": {
          "axe": "sante",
          "note": 1,
          "plafonnee": false
        }
      },
      {
        "critere": "stabilite",
        "valeur": "mauvaise",
        "motif": "Deux incidents majeurs ce trimestre.",
        "citations": [
          {
            "source": {
              "nom": "initiative_INI_004",
              "nature": "initiative",
              "objet": "INI-004",
              "titre": "Refonte du portail",
              "date": null
            },
            "repere": null,
            "locuteur": null,
            "extrait": "deux incidents majeurs"
          }
        ],
        "etat": "propose",
        "effet": {
          "axe": "sante",
          "note": 1,
          "plafonnee": false
        }
      },
      {
        "critere": "contournements",
        "valeur": "quelques_uns",
        "motif": "Les avoirs se traitent par courriel.",
        "citations": [
          {
            "source": {
              "nom": "initiative_INI_004",
              "nature": "initiative",
              "objet": "INI-004",
              "titre": "Refonte du portail",
              "date": null
            },
            "repere": null,
            "locuteur": null,
            "extrait": "par courriel"
          }
        ],
        "etat": "propose",
        "effet": {
          "axe": "adequation",
          "note": 3,
          "plafonnee": false
        }
      }
    ],
    "enAttente": 3
  },
  "gestes": {
    "noter": {
      "permis": true,
      "raison": null
    },
    "revue": {
      "permis": true,
      "raison": null
    },
    "architecture": {
      "permis": true,
      "raison": null
    },
    "technologies": {
      "permis": true,
      "raison": null
    },
    "assistant": {
      "permis": true,
      "raison": null
    },
    "propositions": {
      "permis": true,
      "raison": null
    }
  }
}

export const ongletLecteur: OngletNotationApi = {
  "application": {
    "id": "APP-001",
    "titre": "Gestion des contrats",
    "criticite": "haute"
  },
  "notation": {
    "application": "APP-001",
    "criteres": {
      "dette": null,
      "stabilite": null,
      "completude": null,
      "satisfaction": null,
      "contournements": null
    },
    "nombreUtilisateurs": null,
    "sante": {
      "proposition": {
        "note": null,
        "moyenne": null,
        "comptes": [],
        "plafonnee": false,
        "criteresAuPlusBas": []
      },
      "retenue": null,
      "mode": null,
      "implicite": false,
      "motif": null,
      "proposeeAuGeste": null,
      "provenance": null,
      "par": null,
      "le": null,
      "nouvelleProposition": null
    },
    "adequation": {
      "proposition": {
        "note": null,
        "moyenne": null,
        "comptes": [],
        "plafonnee": false,
        "criteresAuPlusBas": []
      },
      "retenue": null,
      "mode": null,
      "implicite": false,
      "motif": null,
      "proposeeAuGeste": null,
      "provenance": null,
      "par": null,
      "le": null,
      "nouvelleProposition": null
    },
    "time": {
      "propose": null,
      "decide": null,
      "justification": null,
      "ecart": false
    },
    "marques": {
      "placeeALaMain": false,
      "forcee": false,
      "sansMotif": false
    },
    "prioriteRefonte": null,
    "finDeSupport": null,
    "revue": {
      "statut": "a_noter",
      "aRevoir": false,
      "revueLe": null,
      "revueImplicite": false,
      "prochaineRevue": null,
      "motifs": []
    },
    "seuils": {
      "prioriteRefonte": {
        "adequationMax": 3,
        "utilisateursHaute": 1000,
        "utilisateursMoyenne": 300
      },
      "delaiRevueMois": 12,
      "horizonFinSupportMois": 6,
      "synchronisationAuto": true
    }
  },
  "apercu": {
    "sante": {
      "proposition": {
        "note": null,
        "moyenne": null,
        "comptes": [],
        "plafonnee": false,
        "criteresAuPlusBas": []
      },
      "options": [
        {
          "valeur": "1",
          "note": 1,
          "mode": "manuelle"
        },
        {
          "valeur": "2",
          "note": 2,
          "mode": "manuelle"
        },
        {
          "valeur": "3",
          "note": 3,
          "mode": "manuelle"
        },
        {
          "valeur": "4",
          "note": 4,
          "mode": "manuelle"
        },
        {
          "valeur": "5",
          "note": 5,
          "mode": "manuelle"
        }
      ],
      "choix": null,
      "motifDemande": false
    },
    "adequation": {
      "proposition": {
        "note": null,
        "moyenne": null,
        "comptes": [],
        "plafonnee": false,
        "criteresAuPlusBas": []
      },
      "options": [
        {
          "valeur": "1",
          "note": 1,
          "mode": "manuelle"
        },
        {
          "valeur": "2",
          "note": 2,
          "mode": "manuelle"
        },
        {
          "valeur": "3",
          "note": 3,
          "mode": "manuelle"
        },
        {
          "valeur": "4",
          "note": 4,
          "mode": "manuelle"
        },
        {
          "valeur": "5",
          "note": 5,
          "mode": "manuelle"
        }
      ],
      "choix": null,
      "motifDemande": false
    },
    "architecture": {
      "note": null,
      "niveau": null
    },
    "finDeSupport": null,
    "time": {
      "propose": null,
      "decide": null,
      "ecart": false
    },
    "prioriteRefonte": null
  },
  "choix": {
    "sante": null,
    "adequation": null
  },
  "technologies": [],
  "ajoutables": [],
  "signaux": [],
  "architecture": {
    "application": "APP-001",
    "note": null,
    "niveau": null,
    "architecte": null,
    "familles": null,
    "regles": null,
    "cibles": [
      "donnees",
      "integration",
      "build",
      "saas",
      "code",
      "securite",
      "REG-INT-01"
    ],
    "comptesParFamille": [],
    "evaluation": null
  },
  "propositions": {
    "demandeeLe": "2026-11-29",
    "sources": [
      {
        "nom": "fiche",
        "nature": "fiche",
        "objet": "APP-001",
        "titre": "Gestion des contrats",
        "date": null
      },
      {
        "nom": "initiative_INI_004",
        "nature": "initiative",
        "objet": "INI-004",
        "titre": "Refonte du portail",
        "date": null
      }
    ],
    "liste": [
      {
        "critere": "dette",
        "valeur": "forte",
        "motif": "Module de tarification sans tests.",
        "citations": [
          {
            "source": {
              "nom": "initiative_INI_004",
              "nature": "initiative",
              "objet": "INI-004",
              "titre": "Refonte du portail",
              "date": null
            },
            "repere": null,
            "locuteur": null,
            "extrait": "aucun test automatisé"
          }
        ],
        "etat": "propose",
        "effet": {
          "axe": "sante",
          "note": 1,
          "plafonnee": false
        }
      },
      {
        "critere": "stabilite",
        "valeur": "mauvaise",
        "motif": "Deux incidents majeurs ce trimestre.",
        "citations": [
          {
            "source": {
              "nom": "initiative_INI_004",
              "nature": "initiative",
              "objet": "INI-004",
              "titre": "Refonte du portail",
              "date": null
            },
            "repere": null,
            "locuteur": null,
            "extrait": "deux incidents majeurs"
          }
        ],
        "etat": "propose",
        "effet": {
          "axe": "sante",
          "note": 1,
          "plafonnee": false
        }
      },
      {
        "critere": "contournements",
        "valeur": "quelques_uns",
        "motif": "Les avoirs se traitent par courriel.",
        "citations": [
          {
            "source": {
              "nom": "initiative_INI_004",
              "nature": "initiative",
              "objet": "INI-004",
              "titre": "Refonte du portail",
              "date": null
            },
            "repere": null,
            "locuteur": null,
            "extrait": "par courriel"
          }
        ],
        "etat": "propose",
        "effet": {
          "axe": "adequation",
          "note": 3,
          "plafonnee": false
        }
      }
    ],
    "enAttente": 3
  },
  "gestes": {
    "noter": {
      "permis": false,
      "raison": "role"
    },
    "revue": {
      "permis": false,
      "raison": "role"
    },
    "architecture": {
      "permis": false,
      "raison": "role"
    },
    "technologies": {
      "permis": false,
      "raison": "role"
    },
    "assistant": {
      "permis": false,
      "raison": "role"
    },
    "propositions": {
      "permis": false,
      "raison": "role"
    }
  }
}

export const apercu: ApercuNotation = {
  "sante": {
    "proposition": {
      "note": null,
      "moyenne": null,
      "comptes": [],
      "plafonnee": false,
      "criteresAuPlusBas": []
    },
    "options": [
      {
        "valeur": "1",
        "note": 1,
        "mode": "manuelle"
      },
      {
        "valeur": "2",
        "note": 2,
        "mode": "manuelle"
      },
      {
        "valeur": "3",
        "note": 3,
        "mode": "manuelle"
      },
      {
        "valeur": "4",
        "note": 4,
        "mode": "manuelle"
      },
      {
        "valeur": "5",
        "note": 5,
        "mode": "manuelle"
      }
    ],
    "choix": null,
    "motifDemande": false
  },
  "adequation": {
    "proposition": {
      "note": null,
      "moyenne": null,
      "comptes": [],
      "plafonnee": false,
      "criteresAuPlusBas": []
    },
    "options": [
      {
        "valeur": "1",
        "note": 1,
        "mode": "manuelle"
      },
      {
        "valeur": "2",
        "note": 2,
        "mode": "manuelle"
      },
      {
        "valeur": "3",
        "note": 3,
        "mode": "manuelle"
      },
      {
        "valeur": "4",
        "note": 4,
        "mode": "manuelle"
      },
      {
        "valeur": "5",
        "note": 5,
        "mode": "manuelle"
      }
    ],
    "choix": null,
    "motifDemande": false
  },
  "architecture": {
    "note": null,
    "niveau": null
  },
  "finDeSupport": null,
  "time": {
    "propose": null,
    "decide": null,
    "ecart": false
  },
  "prioriteRefonte": null
}

export const parc: NotationParcApi = {
  "compteurs": {
    "applications": 2,
    "placees": 0,
    "sansNote": 2,
    "aRevoir": 0,
    "propositions": 3
  },
  "tri": null,
  "lignes": [
    {
      "application": "APP-001",
      "titre": "Gestion des contrats",
      "criticite": "haute",
      "utilisateurs": null,
      "sante": {
        "retenue": null,
        "mode": null,
        "motif": null,
        "proposee": null,
        "options": [
          {
            "valeur": "1",
            "note": 1,
            "mode": "manuelle"
          },
          {
            "valeur": "2",
            "note": 2,
            "mode": "manuelle"
          },
          {
            "valeur": "3",
            "note": 3,
            "mode": "manuelle"
          },
          {
            "valeur": "4",
            "note": 4,
            "mode": "manuelle"
          },
          {
            "valeur": "5",
            "note": 5,
            "mode": "manuelle"
          }
        ],
        "assistant": {
          "note": 1,
          "propositions": 2
        }
      },
      "adequation": {
        "retenue": null,
        "mode": null,
        "motif": null,
        "proposee": null,
        "options": [
          {
            "valeur": "1",
            "note": 1,
            "mode": "manuelle"
          },
          {
            "valeur": "2",
            "note": 2,
            "mode": "manuelle"
          },
          {
            "valeur": "3",
            "note": 3,
            "mode": "manuelle"
          },
          {
            "valeur": "4",
            "note": 4,
            "mode": "manuelle"
          },
          {
            "valeur": "5",
            "note": 5,
            "mode": "manuelle"
          }
        ],
        "assistant": {
          "note": 3,
          "propositions": 1
        }
      },
      "time": {
        "propose": null,
        "decide": null,
        "ecart": false
      },
      "marques": {
        "placeeALaMain": false,
        "forcee": false,
        "sansMotif": false
      },
      "prioriteRefonte": null,
      "revue": {
        "statut": "a_noter",
        "motifs": []
      },
      "modifiable": true
    },
    {
      "application": "APP-002",
      "titre": "CRM",
      "criticite": "haute",
      "utilisateurs": null,
      "sante": {
        "retenue": null,
        "mode": null,
        "motif": null,
        "proposee": null,
        "options": [
          {
            "valeur": "1",
            "note": 1,
            "mode": "manuelle"
          },
          {
            "valeur": "2",
            "note": 2,
            "mode": "manuelle"
          },
          {
            "valeur": "3",
            "note": 3,
            "mode": "manuelle"
          },
          {
            "valeur": "4",
            "note": 4,
            "mode": "manuelle"
          },
          {
            "valeur": "5",
            "note": 5,
            "mode": "manuelle"
          }
        ],
        "assistant": null
      },
      "adequation": {
        "retenue": null,
        "mode": null,
        "motif": null,
        "proposee": null,
        "options": [
          {
            "valeur": "1",
            "note": 1,
            "mode": "manuelle"
          },
          {
            "valeur": "2",
            "note": 2,
            "mode": "manuelle"
          },
          {
            "valeur": "3",
            "note": 3,
            "mode": "manuelle"
          },
          {
            "valeur": "4",
            "note": 4,
            "mode": "manuelle"
          },
          {
            "valeur": "5",
            "note": 5,
            "mode": "manuelle"
          }
        ],
        "assistant": null
      },
      "time": {
        "propose": null,
        "decide": null,
        "ecart": false
      },
      "marques": {
        "placeeALaMain": false,
        "forcee": false,
        "sansMotif": false
      },
      "prioriteRefonte": null,
      "revue": {
        "statut": "a_noter",
        "motifs": []
      },
      "modifiable": true
    }
  ],
  "gestes": {
    "exporter": {
      "permis": true,
      "raison": null
    },
    "importer": {
      "permis": true,
      "raison": null
    },
    "assistant": {
      "permis": true,
      "raison": null
    },
    "propositions": {
      "permis": true,
      "raison": null
    }
  }
}

export const parcLecteur: NotationParcApi = {
  "compteurs": {
    "applications": 2,
    "placees": 0,
    "sansNote": 2,
    "aRevoir": 0,
    "propositions": 3
  },
  "tri": null,
  "lignes": [
    {
      "application": "APP-001",
      "titre": "Gestion des contrats",
      "criticite": "haute",
      "utilisateurs": null,
      "sante": {
        "retenue": null,
        "mode": null,
        "motif": null,
        "proposee": null,
        "options": [],
        "assistant": {
          "note": 1,
          "propositions": 2
        }
      },
      "adequation": {
        "retenue": null,
        "mode": null,
        "motif": null,
        "proposee": null,
        "options": [],
        "assistant": {
          "note": 3,
          "propositions": 1
        }
      },
      "time": {
        "propose": null,
        "decide": null,
        "ecart": false
      },
      "marques": {
        "placeeALaMain": false,
        "forcee": false,
        "sansMotif": false
      },
      "prioriteRefonte": null,
      "revue": {
        "statut": "a_noter",
        "motifs": []
      },
      "modifiable": false
    },
    {
      "application": "APP-002",
      "titre": "CRM",
      "criticite": "haute",
      "utilisateurs": null,
      "sante": {
        "retenue": null,
        "mode": null,
        "motif": null,
        "proposee": null,
        "options": [],
        "assistant": null
      },
      "adequation": {
        "retenue": null,
        "mode": null,
        "motif": null,
        "proposee": null,
        "options": [],
        "assistant": null
      },
      "time": {
        "propose": null,
        "decide": null,
        "ecart": false
      },
      "marques": {
        "placeeALaMain": false,
        "forcee": false,
        "sansMotif": false
      },
      "prioriteRefonte": null,
      "revue": {
        "statut": "a_noter",
        "motifs": []
      },
      "modifiable": false
    }
  ],
  "gestes": {
    "exporter": {
      "permis": true,
      "raison": null
    },
    "importer": {
      "permis": false,
      "raison": "role"
    },
    "assistant": {
      "permis": false,
      "raison": "role"
    },
    "propositions": {
      "permis": false,
      "raison": "role"
    }
  }
}

export const synthese: SyntheseNotationApi = {
  "notation": {
    "application": "APP-001",
    "criteres": {
      "dette": null,
      "stabilite": null,
      "completude": null,
      "satisfaction": null,
      "contournements": null
    },
    "nombreUtilisateurs": null,
    "sante": {
      "proposition": {
        "note": null,
        "moyenne": null,
        "comptes": [],
        "plafonnee": false,
        "criteresAuPlusBas": []
      },
      "retenue": null,
      "mode": null,
      "implicite": false,
      "motif": null,
      "proposeeAuGeste": null,
      "provenance": null,
      "par": null,
      "le": null,
      "nouvelleProposition": null
    },
    "adequation": {
      "proposition": {
        "note": null,
        "moyenne": null,
        "comptes": [],
        "plafonnee": false,
        "criteresAuPlusBas": []
      },
      "retenue": null,
      "mode": null,
      "implicite": false,
      "motif": null,
      "proposeeAuGeste": null,
      "provenance": null,
      "par": null,
      "le": null,
      "nouvelleProposition": null
    },
    "time": {
      "propose": null,
      "decide": null,
      "justification": null,
      "ecart": false
    },
    "marques": {
      "placeeALaMain": false,
      "forcee": false,
      "sansMotif": false
    },
    "prioriteRefonte": null,
    "finDeSupport": null,
    "revue": {
      "statut": "a_noter",
      "aRevoir": false,
      "revueLe": null,
      "revueImplicite": false,
      "prochaineRevue": null,
      "motifs": []
    },
    "seuils": {
      "prioriteRefonte": {
        "adequationMax": 3,
        "utilisateursHaute": 1000,
        "utilisateursMoyenne": 300
      },
      "delaiRevueMois": 12,
      "horizonFinSupportMois": 6,
      "synchronisationAuto": true
    }
  },
  "decisionTime": null,
  "signaux": [],
  "assistant": [
    {
      "critere": "dette",
      "valeur": "forte",
      "motif": "Module de tarification sans tests.",
      "citations": [
        {
          "source": {
            "nom": "initiative_INI_004",
            "nature": "initiative",
            "objet": "INI-004",
            "titre": "Refonte du portail",
            "date": null
          },
          "repere": null,
          "locuteur": null,
          "extrait": "aucun test automatisé"
        }
      ],
      "etat": "propose",
      "effet": {
        "axe": "sante",
        "note": 1,
        "plafonnee": false
      }
    },
    {
      "critere": "stabilite",
      "valeur": "mauvaise",
      "motif": "Deux incidents majeurs ce trimestre.",
      "citations": [
        {
          "source": {
            "nom": "initiative_INI_004",
            "nature": "initiative",
            "objet": "INI-004",
            "titre": "Refonte du portail",
            "date": null
          },
          "repere": null,
          "locuteur": null,
          "extrait": "deux incidents majeurs"
        }
      ],
      "etat": "propose",
      "effet": {
        "axe": "sante",
        "note": 1,
        "plafonnee": false
      }
    },
    {
      "critere": "contournements",
      "valeur": "quelques_uns",
      "motif": "Les avoirs se traitent par courriel.",
      "citations": [
        {
          "source": {
            "nom": "initiative_INI_004",
            "nature": "initiative",
            "objet": "INI-004",
            "titre": "Refonte du portail",
            "date": null
          },
          "repere": null,
          "locuteur": null,
          "extrait": "par courriel"
        }
      ],
      "etat": "propose",
      "effet": {
        "axe": "adequation",
        "note": 3,
        "plafonnee": false
      }
    }
  ],
  "noter": {
    "permis": true,
    "raison": null
  }
}
