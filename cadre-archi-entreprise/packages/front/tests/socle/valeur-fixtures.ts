// Généré par packages/application/tests/valeur-fixtures.test.ts (sorties des requêtes sur le portefeuille fictif) : ne pas modifier à la main.
import type { ObjetApi } from '~/utils/fiches/types'
import type { PorteApi } from '~/utils/validation'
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

export const porteB: PorteApi = {
  "code": "b",
  "libelle": "Lancement",
  "etat": "a_preparer",
  "issue": null,
  "issuesPermises": [
    "go",
    "go_reserves",
    "ajourne",
    "no_go"
  ],
  "proposer": {
    "permis": true,
    "raison": null
  },
  "issuesProposables": [
    {
      "issue": "go",
      "geste": {
        "permis": true,
        "raison": null
      }
    },
    {
      "issue": "go_reserves",
      "geste": {
        "permis": true,
        "raison": null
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
  ],
  "prevue": null,
  "franchieLe": null,
  "instance": "comite_investissement",
  "decision": null,
  "decisionOuverte": null,
  "attendus": [
    {
      "code": "cadrage",
      "statut": "non_demarre",
      "calcule": false,
      "note": null
    },
    {
      "code": "chiffrage_ferme",
      "statut": "non_demarre",
      "calcule": false,
      "note": null
    },
    {
      "code": "valeur_declaree",
      "statut": "fourni",
      "calcule": true,
      "note": null
    },
    {
      "code": "hld",
      "statut": "non_demarre",
      "calcule": false,
      "note": null
    },
    {
      "code": "analyse_secu",
      "statut": "non_demarre",
      "calcule": false,
      "note": null
    },
    {
      "code": "lots",
      "statut": "non_demarre",
      "calcule": true,
      "note": null
    },
    {
      "code": "charge_transverse",
      "statut": "non_demarre",
      "calcule": false,
      "note": null
    }
  ],
  "score": {
    "fournis": 1,
    "total": 7,
    "pourcent": 14
  },
  "avis": {
    "requis": true,
    "decision": null,
    "avis": null,
    "demande": null,
    "prochaineSeance": null
  }
}

export const porteBSansValeur: PorteApi = {
  "code": "b",
  "libelle": "Lancement",
  "etat": "a_preparer",
  "issue": null,
  "issuesPermises": [
    "go",
    "go_reserves",
    "ajourne",
    "no_go"
  ],
  "proposer": {
    "permis": true,
    "raison": null
  },
  "issuesProposables": [
    {
      "issue": "go",
      "geste": {
        "permis": false,
        "raison": "valeur_non_declaree"
      }
    },
    {
      "issue": "go_reserves",
      "geste": {
        "permis": false,
        "raison": "valeur_non_declaree"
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
  ],
  "prevue": null,
  "franchieLe": null,
  "instance": "comite_investissement",
  "decision": null,
  "decisionOuverte": null,
  "attendus": [
    {
      "code": "cadrage",
      "statut": "non_demarre",
      "calcule": false,
      "note": null
    },
    {
      "code": "chiffrage_ferme",
      "statut": "non_demarre",
      "calcule": false,
      "note": null
    },
    {
      "code": "valeur_declaree",
      "statut": "non_demarre",
      "calcule": true,
      "note": null
    },
    {
      "code": "hld",
      "statut": "non_demarre",
      "calcule": false,
      "note": null
    },
    {
      "code": "analyse_secu",
      "statut": "non_demarre",
      "calcule": false,
      "note": null
    },
    {
      "code": "lots",
      "statut": "non_demarre",
      "calcule": true,
      "note": null
    },
    {
      "code": "charge_transverse",
      "statut": "non_demarre",
      "calcule": false,
      "note": null
    }
  ],
  "score": {
    "fournis": 0,
    "total": 7,
    "pourcent": 0
  },
  "avis": {
    "requis": true,
    "decision": null,
    "avis": null,
    "demande": null,
    "prochaineSeance": null
  }
}
