// Généré par packages/application/tests/l5-fixtures.test.ts (sorties des requêtes sur le monde fictif) : ne pas modifier à la main.
import type { ApercuSeuilsApi, EcranSeuilsApi } from '~/utils/seuils'
import type { EcranTechnologiesApi, LectureTechnologieApi } from '~/utils/technologies'

export const ecranTechnologies: EcranTechnologiesApi = {
  "filtres": {
    "categorie": null,
    "position": null,
    "fin": null,
    "q": "",
    "rattachement": null
  },
  "tri": null,
  "groupes": [
    {
      "categorie": "socle_execution",
      "lignes": [
        {
          "technologie": "TEC-008",
          "titre": "Java",
          "categorie": "socle_execution",
          "statut": "active",
          "produitEndoflife": "java",
          "rattachement": "rattachee",
          "cycle": "8",
          "position": "decommission",
          "finRetenue": "2026-11-30",
          "finAtteinte": false,
          "niveau": "hors_support",
          "source": "endoflife",
          "sansCalendrier": false,
          "applications": 1
        },
        {
          "technologie": "TEC-008",
          "titre": "Java",
          "categorie": "socle_execution",
          "statut": "active",
          "produitEndoflife": "java",
          "rattachement": "rattachee",
          "cycle": "11",
          "position": "tolerate",
          "finRetenue": "2027-04-30",
          "finAtteinte": false,
          "niveau": "moins_de_2_ans",
          "source": "endoflife",
          "sansCalendrier": false,
          "applications": 1
        },
        {
          "technologie": "TEC-008",
          "titre": "Java",
          "categorie": "socle_execution",
          "statut": "active",
          "produitEndoflife": "java",
          "rattachement": "rattachee",
          "cycle": "21",
          "position": "invest",
          "finRetenue": "2031-09-30",
          "finAtteinte": false,
          "niveau": "supportee",
          "source": "endoflife",
          "sansCalendrier": false,
          "applications": 0
        },
        {
          "technologie": "TEC-001",
          "titre": "Node.js",
          "categorie": "socle_execution",
          "statut": "active",
          "produitEndoflife": "nodejs",
          "rattachement": "rattachee",
          "cycle": "22",
          "position": "strategic",
          "finRetenue": "2027-04-30",
          "finAtteinte": false,
          "niveau": "moins_de_2_ans",
          "source": "endoflife",
          "sansCalendrier": false,
          "applications": 1
        },
        {
          "technologie": "TEC-001",
          "titre": "Node.js",
          "categorie": "socle_execution",
          "statut": "active",
          "produitEndoflife": "nodejs",
          "rattachement": "rattachee",
          "cycle": "24",
          "position": "invest",
          "finRetenue": "2028-04-30",
          "finAtteinte": false,
          "niveau": "moins_de_2_ans",
          "source": "endoflife",
          "sansCalendrier": false,
          "applications": 0
        },
        {
          "technologie": "TEC-001",
          "titre": "Node.js",
          "categorie": "socle_execution",
          "statut": "active",
          "produitEndoflife": "nodejs",
          "rattachement": "rattachee",
          "cycle": "20",
          "position": "decommission",
          "finRetenue": "2026-04-30",
          "finAtteinte": false,
          "niveau": "hors_support",
          "source": "endoflife",
          "sansCalendrier": false,
          "applications": 0
        }
      ]
    },
    {
      "categorie": "base_de_donnees",
      "lignes": [
        {
          "technologie": "TEC-004",
          "titre": "Oracle Database",
          "categorie": "base_de_donnees",
          "statut": "active",
          "produitEndoflife": "oracle-database",
          "rattachement": "rattachee",
          "cycle": "23",
          "position": "tolerate",
          "finRetenue": "2030-12-31",
          "finAtteinte": false,
          "niveau": "supportee",
          "source": "endoflife",
          "sansCalendrier": false,
          "applications": 1
        },
        {
          "technologie": "TEC-002",
          "titre": "PostgreSQL",
          "categorie": "base_de_donnees",
          "statut": "active",
          "produitEndoflife": "postgresql",
          "rattachement": "rattachee",
          "cycle": "15",
          "position": "strategic",
          "finRetenue": "2027-11-11",
          "finAtteinte": false,
          "niveau": "moins_de_2_ans",
          "source": "endoflife",
          "sansCalendrier": false,
          "applications": 1
        },
        {
          "technologie": "TEC-002",
          "titre": "PostgreSQL",
          "categorie": "base_de_donnees",
          "statut": "active",
          "produitEndoflife": "postgresql",
          "rattachement": "rattachee",
          "cycle": "17",
          "position": "invest",
          "finRetenue": "2029-11-08",
          "finAtteinte": false,
          "niveau": "supportee",
          "source": "endoflife",
          "sansCalendrier": false,
          "applications": 0
        }
      ]
    },
    {
      "categorie": "systeme",
      "lignes": [
        {
          "technologie": "TEC-009",
          "titre": "Windows Server",
          "categorie": "systeme",
          "statut": "active",
          "produitEndoflife": "windows-server",
          "rattachement": "rattachee",
          "cycle": "2016",
          "position": "decommission",
          "finRetenue": "2027-01-12",
          "finAtteinte": false,
          "niveau": "moins_de_2_ans",
          "source": "endoflife",
          "sansCalendrier": false,
          "applications": 0
        }
      ]
    },
    {
      "categorie": "integration_plateforme",
      "lignes": [
        {
          "technologie": "TEC-010",
          "titre": "Kafka",
          "categorie": "integration_plateforme",
          "statut": "active",
          "produitEndoflife": null,
          "rattachement": "non_rattachee",
          "cycle": "3",
          "position": "strategic",
          "finRetenue": null,
          "finAtteinte": false,
          "niveau": null,
          "source": "manuelle",
          "sansCalendrier": true,
          "applications": 0
        },
        {
          "technologie": "TEC-011",
          "titre": "Kubernetes managé",
          "categorie": "integration_plateforme",
          "statut": "active",
          "produitEndoflife": null,
          "rattachement": "non_rattachee",
          "cycle": null,
          "position": null,
          "finRetenue": null,
          "finAtteinte": false,
          "niveau": null,
          "source": null,
          "sansCalendrier": false,
          "applications": 0
        },
        {
          "technologie": "TEC-012",
          "titre": "Redis",
          "categorie": "integration_plateforme",
          "statut": "active",
          "produitEndoflife": "redis",
          "rattachement": "rattachee",
          "cycle": "7",
          "position": null,
          "finRetenue": null,
          "finAtteinte": false,
          "niveau": null,
          "source": "endoflife",
          "sansCalendrier": false,
          "applications": 0
        }
      ]
    },
    {
      "categorie": "framework",
      "lignes": [
        {
          "technologie": "TEC-005",
          "titre": "Vue",
          "categorie": "framework",
          "statut": "active",
          "produitEndoflife": "vue",
          "rattachement": "rattachee",
          "cycle": "3",
          "position": null,
          "finRetenue": null,
          "finAtteinte": false,
          "niveau": null,
          "source": "endoflife",
          "sansCalendrier": true,
          "applications": 1
        }
      ]
    },
    {
      "categorie": "progiciel",
      "lignes": [
        {
          "technologie": "TEC-006",
          "titre": "GED documentaire",
          "categorie": "progiciel",
          "statut": "active",
          "produitEndoflife": null,
          "rattachement": "non_rattachee",
          "cycle": "7",
          "position": "tolerate",
          "finRetenue": "2029-06-30",
          "finAtteinte": false,
          "niveau": "supportee",
          "source": "manuelle",
          "sansCalendrier": false,
          "applications": 1
        },
        {
          "technologie": "TEC-003",
          "titre": "Progiciel ERP",
          "categorie": "progiciel",
          "statut": "active",
          "produitEndoflife": null,
          "rattachement": "non_rattachee",
          "cycle": "6",
          "position": "tolerate",
          "finRetenue": "2028-06-30",
          "finAtteinte": false,
          "niveau": "moins_de_2_ans",
          "source": "manuelle",
          "sansCalendrier": false,
          "applications": 1
        }
      ]
    },
    {
      "categorie": "autre",
      "lignes": [
        {
          "technologie": "TEC-007",
          "titre": "Ancien socle",
          "categorie": "autre",
          "statut": "retiree",
          "produitEndoflife": null,
          "rattachement": "non_rattachee",
          "cycle": "1",
          "position": null,
          "finRetenue": "2025-01-31",
          "finAtteinte": false,
          "niveau": "hors_support",
          "source": "manuelle",
          "sansCalendrier": false,
          "applications": 0
        }
      ]
    }
  ],
  "lignesFiltrees": 17,
  "compteurs": {
    "technologies": 11,
    "versions": 15,
    "parPosition": {
      "invest": 3,
      "strategic": 3,
      "tolerate": 4,
      "decommission": 3
    },
    "nonPositionnees": 2,
    "classees": 8,
    "dates": {
      "endoflife": 12,
      "manuelle": 3
    }
  },
  "alerte": {
    "avant": "2028-12-06",
    "versions": 5,
    "applications": 4,
    "criticiteHaute": 3
  },
  "synchronisation": {
    "etat": "actif",
    "verrouille": false,
    "reglage": true,
    "frequenceJours": 7,
    "derniere": {
      "le": "2026-12-06T06:00:00.000Z",
      "par": "cadre",
      "produits": [
        {
          "produit": "nodejs",
          "statut": "lu",
          "code": null
        },
        {
          "produit": "windows-server",
          "statut": "lu",
          "code": null
        },
        {
          "produit": "postgresql",
          "statut": "lu",
          "code": null
        }
      ],
      "changements": [
        {
          "technologie": "TEC-001",
          "cycle": "22",
          "champ": "supportActifTermine",
          "avant": false,
          "apres": true,
          "surValeurSource": false,
          "signal": true,
          "applications": [
            "APP-002"
          ]
        },
        {
          "technologie": "TEC-009",
          "cycle": "2016",
          "champ": "finSecurite",
          "avant": "2027-01-31",
          "apres": "2027-01-12",
          "surValeurSource": false,
          "signal": true,
          "applications": []
        },
        {
          "technologie": "TEC-002",
          "cycle": "17",
          "champ": "derniereVersion",
          "avant": "17.1",
          "apres": "17.2",
          "surValeurSource": false,
          "signal": false,
          "applications": []
        }
      ],
      "nouvellesVersions": [
        {
          "technologie": "TEC-002",
          "produit": "postgresql",
          "cycle": "18"
        }
      ],
      "rattachements": []
    },
    "aJourLe": "2026-12-06",
    "erreur": null
  },
  "changements": [
    {
      "technologie": "TEC-001",
      "titre": "Node.js",
      "cycle": "22",
      "champs": [
        {
          "champ": "supportActifTermine",
          "avant": false,
          "apres": true,
          "surValeurSource": false
        }
      ],
      "aRevoir": [
        {
          "id": "APP-002",
          "titre": "Portail distributeurs"
        }
      ]
    },
    {
      "technologie": "TEC-009",
      "titre": "Windows Server",
      "cycle": "2016",
      "champs": [
        {
          "champ": "finSecurite",
          "avant": "2027-01-31",
          "apres": "2027-01-12",
          "surValeurSource": false
        }
      ],
      "aRevoir": []
    },
    {
      "technologie": "TEC-002",
      "titre": "PostgreSQL",
      "cycle": "17",
      "champs": [
        {
          "champ": "derniereVersion",
          "avant": "17.1",
          "apres": "17.2",
          "surValeurSource": false
        }
      ],
      "aRevoir": []
    }
  ],
  "nouvellesVersions": [
    {
      "technologie": "TEC-002",
      "titre": "PostgreSQL",
      "cycle": "18"
    }
  ],
  "manuelles": [
    {
      "technologie": "TEC-006",
      "titre": "GED documentaire",
      "produitEndoflife": null,
      "produitPropose": "ged-documentaire",
      "cycle": "7",
      "etat": "saisie",
      "motif": "Calendrier de l'éditeur",
      "finRetenue": "2029-06-30"
    },
    {
      "technologie": "TEC-010",
      "titre": "Kafka",
      "produitEndoflife": null,
      "produitPropose": "kafka",
      "cycle": "3",
      "etat": "sans_calendrier",
      "motif": "Pas de calendrier publié",
      "finRetenue": null
    },
    {
      "technologie": "TEC-011",
      "titre": "Kubernetes managé",
      "produitEndoflife": null,
      "produitPropose": "kubernetes-manage",
      "cycle": null,
      "etat": "a_saisir",
      "finRetenue": null,
      "motif": null
    },
    {
      "technologie": "TEC-003",
      "titre": "Progiciel ERP",
      "produitEndoflife": null,
      "produitPropose": "progiciel-erp",
      "cycle": "6",
      "etat": "saisie",
      "motif": "Contrat éditeur",
      "finRetenue": "2028-06-30"
    },
    {
      "technologie": "TEC-005",
      "titre": "Vue",
      "produitEndoflife": "vue",
      "produitPropose": null,
      "cycle": "3",
      "etat": "sans_calendrier",
      "motif": null,
      "finRetenue": null
    }
  ],
  "rattachement": {
    "liste": {
      "etat": "libre",
      "raison": "indisponible",
      "ancienne": false,
      "lueLe": null,
      "nombre": null
    },
    "compteurs": {
      "nonRattachees": 4,
      "manuelles": 0,
      "rattachees": 7
    },
    "lignes": [
      {
        "technologie": "TEC-006",
        "titre": "GED documentaire",
        "categorie": "progiciel",
        "etat": "non_rattachee",
        "produitEndoflife": null,
        "suiviEndoflife": null,
        "proposition": {
          "produit": "ged-documentaire",
          "verifie": false,
          "exacte": false
        },
        "fin": {
          "le": "2029-06-30",
          "atteinte": false,
          "enAttente": false
        }
      },
      {
        "technologie": "TEC-010",
        "titre": "Kafka",
        "categorie": "integration_plateforme",
        "etat": "non_rattachee",
        "produitEndoflife": null,
        "suiviEndoflife": null,
        "proposition": {
          "produit": "kafka",
          "verifie": false,
          "exacte": false
        },
        "fin": {
          "le": null,
          "atteinte": false,
          "enAttente": false
        }
      },
      {
        "technologie": "TEC-011",
        "titre": "Kubernetes managé",
        "categorie": "integration_plateforme",
        "etat": "non_rattachee",
        "produitEndoflife": null,
        "suiviEndoflife": null,
        "proposition": {
          "produit": "kubernetes-manage",
          "verifie": false,
          "exacte": false
        },
        "fin": {
          "le": null,
          "atteinte": false,
          "enAttente": false
        }
      },
      {
        "technologie": "TEC-003",
        "titre": "Progiciel ERP",
        "categorie": "progiciel",
        "etat": "non_rattachee",
        "produitEndoflife": null,
        "suiviEndoflife": null,
        "proposition": {
          "produit": "progiciel-erp",
          "verifie": false,
          "exacte": false
        },
        "fin": {
          "le": "2028-06-30",
          "atteinte": false,
          "enAttente": false
        }
      }
    ]
  },
  "aTraiter": {
    "total": 6,
    "entrees": [
      {
        "type": "hors_support",
        "technologie": "TEC-008",
        "titre": "Java",
        "cycle": "8",
        "raison": {
          "code": "hors_support",
          "parametres": {
            "fin": "2026-11-30"
          }
        },
        "applications": [
          {
            "id": "APP-006",
            "titre": "Facturation clients",
            "criticite": "haute"
          }
        ],
        "proposition": null,
        "gestes": {
          "ouvrir": {
            "permis": true,
            "raison": null
          }
        }
      },
      {
        "type": "sans_position",
        "technologie": "TEC-005",
        "titre": "Vue",
        "cycle": "3",
        "raison": {
          "code": "sans_position",
          "parametres": {}
        },
        "applications": [
          {
            "id": "APP-002",
            "titre": "Portail distributeurs",
            "criticite": "haute"
          }
        ],
        "proposition": null,
        "gestes": {
          "positionner": {
            "permis": true,
            "raison": null
          }
        }
      },
      {
        "type": "rattachement",
        "technologie": "TEC-006",
        "titre": "GED documentaire",
        "cycle": null,
        "raison": {
          "code": "proposition_approchee",
          "parametres": {
            "produit": "ged-documentaire"
          }
        },
        "applications": [],
        "proposition": {
          "produit": "ged-documentaire",
          "verifie": false,
          "exacte": false
        },
        "gestes": {
          "choisirProduit": {
            "permis": true,
            "raison": null
          },
          "pasSuivi": {
            "permis": true,
            "raison": null
          }
        }
      },
      {
        "type": "rattachement",
        "technologie": "TEC-010",
        "titre": "Kafka",
        "cycle": null,
        "raison": {
          "code": "proposition_approchee",
          "parametres": {
            "produit": "kafka"
          }
        },
        "applications": [],
        "proposition": {
          "produit": "kafka",
          "verifie": false,
          "exacte": false
        },
        "gestes": {
          "choisirProduit": {
            "permis": true,
            "raison": null
          },
          "pasSuivi": {
            "permis": true,
            "raison": null
          }
        }
      },
      {
        "type": "rattachement",
        "technologie": "TEC-011",
        "titre": "Kubernetes managé",
        "cycle": null,
        "raison": {
          "code": "proposition_approchee",
          "parametres": {
            "produit": "kubernetes-manage"
          }
        },
        "applications": [],
        "proposition": {
          "produit": "kubernetes-manage",
          "verifie": false,
          "exacte": false
        },
        "gestes": {
          "choisirProduit": {
            "permis": true,
            "raison": null
          },
          "pasSuivi": {
            "permis": true,
            "raison": null
          }
        }
      },
      {
        "type": "rattachement",
        "technologie": "TEC-003",
        "titre": "Progiciel ERP",
        "cycle": null,
        "raison": {
          "code": "proposition_approchee",
          "parametres": {
            "produit": "progiciel-erp"
          }
        },
        "applications": [],
        "proposition": {
          "produit": "progiciel-erp",
          "verifie": false,
          "exacte": false
        },
        "gestes": {
          "choisirProduit": {
            "permis": true,
            "raison": null
          },
          "pasSuivi": {
            "permis": true,
            "raison": null
          }
        }
      }
    ]
  },
  "gestes": {
    "creer": {
      "permis": true,
      "raison": null
    },
    "modifier": {
      "permis": true,
      "raison": null
    },
    "rattacher": {
      "permis": true,
      "raison": null
    },
    "synchroniser": {
      "permis": true,
      "raison": null
    }
  }
}

