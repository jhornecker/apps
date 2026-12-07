// Généré par packages/application/tests/chat-collecte.test.ts (aperçu et compte rendu d'une collecte par le chat) : ne pas modifier à la main.
import type { PropositionVueApi } from '~/utils/chat'

export const apercu: PropositionVueApi = {
  "id": "PRO-1",
  "creeLe": "2026-11-29T10:00:00.000Z",
  "expireLe": "2026-11-29T10:30:00.000Z",
  "statut": "en_attente",
  "fondeeSurDonnees": false,
  "synthese": [
    {
      "cle": "portefeuilles:3",
      "type": "portefeuille",
      "titre": "Usagers",
      "champs": [
        {
          "nom": "code",
          "valeur": "usagers",
          "genre": "liste",
          "obligatoire": false
        },
        {
          "nom": "libelle",
          "valeur": "Usagers",
          "genre": "liste",
          "obligatoire": false
        },
        {
          "nom": "plafondP1",
          "valeur": "3",
          "genre": "liste",
          "obligatoire": false
        }
      ],
      "liens": [],
      "defauts": [
        {
          "nom": "issue",
          "valeur": "cree"
        },
        {
          "nom": "identifiant",
          "valeur": "usagers"
        }
      ],
      "avertissements": []
    },
    {
      "cle": "applications:3",
      "type": "application",
      "titre": "Portail",
      "champs": [
        {
          "nom": "titre",
          "valeur": "Portail",
          "genre": "liste",
          "obligatoire": false
        },
        {
          "nom": "nature",
          "valeur": "developpement",
          "genre": "liste",
          "obligatoire": false
        },
        {
          "nom": "hebergement",
          "valeur": "cloud",
          "genre": "liste",
          "obligatoire": false
        },
        {
          "nom": "criticite",
          "valeur": "haute",
          "genre": "liste",
          "obligatoire": false
        },
        {
          "nom": "utilisateurs",
          "valeur": "45000",
          "genre": "liste",
          "obligatoire": false
        }
      ],
      "liens": [],
      "defauts": [
        {
          "nom": "issue",
          "valeur": "cree"
        },
        {
          "nom": "identifiant",
          "valeur": ""
        }
      ],
      "avertissements": []
    },
    {
      "cle": "applications:4",
      "type": "application",
      "titre": "Socle RH",
      "champs": [
        {
          "nom": "id",
          "valeur": "APP-102",
          "genre": "liste",
          "obligatoire": false
        },
        {
          "nom": "titre",
          "valeur": "Socle RH",
          "genre": "liste",
          "obligatoire": false
        },
        {
          "nom": "nature",
          "valeur": "progiciel",
          "genre": "liste",
          "obligatoire": false
        },
        {
          "nom": "hebergement",
          "valeur": "on_premise",
          "genre": "liste",
          "obligatoire": false
        },
        {
          "nom": "criticite",
          "valeur": "haute",
          "genre": "liste",
          "obligatoire": false
        },
        {
          "nom": "santeTechnique",
          "valeur": "2",
          "genre": "liste",
          "obligatoire": false
        },
        {
          "nom": "dette",
          "valeur": "forte",
          "genre": "liste",
          "obligatoire": false
        },
        {
          "nom": "stabilite",
          "valeur": "moyenne",
          "genre": "liste",
          "obligatoire": false
        }
      ],
      "liens": [],
      "defauts": [
        {
          "nom": "issue",
          "valeur": "cree"
        },
        {
          "nom": "identifiant",
          "valeur": "APP-102"
        }
      ],
      "avertissements": []
    },
    {
      "cle": "initiatives:3",
      "type": "initiative",
      "titre": "Refonte du portail",
      "champs": [
        {
          "nom": "id",
          "valeur": "INI-101",
          "genre": "liste",
          "obligatoire": false
        },
        {
          "nom": "titre",
          "valeur": "Refonte du portail",
          "genre": "liste",
          "obligatoire": false
        },
        {
          "nom": "categorie",
          "valeur": "evolution",
          "genre": "liste",
          "obligatoire": false
        },
        {
          "nom": "portefeuille",
          "valeur": "usagers",
          "genre": "liste",
          "obligatoire": false
        },
        {
          "nom": "origine",
          "valeur": "metier",
          "genre": "liste",
          "obligatoire": false
        },
        {
          "nom": "dureeTrimestres",
          "valeur": "4",
          "genre": "liste",
          "obligatoire": false
        },
        {
          "nom": "coutBuild",
          "valeur": "850000",
          "genre": "liste",
          "obligatoire": false
        },
        {
          "nom": "runAnnuel",
          "valeur": "60000",
          "genre": "liste",
          "obligatoire": false
        },
        {
          "nom": "valeurMetier",
          "valeur": "5",
          "genre": "liste",
          "obligatoire": false
        },
        {
          "nom": "urgence",
          "valeur": "4",
          "genre": "liste",
          "obligatoire": false
        },
        {
          "nom": "reductionRisque",
          "valeur": "3",
          "genre": "liste",
          "obligatoire": false
        },
        {
          "nom": "effetLevier",
          "valeur": "4",
          "genre": "liste",
          "obligatoire": false
        },
        {
          "nom": "taille",
          "valeur": "4",
          "genre": "liste",
          "obligatoire": false
        },
        {
          "nom": "natureValeur",
          "valeur": "productivite;qualitatif",
          "genre": "liste",
          "obligatoire": false
        },
        {
          "nom": "valeurAttendue",
          "valeur": "Moins d’appels.",
          "genre": "liste",
          "obligatoire": false
        },
        {
          "nom": "applicationsTouchees",
          "valeur": "APP-101",
          "genre": "liste",
          "obligatoire": false
        },
        {
          "nom": "applicationsDecommissionnees",
          "valeur": "APP-102",
          "genre": "liste",
          "obligatoire": false
        }
      ],
      "liens": [],
      "defauts": [
        {
          "nom": "issue",
          "valeur": "erreur"
        },
        {
          "nom": "identifiant",
          "valeur": "INI-101"
        }
      ],
      "avertissements": [
        {
          "code": "collecte_code_inconnu",
          "detail": "taille"
        }
      ]
    },
    {
      "cle": "lots:3",
      "type": "lot",
      "titre": "Copie des flux",
      "champs": [
        {
          "nom": "initiative",
          "valeur": "INI-101",
          "genre": "liste",
          "obligatoire": false
        },
        {
          "nom": "titre",
          "valeur": "Copie des flux",
          "genre": "liste",
          "obligatoire": false
        },
        {
          "nom": "statut",
          "valeur": "a_planifier",
          "genre": "liste",
          "obligatoire": false
        },
        {
          "nom": "applications",
          "valeur": "APP-102",
          "genre": "liste",
          "obligatoire": false
        }
      ],
      "liens": [],
      "defauts": [
        {
          "nom": "issue",
          "valeur": "cree"
        },
        {
          "nom": "identifiant",
          "valeur": ""
        }
      ],
      "avertissements": []
    }
  ],
  "resultat": [],
  "erreur": null,
  "collecte": {
    "fichier": "F1",
    "comptes": {
      "cree": 4,
      "mis_a_jour": 0,
      "inchange": 0,
      "erreur": 1
    }
  },
  "modifiable": false,
  "jeton": "000000000000000000000000000000000000000000000001"
}

