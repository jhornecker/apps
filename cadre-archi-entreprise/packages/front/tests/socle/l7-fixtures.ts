// Généré par packages/application/tests/l7-fixtures.test.ts (sorties des requêtes sur le monde fictif) : ne pas modifier à la main.
import type { EcranTechnologiesApi, RechercheProduitsApi } from '~/utils/technologies'

export const ecranRattachement: EcranTechnologiesApi = {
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
          "technologie": "TEC-014",
          "titre": "Apache Tomcat",
          "categorie": "socle_execution",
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
          "rattachement": "manuel",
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
        },
        {
          "technologie": "TEC-013",
          "titre": "Taurus",
          "categorie": "autre",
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
        }
      ]
    }
  ],
  "lignesFiltrees": 19,
  "compteurs": {
    "technologies": 13,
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
      "technologie": "TEC-014",
      "titre": "Apache Tomcat",
      "produitEndoflife": null,
      "produitPropose": "apache-tomcat",
      "cycle": null,
      "etat": "a_saisir",
      "finRetenue": null,
      "motif": null
    },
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
      "technologie": "TEC-013",
      "titre": "Taurus",
      "produitEndoflife": null,
      "produitPropose": "taurus",
      "cycle": null,
      "etat": "a_saisir",
      "finRetenue": null,
      "motif": null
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
      "etat": "verifiee",
      "raison": null,
      "ancienne": false,
      "lueLe": "2026-12-07T06:00:00.000Z",
      "nombre": 9
    },
    "compteurs": {
      "nonRattachees": 5,
      "manuelles": 1,
      "rattachees": 7
    },
    "lignes": [
      {
        "technologie": "TEC-014",
        "titre": "Apache Tomcat",
        "categorie": "socle_execution",
        "etat": "non_rattachee",
        "produitEndoflife": null,
        "suiviEndoflife": null,
        "proposition": {
          "produit": "apache-tomcat",
          "verifie": true,
          "exacte": true
        },
        "fin": {
          "le": null,
          "atteinte": false,
          "enAttente": false
        }
      },
      {
        "technologie": "TEC-006",
        "titre": "GED documentaire",
        "categorie": "progiciel",
        "etat": "non_rattachee",
        "produitEndoflife": null,
        "suiviEndoflife": null,
        "proposition": null,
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
        "proposition": null,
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
        "etat": "manuel",
        "produitEndoflife": null,
        "suiviEndoflife": "manuel",
        "proposition": null,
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
        "proposition": null,
        "fin": {
          "le": "2028-06-30",
          "atteinte": false,
          "enAttente": false
        }
      },
      {
        "technologie": "TEC-013",
        "titre": "Taurus",
        "categorie": "autre",
        "etat": "non_rattachee",
        "produitEndoflife": null,
        "suiviEndoflife": null,
        "proposition": null,
        "fin": {
          "le": null,
          "atteinte": false,
          "enAttente": false
        }
      }
    ]
  },
  "aTraiter": {
    "total": 7,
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
        "technologie": "TEC-014",
        "titre": "Apache Tomcat",
        "cycle": null,
        "raison": {
          "code": "proposition_approchee",
          "parametres": {
            "produit": "apache-tomcat"
          }
        },
        "applications": [],
        "proposition": {
          "produit": "apache-tomcat",
          "verifie": true,
          "exacte": true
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
        "technologie": "TEC-006",
        "titre": "GED documentaire",
        "cycle": null,
        "raison": {
          "code": "sans_proposition",
          "parametres": {
            "produit": null
          }
        },
        "applications": [],
        "proposition": null,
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
          "code": "sans_proposition",
          "parametres": {
            "produit": null
          }
        },
        "applications": [],
        "proposition": null,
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
          "code": "sans_proposition",
          "parametres": {
            "produit": null
          }
        },
        "applications": [],
        "proposition": null,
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
        "technologie": "TEC-013",
        "titre": "Taurus",
        "cycle": null,
        "raison": {
          "code": "sans_proposition",
          "parametres": {
            "produit": null
          }
        },
        "applications": [],
        "proposition": null,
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