export const ecranTechnologiesLecteur: EcranTechnologiesApi = {
  "filtres": {
    "categorie": null,
    "position": null,
    "fin": null,
    "q": "",
    "rattachement": null
  },
  "tri": null,
  "groupes": [
    {
      "categorie": "socle_execution",
      "lignes": [
        {
          "technologie": "TEC-008",
          "titre": "Java",
          "categorie": "socle_execution",
          "statut": "active",
          "produitEndoflife": "java",
          "rattachement": "rattachee",
          "cycle": "8",
          "position": "decommission",
          "finRetenue": "2026-11-30",
          "finAtteinte": false,
          "niveau": "hors_support",
          "source": "endoflife",
          "sansCalendrier": false,
          "applications": 1
        },
        {
          "technologie": "TEC-008",
          "titre": "Java",
          "categorie": "socle_execution",
          "statut": "active",
          "produitEndoflife": "java",
          "rattachement": "rattachee",
          "cycle": "11",
          "position": "tolerate",
          "finRetenue": "2027-04-30",
          "finAtteinte": false,
          "niveau": "moins_de_2_ans",
          "source": "endoflife",
          "sansCalendrier": false,
          "applications": 1
        },
        {
          "technologie": "TEC-008",
          "titre": "Java",
          "categorie": "socle_execution",
          "statut": "active",
          "produitEndoflife": "java",
          "rattachement": "rattachee",
          "cycle": "21",
          "position": "invest",
          "finRetenue": "2031-09-30",
          "finAtteinte": false,
          "niveau": "supportee",
          "source": "endoflife",
          "sansCalendrier": false,
          "applications": 0
        },
        {
          "technologie": "TEC-001",
          "titre": "Node.js",
          "categorie": "socle_execution",
          "statut": "active",
          "produitEndoflife": "nodejs",
          "rattachement": "rattachee",
          "cycle": "22",
          "position": "strategic",
          "finRetenue": "2027-04-30",
          "finAtteinte": false,
          "niveau": "moins_de_2_ans",
          "source": "endoflife",
          "sansCalendrier": false,
          "applications": 1
        },
        {
          "technologie": "TEC-001",
          "titre": "Node.js",
          "categorie": "socle_execution",
          "statut": "active",
          "produitEndoflife": "nodejs",
          "rattachement": "rattachee",
          "cycle": "24",
          "position": "invest",
          "finRetenue": "2028-04-30",
          "finAtteinte": false,
          "niveau": "moins_de_2_ans",
          "source": "endoflife",
          "sansCalendrier": false,
          "applications": 0
        },
        {
          "technologie": "TEC-001",
          "titre": "Node.js",
          "categorie": "socle_execution",
          "statut": "active",
          "produitEndoflife": "nodejs",
          "rattachement": "rattachee",
          "cycle": "20",
          "position": "decommission",
          "finRetenue": "2026-04-30",
          "finAtteinte": false,
          "niveau": "hors_support",
          "source": "endoflife",
          "sansCalendrier": false,
          "applications": 0
        }
      ]
    },
    {
      "categorie": "base_de_donnees",
      "lignes": [
        {
          "technologie": "TEC-004",
          "titre": "Oracle Database",
          "categorie": "base_de_donnees",
          "statut": "active",
          "produitEndoflife": "oracle-database",
          "rattachement": "rattachee",
          "cycle": "23",
          "position": "tolerate",
          "finRetenue": "2030-12-31",
          "finAtteinte": false,
          "niveau": "supportee",
          "source": "endoflife",
          "sansCalendrier": false,
          "applications": 1
        },
        {
          "technologie": "TEC-002",
          "titre": "PostgreSQL",
          "categorie": "base_de_donnees",
          "statut": "active",
          "produitEndoflife": "postgresql",
          "rattachement": "rattachee",
          "cycle": "15",
          "position": "strategic",
          "finRetenue": "2027-11-11",
          "finAtteinte": false,
          "niveau": "moins_de_2_ans",
          "source": "endoflife",
          "sansCalendrier": false,
          "applications": 1
        },
        {
          "technologie": "TEC-002",
          "titre": "PostgreSQL",
          "categorie": "base_de_donnees",
          "statut": "active",
          "produitEndoflife": "postgresql",
          "rattachement": "rattachee",
          "cycle": "17",
          "position": "invest",
          "finRetenue": "2029-11-08",
          "finAtteinte": false,
          "niveau": "supportee",
          "source": "endoflife",
          "sansCalendrier": false,
          "applications": 0
        }
      ]
    },
    {
      "categorie": "systeme",
      "lignes": [
        {
          "technologie": "TEC-009",
          "titre": "Windows Server",
          "categorie": "systeme",
          "statut": "active",
          "produitEndoflife": "windows-server",
          "rattachement": "rattachee",
          "cycle": "2016",
          "position": "decommission",
          "finRetenue": "2027-01-12",
          "finAtteinte": false,
          "niveau": "moins_de_2_ans",
          "source": "endoflife",
          "sansCalendrier": false,
          "applications": 0
        }
      ]
    },
    {
      "categorie": "integration_plateforme",
      "lignes": [
        {
          "technologie": "TEC-010",
          "titre": "Kafka",
          "categorie": "integration_plateforme",
          "statut": "active",
          "produitEndoflife": null,
          "rattachement": "non_rattachee",
          "cycle": "3",
          "position": "strategic",
          "finRetenue": null,
          "finAtteinte": false,
          "niveau": null,
          "source": "manuelle",
          "sansCalendrier": true,
          "applications": 0
        },
        {
          "technologie": "TEC-011",
          "titre": "Kubernetes managé",
          "categorie": "integration_plateforme",
          "statut": "active",
          "produitEndoflife": null,
          "rattachement": "non_rattachee",
          "cycle": null,
          "position": null,
          "finRetenue": null,
          "finAtteinte": false,
          "niveau": null,
          "source": null,
          "sansCalendrier": false,
          "applications": 0
        },
        {
          "technologie": "TEC-012",
          "titre": "Redis",
          "categorie": "integration_plateforme",
          "statut": "active",
          "produitEndoflife": "redis",
          "rattachement": "rattachee",
          "cycle": "7",
          "position": null,
          "finRetenue": null,
          "finAtteinte": false,
          "niveau": null,
          "source": "endoflife",
          "sansCalendrier": false,
          "applications": 0
        }
      ]
    },
    {
      "categorie": "framework",
      "lignes": [
        {
          "technologie": "TEC-005",
          "titre": "Vue",
          "categorie": "framework",
          "statut": "active",
          "produitEndoflife": "vue",
          "rattachement": "rattachee",
          "cycle": "3",
          "position": null,
          "finRetenue": null,
          "finAtteinte": false,
          "niveau": null,
          "source": "endoflife",
          "sansCalendrier": true,
          "applications": 1
        }
      ]
    },
    {
      "categorie": "progiciel",
      "lignes": [
        {
          "technologie": "TEC-006",
          "titre": "GED documentaire",
          "categorie": "progiciel",
          "statut": "active",
          "produitEndoflife": null,
          "rattachement": "non_rattachee",
          "cycle": "7",
          "position": "tolerate",
          "finRetenue": "2029-06-30",
          "finAtteinte": false,
          "niveau": "supportee",
          "source": "manuelle",
          "sansCalendrier": false,
          "applications": 1
        },
        {
          "technologie": "TEC-003",
          "titre": "Progiciel ERP",
          "categorie": "progiciel",
          "statut": "active",
          "produitEndoflife": null,
          "rattachement": "non_rattachee",
          "cycle": "6",
          "position": "tolerate",
          "finRetenue": "2028-06-30",
          "finAtteinte": false,
          "niveau": "moins_de_2_ans",
          "source": "manuelle",
          "sansCalendrier": false,
          "applications": 1
        }
      ]
    },
    {
      "categorie": "autre",
      "lignes": [
        {
          "technologie": "TEC-007",
          "titre": "Ancien socle",
          "categorie": "autre",
          "statut": "retiree",
          "produitEndoflife": null,
          "rattachement": "non_rattachee",
          "cycle": "1",
          "position": null,
          "finRetenue": "2025-01-31",
          "finAtteinte": false,
          "niveau": "hors_support",
          "source": "manuelle",
          "sansCalendrier": false,
          "applications": 0
        }
      ]
    }
  ],
  "lignesFiltrees": 17,
  "compteurs": {
    "technologies": 11,
    "versions": 15,
    "parPosition": {
      "invest": 3,
      "strategic": 3,
      "tolerate": 4,
      "decommission": 3
    },
    "nonPositionnees": 2,
    "classees": 8,
    "dates": {
      "endoflife": 12,
      "manuelle": 3
    }
  },
  "alerte": {
    "avant": "2028-12-06",
    "versions": 5,
    "applications": 4,
    "criticiteHaute": 3
  },
  "synchronisation": {
    "etat": "actif",
    "verrouille": false,
    "reglage": true,
    "frequenceJours": 7,
    "derniere": {
      "le": "2026-12-06T06:00:00.000Z",
      "par": "cadre",
      "produits": [
        {
          "produit": "nodejs",
          "statut": "lu",
          "code": null
        },
        {
          "produit": "windows-server",
          "statut": "lu",
          "code": null
        },
        {
          "produit": "postgresql",
          "statut": "lu",
          "code": null
        }
      ],
      "changements": [
        {
          "technologie": "TEC-001",
          "cycle": "22",
          "champ": "supportActifTermine",
          "avant": false,
          "apres": true,
          "surValeurSource": false,
          "signal": true,
          "applications": [
            "APP-002"
          ]
        },
        {
          "technologie": "TEC-009",
          "cycle": "2016",
          "champ": "finSecurite",
          "avant": "2027-01-31",
          "apres": "2027-01-12",
          "surValeurSource": false,
          "signal": true,
          "applications": []
        },
        {
          "technologie": "TEC-002",
          "cycle": "17",
          "champ": "derniereVersion",
          "avant": "17.1",
          "apres": "17.2",
          "surValeurSource": false,
          "signal": false,
          "applications": []
        }
      ],
      "nouvellesVersions": [
        {
          "technologie": "TEC-002",
          "produit": "postgresql",
          "cycle": "18"
        }
      ],
      "rattachements": []
    },
    "aJourLe": "2026-12-06",
    "erreur": null
  },
  "changements": [
    {
      "technologie": "TEC-001",
      "titre": "Node.js",
      "cycle": "22",
      "champs": [
        {
          "champ": "supportActifTermine",
          "avant": false,
          "apres": true,
          "surValeurSource": false
        }
      ],
      "aRevoir": [
        {
          "id": "APP-002",
          "titre": "Portail distributeurs"
        }
      ]
    },
    {
      "technologie": "TEC-009",
      "titre": "Windows Server",
      "cycle": "2016",
      "champs": [
        {
          "champ": "finSecurite",
          "avant": "2027-01-31",
          "apres": "2027-01-12",
          "surValeurSource": false
        }
      ],
      "aRevoir": []
    },
    {
      "technologie": "TEC-002",
      "titre": "PostgreSQL",
      "cycle": "17",
      "champs": [
        {
          "champ": "derniereVersion",
          "avant": "17.1",
          "apres": "17.2",
          "surValeurSource": false
        }
      ],
      "aRevoir": []
    }
  ],
  "nouvellesVersions": [
    {
      "technologie": "TEC-002",
      "titre": "PostgreSQL",
      "cycle": "18"
    }
  ],
  "manuelles": [
    {
      "technologie": "TEC-006",
      "titre": "GED documentaire",
      "produitEndoflife": null,
      "produitPropose": "ged-documentaire",
      "cycle": "7",
      "etat": "saisie",
      "motif": "Calendrier de l'éditeur",
      "finRetenue": "2029-06-30"
    },
    {
      "technologie": "TEC-010",
      "titre": "Kafka",
      "produitEndoflife": null,
      "produitPropose": "kafka",
      "cycle": "3",
      "etat": "sans_calendrier",
      "motif": "Pas de calendrier publié",
      "finRetenue": null
    },
    {
      "technologie": "TEC-011",
      "titre": "Kubernetes managé",
      "produitEndoflife": null,
      "produitPropose": "kubernetes-manage",
      "cycle": null,
      "etat": "a_saisir",
      "finRetenue": null,
      "motif": null
    },
    {
      "technologie": "TEC-003",
      "titre": "Progiciel ERP",
      "produitEndoflife": null,
      "produitPropose": "progiciel-erp",
      "cycle": "6",
      "etat": "saisie",
      "motif": "Contrat éditeur",
      "finRetenue": "2028-06-30"
    },
    {
      "technologie": "TEC-005",
      "titre": "Vue",
      "produitEndoflife": "vue",
      "produitPropose": null,
      "cycle": "3",
      "etat": "sans_calendrier",
      "motif": null,
      "finRetenue": null
    }
  ],
  "rattachement": {
    "liste": {
      "etat": "libre",
      "raison": "indisponible",
      "ancienne": false,
      "lueLe": null,
      "nombre": null
    },
    "compteurs": {
      "nonRattachees": 4,
      "manuelles": 0,
      "rattachees": 7
    },
    "lignes": [
      {
        "technologie": "TEC-006",
        "titre": "GED documentaire",
        "categorie": "progiciel",
        "etat": "non_rattachee",
        "produitEndoflife": null,
        "suiviEndoflife": null,
        "proposition": {
          "produit": "ged-documentaire",
          "verifie": false,
          "exacte": false
        },
        "fin": {
          "le": "2029-06-30",
          "atteinte": false,
          "enAttente": false
        }
      },
      {
        "technologie": "TEC-010",
        "titre": "Kafka",
        "categorie": "integration_plateforme",
        "etat": "non_rattachee",
        "produitEndoflife": null,
        "suiviEndoflife": null,
        "proposition": {
          "produit": "kafka",
          "verifie": false,
          "exacte": false
        },
        "fin": {
          "le": null,
          "atteinte": false,
          "enAttente": false
        }
      },
      {
        "technologie": "TEC-011",
        "titre": "Kubernetes managé",
        "categorie": "integration_plateforme",
        "etat": "non_rattachee",
        "produitEndoflife": null,
        "suiviEndoflife": null,
        "proposition": {
          "produit": "kubernetes-manage",
          "verifie": false,
          "exacte": false
        },
        "fin": {
          "le": null,
          "atteinte": false,
          "enAttente": false
        }
      },
      {
        "technologie": "TEC-003",
        "titre": "Progiciel ERP",
        "categorie": "progiciel",
        "etat": "non_rattachee",
        "produitEndoflife": null,
        "suiviEndoflife": null,
        "proposition": {
          "produit": "progiciel-erp",
          "verifie": false,
          "exacte": false
        },
        "fin": {
          "le": "2028-06-30",
          "atteinte": false,
          "enAttente": false
        }
      }
    ]
  },
  "aTraiter": {
    "total": 6,
    "entrees": [
      {
        "type": "hors_support",
        "technologie": "TEC-008",
        "titre": "Java",
        "cycle": "8",
        "raison": {
          "code": "hors_support",
          "parametres": {
            "fin": "2026-11-30"
          }
        },
        "applications": [
          {
            "id": "APP-006",
            "titre": "Facturation clients",
            "criticite": "haute"
          }
        ],
        "proposition": null,
        "gestes": {
          "ouvrir": {
            "permis": true,
            "raison": null
          }
        }
      },
      {
        "type": "sans_position",
        "technologie": "TEC-005",
        "titre": "Vue",
        "cycle": "3",
        "raison": {
          "code": "sans_position",
          "parametres": {}
        },
        "applications": [
          {
            "id": "APP-002",
            "titre": "Portail distributeurs",
            "criticite": "haute"
          }
        ],
        "proposition": null,
        "gestes": {
          "positionner": {
            "permis": false,
            "raison": "role"
          }
        }
      },
      {
        "type": "rattachement",
        "technologie": "TEC-006",
        "titre": "GED documentaire",
        "cycle": null,
        "raison": {
          "code": "proposition_approchee",
          "parametres": {
            "produit": "ged-documentaire"
          }
        },
        "applications": [],
        "proposition": {
          "produit": "ged-documentaire",
          "verifie": false,
          "exacte": false
        },
        "gestes": {
          "choisirProduit": {
            "permis": false,
            "raison": "role"
          },
          "pasSuivi": {
            "permis": false,
            "raison": "role"
          }
        }
      },
      {
        "type": "rattachement",
        "technologie": "TEC-010",
        "titre": "Kafka",
        "cycle": null,
        "raison": {
          "code": "proposition_approchee",
          "parametres": {
            "produit": "kafka"
          }
        },
        "applications": [],
        "proposition": {
          "produit": "kafka",
          "verifie": false,
          "exacte": false
        },
        "gestes": {
          "choisirProduit": {
            "permis": false,
            "raison": "role"
          },
          "pasSuivi": {
            "permis": false,
            "raison": "role"
          }
        }
      },
      {
        "type": "rattachement",
        "technologie": "TEC-011",
        "titre": "Kubernetes managé",
        "cycle": null,
        "raison": {
          "code": "proposition_approchee",
          "parametres": {
            "produit": "kubernetes-manage"
          }
        },
        "applications": [],
        "proposition": {
          "produit": "kubernetes-manage",
          "verifie": false,
          "exacte": false
        },
        "gestes": {
          "choisirProduit": {
            "permis": false,
            "raison": "role"
          },
          "pasSuivi": {
            "permis": false,
            "raison": "role"
          }
        }
      },
      {
        "type": "rattachement",
        "technologie": "TEC-003",
        "titre": "Progiciel ERP",
        "cycle": null,
        "raison": {
          "code": "proposition_approchee",
          "parametres": {
            "produit": "progiciel-erp"
          }
        },
        "applications": [],
        "proposition": {
          "produit": "progiciel-erp",
          "verifie": false,
          "exacte": false
        },
        "gestes": {
          "choisirProduit": {
            "permis": false,
            "raison": "role"
          },
          "pasSuivi": {
            "permis": false,
            "raison": "role"
          }
        }
      }
    ]
  },
  "gestes": {
    "creer": {
      "permis": false,
      "raison": "role"
    },
    "modifier": {
      "permis": false,
      "raison": "role"
    },
    "rattacher": {
      "permis": false,
      "raison": "role"
    },
    "synchroniser": {
      "permis": false,
      "raison": "role"
    }
  }
}