export const appliquee: PropositionVueApi = {
  "id": "PRO-1",
  "creeLe": "2026-11-29T10:00:00.000Z",
  "expireLe": "2026-11-29T10:30:00.000Z",
  "statut": "executee",
  "fondeeSurDonnees": false,
  "synthese": [
    {
      "cle": "portefeuilles:3",
      "type": "portefeuille",
      "titre": "Usagers",
      "champs": [
        {
          "nom": "code",
          "valeur": "usagers",
          "genre": "liste",
          "obligatoire": false
        },
        {
          "nom": "libelle",
          "valeur": "Usagers",
          "genre": "liste",
          "obligatoire": false
        },
        {
          "nom": "plafondP1",
          "valeur": "3",
          "genre": "liste",
          "obligatoire": false
        }
      ],
      "liens": [],
      "defauts": [
        {
          "nom": "issue",
          "valeur": "cree"
        },
        {
          "nom": "identifiant",
          "valeur": "usagers"
        }
      ],
      "avertissements": []
    },
    {
      "cle": "applications:3",
      "type": "application",
      "titre": "Portail",
      "champs": [
        {
          "nom": "titre",
          "valeur": "Portail",
          "genre": "liste",
          "obligatoire": false
        },
        {
          "nom": "nature",
          "valeur": "developpement",
          "genre": "liste",
          "obligatoire": false
        },
        {
          "nom": "hebergement",
          "valeur": "cloud",
          "genre": "liste",
          "obligatoire": false
        },
        {
          "nom": "criticite",
          "valeur": "haute",
          "genre": "liste",
          "obligatoire": false
        },
        {
          "nom": "utilisateurs",
          "valeur": "45000",
          "genre": "liste",
          "obligatoire": false
        }
      ],
      "liens": [],
      "defauts": [
        {
          "nom": "issue",
          "valeur": "cree"
        },
        {
          "nom": "identifiant",
          "valeur": "APP-001"
        }
      ],
      "avertissements": []
    },
    {
      "cle": "applications:4",
      "type": "application",
      "titre": "Socle RH",
      "champs": [
        {
          "nom": "id",
          "valeur": "APP-102",
          "genre": "liste",
          "obligatoire": false
        },
        {
          "nom": "titre",
          "valeur": "Socle RH",
          "genre": "liste",
          "obligatoire": false
        },
        {
          "nom": "nature",
          "valeur": "progiciel",
          "genre": "liste",
          "obligatoire": false
        },
        {
          "nom": "hebergement",
          "valeur": "on_premise",
          "genre": "liste",
          "obligatoire": false
        },
        {
          "nom": "criticite",
          "valeur": "haute",
          "genre": "liste",
          "obligatoire": false
        },
        {
          "nom": "santeTechnique",
          "valeur": "2",
          "genre": "liste",
          "obligatoire": false
        },
        {
          "nom": "dette",
          "valeur": "forte",
          "genre": "liste",
          "obligatoire": false
        },
        {
          "nom": "stabilite",
          "valeur": "moyenne",
          "genre": "liste",
          "obligatoire": false
        }
      ],
      "liens": [],
      "defauts": [
        {
          "nom": "issue",
          "valeur": "cree"
        },
        {
          "nom": "identifiant",
          "valeur": "APP-102"
        }
      ],
      "avertissements": []
    },
    {
      "cle": "initiatives:3",
      "type": "initiative",
      "titre": "Refonte du portail",
      "champs": [
        {
          "nom": "id",
          "valeur": "INI-101",
          "genre": "liste",
          "obligatoire": false
        },
        {
          "nom": "titre",
          "valeur": "Refonte du portail",
          "genre": "liste",
          "obligatoire": false
        },
        {
          "nom": "categorie",
          "valeur": "evolution",
          "genre": "liste",
          "obligatoire": false
        },
        {
          "nom": "portefeuille",
          "valeur": "usagers",
          "genre": "liste",
          "obligatoire": false
        },
        {
          "nom": "origine",
          "valeur": "metier",
          "genre": "liste",
          "obligatoire": false
        },
        {
          "nom": "dureeTrimestres",
          "valeur": "4",
          "genre": "liste",
          "obligatoire": false
        },
        {
          "nom": "coutBuild",
          "valeur": "850000",
          "genre": "liste",
          "obligatoire": false
        },
        {
          "nom": "runAnnuel",
          "valeur": "60000",
          "genre": "liste",
          "obligatoire": false
        },
        {
          "nom": "valeurMetier",
          "valeur": "5",
          "genre": "liste",
          "obligatoire": false
        },
        {
          "nom": "urgence",
          "valeur": "4",
          "genre": "liste",
          "obligatoire": false
        },
        {
          "nom": "reductionRisque",
          "valeur": "3",
          "genre": "liste",
          "obligatoire": false
        },
        {
          "nom": "effetLevier",
          "valeur": "4",
          "genre": "liste",
          "obligatoire": false
        },
        {
          "nom": "taille",
          "valeur": "4",
          "genre": "liste",
          "obligatoire": false
        },
        {
          "nom": "natureValeur",
          "valeur": "productivite;qualitatif",
          "genre": "liste",
          "obligatoire": false
        },
        {
          "nom": "valeurAttendue",
          "valeur": "Moins d’appels.",
          "genre": "liste",
          "obligatoire": false
        },
        {
          "nom": "applicationsTouchees",
          "valeur": "APP-101",
          "genre": "liste",
          "obligatoire": false
        },
        {
          "nom": "applicationsDecommissionnees",
          "valeur": "APP-102",
          "genre": "liste",
          "obligatoire": false
        }
      ],
      "liens": [],
      "defauts": [
        {
          "nom": "issue",
          "valeur": "erreur"
        },
        {
          "nom": "identifiant",
          "valeur": "INI-101"
        }
      ],
      "avertissements": [
        {
          "code": "collecte_code_inconnu",
          "detail": "taille"
        }
      ]
    },
    {
      "cle": "lots:3",
      "type": "lot",
      "titre": "Copie des flux",
      "champs": [
        {
          "nom": "initiative",
          "valeur": "INI-101",
          "genre": "liste",
          "obligatoire": false
        },
        {
          "nom": "titre",
          "valeur": "Copie des flux",
          "genre": "liste",
          "obligatoire": false
        },
        {
          "nom": "statut",
          "valeur": "a_planifier",
          "genre": "liste",
          "obligatoire": false
        },
        {
          "nom": "applications",
          "valeur": "APP-102",
          "genre": "liste",
          "obligatoire": false
        }
      ],
      "liens": [],
      "defauts": [
        {
          "nom": "issue",
          "valeur": "erreur"
        },
        {
          "nom": "identifiant",
          "valeur": ""
        }
      ],
      "avertissements": [
        {
          "code": "collecte_lien_cible_inconnue",
          "detail": "initiative"
        }
      ]
    }
  ],
  "resultat": [
    {
      "cle": "applications:3",
      "id": "APP-001"
    },
    {
      "cle": "applications:4",
      "id": "APP-102"
    }
  ],
  "erreur": null,
  "collecte": {
    "fichier": "F1",
    "comptes": {
      "cree": 3,
      "mis_a_jour": 0,
      "inchange": 0,
      "erreur": 2
    }
  },
  "modifiable": false,
  "jeton": null
}