export const ecranRattachementRattachees: EcranTechnologiesApi = {
  "filtres": {
    "categorie": null,
    "position": null,
    "fin": null,
    "q": "",
    "rattachement": "rattachee"
  },
  "tri": null,
  "groupes": [
    {
      "categorie": "socle_execution",
      "lignes": [
        {
          "technologie": "TEC-014",
          "titre": "Apache Tomcat",
          "categorie": "socle_execution",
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
          "rattachement": "manuel",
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
        },
        {
          "technologie": "TEC-013",
          "titre": "Taurus",
          "categorie": "autre",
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
        }
      ]
    }
  ],
  "lignesFiltrees": 19,
  "compteurs": {
    "technologies": 13,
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
      "technologie": "TEC-014",
      "titre": "Apache Tomcat",
      "produitEndoflife": null,
      "produitPropose": "apache-tomcat",
      "cycle": null,
      "etat": "a_saisir",
      "finRetenue": null,
      "motif": null
    },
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
      "technologie": "TEC-013",
      "titre": "Taurus",
      "produitEndoflife": null,
      "produitPropose": "taurus",
      "cycle": null,
      "etat": "a_saisir",
      "finRetenue": null,
      "motif": null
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
      "etat": "verifiee",
      "raison": null,
      "ancienne": false,
      "lueLe": "2026-12-07T06:00:00.000Z",
      "nombre": 9
    },
    "compteurs": {
      "nonRattachees": 5,
      "manuelles": 1,
      "rattachees": 7
    },
    "lignes": [
      {
        "technologie": "TEC-014",
        "titre": "Apache Tomcat",
        "categorie": "socle_execution",
        "etat": "non_rattachee",
        "produitEndoflife": null,
        "suiviEndoflife": null,
        "proposition": {
          "produit": "apache-tomcat",
          "verifie": true,
          "exacte": true
        },
        "fin": {
          "le": null,
          "atteinte": false,
          "enAttente": false
        }
      },
      {
        "technologie": "TEC-006",
        "titre": "GED documentaire",
        "categorie": "progiciel",
        "etat": "non_rattachee",
        "produitEndoflife": null,
        "suiviEndoflife": null,
        "proposition": null,
        "fin": {
          "le": "2029-06-30",
          "atteinte": false,
          "enAttente": false
        }
      },
      {
        "technologie": "TEC-008",
        "titre": "Java",
        "categorie": "socle_execution",
        "etat": "rattachee",
        "produitEndoflife": "java",
        "suiviEndoflife": null,
        "proposition": null,
        "fin": {
          "le": "2026-11-30",
          "atteinte": false,
          "enAttente": true
        }
      },
      {
        "technologie": "TEC-010",
        "titre": "Kafka",
        "categorie": "integration_plateforme",
        "etat": "non_rattachee",
        "produitEndoflife": null,
        "suiviEndoflife": null,
        "proposition": null,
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
        "etat": "manuel",
        "produitEndoflife": null,
        "suiviEndoflife": "manuel",
        "proposition": null,
        "fin": {
          "le": null,
          "atteinte": false,
          "enAttente": false
        }
      },
      {
        "technologie": "TEC-001",
        "titre": "Node.js",
        "categorie": "socle_execution",
        "etat": "rattachee",
        "produitEndoflife": "nodejs",
        "suiviEndoflife": null,
        "proposition": null,
        "fin": {
          "le": "2026-04-30",
          "atteinte": false,
          "enAttente": true
        }
      },
      {
        "technologie": "TEC-004",
        "titre": "Oracle Database",
        "categorie": "base_de_donnees",
        "etat": "rattachee",
        "produitEndoflife": "oracle-database",
        "suiviEndoflife": null,
        "proposition": null,
        "fin": {
          "le": "2030-12-31",
          "atteinte": false,
          "enAttente": true
        }
      },
      {
        "technologie": "TEC-002",
        "titre": "PostgreSQL",
        "categorie": "base_de_donnees",
        "etat": "rattachee",
        "produitEndoflife": "postgresql",
        "suiviEndoflife": null,
        "proposition": null,
        "fin": {
          "le": "2027-11-11",
          "atteinte": false,
          "enAttente": true
        }
      },
      {
        "technologie": "TEC-003",
        "titre": "Progiciel ERP",
        "categorie": "progiciel",
        "etat": "non_rattachee",
        "produitEndoflife": null,
        "suiviEndoflife": null,
        "proposition": null,
        "fin": {
          "le": "2028-06-30",
          "atteinte": false,
          "enAttente": false
        }
      },
      {
        "technologie": "TEC-012",
        "titre": "Redis",
        "categorie": "integration_plateforme",
        "etat": "rattachee",
        "produitEndoflife": "redis",
        "suiviEndoflife": null,
        "proposition": null,
        "fin": {
          "le": null,
          "atteinte": false,
          "enAttente": true
        }
      },
      {
        "technologie": "TEC-013",
        "titre": "Taurus",
        "categorie": "autre",
        "etat": "non_rattachee",
        "produitEndoflife": null,
        "suiviEndoflife": null,
        "proposition": null,
        "fin": {
          "le": null,
          "atteinte": false,
          "enAttente": false
        }
      },
      {
        "technologie": "TEC-005",
        "titre": "Vue",
        "categorie": "framework",
        "etat": "rattachee",
        "produitEndoflife": "vue",
        "suiviEndoflife": null,
        "proposition": null,
        "fin": {
          "le": null,
          "atteinte": false,
          "enAttente": true
        }
      },
      {
        "technologie": "TEC-009",
        "titre": "Windows Server",
        "categorie": "systeme",
        "etat": "rattachee",
        "produitEndoflife": "windows-server",
        "suiviEndoflife": null,
        "proposition": null,
        "fin": {
          "le": "2027-01-12",
          "atteinte": false,
          "enAttente": true
        }
      }
    ]
  },
  "aTraiter": {
    "total": 7,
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
        "technologie": "TEC-014",
        "titre": "Apache Tomcat",
        "cycle": null,
        "raison": {
          "code": "proposition_approchee",
          "parametres": {
            "produit": "apache-tomcat"
          }
        },
        "applications": [],
        "proposition": {
          "produit": "apache-tomcat",
          "verifie": true,
          "exacte": true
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
        "technologie": "TEC-006",
        "titre": "GED documentaire",
        "cycle": null,
        "raison": {
          "code": "sans_proposition",
          "parametres": {
            "produit": null
          }
        },
        "applications": [],
        "proposition": null,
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
          "code": "sans_proposition",
          "parametres": {
            "produit": null
          }
        },
        "applications": [],
        "proposition": null,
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
          "code": "sans_proposition",
          "parametres": {
            "produit": null
          }
        },
        "applications": [],
        "proposition": null,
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
        "technologie": "TEC-013",
        "titre": "Taurus",
        "cycle": null,
        "raison": {
          "code": "sans_proposition",
          "parametres": {
            "produit": null
          }
        },
        "applications": [],
        "proposition": null,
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