export const technologieNode: LectureTechnologieApi = {
  "technologie": {
    "id": "TEC-001",
    "type": "technologie",
    "statut": "active",
    "categorie": "socle_execution",
    "produitEndoflife": "nodejs",
    "suiviEndoflife": null,
    "versions": [
      {
        "cycle": "22",
        "sortie": "2024-04-24",
        "finSupportActif": null,
        "finSecurite": "2027-04-30",
        "supportEtendu": null,
        "lts": true,
        "derniereVersion": null,
        "sansCalendrier": false,
        "finAtteinte": false,
        "supportActifTermine": true,
        "supportEtenduTermine": false,
        "source": "endoflife",
        "motif": null,
        "position": "strategic",
        "positionAConfirmer": false,
        "valeurSource": null,
        "synchroniseeLe": null,
        "finModifieeLe": null,
        "sourceChangeeLe": null
      },
      {
        "cycle": "24",
        "sortie": null,
        "finSupportActif": null,
        "finSecurite": "2028-04-30",
        "supportEtendu": null,
        "lts": false,
        "derniereVersion": null,
        "sansCalendrier": false,
        "finAtteinte": false,
        "supportActifTermine": false,
        "supportEtenduTermine": false,
        "source": "endoflife",
        "motif": null,
        "position": "invest",
        "positionAConfirmer": false,
        "valeurSource": null,
        "synchroniseeLe": null,
        "finModifieeLe": null,
        "sourceChangeeLe": null
      },
      {
        "cycle": "20",
        "sortie": null,
        "finSupportActif": null,
        "finSecurite": "2026-04-30",
        "supportEtendu": null,
        "lts": false,
        "derniereVersion": null,
        "sansCalendrier": false,
        "finAtteinte": false,
        "supportActifTermine": false,
        "supportEtenduTermine": false,
        "source": "endoflife",
        "motif": null,
        "position": "decommission",
        "positionAConfirmer": false,
        "valeurSource": null,
        "synchroniseeLe": null,
        "finModifieeLe": null,
        "sourceChangeeLe": null
      }
    ],
    "relueLe": null,
    "titre": "Node.js",
    "tags": [],
    "creeLe": "2026-11-20",
    "creePar": "a.durand",
    "modifieLe": "2026-11-28",
    "modifiePar": "a.durand",
    "liens": [],
    "commentaires": [],
    "piecesJointes": [],
    "corps": ""
  },
  "produitPropose": null,
  "versions": [
    {
      "cycle": "22",
      "finRetenue": "2027-04-30",
      "finAtteinte": false,
      "niveau": "moins_de_2_ans",
      "applications": [
        {
          "id": "APP-002",
          "titre": "Portail distributeurs"
        }
      ],
      "niveauLibelle": "fin de support dans moins de 2 ans",
      "origine": "source",
      "positionAConfirmer": false,
      "sourceChangeeLe": null,
      "gestes": {
        "positionner": {
          "permis": true,
          "raison": null
        },
        "revenirALaSource": {
          "permis": false,
          "raison": "sans_objet"
        },
        "garderCorrection": {
          "permis": false,
          "raison": "sans_objet"
        }
      }
    },
    {
      "cycle": "24",
      "finRetenue": "2028-04-30",
      "finAtteinte": false,
      "niveau": "moins_de_2_ans",
      "applications": [],
      "niveauLibelle": "fin de support dans moins de 2 ans",
      "origine": "source",
      "positionAConfirmer": false,
      "sourceChangeeLe": null,
      "gestes": {
        "positionner": {
          "permis": true,
          "raison": null
        },
        "revenirALaSource": {
          "permis": false,
          "raison": "sans_objet"
        },
        "garderCorrection": {
          "permis": false,
          "raison": "sans_objet"
        }
      }
    },
    {
      "cycle": "20",
      "finRetenue": "2026-04-30",
      "finAtteinte": true,
      "niveau": "hors_support",
      "applications": [],
      "niveauLibelle": "hors support",
      "origine": "source",
      "positionAConfirmer": false,
      "sourceChangeeLe": null,
      "gestes": {
        "positionner": {
          "permis": true,
          "raison": null
        },
        "revenirALaSource": {
          "permis": false,
          "raison": "sans_objet"
        },
        "garderCorrection": {
          "permis": false,
          "raison": "sans_objet"
        }
      }
    }
  ],
  "synchroniseeLe": null,
  "suivi": {
    "mode": "endoflife",
    "produit": "nodejs",
    "aJourLe": "2026-12-06"
  },
  "applicationsImpactees": [
    {
      "id": "APP-002",
      "titre": "Portail distributeurs",
      "criticite": "haute",
      "versions": [
        "22"
      ],
      "raison": "moins_de_2_ans",
      "finRetenue": "2027-04-30"
    }
  ]
}

