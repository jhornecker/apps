// Généré par packages/application/tests/valeur-fixtures.test.ts (sorties des requêtes sur le portefeuille fictif) : ne pas modifier à la main.
import type { ObjetApi } from '~/utils/fiches/types'
import type { ApercuValeurApi, ValeurDeclareeApi } from '~/utils/valeur'

export const initiative: ObjetApi = {
  "id": "INI-001",
  "type": "initiative",
  "titre": "Portail self-service distributeurs",
  "statut": "en_instruction",
  "portefeuille": "dig",
  "wsjf": {
    "valeurMetier": 4,
    "urgence": 3,
    "reductionRisque": 2,
    "taille": 3,
    "effetLevier": 5
  },
  "valeur": {
    "cout": null,
    "nature": [
      "cout_evite",
      "qualitatif"
    ],
    "valeurAttendue": "Image : un seul accès pour les clients, fin des trois portails. Environ 400 k€ par an de support évité à partir de 2028.",
    "horizonMois": null
  }
}

export const apercu: ApercuValeurApi = {
  "niveau": {
    "valeur": 3.5,
    "notes": {
      "valeurMetier": 4,
      "urgence": 3,
      "reductionRisque": 2,
      "effetLevier": 5
    },
    "comptees": 4,
    "total": 4
  },
  "coutDuRetard": 9,
  "score": 3,
  "valeurDeclaree": "fourni",
  "modifiable": true,
  "remplirAssistant": {
    "permis": false,
    "raison": "assistant_inactif"
  }
}

export const apercuModifie: ApercuValeurApi = {
  "niveau": {
    "valeur": 4.7,
    "notes": {
      "valeurMetier": 4,
      "urgence": 5,
      "reductionRisque": null,
      "effetLevier": 5
    },
    "comptees": 3,
    "total": 4
  },
  "coutDuRetard": null,
  "score": null,
  "valeurDeclaree": "partiel",
  "modifiable": true,
  "remplirAssistant": {
    "permis": false,
    "raison": "assistant_inactif"
  }
}

export const apercuLecteur: ApercuValeurApi = {
  "niveau": {
    "valeur": 3.5,
    "notes": {
      "valeurMetier": 4,
      "urgence": 3,
      "reductionRisque": 2,
      "effetLevier": 5
    },
    "comptees": 4,
    "total": 4
  },
  "coutDuRetard": 9,
  "score": 3,
  "valeurDeclaree": "fourni",
  "modifiable": false,
  "remplirAssistant": {
    "permis": false,
    "raison": "assistant_inactif"
  }
}

export const valeurDeclaree: ValeurDeclareeApi = {
  "valeur": 3.5,
  "comptees": 4,
  "total": 4,
  "decrite": true
}

export const valeurDeclareeVide: ValeurDeclareeApi = {
  "valeur": null,
  "comptees": 0,
  "total": 4,
  "decrite": false
}