export const ecranRattachementLecteur: EcranTechnologiesApi = {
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
          "technologie": "TEC-014",
          "titre": "Apache Tomcat",
          "categorie": "socle_execution",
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
          "rattachement": "manuel",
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
        },
        {
          "technologie": "TEC-013",
          "titre": "Taurus",
          "categorie": "autre",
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
        }
      ]
    }
  ],
  "lignesFiltrees": 19,
  "compteurs": {
    "technologies": 13,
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
      "technologie": "TEC-014",
      "titre": "Apache Tomcat",
      "produitEndoflife": null,
      "produitPropose": "apache-tomcat",
      "cycle": null,
      "etat": "a_saisir",
      "finRetenue": null,
      "motif": null
    },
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
      "technologie": "TEC-013",
      "titre": "Taurus",
      "produitEndoflife": null,
      "produitPropose": "taurus",
      "cycle": null,
      "etat": "a_saisir",
      "finRetenue": null,
      "motif": null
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
      "etat": "verifiee",
      "raison": null,
      "ancienne": false,
      "lueLe": "2026-12-07T06:00:00.000Z",
      "nombre": 9
    },
    "compteurs": {
      "nonRattachees": 5,
      "manuelles": 1,
      "rattachees": 7
    },
    "lignes": [
      {
        "technologie": "TEC-014",
        "titre": "Apache Tomcat",
        "categorie": "socle_execution",
        "etat": "non_rattachee",
        "produitEndoflife": null,
        "suiviEndoflife": null,
        "proposition": {
          "produit": "apache-tomcat",
          "verifie": true,
          "exacte": true
        },
        "fin": {
          "le": null,
          "atteinte": false,
          "enAttente": false
        }
      },
      {
        "technologie": "TEC-006",
        "titre": "GED documentaire",
        "categorie": "progiciel",
        "etat": "non_rattachee",
        "produitEndoflife": null,
        "suiviEndoflife": null,
        "proposition": null,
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
        "proposition": null,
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
        "etat": "manuel",
        "produitEndoflife": null,
        "suiviEndoflife": "manuel",
        "proposition": null,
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
        "proposition": null,
        "fin": {
          "le": "2028-06-30",
          "atteinte": false,
          "enAttente": false
        }
      },
      {
        "technologie": "TEC-013",
        "titre": "Taurus",
        "categorie": "autre",
        "etat": "non_rattachee",
        "produitEndoflife": null,
        "suiviEndoflife": null,
        "proposition": null,
        "fin": {
          "le": null,
          "atteinte": false,
          "enAttente": false
        }
      }
    ]
  },
  "aTraiter": {
    "total": 7,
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
        "technologie": "TEC-014",
        "titre": "Apache Tomcat",
        "cycle": null,
        "raison": {
          "code": "proposition_approchee",
          "parametres": {
            "produit": "apache-tomcat"
          }
        },
        "applications": [],
        "proposition": {
          "produit": "apache-tomcat",
          "verifie": true,
          "exacte": true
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
        "technologie": "TEC-006",
        "titre": "GED documentaire",
        "cycle": null,
        "raison": {
          "code": "sans_proposition",
          "parametres": {
            "produit": null
          }
        },
        "applications": [],
        "proposition": null,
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
          "code": "sans_proposition",
          "parametres": {
            "produit": null
          }
        },
        "applications": [],
        "proposition": null,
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
          "code": "sans_proposition",
          "parametres": {
            "produit": null
          }
        },
        "applications": [],
        "proposition": null,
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
        "technologie": "TEC-013",
        "titre": "Taurus",
        "cycle": null,
        "raison": {
          "code": "sans_proposition",
          "parametres": {
            "produit": null
          }
        },
        "applications": [],
        "proposition": null,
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