export const ecranSeuils: EcranSeuilsApi = {
  "seuils": {
    "prioriteRefonte": {
      "adequationMax": 3
    },
    "delaiRevueMois": 12,
    "horizonFinSupportMois": 6,
    "synchronisationAuto": true
  },
  "defauts": {
    "prioriteRefonte": {
      "adequationMax": 3
    },
    "delaiRevueMois": 12,
    "horizonFinSupportMois": 6,
    "synchronisationAuto": true
  },
  "source": "fichier",
  "erreur": null,
  "modifier": {
    "permis": true,
    "raison": null
  },
  "synchronisation": {
    "verrouille": false,
    "derniere": "2026-12-06T06:00:00.000Z"
  },
  "historique": [
    {
      "le": "2026-12-06T09:12:00.000Z",
      "par": "a.dupont",
      "motif": "Revue annuelle, comme le comité l'a décidé",
      "changements": [
        {
          "cle": "delaiRevueMois",
          "avant": 18,
          "apres": 12
        }
      ]
    },
    {
      "le": "2026-09-02T14:30:00.000Z",
      "par": "a.dupont",
      "motif": null,
      "changements": [
        {
          "cle": "delaiRevueMois",
          "avant": 12,
          "apres": 18
        }
      ]
    }
  ],
  "noms": {}
}

