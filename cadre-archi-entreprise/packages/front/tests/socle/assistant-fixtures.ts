// Généré par packages/application/tests/assistant-fixtures.test.ts (sorties des requêtes après une demande à l'assistant factice) : ne pas modifier à la main.
import type { LectureEvaluationApi } from '~/utils/evaluation'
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

export const evaluation: LectureEvaluationApi = {
  "evaluation": {
    "id": "EVA-001",
    "type": "evaluation",
    "statut": "brouillon",
    "graphe": {
      "elements": [
        {
          "cle": "front",
          "type": "conteneur",
          "nom": "Front",
          "application": null,
          "description": null,
          "preuve": null,
          "confiance": null
        },
        {
          "cle": "crm",
          "type": "systeme_externe",
          "nom": "CRM",
          "application": null,
          "description": null,
          "preuve": null,
          "confiance": null
        }
      ],
      "echanges": [
        {
          "cle": "e1",
          "de": "front",
          "vers": "crm",
          "mode": "batch",
          "libelle": "Export nocturne",
          "preuve": null,
          "confiance": null
        }
      ],
      "contradictions": []
    },
    "grapheValideLe": "2026-11-29",
    "grapheValidePar": "a.durand",
    "verdicts": [],
    "valideeLe": null,
    "valideePar": null,
    "propositionsVerdicts": {
      "demandeeLe": "2026-11-29",
      "demandeePar": "a.durand",
      "modele": "modele-test",
      "versionPrompt": "1",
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
      "propositions": [
        {
          "regle": "REG-INT-02",
          "statut": "ecart",
          "gravite": "moyenne",
          "question": null,
          "explication": "Export nocturne par fichier plat.",
          "preuve": {
            "source": "initiative_INI_004",
            "repere": null,
            "extrait": "export nocturne"
          },
          "appui": "e1",
          "etat": "propose"
        },
        {
          "regle": "REG-INT-01",
          "statut": "a_confirmer",
          "gravite": null,
          "question": "Le contrat d'API est-il écrit ?",
          "explication": null,
          "preuve": null,
          "appui": null,
          "etat": "propose"
        }
      ]
    },
    "titre": "Gestion des contrats · 2026-11-29",
    "tags": [],
    "creeLe": "2026-11-29",
    "creePar": "a.durand",
    "modifieLe": "2026-11-29",
    "modifiePar": "a.durand",
    "liens": [
      {
        "type": "porte_sur",
        "cible": "APP-001"
      }
    ],
    "commentaires": [],
    "piecesJointes": [],
    "corps": ""
  },
  "noms": {},
  "application": {
    "id": "APP-001",
    "titre": "Gestion des contrats"
  },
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
  "applicationsDuGraphe": [],
  "sources": {
    "citees": [],
    "nombre": 1
  },
  "etape": "verdicts",
  "schemas": {
    "c1": {
      "largeur": 640,
      "hauteur": 172,
      "noeuds": [
        {
          "cle": "systeme",
          "nom": "Gestion des contrats",
          "type": "systeme",
          "description": "",
          "interne": true,
          "x": 40,
          "y": 40,
          "l": 220,
          "h": 92
        },
        {
          "cle": "crm",
          "nom": "CRM",
          "type": "externe",
          "description": "",
          "interne": false,
          "x": 380,
          "y": 40,
          "l": 220,
          "h": 92
        }
      ],
      "perimetre": null,
      "liens": [
        {
          "de": "systeme",
          "vers": "crm",
          "libelle": "Export nocturne",
          "technologie": "",
          "x1": 260,
          "y1": 86,
          "x2": 380,
          "y2": 86,
          "via": null,
          "lx": 320,
          "ly": 86
        }
      ]
    },
    "c2": {
      "largeur": 696,
      "hauteur": 258,
      "noeuds": [
        {
          "cle": "front",
          "nom": "Front",
          "type": "composant",
          "description": "",
          "interne": true,
          "x": 68,
          "y": 98,
          "l": 220,
          "h": 92
        },
        {
          "cle": "crm",
          "nom": "CRM",
          "type": "externe",
          "description": "",
          "interne": false,
          "x": 436,
          "y": 83,
          "l": 220,
          "h": 92
        }
      ],
      "perimetre": {
        "x": 40,
        "y": 40,
        "l": 276,
        "h": 178
      },
      "liens": [
        {
          "de": "front",
          "vers": "crm",
          "libelle": "Export nocturne",
          "technologie": "",
          "x1": 288,
          "y1": 140,
          "x2": 436,
          "y2": 133,
          "via": null,
          "lx": 362,
          "ly": 137
        }
      ]
    }
  },
  "traits": {
    "c1": [
      {
        "mode": "batch",
        "enQuestion": false
      }
    ],
    "c2": [
      {
        "mode": "batch",
        "enQuestion": false
      }
    ]
  },
  "familles": [
    {
      "famille": "integration",
      "regles": [
        {
          "id": "REG-INT-01",
          "titre": "Échanges par API",
          "niveau": "principe",
          "verification": "entretien",
          "critere": "Clause de réversibilité",
          "verdict": null,
          "effectif": null,
          "ncACreer": false,
          "proposition": {
            "regle": "REG-INT-01",
            "statut": "a_confirmer",
            "gravite": null,
            "question": "Le contrat d'API est-il écrit ?",
            "explication": null,
            "preuve": null,
            "appui": null,
            "etat": "propose"
          },
          "affiche": "a_confirmer",
          "preuveSource": null
        },
        {
          "id": "REG-INT-02",
          "titre": "Pas de fichier plat",
          "niveau": "standard_technique",
          "verification": "entretien",
          "critere": "Clause de réversibilité",
          "verdict": null,
          "effectif": null,
          "ncACreer": false,
          "proposition": {
            "regle": "REG-INT-02",
            "statut": "ecart",
            "gravite": "moyenne",
            "question": null,
            "explication": "Export nocturne par fichier plat.",
            "preuve": {
              "source": "initiative_INI_004",
              "repere": null,
              "extrait": "export nocturne"
            },
            "appui": "e1",
            "etat": "propose"
          },
          "affiche": "ecart",
          "preuveSource": {
            "nom": "initiative_INI_004",
            "nature": "initiative",
            "objet": "INI-004",
            "titre": "Refonte du portail",
            "date": null
          }
        }
      ]
    }
  ],
  "compteurs": {
    "applicables": 2,
    "conformes": 0,
    "ecarts": 0,
    "aConfirmer": 0,
    "nonApplicables": 0,
    "nonEvaluees": 2
  },
  "compteursAffiches": {
    "applicables": 2,
    "conformes": 0,
    "ecarts": 1,
    "aConfirmer": 1,
    "nonApplicables": 0,
    "nonEvaluees": 0,
    "proposes": 2
  },
  "comptesParFamille": [],
  "contradictionsOuvertes": [],
  "echangesEnQuestion": [],
  "decision": null,
  "gestes": {
    "modifierGraphe": {
      "permis": false,
      "raison": "graphe_valide"
    },
    "validerGraphe": {
      "permis": false,
      "raison": "graphe_valide"
    },
    "verdicts": {
      "permis": true,
      "raison": null
    },
    "creerNc": {
      "permis": false,
      "raison": "aucune_nc"
    },
    "redigerAdr": {
      "permis": false,
      "raison": "aucun_point"
    },
    "validerEvaluation": {
      "permis": true,
      "raison": null
    },
    "exporterPptx": {
      "permis": true,
      "raison": null
    },
    "noterArchitecture": {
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
    },
    "creerNcPropose": {
      "permis": true,
      "raison": null
    },
    "propositionArchitecture": {
      "permis": true,
      "raison": null
    },
    "extraire": {
      "permis": false,
      "raison": "a_venir"
    }
  },
  "creations": {
    "nc": 0,
    "questions": 0,
    "points": 0,
    "prochaineSeance": null
  },
  "propositions": {
    "demandeeLe": "2026-11-29",
    "enAttente": 2
  },
  "propositionArchitecture": {
    "critere": "architecture",
    "valeur": 3,
    "motif": "L'export nocturne par fichier plat pèse.",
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
        "extrait": "export nocturne"
      }
    ],
    "etat": "propose",
    "effet": {
      "axe": "sante",
      "note": 3,
      "plafonnee": false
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