export const ecranRattachementLibre: EcranTechnologiesApi = {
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
          "technologie": "TEC-014",
          "titre": "Apache Tomcat",
          "categorie": "socle_execution",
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
          "rattachement": "manuel",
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
        },
        {
          "technologie": "TEC-013",
          "titre": "Taurus",
          "categorie": "autre",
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
        }
      ]
    }
  ],
  "lignesFiltrees": 19,
  "compteurs": {
    "technologies": 13,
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
    "etat": "inactif",
    "verrouille": true,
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
      "technologie": "TEC-014",
      "titre": "Apache Tomcat",
      "produitEndoflife": null,
      "produitPropose": "apache-tomcat",
      "cycle": null,
      "etat": "a_saisir",
      "finRetenue": null,
      "motif": null
    },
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
      "technologie": "TEC-013",
      "titre": "Taurus",
      "produitEndoflife": null,
      "produitPropose": "taurus",
      "cycle": null,
      "etat": "a_saisir",
      "finRetenue": null,
      "motif": null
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
      "raison": "desactivee",
      "ancienne": false,
      "lueLe": null,
      "nombre": null
    },
    "compteurs": {
      "nonRattachees": 5,
      "manuelles": 1,
      "rattachees": 7
    },
    "lignes": [
      {
        "technologie": "TEC-014",
        "titre": "Apache Tomcat",
        "categorie": "socle_execution",
        "etat": "non_rattachee",
        "produitEndoflife": null,
        "suiviEndoflife": null,
        "proposition": {
          "produit": "apache-tomcat",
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
        "etat": "manuel",
        "produitEndoflife": null,
        "suiviEndoflife": "manuel",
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
      },
      {
        "technologie": "TEC-013",
        "titre": "Taurus",
        "categorie": "autre",
        "etat": "non_rattachee",
        "produitEndoflife": null,
        "suiviEndoflife": null,
        "proposition": {
          "produit": "taurus",
          "verifie": false,
          "exacte": false
        },
        "fin": {
          "le": null,
          "atteinte": false,
          "enAttente": false
        }
      }
    ]
  },
  "aTraiter": {
    "total": 7,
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
        "technologie": "TEC-014",
        "titre": "Apache Tomcat",
        "cycle": null,
        "raison": {
          "code": "proposition_approchee",
          "parametres": {
            "produit": "apache-tomcat"
          }
        },
        "applications": [],
        "proposition": {
          "produit": "apache-tomcat",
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
      },
      {
        "type": "rattachement",
        "technologie": "TEC-013",
        "titre": "Taurus",
        "cycle": null,
        "raison": {
          "code": "proposition_approchee",
          "parametres": {
            "produit": "taurus"
          }
        },
        "applications": [],
        "proposition": {
          "produit": "taurus",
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
      "permis": false,
      "raison": "desactivee"
    }
  }
}