export const ecranSeuilsLecteur: EcranSeuilsApi = {
  "seuils": {
    "prioriteRefonte": {
      "adequationMax": 3
    },
    "delaiRevueMois": 12,
    "horizonFinSupportMois": 6,
    "synchronisationAuto": true
  },
  "defauts": {
    "prioriteRefonte": {
      "adequationMax": 3
    },
    "delaiRevueMois": 12,
    "horizonFinSupportMois": 6,
    "synchronisationAuto": true
  },
  "source": "fichier",
  "erreur": null,
  "modifier": {
    "permis": false,
    "raison": "role"
  },
  "synchronisation": {
    "verrouille": false,
    "derniere": "2026-12-06T06:00:00.000Z"
  },
  "historique": [
    {
      "le": "2026-12-06T09:12:00.000Z",
      "par": "a.dupont",
      "motif": "Revue annuelle, comme le comité l'a décidé",
      "changements": [
        {
          "cle": "delaiRevueMois",
          "avant": 18,
          "apres": 12
        }
      ]
    },
    {
      "le": "2026-09-02T14:30:00.000Z",
      "par": "a.dupont",
      "motif": null,
      "changements": [
        {
          "cle": "delaiRevueMois",
          "avant": 12,
          "apres": 18
        }
      ]
    }
  ],
  "noms": {}
}

export const apercuSeuils: ApercuSeuilsApi = {
  "actuel": {
    "haute": 3,
    "moyenne": 1,
    "basse": 0,
    "sansPriorite": 4,
    "aRevoir": 2,
    "finProche": 3
  },
  "apercu": {
    "haute": 3,
    "moyenne": 3,
    "basse": 0,
    "sansPriorite": 2,
    "aRevoir": 8,
    "finProche": 3
  },
  "ecart": {
    "haute": 0,
    "moyenne": 2,
    "basse": 0,
    "sansPriorite": -2,
    "aRevoir": 6,
    "finProche": 0
  },
  "erreur": null
}

export const apercuSeuilsRefus: ApercuSeuilsApi = {
  "actuel": {
    "haute": 3,
    "moyenne": 1,
    "basse": 0,
    "sansPriorite": 4,
    "aRevoir": 2,
    "finProche": 3
  },
  "apercu": null,
  "ecart": null,
  "erreur": {
    "chemin": "prioriteRefonte.adequationMax",
    "detail": "valeur_invalide"
  }
}