export const revueB = {
  "id": "INI-001-E1",
  "type": "b",
  "libelle": "Porte B · Lancement",
  "etat": "a_planifier",
  "perimetre": {
    "portee": "initiative",
    "lots": []
  },
  "motif": null,
  "precision": null,
  "nature": "initiale",
  "instance": "comite_investissement",
  "seance": null,
  "regularisation": false,
  "seancesPossibles": [],
  "attendus": [
    {
      "code": "qualification",
      "statut": "partiel",
      "auto": true,
      "force": false,
      "note": null,
      "indication": null,
      "forcer": null
    },
    {
      "code": "valeur",
      "statut": "fourni",
      "auto": true,
      "force": false,
      "note": null,
      "indication": null,
      "forcer": null
    },
    {
      "code": "objectifs",
      "statut": "non_demarre",
      "auto": true,
      "force": false,
      "note": null,
      "indication": null,
      "forcer": null
    },
    {
      "code": "complexite",
      "statut": "non_demarre",
      "auto": true,
      "force": false,
      "note": null,
      "indication": null,
      "forcer": null
    },
    {
      "code": "macro_chiffrage",
      "statut": "fourni",
      "auto": true,
      "force": false,
      "note": null,
      "indication": {
        "code": "maturite",
        "maturite": "macro"
      },
      "forcer": null
    },
    {
      "code": "lots",
      "statut": "non_demarre",
      "auto": true,
      "force": false,
      "note": null,
      "indication": null,
      "forcer": null
    },
    {
      "code": "charge_transverse",
      "statut": "fourni",
      "auto": true,
      "force": false,
      "note": null,
      "indication": null,
      "forcer": null
    },
    {
      "code": "hld",
      "statut": "non_demarre",
      "auto": true,
      "force": false,
      "note": null,
      "indication": {
        "code": "avis",
        "avis": null,
        "seance": null
      },
      "forcer": null
    },
    {
      "code": "analyse_secu",
      "statut": "non_demarre",
      "auto": true,
      "force": false,
      "note": null,
      "indication": {
        "code": "avis",
        "avis": null,
        "seance": null
      },
      "forcer": null
    },
    {
      "code": "conformite",
      "statut": "non_demarre",
      "auto": true,
      "force": false,
      "note": null,
      "indication": null,
      "forcer": null
    },
    {
      "code": "avis_da",
      "statut": "non_demarre",
      "auto": true,
      "force": false,
      "note": null,
      "indication": null,
      "forcer": null
    },
    {
      "code": "cadrage",
      "statut": "non_demarre",
      "auto": true,
      "force": false,
      "note": null,
      "indication": null,
      "forcer": null
    }
  ],
  "score": {
    "fournis": 3,
    "total": 12,
    "pourcent": 25
  },
  "budgetPropose": null,
  "demandeProposee": {
    "total": {
      "montant": 3100000,
      "dureeTrimestres": 4
    },
    "ecart": {
      "montant": 3100000,
      "dureeTrimestres": 0
    },
    "mention": null
  },
  "voletBudget": {
    "avant": {
      "montant": 0,
      "dureeTrimestres": 4
    },
    "demande": {
      "ecart": {
        "montant": null,
        "dureeTrimestres": null
      },
      "nature": "initiale"
    },
    "inchange": true,
    "decision": "en_attente",
    "accorde": null,
    "apres": {
      "montant": 0,
      "dureeTrimestres": 4
    }
  },
  "horsDemande": [],
  "instantane": null,
  "reouvertures": [],
  "issue": null,
  "trancheeLe": null,
  "decision": null,
  "avisPrealable": {
    "seance": null,
    "etat": "a_demander",
    "position": null,
    "decision": null,
    "seancesPossibles": []
  },
  "alertes": [
    "revue_b_avant_a"
  ],
  "gestes": {
    "modifier": {
      "permis": true,
      "raison": null
    },
    "changerSeance": {
      "permis": true,
      "raison": null
    },
    "retirer": {
      "permis": true,
      "raison": null
    },
    "demanderAvis": {
      "permis": true,
      "raison": null
    },
    "preparerDossier": {
      "permis": true,
      "raison": null
    },
    "proposerDecision": {
      "permis": true,
      "raison": null
    },
    "rouvrir": {
      "permis": false,
      "raison": "revue_non_tranchee",
      "decision": null
    },
    "telechargerDossier": {
      "permis": false,
      "raison": "aucun_dossier",
      "decision": null
    },
    "issuesProposables": [
      {
        "issue": "go",
        "geste": {
          "permis": false,
          "raison": "chiffre_manquant"
        }
      },
      {
        "issue": "go_reserves",
        "geste": {
          "permis": false,
          "raison": "chiffre_manquant"
        }
      },
      {
        "issue": "go_partiel",
        "geste": {
          "permis": false,
          "raison": "chiffre_manquant"
        }
      },
      {
        "issue": "ajourne",
        "geste": {
          "permis": true,
          "raison": null
        }
      },
      {
        "issue": "no_go",
        "geste": {
          "permis": true,
          "raison": null
        }
      }
    ]
  }
}