export const ecranRattachementIndisponible: EcranTechnologiesApi = {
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
          "technologie": "TEC-014",
          "titre": "Apache Tomcat",
          "categorie": "socle_execution",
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
          "rattachement": "manuel",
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
        },
        {
          "technologie": "TEC-013",
          "titre": "Taurus",
          "categorie": "autre",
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
        }
      ]
    }
  ],
  "lignesFiltrees": 19,
  "compteurs": {
    "technologies": 13,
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
      "technologie": "TEC-014",
      "titre": "Apache Tomcat",
      "produitEndoflife": null,
      "produitPropose": "apache-tomcat",
      "cycle": null,
      "etat": "a_saisir",
      "finRetenue": null,
      "motif": null
    },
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
      "technologie": "TEC-013",
      "titre": "Taurus",
      "produitEndoflife": null,
      "produitPropose": "taurus",
      "cycle": null,
      "etat": "a_saisir",
      "finRetenue": null,
      "motif": null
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
      "nonRattachees": 5,
      "manuelles": 1,
      "rattachees": 7
    },
    "lignes": [
      {
        "technologie": "TEC-014",
        "titre": "Apache Tomcat",
        "categorie": "socle_execution",
        "etat": "non_rattachee",
        "produitEndoflife": null,
        "suiviEndoflife": null,
        "proposition": {
          "produit": "apache-tomcat",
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
        "etat": "manuel",
        "produitEndoflife": null,
        "suiviEndoflife": "manuel",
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
      },
      {
        "technologie": "TEC-013",
        "titre": "Taurus",
        "categorie": "autre",
        "etat": "non_rattachee",
        "produitEndoflife": null,
        "suiviEndoflife": null,
        "proposition": {
          "produit": "taurus",
          "verifie": false,
          "exacte": false
        },
        "fin": {
          "le": null,
          "atteinte": false,
          "enAttente": false
        }
      }
    ]
  },
  "aTraiter": {
    "total": 7,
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
        "technologie": "TEC-014",
        "titre": "Apache Tomcat",
        "cycle": null,
        "raison": {
          "code": "proposition_approchee",
          "parametres": {
            "produit": "apache-tomcat"
          }
        },
        "applications": [],
        "proposition": {
          "produit": "apache-tomcat",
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
      },
      {
        "type": "rattachement",
        "technologie": "TEC-013",
        "titre": "Taurus",
        "cycle": null,
        "raison": {
          "code": "proposition_approchee",
          "parametres": {
            "produit": "taurus"
          }
        },
        "applications": [],
        "proposition": {
          "produit": "taurus",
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

export const ecranNonRattachees: EcranTechnologiesApi = {
  "filtres": {
    "categorie": null,
    "position": null,
    "fin": null,
    "q": "",
    "rattachement": "non_rattachee"
  },
  "tri": null,
  "groupes": [
    {
      "categorie": "socle_execution",
      "lignes": [
        {
          "technologie": "TEC-014",
          "titre": "Apache Tomcat",
          "categorie": "socle_execution",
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
          "technologie": "TEC-013",
          "titre": "Taurus",
          "categorie": "autre",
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
        }
      ]
    }
  ],
  "lignesFiltrees": 5,
  "compteurs": {
    "technologies": 13,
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
      "technologie": "TEC-014",
      "titre": "Apache Tomcat",
      "produitEndoflife": null,
      "produitPropose": "apache-tomcat",
      "cycle": null,
      "etat": "a_saisir",
      "finRetenue": null,
      "motif": null
    },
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
      "technologie": "TEC-013",
      "titre": "Taurus",
      "produitEndoflife": null,
      "produitPropose": "taurus",
      "cycle": null,
      "etat": "a_saisir",
      "finRetenue": null,
      "motif": null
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
      "etat": "verifiee",
      "raison": null,
      "ancienne": false,
      "lueLe": "2026-12-07T06:00:00.000Z",
      "nombre": 9
    },
    "compteurs": {
      "nonRattachees": 5,
      "manuelles": 1,
      "rattachees": 7
    },
    "lignes": [
      {
        "technologie": "TEC-014",
        "titre": "Apache Tomcat",
        "categorie": "socle_execution",
        "etat": "non_rattachee",
        "produitEndoflife": null,
        "suiviEndoflife": null,
        "proposition": {
          "produit": "apache-tomcat",
          "verifie": true,
          "exacte": true
        },
        "fin": {
          "le": null,
          "atteinte": false,
          "enAttente": false
        }
      },
      {
        "technologie": "TEC-006",
        "titre": "GED documentaire",
        "categorie": "progiciel",
        "etat": "non_rattachee",
        "produitEndoflife": null,
        "suiviEndoflife": null,
        "proposition": null,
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
        "proposition": null,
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
        "etat": "manuel",
        "produitEndoflife": null,
        "suiviEndoflife": "manuel",
        "proposition": null,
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
        "proposition": null,
        "fin": {
          "le": "2028-06-30",
          "atteinte": false,
          "enAttente": false
        }
      },
      {
        "technologie": "TEC-013",
        "titre": "Taurus",
        "categorie": "autre",
        "etat": "non_rattachee",
        "produitEndoflife": null,
        "suiviEndoflife": null,
        "proposition": null,
        "fin": {
          "le": null,
          "atteinte": false,
          "enAttente": false
        }
      }
    ]
  },
  "aTraiter": {
    "total": 7,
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
        "technologie": "TEC-014",
        "titre": "Apache Tomcat",
        "cycle": null,
        "raison": {
          "code": "proposition_approchee",
          "parametres": {
            "produit": "apache-tomcat"
          }
        },
        "applications": [],
        "proposition": {
          "produit": "apache-tomcat",
          "verifie": true,
          "exacte": true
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
        "technologie": "TEC-006",
        "titre": "GED documentaire",
        "cycle": null,
        "raison": {
          "code": "sans_proposition",
          "parametres": {
            "produit": null
          }
        },
        "applications": [],
        "proposition": null,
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
          "code": "sans_proposition",
          "parametres": {
            "produit": null
          }
        },
        "applications": [],
        "proposition": null,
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
          "code": "sans_proposition",
          "parametres": {
            "produit": null
          }
        },
        "applications": [],
        "proposition": null,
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
        "technologie": "TEC-013",
        "titre": "Taurus",
        "cycle": null,
        "raison": {
          "code": "sans_proposition",
          "parametres": {
            "produit": null
          }
        },
        "applications": [],
        "proposition": null,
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

export const rechercheAccentuee: RechercheProduitsApi = {
  "liste": {
    "etat": "verifiee",
    "raison": null,
    "ancienne": false
  },
  "proposition": {
    "produit": "redis",
    "verifie": true,
    "exacte": true
  },
  "resultats": [
    "redis"
  ],
  "connu": true,
  "retenu": "redis",
  "vouliezVousDire": []
}

export const rechercheProposition: RechercheProduitsApi = {
  "liste": {
    "etat": "verifiee",
    "raison": null,
    "ancienne": false
  },
  "proposition": {
    "produit": "nodejs",
    "verifie": true,
    "exacte": true
  },
  "resultats": [
    "nodejs"
  ],
  "connu": false,
  "retenu": null,
  "vouliezVousDire": [
    "nodejs"
  ]
}

export const rechercheInconnue: RechercheProduitsApi = {
  "liste": {
    "etat": "verifiee",
    "raison": null,
    "ancienne": false
  },
  "proposition": {
    "produit": "nodejs",
    "verifie": true,
    "exacte": true
  },
  "resultats": [],
  "connu": false,
  "retenu": null,
  "vouliezVousDire": [
    "nodejs"
  ]
}

export const rechercheVide: RechercheProduitsApi = {
  "liste": {
    "etat": "verifiee",
    "raison": null,
    "ancienne": false
  },
  "proposition": {
    "produit": "apache-tomcat",
    "verifie": true,
    "exacte": true
  },
  "resultats": [
    "apache-tomcat"
  ],
  "connu": false,
  "retenu": null,
  "vouliezVousDire": []
}

export const rechercheSansProposition: RechercheProduitsApi = {
  "liste": {
    "etat": "verifiee",
    "raison": null,
    "ancienne": false
  },
  "proposition": null,
  "resultats": [],
  "connu": false,
  "retenu": null,
  "vouliezVousDire": []
}

export const rechercheLibre: RechercheProduitsApi = {
  "liste": {
    "etat": "libre",
    "raison": "indisponible",
    "ancienne": false
  },
  "proposition": {
    "produit": "nodejs",
    "verifie": false,
    "exacte": false
  },
  "resultats": [],
  "connu": true,
  "retenu": "nodejs",
  "vouliezVousDire": []
}