export const revueBSansValeur = {
  "id": "INI-024-E1",
  "type": "b",
  "libelle": "Porte B · Lancement",
  "etat": "a_planifier",
  "perimetre": {
    "portee": "initiative",
    "lots": []
  },
  "motif": null,
  "precision": null,
  "nature": "initiale",
  "instance": "comite_investissement",
  "seance": null,
  "regularisation": false,
  "seancesPossibles": [],
  "attendus": [
    {
      "code": "qualification",
      "statut": "partiel",
      "auto": true,
      "force": false,
      "note": null,
      "indication": null,
      "forcer": null
    },
    {
      "code": "valeur",
      "statut": "partiel",
      "auto": true,
      "force": false,
      "note": null,
      "indication": null,
      "forcer": null
    },
    {
      "code": "objectifs",
      "statut": "non_demarre",
      "auto": true,
      "force": false,
      "note": null,
      "indication": null,
      "forcer": null
    },
    {
      "code": "complexite",
      "statut": "non_demarre",
      "auto": true,
      "force": false,
      "note": null,
      "indication": null,
      "forcer": null
    },
    {
      "code": "macro_chiffrage",
      "statut": "fourni",
      "auto": true,
      "force": false,
      "note": null,
      "indication": {
        "code": "maturite",
        "maturite": "macro"
      },
      "forcer": null
    },
    {
      "code": "lots",
      "statut": "non_demarre",
      "auto": true,
      "force": false,
      "note": null,
      "indication": null,
      "forcer": null
    },
    {
      "code": "charge_transverse",
      "statut": "fourni",
      "auto": true,
      "force": false,
      "note": null,
      "indication": null,
      "forcer": null
    },
    {
      "code": "hld",
      "statut": "non_demarre",
      "auto": true,
      "force": false,
      "note": null,
      "indication": {
        "code": "avis",
        "avis": null,
        "seance": null
      },
      "forcer": null
    },
    {
      "code": "analyse_secu",
      "statut": "non_demarre",
      "auto": true,
      "force": false,
      "note": null,
      "indication": {
        "code": "avis",
        "avis": null,
        "seance": null
      },
      "forcer": null
    },
    {
      "code": "conformite",
      "statut": "non_demarre",
      "auto": true,
      "force": false,
      "note": null,
      "indication": null,
      "forcer": null
    },
    {
      "code": "avis_da",
      "statut": "non_demarre",
      "auto": true,
      "force": false,
      "note": null,
      "indication": null,
      "forcer": null
    },
    {
      "code": "cadrage",
      "statut": "non_demarre",
      "auto": true,
      "force": false,
      "note": null,
      "indication": null,
      "forcer": null
    }
  ],
  "score": {
    "fournis": 2,
    "total": 12,
    "pourcent": 17
  },
  "budgetPropose": null,
  "demandeProposee": {
    "total": {
      "montant": 210000,
      "dureeTrimestres": 2
    },
    "ecart": {
      "montant": 210000,
      "dureeTrimestres": 0
    },
    "mention": null
  },
  "voletBudget": {
    "avant": {
      "montant": 0,
      "dureeTrimestres": 2
    },
    "demande": {
      "ecart": {
        "montant": null,
        "dureeTrimestres": null
      },
      "nature": "initiale"
    },
    "inchange": true,
    "decision": "en_attente",
    "accorde": null,
    "apres": {
      "montant": 0,
      "dureeTrimestres": 2
    }
  },
  "horsDemande": [],
  "instantane": null,
  "reouvertures": [],
  "issue": null,
  "trancheeLe": null,
  "decision": null,
  "avisPrealable": {
    "seance": null,
    "etat": "a_demander",
    "position": null,
    "decision": null,
    "seancesPossibles": []
  },
  "alertes": [
    "revue_b_avant_a"
  ],
  "gestes": {
    "modifier": {
      "permis": true,
      "raison": null
    },
    "changerSeance": {
      "permis": true,
      "raison": null
    },
    "retirer": {
      "permis": true,
      "raison": null
    },
    "demanderAvis": {
      "permis": true,
      "raison": null
    },
    "preparerDossier": {
      "permis": true,
      "raison": null
    },
    "proposerDecision": {
      "permis": true,
      "raison": null
    },
    "rouvrir": {
      "permis": false,
      "raison": "revue_non_tranchee",
      "decision": null
    },
    "telechargerDossier": {
      "permis": false,
      "raison": "aucun_dossier",
      "decision": null
    },
    "issuesProposables": [
      {
        "issue": "go",
        "geste": {
          "permis": false,
          "raison": "valeur_non_declaree"
        },
        "manque": [
          "valeurMetier",
          "urgence",
          "reductionRisque",
          "effetLevier"
        ]
      },
      {
        "issue": "go_reserves",
        "geste": {
          "permis": false,
          "raison": "valeur_non_declaree"
        },
        "manque": [
          "valeurMetier",
          "urgence",
          "reductionRisque",
          "effetLevier"
        ]
      },
      {
        "issue": "go_partiel",
        "geste": {
          "permis": false,
          "raison": "valeur_non_declaree"
        },
        "manque": [
          "valeurMetier",
          "urgence",
          "reductionRisque",
          "effetLevier"
        ]
      },
      {
        "issue": "ajourne",
        "geste": {
          "permis": true,
          "raison": null
        }
      },
      {
        "issue": "no_go",
        "geste": {
          "permis": true,
          "raison": null
        }
      }
    ]
  }
}
