// Généré par packages/application/tests/l5-fixtures.test.ts (sorties des requêtes sur le monde fictif) : ne pas modifier à la main.
import type { ApercuSeuilsApi, EcranSeuilsApi } from '~/utils/seuils'
import type { EcranTechnologiesApi, LectureTechnologieApi } from '~/utils/technologies'
import type { LectureEvaluationApi, OngletEvaluationsApi } from '~/utils/evaluation'
import type { ArchitectureApi } from '~/utils/notation'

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
      ]
    },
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
          "verifie": false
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
          "verifie": false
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
          "verifie": false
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
          "verifie": false
        },
        "fin": {
          "le": "2028-06-30",
          "atteinte": false,
          "enAttente": false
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
      ]
    },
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
          "verifie": false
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
          "verifie": false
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
          "verifie": false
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
          "verifie": false
        },
        "fin": {
          "le": "2028-06-30",
          "atteinte": false,
          "enAttente": false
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
        "valeurSource": null,
        "synchroniseeLe": null,
        "finModifieeLe": null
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
        "valeurSource": null,
        "synchroniseeLe": null,
        "finModifieeLe": null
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
        "valeurSource": null,
        "synchroniseeLe": null,
        "finModifieeLe": null
      }
    ],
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
      ]
    },
    {
      "cycle": "24",
      "finRetenue": "2028-04-30",
      "finAtteinte": false,
      "niveau": "moins_de_2_ans",
      "applications": []
    },
    {
      "cycle": "20",
      "finRetenue": "2026-04-30",
      "finAtteinte": false,
      "niveau": "hors_support",
      "applications": []
    }
  ],
  "synchroniseeLe": null
}

export const evaluationGraphe: LectureEvaluationApi = {
  "evaluation": {
    "id": "EVA-001",
    "type": "evaluation",
    "statut": "brouillon",
    "graphe": {
      "elements": [
        {
          "cle": "distributeur",
          "type": "acteur",
          "nom": "Distributeur",
          "application": null,
          "description": null,
          "preuve": {
            "source": "Portail-distributeurs-architecture.pptx",
            "repere": "diapositive 2",
            "extrait": "Forme « Distributeur (Internet) »"
          },
          "confiance": "haute"
        },
        {
          "cle": "adv",
          "type": "acteur",
          "nom": "Assistant ADV",
          "application": null,
          "description": null,
          "preuve": {
            "source": "Transcription · design authority du 03/12/2026",
            "repere": "00:12:10",
            "extrait": "L'ADV valide les nouveaux comptes distributeurs dans le portail."
          },
          "confiance": "moyenne"
        },
        {
          "cle": "web",
          "type": "conteneur",
          "nom": "Application web",
          "application": null,
          "description": "SPA",
          "preuve": {
            "source": "Portail-distributeurs-architecture.pptx",
            "repere": "diapositive 3",
            "extrait": "Forme « Front SPA »"
          },
          "confiance": "haute"
        },
        {
          "cle": "api",
          "type": "conteneur",
          "nom": "API commandes",
          "application": null,
          "description": "API REST v2",
          "preuve": {
            "source": "Portail-distributeurs-architecture.pptx",
            "repere": "diapositive 3",
            "extrait": "Forme « API Commandes v2 »"
          },
          "confiance": "haute"
        },
        {
          "cle": "base",
          "type": "conteneur",
          "nom": "Base commandes",
          "application": null,
          "description": "PostgreSQL",
          "preuve": {
            "source": "Portail-distributeurs-architecture.pptx",
            "repere": "diapositive 5",
            "extrait": null
          },
          "confiance": "moyenne"
        },
        {
          "cle": "erp",
          "type": "systeme_externe",
          "nom": "ERP gestion commerciale",
          "application": "APP-001",
          "description": null,
          "preuve": {
            "source": "Portail-distributeurs-architecture.pptx",
            "repere": "diapositive 2",
            "extrait": "Forme « ERP »"
          },
          "confiance": "haute"
        },
        {
          "cle": "bus",
          "type": "systeme_externe",
          "nom": "Plateforme d'échanges",
          "application": "APP-004",
          "description": null,
          "preuve": {
            "source": "Portail-distributeurs-architecture.pptx",
            "repere": "diapositive 2",
            "extrait": "Forme « Bus »"
          },
          "confiance": "haute"
        },
        {
          "cle": "factu",
          "type": "systeme_externe",
          "nom": "Facturation clients",
          "application": "APP-006",
          "description": null,
          "preuve": {
            "source": "Transcription · design authority du 03/12/2026",
            "repere": "00:15:02",
            "extrait": "La facturation s'abonne à CommandeValidée."
          },
          "confiance": "moyenne"
        },
        {
          "cle": "crm",
          "type": "systeme_externe",
          "nom": "CRM ventes",
          "application": "APP-003",
          "description": null,
          "preuve": {
            "source": "Portail-distributeurs-architecture.pptx",
            "repere": "diapositive 2",
            "extrait": "Forme « CRM »"
          },
          "confiance": "haute"
        },
        {
          "cle": "sso",
          "type": "systeme_externe",
          "nom": "Annuaire et SSO",
          "application": "APP-008",
          "description": null,
          "preuve": {
            "source": "Portail-distributeurs-architecture.pptx",
            "repere": "diapositive 3",
            "extrait": "Forme « SSO entreprise »"
          },
          "confiance": "haute"
        }
      ],
      "echanges": [
        {
          "cle": "e1",
          "de": "distributeur",
          "vers": "web",
          "mode": "utilisation",
          "libelle": "Passe et suit ses commandes",
          "preuve": {
            "source": "Portail-distributeurs-architecture.pptx",
            "repere": "diapositive 2",
            "extrait": null
          },
          "confiance": "haute"
        },
        {
          "cle": "e2",
          "de": "adv",
          "vers": "web",
          "mode": "utilisation",
          "libelle": "Valide les comptes",
          "preuve": null,
          "confiance": "moyenne"
        },
        {
          "cle": "e3",
          "de": "web",
          "vers": "api",
          "mode": "api_synchrone",
          "libelle": "REST /v2/commandes",
          "preuve": {
            "source": "Portail-distributeurs-architecture.pptx",
            "repere": "diapositive 3",
            "extrait": "Connecteur « REST v2 »"
          },
          "confiance": "haute"
        },
        {
          "cle": "e4",
          "de": "web",
          "vers": "sso",
          "mode": "api_synchrone",
          "libelle": "Authentification OIDC",
          "preuve": {
            "source": "Portail-distributeurs-architecture.pptx",
            "repere": "diapositive 3",
            "extrait": null
          },
          "confiance": "haute"
        },
        {
          "cle": "e5",
          "de": "api",
          "vers": "erp",
          "mode": "api_synchrone",
          "libelle": "Créer la commande",
          "preuve": {
            "source": "Portail-distributeurs-architecture.pptx",
            "repere": "diapositive 3",
            "extrait": null
          },
          "confiance": "basse"
        },
        {
          "cle": "e6",
          "de": "api",
          "vers": "erp",
          "mode": "api_synchrone",
          "libelle": "Lire les tarifs du distributeur",
          "preuve": {
            "source": "Transcription · design authority du 03/12/2026",
            "repere": "00:16:20",
            "extrait": "Les prix, on les lit encore en direct dans l'ERP."
          },
          "confiance": "haute"
        },
        {
          "cle": "e7",
          "de": "api",
          "vers": "bus",
          "mode": "evenement",
          "libelle": "CommandeValidée",
          "preuve": {
            "source": "Portail-distributeurs-architecture.pptx",
            "repere": "diapositive 4",
            "extrait": null
          },
          "confiance": "haute"
        },
        {
          "cle": "e8",
          "de": "api",
          "vers": "bus",
          "mode": "commande",
          "libelle": "DemandeStock, attend StockRéservé",
          "preuve": {
            "source": "Transcription · design authority du 03/12/2026",
            "repere": "00:26:50",
            "extrait": "On publie DemandeStock sur le bus et on attend la réponse StockRéservé."
          },
          "confiance": "moyenne"
        },
        {
          "cle": "e9",
          "de": "bus",
          "vers": "factu",
          "mode": "evenement",
          "libelle": "Abonnement à CommandeValidée",
          "preuve": null,
          "confiance": "moyenne"
        },
        {
          "cle": "e10",
          "de": "api",
          "vers": "crm",
          "mode": "batch",
          "libelle": "Export nocturne des contacts",
          "preuve": {
            "source": "Portail-distributeurs-architecture.pptx",
            "repere": "diapositive 4",
            "extrait": null
          },
          "confiance": "haute"
        },
        {
          "cle": "e11",
          "de": "api",
          "vers": "base",
          "mode": "api_synchrone",
          "libelle": "SQL",
          "preuve": null,
          "confiance": "moyenne"
        }
      ],
      "contradictions": [
        {
          "cle": "k1",
          "sujet": "Échange API commandes → ERP gestion commerciale (« Créer la commande »)",
          "porteSur": "e5",
          "versions": [
            {
              "source": "Portail-distributeurs-architecture.pptx",
              "repere": "diapositive 3",
              "extrait": "Appel direct de l'API de l'ERP, synchrone."
            },
            {
              "source": "Transcription · design authority du 03/12/2026",
              "repere": "00:14:32",
              "extrait": "Depuis octobre, la commande part sur le bus et l'ERP la consomme."
            }
          ],
          "issue": null,
          "retenue": null,
          "question": null
        },
        {
          "cle": "k2",
          "sujet": "Application mobile terrain (APP-009) : absente du diagramme",
          "porteSur": null,
          "versions": [
            {
              "source": "Portail-distributeurs-architecture.pptx",
              "repere": null,
              "extrait": "Aucune forme ni connecteur ne la mentionne."
            },
            {
              "source": "Transcription · design authority du 03/12/2026",
              "repere": "00:40:12",
              "extrait": "L'appli des commerciaux lit aussi l'API commandes."
            }
          ],
          "issue": null,
          "retenue": null,
          "question": null
        }
      ]
    },
    "grapheValideLe": null,
    "grapheValidePar": null,
    "verdicts": [],
    "valideeLe": null,
    "valideePar": null,
    "propositionsVerdicts": null,
    "titre": "Évaluation d'architecture du 06/12/2026",
    "tags": [],
    "creeLe": "2026-12-06",
    "creePar": "a.durand",
    "modifieLe": "2026-11-28",
    "modifiePar": "a.durand",
    "liens": [
      {
        "type": "porte_sur",
        "cible": "APP-002"
      }
    ],
    "commentaires": [],
    "piecesJointes": [],
    "corps": ""
  },
  "noms": {},
  "application": {
    "id": "APP-002",
    "titre": "Portail distributeurs"
  },
  "architecture": {
    "application": "APP-002",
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
  "applicationsDuGraphe": [
    {
      "id": "APP-001",
      "titre": "ERP gestion commerciale"
    },
    {
      "id": "APP-004",
      "titre": "Plateforme d'échanges"
    },
    {
      "id": "APP-006",
      "titre": "Facturation clients"
    },
    {
      "id": "APP-003",
      "titre": "CRM ventes"
    },
    {
      "id": "APP-008",
      "titre": "Annuaire et SSO"
    }
  ],
  "sources": {
    "citees": [
      "Portail-distributeurs-architecture.pptx",
      "Transcription · design authority du 03/12/2026"
    ],
    "nombre": 3
  },
  "etape": "graphe",
  "schemas": {
    "c1": {
      "largeur": 980,
      "hauteur": 684,
      "noeuds": [
        {
          "cle": "distributeur",
          "nom": "Distributeur",
          "type": "personne",
          "description": "",
          "interne": false,
          "x": 40,
          "y": 232,
          "l": 220,
          "h": 92
        },
        {
          "cle": "adv",
          "nom": "Assistant ADV",
          "type": "personne",
          "description": "",
          "interne": false,
          "x": 40,
          "y": 360,
          "l": 220,
          "h": 92
        },
        {
          "cle": "systeme",
          "nom": "Portail distributeurs",
          "type": "systeme",
          "description": "",
          "interne": true,
          "x": 380,
          "y": 296,
          "l": 220,
          "h": 92
        },
        {
          "cle": "erp",
          "nom": "ERP gestion commerciale",
          "type": "externe",
          "description": "",
          "interne": false,
          "x": 720,
          "y": 40,
          "l": 220,
          "h": 92
        },
        {
          "cle": "bus",
          "nom": "Plateforme d'échanges",
          "type": "externe",
          "description": "",
          "interne": false,
          "x": 720,
          "y": 168,
          "l": 220,
          "h": 92
        },
        {
          "cle": "factu",
          "nom": "Facturation clients",
          "type": "externe",
          "description": "",
          "interne": false,
          "x": 720,
          "y": 296,
          "l": 220,
          "h": 92
        },
        {
          "cle": "crm",
          "nom": "CRM ventes",
          "type": "externe",
          "description": "",
          "interne": false,
          "x": 720,
          "y": 424,
          "l": 220,
          "h": 92
        },
        {
          "cle": "sso",
          "nom": "Annuaire et SSO",
          "type": "externe",
          "description": "",
          "interne": false,
          "x": 720,
          "y": 552,
          "l": 220,
          "h": 92
        }
      ],
      "perimetre": null,
      "liens": [
        {
          "de": "distributeur",
          "vers": "systeme",
          "libelle": "Passe et suit ses commandes",
          "technologie": "",
          "x1": 260,
          "y1": 299,
          "x2": 380,
          "y2": 321,
          "via": null,
          "lx": 320,
          "ly": 310
        },
        {
          "de": "adv",
          "vers": "systeme",
          "libelle": "Valide les comptes",
          "technologie": "",
          "x1": 260,
          "y1": 385,
          "x2": 380,
          "y2": 363,
          "via": null,
          "lx": 320,
          "ly": 374
        },
        {
          "de": "systeme",
          "vers": "sso",
          "libelle": "Authentification OIDC",
          "technologie": "",
          "x1": 551,
          "y1": 388,
          "x2": 769,
          "y2": 552,
          "via": null,
          "lx": 660,
          "ly": 470
        },
        {
          "de": "systeme",
          "vers": "erp",
          "libelle": "Créer la commande",
          "technologie": "",
          "x1": 520,
          "y1": 296,
          "x2": 720,
          "y2": 118,
          "via": {
            "x": 614,
            "y": 149
          },
          "lx": 614,
          "ly": 149
        },
        {
          "de": "systeme",
          "vers": "erp",
          "libelle": "Lire les tarifs du distributeur",
          "technologie": "",
          "x1": 543,
          "y1": 289,
          "x2": 761,
          "y2": 125,
          "via": null,
          "lx": 652,
          "ly": 207
        },
        {
          "de": "systeme",
          "vers": "bus",
          "libelle": "CommandeValidée",
          "technologie": "",
          "x1": 603,
          "y1": 312,
          "x2": 723,
          "y2": 267,
          "via": null,
          "lx": 663,
          "ly": 290
        },
        {
          "de": "systeme",
          "vers": "bus",
          "libelle": "DemandeStock, attend StockRéservé",
          "technologie": "",
          "x1": 597,
          "y1": 289,
          "x2": 717,
          "y2": 244,
          "via": null,
          "lx": 657,
          "ly": 266
        },
        {
          "de": "bus",
          "vers": "factu",
          "libelle": "Abonnement à CommandeValidée",
          "technologie": "",
          "x1": 830,
          "y1": 260,
          "x2": 830,
          "y2": 296,
          "via": null,
          "lx": 830,
          "ly": 278
        },
        {
          "de": "systeme",
          "vers": "crm",
          "libelle": "Export nocturne des contacts",
          "technologie": "",
          "x1": 600,
          "y1": 383,
          "x2": 720,
          "y2": 429,
          "via": null,
          "lx": 660,
          "ly": 406
        }
      ]
    },
    "c2": {
      "largeur": 1716,
      "hauteur": 684,
      "noeuds": [
        {
          "cle": "distributeur",
          "nom": "Distributeur",
          "type": "personne",
          "description": "",
          "interne": false,
          "x": 40,
          "y": 232,
          "l": 220,
          "h": 92
        },
        {
          "cle": "adv",
          "nom": "Assistant ADV",
          "type": "personne",
          "description": "",
          "interne": false,
          "x": 40,
          "y": 360,
          "l": 220,
          "h": 92
        },
        {
          "cle": "web",
          "nom": "Application web",
          "type": "composant",
          "description": "SPA",
          "interne": true,
          "x": 408,
          "y": 311,
          "l": 220,
          "h": 92
        },
        {
          "cle": "api",
          "nom": "API commandes",
          "type": "composant",
          "description": "API REST v2",
          "interne": true,
          "x": 748,
          "y": 311,
          "l": 220,
          "h": 92
        },
        {
          "cle": "base",
          "nom": "Base commandes",
          "type": "composant",
          "description": "PostgreSQL",
          "interne": true,
          "x": 1088,
          "y": 311,
          "l": 220,
          "h": 92
        },
        {
          "cle": "erp",
          "nom": "ERP gestion commerciale",
          "type": "externe",
          "description": "",
          "interne": false,
          "x": 1456,
          "y": 40,
          "l": 220,
          "h": 92
        },
        {
          "cle": "bus",
          "nom": "Plateforme d'échanges",
          "type": "externe",
          "description": "",
          "interne": false,
          "x": 1456,
          "y": 168,
          "l": 220,
          "h": 92
        },
        {
          "cle": "factu",
          "nom": "Facturation clients",
          "type": "externe",
          "description": "",
          "interne": false,
          "x": 1456,
          "y": 296,
          "l": 220,
          "h": 92
        },
        {
          "cle": "crm",
          "nom": "CRM ventes",
          "type": "externe",
          "description": "",
          "interne": false,
          "x": 1456,
          "y": 424,
          "l": 220,
          "h": 92
        },
        {
          "cle": "sso",
          "nom": "Annuaire et SSO",
          "type": "externe",
          "description": "",
          "interne": false,
          "x": 1456,
          "y": 552,
          "l": 220,
          "h": 92
        }
      ],
      "perimetre": {
        "x": 380,
        "y": 253,
        "l": 956,
        "h": 178
      },
      "liens": [
        {
          "de": "distributeur",
          "vers": "web",
          "libelle": "Passe et suit ses commandes",
          "technologie": "",
          "x1": 260,
          "y1": 302,
          "x2": 408,
          "y2": 333,
          "via": null,
          "lx": 334,
          "ly": 318
        },
        {
          "de": "adv",
          "vers": "web",
          "libelle": "Valide les comptes",
          "technologie": "",
          "x1": 260,
          "y1": 391,
          "x2": 408,
          "y2": 372,
          "via": null,
          "lx": 334,
          "ly": 382
        },
        {
          "de": "web",
          "vers": "api",
          "libelle": "REST /v2/commandes",
          "technologie": "",
          "x1": 628,
          "y1": 357,
          "x2": 748,
          "y2": 357,
          "via": null,
          "lx": 688,
          "ly": 357
        },
        {
          "de": "web",
          "vers": "sso",
          "libelle": "Authentification OIDC",
          "technologie": "",
          "x1": 628,
          "y1": 382,
          "x2": 1456,
          "y2": 573,
          "via": null,
          "lx": 1042,
          "ly": 478
        },
        {
          "de": "api",
          "vers": "erp",
          "libelle": "Créer la commande",
          "technologie": "",
          "x1": 965,
          "y1": 305,
          "x2": 1453,
          "y2": 118,
          "via": null,
          "lx": 1209,
          "ly": 212
        },
        {
          "de": "api",
          "vers": "erp",
          "libelle": "Lire les tarifs du distributeur",
          "technologie": "",
          "x1": 971,
          "y1": 325,
          "x2": 1459,
          "y2": 138,
          "via": null,
          "lx": 1215,
          "ly": 231
        },
        {
          "de": "api",
          "vers": "bus",
          "libelle": "CommandeValidée",
          "technologie": "",
          "x1": 966,
          "y1": 325,
          "x2": 1454,
          "y2": 226,
          "via": null,
          "lx": 1210,
          "ly": 275
        },
        {
          "de": "api",
          "vers": "bus",
          "libelle": "DemandeStock, attend StockRéservé",
          "technologie": "",
          "x1": 962,
          "y1": 311,
          "x2": 1456,
          "y2": 212,
          "via": {
            "x": 1196,
            "y": 208
          },
          "lx": 1196,
          "ly": 208
        },
        {
          "de": "bus",
          "vers": "factu",
          "libelle": "Abonnement à CommandeValidée",
          "technologie": "",
          "x1": 1566,
          "y1": 260,
          "x2": 1566,
          "y2": 296,
          "via": null,
          "lx": 1566,
          "ly": 278
        },
        {
          "de": "api",
          "vers": "crm",
          "libelle": "Export nocturne des contacts",
          "technologie": "",
          "x1": 966,
          "y1": 403,
          "x2": 1456,
          "y2": 480,
          "via": {
            "x": 1198,
            "y": 502
          },
          "lx": 1198,
          "ly": 502
        },
        {
          "de": "api",
          "vers": "base",
          "libelle": "SQL",
          "technologie": "",
          "x1": 968,
          "y1": 357,
          "x2": 1088,
          "y2": 357,
          "via": null,
          "lx": 1028,
          "ly": 357
        }
      ]
    }
  },
  "traits": {
    "c1": [
      {
        "mode": "utilisation",
        "enQuestion": false
      },
      {
        "mode": "utilisation",
        "enQuestion": false
      },
      {
        "mode": "api_synchrone",
        "enQuestion": false
      },
      {
        "mode": "api_synchrone",
        "enQuestion": false
      },
      {
        "mode": "api_synchrone",
        "enQuestion": false
      },
      {
        "mode": "evenement",
        "enQuestion": false
      },
      {
        "mode": "commande",
        "enQuestion": false
      },
      {
        "mode": "evenement",
        "enQuestion": false
      },
      {
        "mode": "batch",
        "enQuestion": false
      }
    ],
    "c2": [
      {
        "mode": "utilisation",
        "enQuestion": false
      },
      {
        "mode": "utilisation",
        "enQuestion": false
      },
      {
        "mode": "api_synchrone",
        "enQuestion": false
      },
      {
        "mode": "api_synchrone",
        "enQuestion": false
      },
      {
        "mode": "api_synchrone",
        "enQuestion": false
      },
      {
        "mode": "api_synchrone",
        "enQuestion": false
      },
      {
        "mode": "evenement",
        "enQuestion": false
      },
      {
        "mode": "commande",
        "enQuestion": false
      },
      {
        "mode": "evenement",
        "enQuestion": false
      },
      {
        "mode": "batch",
        "enQuestion": false
      },
      {
        "mode": "api_synchrone",
        "enQuestion": false
      }
    ]
  },
  "familles": [
    {
      "famille": "donnees",
      "regles": [
        {
          "id": "REG-DON-01",
          "titre": "Un référentiel maître par donnée",
          "niveau": "standard_technique",
          "verification": "entretien",
          "critere": "Chaque donnée a un seul système maître identifié.",
          "verdict": null,
          "effectif": null,
          "ncACreer": false,
          "proposition": null,
          "affiche": null,
          "preuveSource": null
        },
        {
          "id": "REG-DON-02",
          "titre": "Données personnelles hébergées dans l'UE",
          "niveau": "standard_technique",
          "verification": "entretien",
          "critere": "Hébergement et sous-traitants situés dans l'Union européenne.",
          "verdict": null,
          "effectif": null,
          "ncACreer": false,
          "proposition": null,
          "affiche": null,
          "preuveSource": null
        }
      ]
    },
    {
      "famille": "integration",
      "regles": [
        {
          "id": "REG-INT-01",
          "titre": "Pas d'intégration point à point",
          "niveau": "principe",
          "verification": "flux",
          "critere": "Tout échange passe par la plateforme d'échanges.",
          "verdict": null,
          "effectif": null,
          "ncACreer": false,
          "proposition": null,
          "affiche": null,
          "preuveSource": null
        },
        {
          "id": "REG-INT-02",
          "titre": "Toute API est décrite en OpenAPI",
          "niveau": "standard_technique",
          "verification": "code",
          "critere": "Une spécification OpenAPI versionnée accompagne chaque API.",
          "verdict": null,
          "effectif": null,
          "ncACreer": false,
          "proposition": null,
          "affiche": null,
          "preuveSource": null
        },
        {
          "id": "REG-INT-03",
          "titre": "Pas de request / reply sur un bus d'événements",
          "niveau": "standard_technique",
          "verification": "flux",
          "critere": "Un échange qui attend une réponse passe par une API, pas par le bus.",
          "verdict": null,
          "effectif": null,
          "ncACreer": false,
          "proposition": null,
          "affiche": null,
          "preuveSource": null
        }
      ]
    },
    {
      "famille": "build",
      "regles": [
        {
          "id": "REG-BLD-01",
          "titre": "Chaîne CI/CD standard",
          "niveau": "standard_technique",
          "verification": "code",
          "critere": "Les builds passent par la chaîne d'intégration continue commune.",
          "verdict": null,
          "effectif": null,
          "ncACreer": false,
          "proposition": null,
          "affiche": null,
          "preuveSource": null
        }
      ]
    },
    {
      "famille": "saas",
      "regles": [
        {
          "id": "REG-SAAS-01",
          "titre": "SSO obligatoire pour tout SaaS",
          "niveau": "standard_technique",
          "verification": "entretien",
          "critere": "Tout SaaS s'authentifie par le SSO de l'entreprise.",
          "verdict": null,
          "effectif": null,
          "ncACreer": false,
          "proposition": null,
          "affiche": null,
          "preuveSource": null
        },
        {
          "id": "REG-SAAS-02",
          "titre": "Clause de réversibilité",
          "niveau": "standard_technique",
          "verification": "entretien",
          "critere": "Tout contrat SaaS prévoit la réversibilité des données.",
          "verdict": null,
          "effectif": null,
          "ncACreer": false,
          "proposition": null,
          "affiche": null,
          "preuveSource": null
        }
      ]
    },
    {
      "famille": "code",
      "regles": [
        {
          "id": "REG-COD-01",
          "titre": "Revue de code et tests automatisés",
          "niveau": "standard_technique",
          "verification": "code",
          "critere": "Aucune livraison sans revue de code ni tests automatisés.",
          "verdict": null,
          "effectif": null,
          "ncACreer": false,
          "proposition": null,
          "affiche": null,
          "preuveSource": null
        }
      ]
    },
    {
      "famille": "securite",
      "regles": [
        {
          "id": "REG-SEC-01",
          "titre": "Chiffrement des données en transit",
          "niveau": "standard_technique",
          "verification": "flux",
          "critere": "TLS 1.2 minimum sur tous les flux.",
          "verdict": null,
          "effectif": null,
          "ncACreer": false,
          "proposition": null,
          "affiche": null,
          "preuveSource": null
        },
        {
          "id": "REG-SEC-02",
          "titre": "Journalisation centralisée des accès",
          "niveau": "standard_technique",
          "verification": "code",
          "critere": "Les accès sont journalisés dans le collecteur central.",
          "verdict": null,
          "effectif": null,
          "ncACreer": false,
          "proposition": null,
          "affiche": null,
          "preuveSource": null
        }
      ]
    }
  ],
  "compteurs": {
    "applicables": 11,
    "conformes": 0,
    "ecarts": 0,
    "aConfirmer": 0,
    "nonApplicables": 0,
    "nonEvaluees": 11
  },
  "compteursAffiches": {
    "applicables": 11,
    "conformes": 0,
    "ecarts": 0,
    "aConfirmer": 0,
    "nonApplicables": 0,
    "nonEvaluees": 11,
    "proposes": 0
  },
  "comptesParFamille": [],
  "contradictionsOuvertes": [
    "k1",
    "k2"
  ],
  "echangesEnQuestion": [],
  "decision": null,
  "gestes": {
    "modifierGraphe": {
      "permis": true,
      "raison": null
    },
    "validerGraphe": {
      "permis": false,
      "raison": "contradictions"
    },
    "verdicts": {
      "permis": false,
      "raison": "graphe_non_valide"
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
      "permis": false,
      "raison": "graphe_non_valide"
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
      "permis": false,
      "raison": "assistant_inactif"
    },
    "propositions": {
      "permis": false,
      "raison": "graphe_non_valide"
    },
    "creerNcPropose": {
      "permis": false,
      "raison": "graphe_non_valide"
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
    "prochaineSeance": {
      "id": "REV-2026-12",
      "titre": "Design authority du 17/12/2026",
      "date": "2026-12-17"
    }
  },
  "propositions": null,
  "propositionArchitecture": null
}

export const evaluationRegles: LectureEvaluationApi = {
  "evaluation": {
    "id": "EVA-002",
    "type": "evaluation",
    "statut": "brouillon",
    "graphe": {
      "elements": [
        {
          "cle": "distributeur",
          "type": "acteur",
          "nom": "Distributeur",
          "application": null,
          "description": null,
          "preuve": {
            "source": "Portail-distributeurs-architecture.pptx",
            "repere": "diapositive 2",
            "extrait": "Forme « Distributeur (Internet) »"
          },
          "confiance": "haute"
        },
        {
          "cle": "adv",
          "type": "acteur",
          "nom": "Assistant ADV",
          "application": null,
          "description": null,
          "preuve": {
            "source": "Transcription · design authority du 03/12/2026",
            "repere": "00:12:10",
            "extrait": "L'ADV valide les nouveaux comptes distributeurs dans le portail."
          },
          "confiance": "moyenne"
        },
        {
          "cle": "web",
          "type": "conteneur",
          "nom": "Application web",
          "application": null,
          "description": "SPA",
          "preuve": {
            "source": "Portail-distributeurs-architecture.pptx",
            "repere": "diapositive 3",
            "extrait": "Forme « Front SPA »"
          },
          "confiance": "haute"
        },
        {
          "cle": "api",
          "type": "conteneur",
          "nom": "API commandes",
          "application": null,
          "description": "API REST v2",
          "preuve": {
            "source": "Portail-distributeurs-architecture.pptx",
            "repere": "diapositive 3",
            "extrait": "Forme « API Commandes v2 »"
          },
          "confiance": "haute"
        },
        {
          "cle": "base",
          "type": "conteneur",
          "nom": "Base commandes",
          "application": null,
          "description": "PostgreSQL",
          "preuve": {
            "source": "Portail-distributeurs-architecture.pptx",
            "repere": "diapositive 5",
            "extrait": null
          },
          "confiance": "moyenne"
        },
        {
          "cle": "erp",
          "type": "systeme_externe",
          "nom": "ERP gestion commerciale",
          "application": "APP-001",
          "description": null,
          "preuve": {
            "source": "Portail-distributeurs-architecture.pptx",
            "repere": "diapositive 2",
            "extrait": "Forme « ERP »"
          },
          "confiance": "haute"
        },
        {
          "cle": "bus",
          "type": "systeme_externe",
          "nom": "Plateforme d'échanges",
          "application": "APP-004",
          "description": null,
          "preuve": {
            "source": "Portail-distributeurs-architecture.pptx",
            "repere": "diapositive 2",
            "extrait": "Forme « Bus »"
          },
          "confiance": "haute"
        },
        {
          "cle": "factu",
          "type": "systeme_externe",
          "nom": "Facturation clients",
          "application": "APP-006",
          "description": null,
          "preuve": {
            "source": "Transcription · design authority du 03/12/2026",
            "repere": "00:15:02",
            "extrait": "La facturation s'abonne à CommandeValidée."
          },
          "confiance": "moyenne"
        },
        {
          "cle": "crm",
          "type": "systeme_externe",
          "nom": "CRM ventes",
          "application": "APP-003",
          "description": null,
          "preuve": {
            "source": "Portail-distributeurs-architecture.pptx",
            "repere": "diapositive 2",
            "extrait": "Forme « CRM »"
          },
          "confiance": "haute"
        },
        {
          "cle": "sso",
          "type": "systeme_externe",
          "nom": "Annuaire et SSO",
          "application": "APP-008",
          "description": null,
          "preuve": {
            "source": "Portail-distributeurs-architecture.pptx",
            "repere": "diapositive 3",
            "extrait": "Forme « SSO entreprise »"
          },
          "confiance": "haute"
        }
      ],
      "echanges": [
        {
          "cle": "e1",
          "de": "distributeur",
          "vers": "web",
          "mode": "utilisation",
          "libelle": "Passe et suit ses commandes",
          "preuve": {
            "source": "Portail-distributeurs-architecture.pptx",
            "repere": "diapositive 2",
            "extrait": null
          },
          "confiance": "haute"
        },
        {
          "cle": "e2",
          "de": "adv",
          "vers": "web",
          "mode": "utilisation",
          "libelle": "Valide les comptes",
          "preuve": null,
          "confiance": "moyenne"
        },
        {
          "cle": "e3",
          "de": "web",
          "vers": "api",
          "mode": "api_synchrone",
          "libelle": "REST /v2/commandes",
          "preuve": {
            "source": "Portail-distributeurs-architecture.pptx",
            "repere": "diapositive 3",
            "extrait": "Connecteur « REST v2 »"
          },
          "confiance": "haute"
        },
        {
          "cle": "e4",
          "de": "web",
          "vers": "sso",
          "mode": "api_synchrone",
          "libelle": "Authentification OIDC",
          "preuve": {
            "source": "Portail-distributeurs-architecture.pptx",
            "repere": "diapositive 3",
            "extrait": null
          },
          "confiance": "haute"
        },
        {
          "cle": "e5",
          "de": "api",
          "vers": "erp",
          "mode": "api_synchrone",
          "libelle": "Créer la commande",
          "preuve": {
            "source": "Portail-distributeurs-architecture.pptx",
            "repere": "diapositive 3",
            "extrait": null
          },
          "confiance": "basse"
        },
        {
          "cle": "e6",
          "de": "api",
          "vers": "erp",
          "mode": "api_synchrone",
          "libelle": "Lire les tarifs du distributeur",
          "preuve": {
            "source": "Transcription · design authority du 03/12/2026",
            "repere": "00:16:20",
            "extrait": "Les prix, on les lit encore en direct dans l'ERP."
          },
          "confiance": "haute"
        },
        {
          "cle": "e7",
          "de": "api",
          "vers": "bus",
          "mode": "evenement",
          "libelle": "CommandeValidée",
          "preuve": {
            "source": "Portail-distributeurs-architecture.pptx",
            "repere": "diapositive 4",
            "extrait": null
          },
          "confiance": "haute"
        },
        {
          "cle": "e8",
          "de": "api",
          "vers": "bus",
          "mode": "commande",
          "libelle": "DemandeStock, attend StockRéservé",
          "preuve": {
            "source": "Transcription · design authority du 03/12/2026",
            "repere": "00:26:50",
            "extrait": "On publie DemandeStock sur le bus et on attend la réponse StockRéservé."
          },
          "confiance": "moyenne"
        },
        {
          "cle": "e9",
          "de": "bus",
          "vers": "factu",
          "mode": "evenement",
          "libelle": "Abonnement à CommandeValidée",
          "preuve": null,
          "confiance": "moyenne"
        },
        {
          "cle": "e10",
          "de": "api",
          "vers": "crm",
          "mode": "batch",
          "libelle": "Export nocturne des contacts",
          "preuve": {
            "source": "Portail-distributeurs-architecture.pptx",
            "repere": "diapositive 4",
            "extrait": null
          },
          "confiance": "haute"
        },
        {
          "cle": "e11",
          "de": "api",
          "vers": "base",
          "mode": "api_synchrone",
          "libelle": "SQL",
          "preuve": null,
          "confiance": "moyenne"
        }
      ],
      "contradictions": [
        {
          "cle": "k1",
          "sujet": "Échange API commandes → ERP gestion commerciale (« Créer la commande »)",
          "porteSur": "e5",
          "versions": [
            {
              "source": "Portail-distributeurs-architecture.pptx",
              "repere": "diapositive 3",
              "extrait": "Appel direct de l'API de l'ERP, synchrone."
            },
            {
              "source": "Transcription · design authority du 03/12/2026",
              "repere": "00:14:32",
              "extrait": "Depuis octobre, la commande part sur le bus et l'ERP la consomme."
            }
          ],
          "issue": "question",
          "retenue": null,
          "question": "La création de commande passe-t-elle encore en direct par l'ERP ?"
        },
        {
          "cle": "k2",
          "sujet": "Application mobile terrain (APP-009) : absente du diagramme",
          "porteSur": null,
          "versions": [
            {
              "source": "Portail-distributeurs-architecture.pptx",
              "repere": null,
              "extrait": "Aucune forme ni connecteur ne la mentionne."
            },
            {
              "source": "Transcription · design authority du 03/12/2026",
              "repere": "00:40:12",
              "extrait": "L'appli des commerciaux lit aussi l'API commandes."
            }
          ],
          "issue": "ignoree",
          "retenue": null,
          "question": null
        }
      ]
    },
    "grapheValideLe": "2026-12-05",
    "grapheValidePar": "a.durand",
    "verdicts": [
      {
        "regle": "REG-INT-01",
        "statut": "ecart",
        "gravite": "moyenne",
        "question": null,
        "raison": null,
        "explication": "L'API commandes lit les tarifs directement dans l'ERP (APP-001), sans passer par la plateforme.",
        "preuve": {
          "source": "Transcription · design authority du 03/12/2026",
          "repere": "00:16:20",
          "extrait": "Les prix, on les lit encore en direct dans l'ERP."
        },
        "appui": "e6",
        "nc": null,
        "par": "a.durand",
        "le": "2026-12-05"
      },
      {
        "regle": "REG-INT-02",
        "statut": "conforme",
        "gravite": null,
        "question": null,
        "raison": null,
        "explication": null,
        "preuve": {
          "source": "Portail-distributeurs-architecture.pptx",
          "repere": "diapositive 4",
          "extrait": "Contrat : openapi-commandes-v2.yaml"
        },
        "appui": null,
        "nc": null,
        "par": "a.durand",
        "le": "2026-12-05"
      },
      {
        "regle": "REG-INT-03",
        "statut": "ecart",
        "gravite": "moyenne",
        "question": null,
        "raison": null,
        "explication": "L'API commandes publie DemandeStock et attend StockRéservé sur la plateforme d'échanges.",
        "preuve": null,
        "appui": "e8",
        "nc": null,
        "par": "a.durand",
        "le": "2026-12-05"
      },
      {
        "regle": "REG-DON-01",
        "statut": "ecart",
        "gravite": "mineure",
        "question": null,
        "raison": null,
        "explication": "Les contacts sont créés dans le portail et dans le CRM (APP-003).",
        "preuve": null,
        "appui": null,
        "nc": "NC-001",
        "par": "a.durand",
        "le": "2026-12-05"
      },
      {
        "regle": "REG-DON-02",
        "statut": "conforme",
        "gravite": null,
        "question": null,
        "raison": null,
        "explication": null,
        "preuve": null,
        "appui": null,
        "nc": null,
        "par": "a.durand",
        "le": "2026-12-05"
      },
      {
        "regle": "REG-SEC-01",
        "statut": "conforme",
        "gravite": null,
        "question": null,
        "raison": null,
        "explication": null,
        "preuve": null,
        "appui": "e5",
        "nc": null,
        "par": "a.durand",
        "le": "2026-12-05"
      },
      {
        "regle": "REG-SEC-02",
        "statut": "conforme",
        "gravite": null,
        "question": null,
        "raison": null,
        "explication": null,
        "preuve": null,
        "appui": null,
        "nc": null,
        "par": "a.durand",
        "le": "2026-12-05"
      },
      {
        "regle": "REG-COD-01",
        "statut": "a_confirmer",
        "gravite": null,
        "question": "Le module de tarification a-t-il des tests automatisés aujourd'hui ?",
        "raison": null,
        "explication": null,
        "preuve": null,
        "appui": null,
        "nc": null,
        "par": "a.durand",
        "le": "2026-12-05"
      },
      {
        "regle": "REG-BLD-01",
        "statut": "a_confirmer",
        "gravite": null,
        "question": "Le portail est-il construit et déployé par la chaîne commune ?",
        "raison": null,
        "explication": null,
        "preuve": null,
        "appui": null,
        "nc": null,
        "par": "a.durand",
        "le": "2026-12-05"
      },
      {
        "regle": "REG-SAAS-01",
        "statut": "non_applicable",
        "gravite": null,
        "question": null,
        "raison": "APP-002 est un développement, pas un SaaS.",
        "explication": null,
        "preuve": null,
        "appui": null,
        "nc": null,
        "par": "a.durand",
        "le": "2026-12-05"
      },
      {
        "regle": "REG-SAAS-02",
        "statut": "non_applicable",
        "gravite": null,
        "question": null,
        "raison": "APP-002 est un développement, pas un SaaS.",
        "explication": null,
        "preuve": null,
        "appui": null,
        "nc": null,
        "par": "a.durand",
        "le": "2026-12-05"
      }
    ],
    "valideeLe": null,
    "valideePar": null,
    "propositionsVerdicts": null,
    "titre": "Évaluation d'architecture du 04/12/2026",
    "tags": [],
    "creeLe": "2026-12-04",
    "creePar": "a.durand",
    "modifieLe": "2026-11-28",
    "modifiePar": "a.durand",
    "liens": [
      {
        "type": "porte_sur",
        "cible": "APP-002"
      }
    ],
    "commentaires": [],
    "piecesJointes": [],
    "corps": ""
  },
  "noms": {},
  "application": {
    "id": "APP-002",
    "titre": "Portail distributeurs"
  },
  "architecture": {
    "application": "APP-002",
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
  "applicationsDuGraphe": [
    {
      "id": "APP-001",
      "titre": "ERP gestion commerciale"
    },
    {
      "id": "APP-004",
      "titre": "Plateforme d'échanges"
    },
    {
      "id": "APP-006",
      "titre": "Facturation clients"
    },
    {
      "id": "APP-003",
      "titre": "CRM ventes"
    },
    {
      "id": "APP-008",
      "titre": "Annuaire et SSO"
    }
  ],
  "sources": {
    "citees": [
      "Portail-distributeurs-architecture.pptx",
      "Transcription · design authority du 03/12/2026"
    ],
    "nombre": 3
  },
  "etape": "verdicts",
  "schemas": {
    "c1": {
      "largeur": 980,
      "hauteur": 684,
      "noeuds": [
        {
          "cle": "distributeur",
          "nom": "Distributeur",
          "type": "personne",
          "description": "",
          "interne": false,
          "x": 40,
          "y": 232,
          "l": 220,
          "h": 92
        },
        {
          "cle": "adv",
          "nom": "Assistant ADV",
          "type": "personne",
          "description": "",
          "interne": false,
          "x": 40,
          "y": 360,
          "l": 220,
          "h": 92
        },
        {
          "cle": "systeme",
          "nom": "Portail distributeurs",
          "type": "systeme",
          "description": "",
          "interne": true,
          "x": 380,
          "y": 296,
          "l": 220,
          "h": 92
        },
        {
          "cle": "erp",
          "nom": "ERP gestion commerciale",
          "type": "externe",
          "description": "",
          "interne": false,
          "x": 720,
          "y": 40,
          "l": 220,
          "h": 92
        },
        {
          "cle": "bus",
          "nom": "Plateforme d'échanges",
          "type": "externe",
          "description": "",
          "interne": false,
          "x": 720,
          "y": 168,
          "l": 220,
          "h": 92
        },
        {
          "cle": "factu",
          "nom": "Facturation clients",
          "type": "externe",
          "description": "",
          "interne": false,
          "x": 720,
          "y": 296,
          "l": 220,
          "h": 92
        },
        {
          "cle": "crm",
          "nom": "CRM ventes",
          "type": "externe",
          "description": "",
          "interne": false,
          "x": 720,
          "y": 424,
          "l": 220,
          "h": 92
        },
        {
          "cle": "sso",
          "nom": "Annuaire et SSO",
          "type": "externe",
          "description": "",
          "interne": false,
          "x": 720,
          "y": 552,
          "l": 220,
          "h": 92
        }
      ],
      "perimetre": null,
      "liens": [
        {
          "de": "distributeur",
          "vers": "systeme",
          "libelle": "Passe et suit ses commandes",
          "technologie": "",
          "x1": 260,
          "y1": 299,
          "x2": 380,
          "y2": 321,
          "via": null,
          "lx": 320,
          "ly": 310
        },
        {
          "de": "adv",
          "vers": "systeme",
          "libelle": "Valide les comptes",
          "technologie": "",
          "x1": 260,
          "y1": 385,
          "x2": 380,
          "y2": 363,
          "via": null,
          "lx": 320,
          "ly": 374
        },
        {
          "de": "systeme",
          "vers": "sso",
          "libelle": "Authentification OIDC",
          "technologie": "",
          "x1": 551,
          "y1": 388,
          "x2": 769,
          "y2": 552,
          "via": null,
          "lx": 660,
          "ly": 470
        },
        {
          "de": "systeme",
          "vers": "erp",
          "libelle": "Créer la commande",
          "technologie": "",
          "x1": 520,
          "y1": 296,
          "x2": 720,
          "y2": 118,
          "via": {
            "x": 614,
            "y": 149
          },
          "lx": 614,
          "ly": 149
        },
        {
          "de": "systeme",
          "vers": "erp",
          "libelle": "Lire les tarifs du distributeur",
          "technologie": "",
          "x1": 543,
          "y1": 289,
          "x2": 761,
          "y2": 125,
          "via": null,
          "lx": 652,
          "ly": 207
        },
        {
          "de": "systeme",
          "vers": "bus",
          "libelle": "CommandeValidée",
          "technologie": "",
          "x1": 603,
          "y1": 312,
          "x2": 723,
          "y2": 267,
          "via": null,
          "lx": 663,
          "ly": 290
        },
        {
          "de": "systeme",
          "vers": "bus",
          "libelle": "DemandeStock, attend StockRéservé",
          "technologie": "",
          "x1": 597,
          "y1": 289,
          "x2": 717,
          "y2": 244,
          "via": null,
          "lx": 657,
          "ly": 266
        },
        {
          "de": "bus",
          "vers": "factu",
          "libelle": "Abonnement à CommandeValidée",
          "technologie": "",
          "x1": 830,
          "y1": 260,
          "x2": 830,
          "y2": 296,
          "via": null,
          "lx": 830,
          "ly": 278
        },
        {
          "de": "systeme",
          "vers": "crm",
          "libelle": "Export nocturne des contacts",
          "technologie": "",
          "x1": 600,
          "y1": 383,
          "x2": 720,
          "y2": 429,
          "via": null,
          "lx": 660,
          "ly": 406
        }
      ]
    },
    "c2": {
      "largeur": 1716,
      "hauteur": 684,
      "noeuds": [
        {
          "cle": "distributeur",
          "nom": "Distributeur",
          "type": "personne",
          "description": "",
          "interne": false,
          "x": 40,
          "y": 232,
          "l": 220,
          "h": 92
        },
        {
          "cle": "adv",
          "nom": "Assistant ADV",
          "type": "personne",
          "description": "",
          "interne": false,
          "x": 40,
          "y": 360,
          "l": 220,
          "h": 92
        },
        {
          "cle": "web",
          "nom": "Application web",
          "type": "composant",
          "description": "SPA",
          "interne": true,
          "x": 408,
          "y": 311,
          "l": 220,
          "h": 92
        },
        {
          "cle": "api",
          "nom": "API commandes",
          "type": "composant",
          "description": "API REST v2",
          "interne": true,
          "x": 748,
          "y": 311,
          "l": 220,
          "h": 92
        },
        {
          "cle": "base",
          "nom": "Base commandes",
          "type": "composant",
          "description": "PostgreSQL",
          "interne": true,
          "x": 1088,
          "y": 311,
          "l": 220,
          "h": 92
        },
        {
          "cle": "erp",
          "nom": "ERP gestion commerciale",
          "type": "externe",
          "description": "",
          "interne": false,
          "x": 1456,
          "y": 40,
          "l": 220,
          "h": 92
        },
        {
          "cle": "bus",
          "nom": "Plateforme d'échanges",
          "type": "externe",
          "description": "",
          "interne": false,
          "x": 1456,
          "y": 168,
          "l": 220,
          "h": 92
        },
        {
          "cle": "factu",
          "nom": "Facturation clients",
          "type": "externe",
          "description": "",
          "interne": false,
          "x": 1456,
          "y": 296,
          "l": 220,
          "h": 92
        },
        {
          "cle": "crm",
          "nom": "CRM ventes",
          "type": "externe",
          "description": "",
          "interne": false,
          "x": 1456,
          "y": 424,
          "l": 220,
          "h": 92
        },
        {
          "cle": "sso",
          "nom": "Annuaire et SSO",
          "type": "externe",
          "description": "",
          "interne": false,
          "x": 1456,
          "y": 552,
          "l": 220,
          "h": 92
        }
      ],
      "perimetre": {
        "x": 380,
        "y": 253,
        "l": 956,
        "h": 178
      },
      "liens": [
        {
          "de": "distributeur",
          "vers": "web",
          "libelle": "Passe et suit ses commandes",
          "technologie": "",
          "x1": 260,
          "y1": 302,
          "x2": 408,
          "y2": 333,
          "via": null,
          "lx": 334,
          "ly": 318
        },
        {
          "de": "adv",
          "vers": "web",
          "libelle": "Valide les comptes",
          "technologie": "",
          "x1": 260,
          "y1": 391,
          "x2": 408,
          "y2": 372,
          "via": null,
          "lx": 334,
          "ly": 382
        },
        {
          "de": "web",
          "vers": "api",
          "libelle": "REST /v2/commandes",
          "technologie": "",
          "x1": 628,
          "y1": 357,
          "x2": 748,
          "y2": 357,
          "via": null,
          "lx": 688,
          "ly": 357
        },
        {
          "de": "web",
          "vers": "sso",
          "libelle": "Authentification OIDC",
          "technologie": "",
          "x1": 628,
          "y1": 382,
          "x2": 1456,
          "y2": 573,
          "via": null,
          "lx": 1042,
          "ly": 478
        },
        {
          "de": "api",
          "vers": "erp",
          "libelle": "Créer la commande",
          "technologie": "",
          "x1": 965,
          "y1": 305,
          "x2": 1453,
          "y2": 118,
          "via": null,
          "lx": 1209,
          "ly": 212
        },
        {
          "de": "api",
          "vers": "erp",
          "libelle": "Lire les tarifs du distributeur",
          "technologie": "",
          "x1": 971,
          "y1": 325,
          "x2": 1459,
          "y2": 138,
          "via": null,
          "lx": 1215,
          "ly": 231
        },
        {
          "de": "api",
          "vers": "bus",
          "libelle": "CommandeValidée",
          "technologie": "",
          "x1": 966,
          "y1": 325,
          "x2": 1454,
          "y2": 226,
          "via": null,
          "lx": 1210,
          "ly": 275
        },
        {
          "de": "api",
          "vers": "bus",
          "libelle": "DemandeStock, attend StockRéservé",
          "technologie": "",
          "x1": 962,
          "y1": 311,
          "x2": 1456,
          "y2": 212,
          "via": {
            "x": 1196,
            "y": 208
          },
          "lx": 1196,
          "ly": 208
        },
        {
          "de": "bus",
          "vers": "factu",
          "libelle": "Abonnement à CommandeValidée",
          "technologie": "",
          "x1": 1566,
          "y1": 260,
          "x2": 1566,
          "y2": 296,
          "via": null,
          "lx": 1566,
          "ly": 278
        },
        {
          "de": "api",
          "vers": "crm",
          "libelle": "Export nocturne des contacts",
          "technologie": "",
          "x1": 966,
          "y1": 403,
          "x2": 1456,
          "y2": 480,
          "via": {
            "x": 1198,
            "y": 502
          },
          "lx": 1198,
          "ly": 502
        },
        {
          "de": "api",
          "vers": "base",
          "libelle": "SQL",
          "technologie": "",
          "x1": 968,
          "y1": 357,
          "x2": 1088,
          "y2": 357,
          "via": null,
          "lx": 1028,
          "ly": 357
        }
      ]
    }
  },
  "traits": {
    "c1": [
      {
        "mode": "utilisation",
        "enQuestion": false
      },
      {
        "mode": "utilisation",
        "enQuestion": false
      },
      {
        "mode": "api_synchrone",
        "enQuestion": false
      },
      {
        "mode": "api_synchrone",
        "enQuestion": true
      },
      {
        "mode": "api_synchrone",
        "enQuestion": false
      },
      {
        "mode": "evenement",
        "enQuestion": false
      },
      {
        "mode": "commande",
        "enQuestion": false
      },
      {
        "mode": "evenement",
        "enQuestion": false
      },
      {
        "mode": "batch",
        "enQuestion": false
      }
    ],
    "c2": [
      {
        "mode": "utilisation",
        "enQuestion": false
      },
      {
        "mode": "utilisation",
        "enQuestion": false
      },
      {
        "mode": "api_synchrone",
        "enQuestion": false
      },
      {
        "mode": "api_synchrone",
        "enQuestion": false
      },
      {
        "mode": "api_synchrone",
        "enQuestion": true
      },
      {
        "mode": "api_synchrone",
        "enQuestion": false
      },
      {
        "mode": "evenement",
        "enQuestion": false
      },
      {
        "mode": "commande",
        "enQuestion": false
      },
      {
        "mode": "evenement",
        "enQuestion": false
      },
      {
        "mode": "batch",
        "enQuestion": false
      },
      {
        "mode": "api_synchrone",
        "enQuestion": false
      }
    ]
  },
  "familles": [
    {
      "famille": "donnees",
      "regles": [
        {
          "id": "REG-DON-01",
          "titre": "Un référentiel maître par donnée",
          "niveau": "standard_technique",
          "verification": "entretien",
          "critere": "Chaque donnée a un seul système maître identifié.",
          "verdict": {
            "regle": "REG-DON-01",
            "statut": "ecart",
            "gravite": "mineure",
            "question": null,
            "raison": null,
            "explication": "Les contacts sont créés dans le portail et dans le CRM (APP-003).",
            "preuve": null,
            "appui": null,
            "nc": "NC-001",
            "par": "a.durand",
            "le": "2026-12-05"
          },
          "effectif": "ecart",
          "ncACreer": false,
          "proposition": null,
          "affiche": "ecart",
          "preuveSource": null
        },
        {
          "id": "REG-DON-02",
          "titre": "Données personnelles hébergées dans l'UE",
          "niveau": "standard_technique",
          "verification": "entretien",
          "critere": "Hébergement et sous-traitants situés dans l'Union européenne.",
          "verdict": {
            "regle": "REG-DON-02",
            "statut": "conforme",
            "gravite": null,
            "question": null,
            "raison": null,
            "explication": null,
            "preuve": null,
            "appui": null,
            "nc": null,
            "par": "a.durand",
            "le": "2026-12-05"
          },
          "effectif": "conforme",
          "ncACreer": false,
          "proposition": null,
          "affiche": "conforme",
          "preuveSource": null
        }
      ]
    },
    {
      "famille": "integration",
      "regles": [
        {
          "id": "REG-INT-01",
          "titre": "Pas d'intégration point à point",
          "niveau": "principe",
          "verification": "flux",
          "critere": "Tout échange passe par la plateforme d'échanges.",
          "verdict": {
            "regle": "REG-INT-01",
            "statut": "ecart",
            "gravite": "moyenne",
            "question": null,
            "raison": null,
            "explication": "L'API commandes lit les tarifs directement dans l'ERP (APP-001), sans passer par la plateforme.",
            "preuve": {
              "source": "Transcription · design authority du 03/12/2026",
              "repere": "00:16:20",
              "extrait": "Les prix, on les lit encore en direct dans l'ERP."
            },
            "appui": "e6",
            "nc": null,
            "par": "a.durand",
            "le": "2026-12-05"
          },
          "effectif": "ecart",
          "ncACreer": true,
          "proposition": null,
          "affiche": "ecart",
          "preuveSource": null
        },
        {
          "id": "REG-INT-02",
          "titre": "Toute API est décrite en OpenAPI",
          "niveau": "standard_technique",
          "verification": "code",
          "critere": "Une spécification OpenAPI versionnée accompagne chaque API.",
          "verdict": {
            "regle": "REG-INT-02",
            "statut": "conforme",
            "gravite": null,
            "question": null,
            "raison": null,
            "explication": null,
            "preuve": {
              "source": "Portail-distributeurs-architecture.pptx",
              "repere": "diapositive 4",
              "extrait": "Contrat : openapi-commandes-v2.yaml"
            },
            "appui": null,
            "nc": null,
            "par": "a.durand",
            "le": "2026-12-05"
          },
          "effectif": "conforme",
          "ncACreer": false,
          "proposition": null,
          "affiche": "conforme",
          "preuveSource": null
        },
        {
          "id": "REG-INT-03",
          "titre": "Pas de request / reply sur un bus d'événements",
          "niveau": "standard_technique",
          "verification": "flux",
          "critere": "Un échange qui attend une réponse passe par une API, pas par le bus.",
          "verdict": {
            "regle": "REG-INT-03",
            "statut": "ecart",
            "gravite": "moyenne",
            "question": null,
            "raison": null,
            "explication": "L'API commandes publie DemandeStock et attend StockRéservé sur la plateforme d'échanges.",
            "preuve": null,
            "appui": "e8",
            "nc": null,
            "par": "a.durand",
            "le": "2026-12-05"
          },
          "effectif": "ecart",
          "ncACreer": true,
          "proposition": null,
          "affiche": "ecart",
          "preuveSource": null
        }
      ]
    },
    {
      "famille": "build",
      "regles": [
        {
          "id": "REG-BLD-01",
          "titre": "Chaîne CI/CD standard",
          "niveau": "standard_technique",
          "verification": "code",
          "critere": "Les builds passent par la chaîne d'intégration continue commune.",
          "verdict": {
            "regle": "REG-BLD-01",
            "statut": "a_confirmer",
            "gravite": null,
            "question": "Le portail est-il construit et déployé par la chaîne commune ?",
            "raison": null,
            "explication": null,
            "preuve": null,
            "appui": null,
            "nc": null,
            "par": "a.durand",
            "le": "2026-12-05"
          },
          "effectif": "a_confirmer",
          "ncACreer": false,
          "proposition": null,
          "affiche": "a_confirmer",
          "preuveSource": null
        }
      ]
    },
    {
      "famille": "saas",
      "regles": [
        {
          "id": "REG-SAAS-01",
          "titre": "SSO obligatoire pour tout SaaS",
          "niveau": "standard_technique",
          "verification": "entretien",
          "critere": "Tout SaaS s'authentifie par le SSO de l'entreprise.",
          "verdict": {
            "regle": "REG-SAAS-01",
            "statut": "non_applicable",
            "gravite": null,
            "question": null,
            "raison": "APP-002 est un développement, pas un SaaS.",
            "explication": null,
            "preuve": null,
            "appui": null,
            "nc": null,
            "par": "a.durand",
            "le": "2026-12-05"
          },
          "effectif": "non_applicable",
          "ncACreer": false,
          "proposition": null,
          "affiche": "non_applicable",
          "preuveSource": null
        },
        {
          "id": "REG-SAAS-02",
          "titre": "Clause de réversibilité",
          "niveau": "standard_technique",
          "verification": "entretien",
          "critere": "Tout contrat SaaS prévoit la réversibilité des données.",
          "verdict": {
            "regle": "REG-SAAS-02",
            "statut": "non_applicable",
            "gravite": null,
            "question": null,
            "raison": "APP-002 est un développement, pas un SaaS.",
            "explication": null,
            "preuve": null,
            "appui": null,
            "nc": null,
            "par": "a.durand",
            "le": "2026-12-05"
          },
          "effectif": "non_applicable",
          "ncACreer": false,
          "proposition": null,
          "affiche": "non_applicable",
          "preuveSource": null
        }
      ]
    },
    {
      "famille": "code",
      "regles": [
        {
          "id": "REG-COD-01",
          "titre": "Revue de code et tests automatisés",
          "niveau": "standard_technique",
          "verification": "code",
          "critere": "Aucune livraison sans revue de code ni tests automatisés.",
          "verdict": {
            "regle": "REG-COD-01",
            "statut": "a_confirmer",
            "gravite": null,
            "question": "Le module de tarification a-t-il des tests automatisés aujourd'hui ?",
            "raison": null,
            "explication": null,
            "preuve": null,
            "appui": null,
            "nc": null,
            "par": "a.durand",
            "le": "2026-12-05"
          },
          "effectif": "a_confirmer",
          "ncACreer": false,
          "proposition": null,
          "affiche": "a_confirmer",
          "preuveSource": null
        }
      ]
    },
    {
      "famille": "securite",
      "regles": [
        {
          "id": "REG-SEC-01",
          "titre": "Chiffrement des données en transit",
          "niveau": "standard_technique",
          "verification": "flux",
          "critere": "TLS 1.2 minimum sur tous les flux.",
          "verdict": {
            "regle": "REG-SEC-01",
            "statut": "conforme",
            "gravite": null,
            "question": null,
            "raison": null,
            "explication": null,
            "preuve": null,
            "appui": "e5",
            "nc": null,
            "par": "a.durand",
            "le": "2026-12-05"
          },
          "effectif": "a_confirmer",
          "ncACreer": false,
          "proposition": null,
          "affiche": "a_confirmer",
          "preuveSource": null
        },
        {
          "id": "REG-SEC-02",
          "titre": "Journalisation centralisée des accès",
          "niveau": "standard_technique",
          "verification": "code",
          "critere": "Les accès sont journalisés dans le collecteur central.",
          "verdict": {
            "regle": "REG-SEC-02",
            "statut": "conforme",
            "gravite": null,
            "question": null,
            "raison": null,
            "explication": null,
            "preuve": null,
            "appui": null,
            "nc": null,
            "par": "a.durand",
            "le": "2026-12-05"
          },
          "effectif": "conforme",
          "ncACreer": false,
          "proposition": null,
          "affiche": "conforme",
          "preuveSource": null
        }
      ]
    }
  ],
  "compteurs": {
    "applicables": 9,
    "conformes": 3,
    "ecarts": 3,
    "aConfirmer": 3,
    "nonApplicables": 2,
    "nonEvaluees": 0
  },
  "compteursAffiches": {
    "applicables": 9,
    "conformes": 3,
    "ecarts": 3,
    "aConfirmer": 3,
    "nonApplicables": 2,
    "nonEvaluees": 0,
    "proposes": 0
  },
  "comptesParFamille": [
    {
      "famille": "donnees",
      "conformes": 1,
      "ecarts": 1,
      "aConfirmer": 0,
      "nonApplicables": 0
    },
    {
      "famille": "integration",
      "conformes": 1,
      "ecarts": 2,
      "aConfirmer": 0,
      "nonApplicables": 0
    },
    {
      "famille": "build",
      "conformes": 0,
      "ecarts": 0,
      "aConfirmer": 1,
      "nonApplicables": 0
    },
    {
      "famille": "saas",
      "conformes": 0,
      "ecarts": 0,
      "aConfirmer": 0,
      "nonApplicables": 2
    },
    {
      "famille": "code",
      "conformes": 0,
      "ecarts": 0,
      "aConfirmer": 1,
      "nonApplicables": 0
    },
    {
      "famille": "securite",
      "conformes": 1,
      "ecarts": 0,
      "aConfirmer": 1,
      "nonApplicables": 0
    }
  ],
  "contradictionsOuvertes": [],
  "echangesEnQuestion": [
    "e5"
  ],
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
      "permis": true,
      "raison": null
    },
    "redigerAdr": {
      "permis": true,
      "raison": null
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
      "permis": false,
      "raison": "assistant_inactif"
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
    "nc": 2,
    "questions": 3,
    "points": 6,
    "prochaineSeance": {
      "id": "REV-2026-12",
      "titre": "Design authority du 17/12/2026",
      "date": "2026-12-17"
    }
  },
  "propositions": null,
  "propositionArchitecture": null
}

export const evaluationLecteur: LectureEvaluationApi = {
  "evaluation": {
    "id": "EVA-002",
    "type": "evaluation",
    "statut": "brouillon",
    "graphe": {
      "elements": [
        {
          "cle": "distributeur",
          "type": "acteur",
          "nom": "Distributeur",
          "application": null,
          "description": null,
          "preuve": {
            "source": "Portail-distributeurs-architecture.pptx",
            "repere": "diapositive 2",
            "extrait": "Forme « Distributeur (Internet) »"
          },
          "confiance": "haute"
        },
        {
          "cle": "adv",
          "type": "acteur",
          "nom": "Assistant ADV",
          "application": null,
          "description": null,
          "preuve": {
            "source": "Transcription · design authority du 03/12/2026",
            "repere": "00:12:10",
            "extrait": "L'ADV valide les nouveaux comptes distributeurs dans le portail."
          },
          "confiance": "moyenne"
        },
        {
          "cle": "web",
          "type": "conteneur",
          "nom": "Application web",
          "application": null,
          "description": "SPA",
          "preuve": {
            "source": "Portail-distributeurs-architecture.pptx",
            "repere": "diapositive 3",
            "extrait": "Forme « Front SPA »"
          },
          "confiance": "haute"
        },
        {
          "cle": "api",
          "type": "conteneur",
          "nom": "API commandes",
          "application": null,
          "description": "API REST v2",
          "preuve": {
            "source": "Portail-distributeurs-architecture.pptx",
            "repere": "diapositive 3",
            "extrait": "Forme « API Commandes v2 »"
          },
          "confiance": "haute"
        },
        {
          "cle": "base",
          "type": "conteneur",
          "nom": "Base commandes",
          "application": null,
          "description": "PostgreSQL",
          "preuve": {
            "source": "Portail-distributeurs-architecture.pptx",
            "repere": "diapositive 5",
            "extrait": null
          },
          "confiance": "moyenne"
        },
        {
          "cle": "erp",
          "type": "systeme_externe",
          "nom": "ERP gestion commerciale",
          "application": "APP-001",
          "description": null,
          "preuve": {
            "source": "Portail-distributeurs-architecture.pptx",
            "repere": "diapositive 2",
            "extrait": "Forme « ERP »"
          },
          "confiance": "haute"
        },
        {
          "cle": "bus",
          "type": "systeme_externe",
          "nom": "Plateforme d'échanges",
          "application": "APP-004",
          "description": null,
          "preuve": {
            "source": "Portail-distributeurs-architecture.pptx",
            "repere": "diapositive 2",
            "extrait": "Forme « Bus »"
          },
          "confiance": "haute"
        },
        {
          "cle": "factu",
          "type": "systeme_externe",
          "nom": "Facturation clients",
          "application": "APP-006",
          "description": null,
          "preuve": {
            "source": "Transcription · design authority du 03/12/2026",
            "repere": "00:15:02",
            "extrait": "La facturation s'abonne à CommandeValidée."
          },
          "confiance": "moyenne"
        },
        {
          "cle": "crm",
          "type": "systeme_externe",
          "nom": "CRM ventes",
          "application": "APP-003",
          "description": null,
          "preuve": {
            "source": "Portail-distributeurs-architecture.pptx",
            "repere": "diapositive 2",
            "extrait": "Forme « CRM »"
          },
          "confiance": "haute"
        },
        {
          "cle": "sso",
          "type": "systeme_externe",
          "nom": "Annuaire et SSO",
          "application": "APP-008",
          "description": null,
          "preuve": {
            "source": "Portail-distributeurs-architecture.pptx",
            "repere": "diapositive 3",
            "extrait": "Forme « SSO entreprise »"
          },
          "confiance": "haute"
        }
      ],
      "echanges": [
        {
          "cle": "e1",
          "de": "distributeur",
          "vers": "web",
          "mode": "utilisation",
          "libelle": "Passe et suit ses commandes",
          "preuve": {
            "source": "Portail-distributeurs-architecture.pptx",
            "repere": "diapositive 2",
            "extrait": null
          },
          "confiance": "haute"
        },
        {
          "cle": "e2",
          "de": "adv",
          "vers": "web",
          "mode": "utilisation",
          "libelle": "Valide les comptes",
          "preuve": null,
          "confiance": "moyenne"
        },
        {
          "cle": "e3",
          "de": "web",
          "vers": "api",
          "mode": "api_synchrone",
          "libelle": "REST /v2/commandes",
          "preuve": {
            "source": "Portail-distributeurs-architecture.pptx",
            "repere": "diapositive 3",
            "extrait": "Connecteur « REST v2 »"
          },
          "confiance": "haute"
        },
        {
          "cle": "e4",
          "de": "web",
          "vers": "sso",
          "mode": "api_synchrone",
          "libelle": "Authentification OIDC",
          "preuve": {
            "source": "Portail-distributeurs-architecture.pptx",
            "repere": "diapositive 3",
            "extrait": null
          },
          "confiance": "haute"
        },
        {
          "cle": "e5",
          "de": "api",
          "vers": "erp",
          "mode": "api_synchrone",
          "libelle": "Créer la commande",
          "preuve": {
            "source": "Portail-distributeurs-architecture.pptx",
            "repere": "diapositive 3",
            "extrait": null
          },
          "confiance": "basse"
        },
        {
          "cle": "e6",
          "de": "api",
          "vers": "erp",
          "mode": "api_synchrone",
          "libelle": "Lire les tarifs du distributeur",
          "preuve": {
            "source": "Transcription · design authority du 03/12/2026",
            "repere": "00:16:20",
            "extrait": "Les prix, on les lit encore en direct dans l'ERP."
          },
          "confiance": "haute"
        },
        {
          "cle": "e7",
          "de": "api",
          "vers": "bus",
          "mode": "evenement",
          "libelle": "CommandeValidée",
          "preuve": {
            "source": "Portail-distributeurs-architecture.pptx",
            "repere": "diapositive 4",
            "extrait": null
          },
          "confiance": "haute"
        },
        {
          "cle": "e8",
          "de": "api",
          "vers": "bus",
          "mode": "commande",
          "libelle": "DemandeStock, attend StockRéservé",
          "preuve": {
            "source": "Transcription · design authority du 03/12/2026",
            "repere": "00:26:50",
            "extrait": "On publie DemandeStock sur le bus et on attend la réponse StockRéservé."
          },
          "confiance": "moyenne"
        },
        {
          "cle": "e9",
          "de": "bus",
          "vers": "factu",
          "mode": "evenement",
          "libelle": "Abonnement à CommandeValidée",
          "preuve": null,
          "confiance": "moyenne"
        },
        {
          "cle": "e10",
          "de": "api",
          "vers": "crm",
          "mode": "batch",
          "libelle": "Export nocturne des contacts",
          "preuve": {
            "source": "Portail-distributeurs-architecture.pptx",
            "repere": "diapositive 4",
            "extrait": null
          },
          "confiance": "haute"
        },
        {
          "cle": "e11",
          "de": "api",
          "vers": "base",
          "mode": "api_synchrone",
          "libelle": "SQL",
          "preuve": null,
          "confiance": "moyenne"
        }
      ],
      "contradictions": [
        {
          "cle": "k1",
          "sujet": "Échange API commandes → ERP gestion commerciale (« Créer la commande »)",
          "porteSur": "e5",
          "versions": [
            {
              "source": "Portail-distributeurs-architecture.pptx",
              "repere": "diapositive 3",
              "extrait": "Appel direct de l'API de l'ERP, synchrone."
            },
            {
              "source": "Transcription · design authority du 03/12/2026",
              "repere": "00:14:32",
              "extrait": "Depuis octobre, la commande part sur le bus et l'ERP la consomme."
            }
          ],
          "issue": "question",
          "retenue": null,
          "question": "La création de commande passe-t-elle encore en direct par l'ERP ?"
        },
        {
          "cle": "k2",
          "sujet": "Application mobile terrain (APP-009) : absente du diagramme",
          "porteSur": null,
          "versions": [
            {
              "source": "Portail-distributeurs-architecture.pptx",
              "repere": null,
              "extrait": "Aucune forme ni connecteur ne la mentionne."
            },
            {
              "source": "Transcription · design authority du 03/12/2026",
              "repere": "00:40:12",
              "extrait": "L'appli des commerciaux lit aussi l'API commandes."
            }
          ],
          "issue": "ignoree",
          "retenue": null,
          "question": null
        }
      ]
    },
    "grapheValideLe": "2026-12-05",
    "grapheValidePar": "a.durand",
    "verdicts": [
      {
        "regle": "REG-INT-01",
        "statut": "ecart",
        "gravite": "moyenne",
        "question": null,
        "raison": null,
        "explication": "L'API commandes lit les tarifs directement dans l'ERP (APP-001), sans passer par la plateforme.",
        "preuve": {
          "source": "Transcription · design authority du 03/12/2026",
          "repere": "00:16:20",
          "extrait": "Les prix, on les lit encore en direct dans l'ERP."
        },
        "appui": "e6",
        "nc": null,
        "par": "a.durand",
        "le": "2026-12-05"
      },
      {
        "regle": "REG-INT-02",
        "statut": "conforme",
        "gravite": null,
        "question": null,
        "raison": null,
        "explication": null,
        "preuve": {
          "source": "Portail-distributeurs-architecture.pptx",
          "repere": "diapositive 4",
          "extrait": "Contrat : openapi-commandes-v2.yaml"
        },
        "appui": null,
        "nc": null,
        "par": "a.durand",
        "le": "2026-12-05"
      },
      {
        "regle": "REG-INT-03",
        "statut": "ecart",
        "gravite": "moyenne",
        "question": null,
        "raison": null,
        "explication": "L'API commandes publie DemandeStock et attend StockRéservé sur la plateforme d'échanges.",
        "preuve": null,
        "appui": "e8",
        "nc": null,
        "par": "a.durand",
        "le": "2026-12-05"
      },
      {
        "regle": "REG-DON-01",
        "statut": "ecart",
        "gravite": "mineure",
        "question": null,
        "raison": null,
        "explication": "Les contacts sont créés dans le portail et dans le CRM (APP-003).",
        "preuve": null,
        "appui": null,
        "nc": "NC-001",
        "par": "a.durand",
        "le": "2026-12-05"
      },
      {
        "regle": "REG-DON-02",
        "statut": "conforme",
        "gravite": null,
        "question": null,
        "raison": null,
        "explication": null,
        "preuve": null,
        "appui": null,
        "nc": null,
        "par": "a.durand",
        "le": "2026-12-05"
      },
      {
        "regle": "REG-SEC-01",
        "statut": "conforme",
        "gravite": null,
        "question": null,
        "raison": null,
        "explication": null,
        "preuve": null,
        "appui": "e5",
        "nc": null,
        "par": "a.durand",
        "le": "2026-12-05"
      },
      {
        "regle": "REG-SEC-02",
        "statut": "conforme",
        "gravite": null,
        "question": null,
        "raison": null,
        "explication": null,
        "preuve": null,
        "appui": null,
        "nc": null,
        "par": "a.durand",
        "le": "2026-12-05"
      },
      {
        "regle": "REG-COD-01",
        "statut": "a_confirmer",
        "gravite": null,
        "question": "Le module de tarification a-t-il des tests automatisés aujourd'hui ?",
        "raison": null,
        "explication": null,
        "preuve": null,
        "appui": null,
        "nc": null,
        "par": "a.durand",
        "le": "2026-12-05"
      },
      {
        "regle": "REG-BLD-01",
        "statut": "a_confirmer",
        "gravite": null,
        "question": "Le portail est-il construit et déployé par la chaîne commune ?",
        "raison": null,
        "explication": null,
        "preuve": null,
        "appui": null,
        "nc": null,
        "par": "a.durand",
        "le": "2026-12-05"
      },
      {
        "regle": "REG-SAAS-01",
        "statut": "non_applicable",
        "gravite": null,
        "question": null,
        "raison": "APP-002 est un développement, pas un SaaS.",
        "explication": null,
        "preuve": null,
        "appui": null,
        "nc": null,
        "par": "a.durand",
        "le": "2026-12-05"
      },
      {
        "regle": "REG-SAAS-02",
        "statut": "non_applicable",
        "gravite": null,
        "question": null,
        "raison": "APP-002 est un développement, pas un SaaS.",
        "explication": null,
        "preuve": null,
        "appui": null,
        "nc": null,
        "par": "a.durand",
        "le": "2026-12-05"
      }
    ],
    "valideeLe": null,
    "valideePar": null,
    "propositionsVerdicts": null,
    "titre": "Évaluation d'architecture du 04/12/2026",
    "tags": [],
    "creeLe": "2026-12-04",
    "creePar": "a.durand",
    "modifieLe": "2026-11-28",
    "modifiePar": "a.durand",
    "liens": [
      {
        "type": "porte_sur",
        "cible": "APP-002"
      }
    ],
    "commentaires": [],
    "piecesJointes": [],
    "corps": ""
  },
  "noms": {},
  "application": {
    "id": "APP-002",
    "titre": "Portail distributeurs"
  },
  "architecture": {
    "application": "APP-002",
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
  "applicationsDuGraphe": [
    {
      "id": "APP-001",
      "titre": "ERP gestion commerciale"
    },
    {
      "id": "APP-004",
      "titre": "Plateforme d'échanges"
    },
    {
      "id": "APP-006",
      "titre": "Facturation clients"
    },
    {
      "id": "APP-003",
      "titre": "CRM ventes"
    },
    {
      "id": "APP-008",
      "titre": "Annuaire et SSO"
    }
  ],
  "sources": {
    "citees": [
      "Portail-distributeurs-architecture.pptx",
      "Transcription · design authority du 03/12/2026"
    ],
    "nombre": 3
  },
  "etape": "verdicts",
  "schemas": {
    "c1": {
      "largeur": 980,
      "hauteur": 684,
      "noeuds": [
        {
          "cle": "distributeur",
          "nom": "Distributeur",
          "type": "personne",
          "description": "",
          "interne": false,
          "x": 40,
          "y": 232,
          "l": 220,
          "h": 92
        },
        {
          "cle": "adv",
          "nom": "Assistant ADV",
          "type": "personne",
          "description": "",
          "interne": false,
          "x": 40,
          "y": 360,
          "l": 220,
          "h": 92
        },
        {
          "cle": "systeme",
          "nom": "Portail distributeurs",
          "type": "systeme",
          "description": "",
          "interne": true,
          "x": 380,
          "y": 296,
          "l": 220,
          "h": 92
        },
        {
          "cle": "erp",
          "nom": "ERP gestion commerciale",
          "type": "externe",
          "description": "",
          "interne": false,
          "x": 720,
          "y": 40,
          "l": 220,
          "h": 92
        },
        {
          "cle": "bus",
          "nom": "Plateforme d'échanges",
          "type": "externe",
          "description": "",
          "interne": false,
          "x": 720,
          "y": 168,
          "l": 220,
          "h": 92
        },
        {
          "cle": "factu",
          "nom": "Facturation clients",
          "type": "externe",
          "description": "",
          "interne": false,
          "x": 720,
          "y": 296,
          "l": 220,
          "h": 92
        },
        {
          "cle": "crm",
          "nom": "CRM ventes",
          "type": "externe",
          "description": "",
          "interne": false,
          "x": 720,
          "y": 424,
          "l": 220,
          "h": 92
        },
        {
          "cle": "sso",
          "nom": "Annuaire et SSO",
          "type": "externe",
          "description": "",
          "interne": false,
          "x": 720,
          "y": 552,
          "l": 220,
          "h": 92
        }
      ],
      "perimetre": null,
      "liens": [
        {
          "de": "distributeur",
          "vers": "systeme",
          "libelle": "Passe et suit ses commandes",
          "technologie": "",
          "x1": 260,
          "y1": 299,
          "x2": 380,
          "y2": 321,
          "via": null,
          "lx": 320,
          "ly": 310
        },
        {
          "de": "adv",
          "vers": "systeme",
          "libelle": "Valide les comptes",
          "technologie": "",
          "x1": 260,
          "y1": 385,
          "x2": 380,
          "y2": 363,
          "via": null,
          "lx": 320,
          "ly": 374
        },
        {
          "de": "systeme",
          "vers": "sso",
          "libelle": "Authentification OIDC",
          "technologie": "",
          "x1": 551,
          "y1": 388,
          "x2": 769,
          "y2": 552,
          "via": null,
          "lx": 660,
          "ly": 470
        },
        {
          "de": "systeme",
          "vers": "erp",
          "libelle": "Créer la commande",
          "technologie": "",
          "x1": 520,
          "y1": 296,
          "x2": 720,
          "y2": 118,
          "via": {
            "x": 614,
            "y": 149
          },
          "lx": 614,
          "ly": 149
        },
        {
          "de": "systeme",
          "vers": "erp",
          "libelle": "Lire les tarifs du distributeur",
          "technologie": "",
          "x1": 543,
          "y1": 289,
          "x2": 761,
          "y2": 125,
          "via": null,
          "lx": 652,
          "ly": 207
        },
        {
          "de": "systeme",
          "vers": "bus",
          "libelle": "CommandeValidée",
          "technologie": "",
          "x1": 603,
          "y1": 312,
          "x2": 723,
          "y2": 267,
          "via": null,
          "lx": 663,
          "ly": 290
        },
        {
          "de": "systeme",
          "vers": "bus",
          "libelle": "DemandeStock, attend StockRéservé",
          "technologie": "",
          "x1": 597,
          "y1": 289,
          "x2": 717,
          "y2": 244,
          "via": null,
          "lx": 657,
          "ly": 266
        },
        {
          "de": "bus",
          "vers": "factu",
          "libelle": "Abonnement à CommandeValidée",
          "technologie": "",
          "x1": 830,
          "y1": 260,
          "x2": 830,
          "y2": 296,
          "via": null,
          "lx": 830,
          "ly": 278
        },
        {
          "de": "systeme",
          "vers": "crm",
          "libelle": "Export nocturne des contacts",
          "technologie": "",
          "x1": 600,
          "y1": 383,
          "x2": 720,
          "y2": 429,
          "via": null,
          "lx": 660,
          "ly": 406
        }
      ]
    },
    "c2": {
      "largeur": 1716,
      "hauteur": 684,
      "noeuds": [
        {
          "cle": "distributeur",
          "nom": "Distributeur",
          "type": "personne",
          "description": "",
          "interne": false,
          "x": 40,
          "y": 232,
          "l": 220,
          "h": 92
        },
        {
          "cle": "adv",
          "nom": "Assistant ADV",
          "type": "personne",
          "description": "",
          "interne": false,
          "x": 40,
          "y": 360,
          "l": 220,
          "h": 92
        },
        {
          "cle": "web",
          "nom": "Application web",
          "type": "composant",
          "description": "SPA",
          "interne": true,
          "x": 408,
          "y": 311,
          "l": 220,
          "h": 92
        },
        {
          "cle": "api",
          "nom": "API commandes",
          "type": "composant",
          "description": "API REST v2",
          "interne": true,
          "x": 748,
          "y": 311,
          "l": 220,
          "h": 92
        },
        {
          "cle": "base",
          "nom": "Base commandes",
          "type": "composant",
          "description": "PostgreSQL",
          "interne": true,
          "x": 1088,
          "y": 311,
          "l": 220,
          "h": 92
        },
        {
          "cle": "erp",
          "nom": "ERP gestion commerciale",
          "type": "externe",
          "description": "",
          "interne": false,
          "x": 1456,
          "y": 40,
          "l": 220,
          "h": 92
        },
        {
          "cle": "bus",
          "nom": "Plateforme d'échanges",
          "type": "externe",
          "description": "",
          "interne": false,
          "x": 1456,
          "y": 168,
          "l": 220,
          "h": 92
        },
        {
          "cle": "factu",
          "nom": "Facturation clients",
          "type": "externe",
          "description": "",
          "interne": false,
          "x": 1456,
          "y": 296,
          "l": 220,
          "h": 92
        },
        {
          "cle": "crm",
          "nom": "CRM ventes",
          "type": "externe",
          "description": "",
          "interne": false,
          "x": 1456,
          "y": 424,
          "l": 220,
          "h": 92
        },
        {
          "cle": "sso",
          "nom": "Annuaire et SSO",
          "type": "externe",
          "description": "",
          "interne": false,
          "x": 1456,
          "y": 552,
          "l": 220,
          "h": 92
        }
      ],
      "perimetre": {
        "x": 380,
        "y": 253,
        "l": 956,
        "h": 178
      },
      "liens": [
        {
          "de": "distributeur",
          "vers": "web",
          "libelle": "Passe et suit ses commandes",
          "technologie": "",
          "x1": 260,
          "y1": 302,
          "x2": 408,
          "y2": 333,
          "via": null,
          "lx": 334,
          "ly": 318
        },
        {
          "de": "adv",
          "vers": "web",
          "libelle": "Valide les comptes",
          "technologie": "",
          "x1": 260,
          "y1": 391,
          "x2": 408,
          "y2": 372,
          "via": null,
          "lx": 334,
          "ly": 382
        },
        {
          "de": "web",
          "vers": "api",
          "libelle": "REST /v2/commandes",
          "technologie": "",
          "x1": 628,
          "y1": 357,
          "x2": 748,
          "y2": 357,
          "via": null,
          "lx": 688,
          "ly": 357
        },
        {
          "de": "web",
          "vers": "sso",
          "libelle": "Authentification OIDC",
          "technologie": "",
          "x1": 628,
          "y1": 382,
          "x2": 1456,
          "y2": 573,
          "via": null,
          "lx": 1042,
          "ly": 478
        },
        {
          "de": "api",
          "vers": "erp",
          "libelle": "Créer la commande",
          "technologie": "",
          "x1": 965,
          "y1": 305,
          "x2": 1453,
          "y2": 118,
          "via": null,
          "lx": 1209,
          "ly": 212
        },
        {
          "de": "api",
          "vers": "erp",
          "libelle": "Lire les tarifs du distributeur",
          "technologie": "",
          "x1": 971,
          "y1": 325,
          "x2": 1459,
          "y2": 138,
          "via": null,
          "lx": 1215,
          "ly": 231
        },
        {
          "de": "api",
          "vers": "bus",
          "libelle": "CommandeValidée",
          "technologie": "",
          "x1": 966,
          "y1": 325,
          "x2": 1454,
          "y2": 226,
          "via": null,
          "lx": 1210,
          "ly": 275
        },
        {
          "de": "api",
          "vers": "bus",
          "libelle": "DemandeStock, attend StockRéservé",
          "technologie": "",
          "x1": 962,
          "y1": 311,
          "x2": 1456,
          "y2": 212,
          "via": {
            "x": 1196,
            "y": 208
          },
          "lx": 1196,
          "ly": 208
        },
        {
          "de": "bus",
          "vers": "factu",
          "libelle": "Abonnement à CommandeValidée",
          "technologie": "",
          "x1": 1566,
          "y1": 260,
          "x2": 1566,
          "y2": 296,
          "via": null,
          "lx": 1566,
          "ly": 278
        },
        {
          "de": "api",
          "vers": "crm",
          "libelle": "Export nocturne des contacts",
          "technologie": "",
          "x1": 966,
          "y1": 403,
          "x2": 1456,
          "y2": 480,
          "via": {
            "x": 1198,
            "y": 502
          },
          "lx": 1198,
          "ly": 502
        },
        {
          "de": "api",
          "vers": "base",
          "libelle": "SQL",
          "technologie": "",
          "x1": 968,
          "y1": 357,
          "x2": 1088,
          "y2": 357,
          "via": null,
          "lx": 1028,
          "ly": 357
        }
      ]
    }
  },
  "traits": {
    "c1": [
      {
        "mode": "utilisation",
        "enQuestion": false
      },
      {
        "mode": "utilisation",
        "enQuestion": false
      },
      {
        "mode": "api_synchrone",
        "enQuestion": false
      },
      {
        "mode": "api_synchrone",
        "enQuestion": true
      },
      {
        "mode": "api_synchrone",
        "enQuestion": false
      },
      {
        "mode": "evenement",
        "enQuestion": false
      },
      {
        "mode": "commande",
        "enQuestion": false
      },
      {
        "mode": "evenement",
        "enQuestion": false
      },
      {
        "mode": "batch",
        "enQuestion": false
      }
    ],
    "c2": [
      {
        "mode": "utilisation",
        "enQuestion": false
      },
      {
        "mode": "utilisation",
        "enQuestion": false
      },
      {
        "mode": "api_synchrone",
        "enQuestion": false
      },
      {
        "mode": "api_synchrone",
        "enQuestion": false
      },
      {
        "mode": "api_synchrone",
        "enQuestion": true
      },
      {
        "mode": "api_synchrone",
        "enQuestion": false
      },
      {
        "mode": "evenement",
        "enQuestion": false
      },
      {
        "mode": "commande",
        "enQuestion": false
      },
      {
        "mode": "evenement",
        "enQuestion": false
      },
      {
        "mode": "batch",
        "enQuestion": false
      },
      {
        "mode": "api_synchrone",
        "enQuestion": false
      }
    ]
  },
  "familles": [
    {
      "famille": "donnees",
      "regles": [
        {
          "id": "REG-DON-01",
          "titre": "Un référentiel maître par donnée",
          "niveau": "standard_technique",
          "verification": "entretien",
          "critere": "Chaque donnée a un seul système maître identifié.",
          "verdict": {
            "regle": "REG-DON-01",
            "statut": "ecart",
            "gravite": "mineure",
            "question": null,
            "raison": null,
            "explication": "Les contacts sont créés dans le portail et dans le CRM (APP-003).",
            "preuve": null,
            "appui": null,
            "nc": "NC-001",
            "par": "a.durand",
            "le": "2026-12-05"
          },
          "effectif": "ecart",
          "ncACreer": false,
          "proposition": null,
          "affiche": "ecart",
          "preuveSource": null
        },
        {
          "id": "REG-DON-02",
          "titre": "Données personnelles hébergées dans l'UE",
          "niveau": "standard_technique",
          "verification": "entretien",
          "critere": "Hébergement et sous-traitants situés dans l'Union européenne.",
          "verdict": {
            "regle": "REG-DON-02",
            "statut": "conforme",
            "gravite": null,
            "question": null,
            "raison": null,
            "explication": null,
            "preuve": null,
            "appui": null,
            "nc": null,
            "par": "a.durand",
            "le": "2026-12-05"
          },
          "effectif": "conforme",
          "ncACreer": false,
          "proposition": null,
          "affiche": "conforme",
          "preuveSource": null
        }
      ]
    },
    {
      "famille": "integration",
      "regles": [
        {
          "id": "REG-INT-01",
          "titre": "Pas d'intégration point à point",
          "niveau": "principe",
          "verification": "flux",
          "critere": "Tout échange passe par la plateforme d'échanges.",
          "verdict": {
            "regle": "REG-INT-01",
            "statut": "ecart",
            "gravite": "moyenne",
            "question": null,
            "raison": null,
            "explication": "L'API commandes lit les tarifs directement dans l'ERP (APP-001), sans passer par la plateforme.",
            "preuve": {
              "source": "Transcription · design authority du 03/12/2026",
              "repere": "00:16:20",
              "extrait": "Les prix, on les lit encore en direct dans l'ERP."
            },
            "appui": "e6",
            "nc": null,
            "par": "a.durand",
            "le": "2026-12-05"
          },
          "effectif": "ecart",
          "ncACreer": true,
          "proposition": null,
          "affiche": "ecart",
          "preuveSource": null
        },
        {
          "id": "REG-INT-02",
          "titre": "Toute API est décrite en OpenAPI",
          "niveau": "standard_technique",
          "verification": "code",
          "critere": "Une spécification OpenAPI versionnée accompagne chaque API.",
          "verdict": {
            "regle": "REG-INT-02",
            "statut": "conforme",
            "gravite": null,
            "question": null,
            "raison": null,
            "explication": null,
            "preuve": {
              "source": "Portail-distributeurs-architecture.pptx",
              "repere": "diapositive 4",
              "extrait": "Contrat : openapi-commandes-v2.yaml"
            },
            "appui": null,
            "nc": null,
            "par": "a.durand",
            "le": "2026-12-05"
          },
          "effectif": "conforme",
          "ncACreer": false,
          "proposition": null,
          "affiche": "conforme",
          "preuveSource": null
        },
        {
          "id": "REG-INT-03",
          "titre": "Pas de request / reply sur un bus d'événements",
          "niveau": "standard_technique",
          "verification": "flux",
          "critere": "Un échange qui attend une réponse passe par une API, pas par le bus.",
          "verdict": {
            "regle": "REG-INT-03",
            "statut": "ecart",
            "gravite": "moyenne",
            "question": null,
            "raison": null,
            "explication": "L'API commandes publie DemandeStock et attend StockRéservé sur la plateforme d'échanges.",
            "preuve": null,
            "appui": "e8",
            "nc": null,
            "par": "a.durand",
            "le": "2026-12-05"
          },
          "effectif": "ecart",
          "ncACreer": true,
          "proposition": null,
          "affiche": "ecart",
          "preuveSource": null
        }
      ]
    },
    {
      "famille": "build",
      "regles": [
        {
          "id": "REG-BLD-01",
          "titre": "Chaîne CI/CD standard",
          "niveau": "standard_technique",
          "verification": "code",
          "critere": "Les builds passent par la chaîne d'intégration continue commune.",
          "verdict": {
            "regle": "REG-BLD-01",
            "statut": "a_confirmer",
            "gravite": null,
            "question": "Le portail est-il construit et déployé par la chaîne commune ?",
            "raison": null,
            "explication": null,
            "preuve": null,
            "appui": null,
            "nc": null,
            "par": "a.durand",
            "le": "2026-12-05"
          },
          "effectif": "a_confirmer",
          "ncACreer": false,
          "proposition": null,
          "affiche": "a_confirmer",
          "preuveSource": null
        }
      ]
    },
    {
      "famille": "saas",
      "regles": [
        {
          "id": "REG-SAAS-01",
          "titre": "SSO obligatoire pour tout SaaS",
          "niveau": "standard_technique",
          "verification": "entretien",
          "critere": "Tout SaaS s'authentifie par le SSO de l'entreprise.",
          "verdict": {
            "regle": "REG-SAAS-01",
            "statut": "non_applicable",
            "gravite": null,
            "question": null,
            "raison": "APP-002 est un développement, pas un SaaS.",
            "explication": null,
            "preuve": null,
            "appui": null,
            "nc": null,
            "par": "a.durand",
            "le": "2026-12-05"
          },
          "effectif": "non_applicable",
          "ncACreer": false,
          "proposition": null,
          "affiche": "non_applicable",
          "preuveSource": null
        },
        {
          "id": "REG-SAAS-02",
          "titre": "Clause de réversibilité",
          "niveau": "standard_technique",
          "verification": "entretien",
          "critere": "Tout contrat SaaS prévoit la réversibilité des données.",
          "verdict": {
            "regle": "REG-SAAS-02",
            "statut": "non_applicable",
            "gravite": null,
            "question": null,
            "raison": "APP-002 est un développement, pas un SaaS.",
            "explication": null,
            "preuve": null,
            "appui": null,
            "nc": null,
            "par": "a.durand",
            "le": "2026-12-05"
          },
          "effectif": "non_applicable",
          "ncACreer": false,
          "proposition": null,
          "affiche": "non_applicable",
          "preuveSource": null
        }
      ]
    },
    {
      "famille": "code",
      "regles": [
        {
          "id": "REG-COD-01",
          "titre": "Revue de code et tests automatisés",
          "niveau": "standard_technique",
          "verification": "code",
          "critere": "Aucune livraison sans revue de code ni tests automatisés.",
          "verdict": {
            "regle": "REG-COD-01",
            "statut": "a_confirmer",
            "gravite": null,
            "question": "Le module de tarification a-t-il des tests automatisés aujourd'hui ?",
            "raison": null,
            "explication": null,
            "preuve": null,
            "appui": null,
            "nc": null,
            "par": "a.durand",
            "le": "2026-12-05"
          },
          "effectif": "a_confirmer",
          "ncACreer": false,
          "proposition": null,
          "affiche": "a_confirmer",
          "preuveSource": null
        }
      ]
    },
    {
      "famille": "securite",
      "regles": [
        {
          "id": "REG-SEC-01",
          "titre": "Chiffrement des données en transit",
          "niveau": "standard_technique",
          "verification": "flux",
          "critere": "TLS 1.2 minimum sur tous les flux.",
          "verdict": {
            "regle": "REG-SEC-01",
            "statut": "conforme",
            "gravite": null,
            "question": null,
            "raison": null,
            "explication": null,
            "preuve": null,
            "appui": "e5",
            "nc": null,
            "par": "a.durand",
            "le": "2026-12-05"
          },
          "effectif": "a_confirmer",
          "ncACreer": false,
          "proposition": null,
          "affiche": "a_confirmer",
          "preuveSource": null
        },
        {
          "id": "REG-SEC-02",
          "titre": "Journalisation centralisée des accès",
          "niveau": "standard_technique",
          "verification": "code",
          "critere": "Les accès sont journalisés dans le collecteur central.",
          "verdict": {
            "regle": "REG-SEC-02",
            "statut": "conforme",
            "gravite": null,
            "question": null,
            "raison": null,
            "explication": null,
            "preuve": null,
            "appui": null,
            "nc": null,
            "par": "a.durand",
            "le": "2026-12-05"
          },
          "effectif": "conforme",
          "ncACreer": false,
          "proposition": null,
          "affiche": "conforme",
          "preuveSource": null
        }
      ]
    }
  ],
  "compteurs": {
    "applicables": 9,
    "conformes": 3,
    "ecarts": 3,
    "aConfirmer": 3,
    "nonApplicables": 2,
    "nonEvaluees": 0
  },
  "compteursAffiches": {
    "applicables": 9,
    "conformes": 3,
    "ecarts": 3,
    "aConfirmer": 3,
    "nonApplicables": 2,
    "nonEvaluees": 0,
    "proposes": 0
  },
  "comptesParFamille": [
    {
      "famille": "donnees",
      "conformes": 1,
      "ecarts": 1,
      "aConfirmer": 0,
      "nonApplicables": 0
    },
    {
      "famille": "integration",
      "conformes": 1,
      "ecarts": 2,
      "aConfirmer": 0,
      "nonApplicables": 0
    },
    {
      "famille": "build",
      "conformes": 0,
      "ecarts": 0,
      "aConfirmer": 1,
      "nonApplicables": 0
    },
    {
      "famille": "saas",
      "conformes": 0,
      "ecarts": 0,
      "aConfirmer": 0,
      "nonApplicables": 2
    },
    {
      "famille": "code",
      "conformes": 0,
      "ecarts": 0,
      "aConfirmer": 1,
      "nonApplicables": 0
    },
    {
      "famille": "securite",
      "conformes": 1,
      "ecarts": 0,
      "aConfirmer": 1,
      "nonApplicables": 0
    }
  ],
  "contradictionsOuvertes": [],
  "echangesEnQuestion": [
    "e5"
  ],
  "decision": null,
  "gestes": {
    "modifierGraphe": {
      "permis": false,
      "raison": "role"
    },
    "validerGraphe": {
      "permis": false,
      "raison": "role"
    },
    "verdicts": {
      "permis": false,
      "raison": "role"
    },
    "creerNc": {
      "permis": false,
      "raison": "role"
    },
    "redigerAdr": {
      "permis": false,
      "raison": "role"
    },
    "validerEvaluation": {
      "permis": false,
      "raison": "role"
    },
    "exporterPptx": {
      "permis": true,
      "raison": null
    },
    "noterArchitecture": {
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
    },
    "creerNcPropose": {
      "permis": false,
      "raison": "role"
    },
    "propositionArchitecture": {
      "permis": false,
      "raison": "role"
    },
    "extraire": {
      "permis": false,
      "raison": "a_venir"
    }
  },
  "creations": {
    "nc": 2,
    "questions": 3,
    "points": 6,
    "prochaineSeance": {
      "id": "REV-2026-12",
      "titre": "Design authority du 17/12/2026",
      "date": "2026-12-17"
    }
  },
  "propositions": null,
  "propositionArchitecture": null
}

export const evaluationSansArchitecture: LectureEvaluationApi = {
  "evaluation": {
    "id": "EVA-002",
    "type": "evaluation",
    "statut": "brouillon",
    "graphe": {
      "elements": [
        {
          "cle": "distributeur",
          "type": "acteur",
          "nom": "Distributeur",
          "application": null,
          "description": null,
          "preuve": {
            "source": "Portail-distributeurs-architecture.pptx",
            "repere": "diapositive 2",
            "extrait": "Forme « Distributeur (Internet) »"
          },
          "confiance": "haute"
        },
        {
          "cle": "adv",
          "type": "acteur",
          "nom": "Assistant ADV",
          "application": null,
          "description": null,
          "preuve": {
            "source": "Transcription · design authority du 03/12/2026",
            "repere": "00:12:10",
            "extrait": "L'ADV valide les nouveaux comptes distributeurs dans le portail."
          },
          "confiance": "moyenne"
        },
        {
          "cle": "web",
          "type": "conteneur",
          "nom": "Application web",
          "application": null,
          "description": "SPA",
          "preuve": {
            "source": "Portail-distributeurs-architecture.pptx",
            "repere": "diapositive 3",
            "extrait": "Forme « Front SPA »"
          },
          "confiance": "haute"
        },
        {
          "cle": "api",
          "type": "conteneur",
          "nom": "API commandes",
          "application": null,
          "description": "API REST v2",
          "preuve": {
            "source": "Portail-distributeurs-architecture.pptx",
            "repere": "diapositive 3",
            "extrait": "Forme « API Commandes v2 »"
          },
          "confiance": "haute"
        },
        {
          "cle": "base",
          "type": "conteneur",
          "nom": "Base commandes",
          "application": null,
          "description": "PostgreSQL",
          "preuve": {
            "source": "Portail-distributeurs-architecture.pptx",
            "repere": "diapositive 5",
            "extrait": null
          },
          "confiance": "moyenne"
        },
        {
          "cle": "erp",
          "type": "systeme_externe",
          "nom": "ERP gestion commerciale",
          "application": "APP-001",
          "description": null,
          "preuve": {
            "source": "Portail-distributeurs-architecture.pptx",
            "repere": "diapositive 2",
            "extrait": "Forme « ERP »"
          },
          "confiance": "haute"
        },
        {
          "cle": "bus",
          "type": "systeme_externe",
          "nom": "Plateforme d'échanges",
          "application": "APP-004",
          "description": null,
          "preuve": {
            "source": "Portail-distributeurs-architecture.pptx",
            "repere": "diapositive 2",
            "extrait": "Forme « Bus »"
          },
          "confiance": "haute"
        },
        {
          "cle": "factu",
          "type": "systeme_externe",
          "nom": "Facturation clients",
          "application": "APP-006",
          "description": null,
          "preuve": {
            "source": "Transcription · design authority du 03/12/2026",
            "repere": "00:15:02",
            "extrait": "La facturation s'abonne à CommandeValidée."
          },
          "confiance": "moyenne"
        },
        {
          "cle": "crm",
          "type": "systeme_externe",
          "nom": "CRM ventes",
          "application": "APP-003",
          "description": null,
          "preuve": {
            "source": "Portail-distributeurs-architecture.pptx",
            "repere": "diapositive 2",
            "extrait": "Forme « CRM »"
          },
          "confiance": "haute"
        },
        {
          "cle": "sso",
          "type": "systeme_externe",
          "nom": "Annuaire et SSO",
          "application": "APP-008",
          "description": null,
          "preuve": {
            "source": "Portail-distributeurs-architecture.pptx",
            "repere": "diapositive 3",
            "extrait": "Forme « SSO entreprise »"
          },
          "confiance": "haute"
        }
      ],
      "echanges": [
        {
          "cle": "e1",
          "de": "distributeur",
          "vers": "web",
          "mode": "utilisation",
          "libelle": "Passe et suit ses commandes",
          "preuve": {
            "source": "Portail-distributeurs-architecture.pptx",
            "repere": "diapositive 2",
            "extrait": null
          },
          "confiance": "haute"
        },
        {
          "cle": "e2",
          "de": "adv",
          "vers": "web",
          "mode": "utilisation",
          "libelle": "Valide les comptes",
          "preuve": null,
          "confiance": "moyenne"
        },
        {
          "cle": "e3",
          "de": "web",
          "vers": "api",
          "mode": "api_synchrone",
          "libelle": "REST /v2/commandes",
          "preuve": {
            "source": "Portail-distributeurs-architecture.pptx",
            "repere": "diapositive 3",
            "extrait": "Connecteur « REST v2 »"
          },
          "confiance": "haute"
        },
        {
          "cle": "e4",
          "de": "web",
          "vers": "sso",
          "mode": "api_synchrone",
          "libelle": "Authentification OIDC",
          "preuve": {
            "source": "Portail-distributeurs-architecture.pptx",
            "repere": "diapositive 3",
            "extrait": null
          },
          "confiance": "haute"
        },
        {
          "cle": "e5",
          "de": "api",
          "vers": "erp",
          "mode": "api_synchrone",
          "libelle": "Créer la commande",
          "preuve": {
            "source": "Portail-distributeurs-architecture.pptx",
            "repere": "diapositive 3",
            "extrait": null
          },
          "confiance": "basse"
        },
        {
          "cle": "e6",
          "de": "api",
          "vers": "erp",
          "mode": "api_synchrone",
          "libelle": "Lire les tarifs du distributeur",
          "preuve": {
            "source": "Transcription · design authority du 03/12/2026",
            "repere": "00:16:20",
            "extrait": "Les prix, on les lit encore en direct dans l'ERP."
          },
          "confiance": "haute"
        },
        {
          "cle": "e7",
          "de": "api",
          "vers": "bus",
          "mode": "evenement",
          "libelle": "CommandeValidée",
          "preuve": {
            "source": "Portail-distributeurs-architecture.pptx",
            "repere": "diapositive 4",
            "extrait": null
          },
          "confiance": "haute"
        },
        {
          "cle": "e8",
          "de": "api",
          "vers": "bus",
          "mode": "commande",
          "libelle": "DemandeStock, attend StockRéservé",
          "preuve": {
            "source": "Transcription · design authority du 03/12/2026",
            "repere": "00:26:50",
            "extrait": "On publie DemandeStock sur le bus et on attend la réponse StockRéservé."
          },
          "confiance": "moyenne"
        },
        {
          "cle": "e9",
          "de": "bus",
          "vers": "factu",
          "mode": "evenement",
          "libelle": "Abonnement à CommandeValidée",
          "preuve": null,
          "confiance": "moyenne"
        },
        {
          "cle": "e10",
          "de": "api",
          "vers": "crm",
          "mode": "batch",
          "libelle": "Export nocturne des contacts",
          "preuve": {
            "source": "Portail-distributeurs-architecture.pptx",
            "repere": "diapositive 4",
            "extrait": null
          },
          "confiance": "haute"
        },
        {
          "cle": "e11",
          "de": "api",
          "vers": "base",
          "mode": "api_synchrone",
          "libelle": "SQL",
          "preuve": null,
          "confiance": "moyenne"
        }
      ],
      "contradictions": [
        {
          "cle": "k1",
          "sujet": "Échange API commandes → ERP gestion commerciale (« Créer la commande »)",
          "porteSur": "e5",
          "versions": [
            {
              "source": "Portail-distributeurs-architecture.pptx",
              "repere": "diapositive 3",
              "extrait": "Appel direct de l'API de l'ERP, synchrone."
            },
            {
              "source": "Transcription · design authority du 03/12/2026",
              "repere": "00:14:32",
              "extrait": "Depuis octobre, la commande part sur le bus et l'ERP la consomme."
            }
          ],
          "issue": "question",
          "retenue": null,
          "question": "La création de commande passe-t-elle encore en direct par l'ERP ?"
        },
        {
          "cle": "k2",
          "sujet": "Application mobile terrain (APP-009) : absente du diagramme",
          "porteSur": null,
          "versions": [
            {
              "source": "Portail-distributeurs-architecture.pptx",
              "repere": null,
              "extrait": "Aucune forme ni connecteur ne la mentionne."
            },
            {
              "source": "Transcription · design authority du 03/12/2026",
              "repere": "00:40:12",
              "extrait": "L'appli des commerciaux lit aussi l'API commandes."
            }
          ],
          "issue": "ignoree",
          "retenue": null,
          "question": null
        }
      ]
    },
    "grapheValideLe": "2026-12-05",
    "grapheValidePar": "a.durand",
    "verdicts": [
      {
        "regle": "REG-INT-01",
        "statut": "ecart",
        "gravite": "moyenne",
        "question": null,
        "raison": null,
        "explication": "L'API commandes lit les tarifs directement dans l'ERP (APP-001), sans passer par la plateforme.",
        "preuve": {
          "source": "Transcription · design authority du 03/12/2026",
          "repere": "00:16:20",
          "extrait": "Les prix, on les lit encore en direct dans l'ERP."
        },
        "appui": "e6",
        "nc": null,
        "par": "a.durand",
        "le": "2026-12-05"
      },
      {
        "regle": "REG-INT-02",
        "statut": "conforme",
        "gravite": null,
        "question": null,
        "raison": null,
        "explication": null,
        "preuve": {
          "source": "Portail-distributeurs-architecture.pptx",
          "repere": "diapositive 4",
          "extrait": "Contrat : openapi-commandes-v2.yaml"
        },
        "appui": null,
        "nc": null,
        "par": "a.durand",
        "le": "2026-12-05"
      },
      {
        "regle": "REG-INT-03",
        "statut": "ecart",
        "gravite": "moyenne",
        "question": null,
        "raison": null,
        "explication": "L'API commandes publie DemandeStock et attend StockRéservé sur la plateforme d'échanges.",
        "preuve": null,
        "appui": "e8",
        "nc": null,
        "par": "a.durand",
        "le": "2026-12-05"
      },
      {
        "regle": "REG-DON-01",
        "statut": "ecart",
        "gravite": "mineure",
        "question": null,
        "raison": null,
        "explication": "Les contacts sont créés dans le portail et dans le CRM (APP-003).",
        "preuve": null,
        "appui": null,
        "nc": "NC-001",
        "par": "a.durand",
        "le": "2026-12-05"
      },
      {
        "regle": "REG-DON-02",
        "statut": "conforme",
        "gravite": null,
        "question": null,
        "raison": null,
        "explication": null,
        "preuve": null,
        "appui": null,
        "nc": null,
        "par": "a.durand",
        "le": "2026-12-05"
      },
      {
        "regle": "REG-SEC-01",
        "statut": "conforme",
        "gravite": null,
        "question": null,
        "raison": null,
        "explication": null,
        "preuve": null,
        "appui": "e5",
        "nc": null,
        "par": "a.durand",
        "le": "2026-12-05"
      },
      {
        "regle": "REG-SEC-02",
        "statut": "conforme",
        "gravite": null,
        "question": null,
        "raison": null,
        "explication": null,
        "preuve": null,
        "appui": null,
        "nc": null,
        "par": "a.durand",
        "le": "2026-12-05"
      },
      {
        "regle": "REG-COD-01",
        "statut": "a_confirmer",
        "gravite": null,
        "question": "Le module de tarification a-t-il des tests automatisés aujourd'hui ?",
        "raison": null,
        "explication": null,
        "preuve": null,
        "appui": null,
        "nc": null,
        "par": "a.durand",
        "le": "2026-12-05"
      },
      {
        "regle": "REG-BLD-01",
        "statut": "a_confirmer",
        "gravite": null,
        "question": "Le portail est-il construit et déployé par la chaîne commune ?",
        "raison": null,
        "explication": null,
        "preuve": null,
        "appui": null,
        "nc": null,
        "par": "a.durand",
        "le": "2026-12-05"
      },
      {
        "regle": "REG-SAAS-01",
        "statut": "non_applicable",
        "gravite": null,
        "question": null,
        "raison": "APP-002 est un développement, pas un SaaS.",
        "explication": null,
        "preuve": null,
        "appui": null,
        "nc": null,
        "par": "a.durand",
        "le": "2026-12-05"
      },
      {
        "regle": "REG-SAAS-02",
        "statut": "non_applicable",
        "gravite": null,
        "question": null,
        "raison": "APP-002 est un développement, pas un SaaS.",
        "explication": null,
        "preuve": null,
        "appui": null,
        "nc": null,
        "par": "a.durand",
        "le": "2026-12-05"
      }
    ],
    "valideeLe": null,
    "valideePar": null,
    "propositionsVerdicts": null,
    "titre": "Évaluation d'architecture du 04/12/2026",
    "tags": [],
    "creeLe": "2026-12-04",
    "creePar": "a.durand",
    "modifieLe": "2026-11-28",
    "modifiePar": "a.durand",
    "liens": [
      {
        "type": "porte_sur",
        "cible": "APP-002"
      }
    ],
    "commentaires": [],
    "piecesJointes": [],
    "corps": ""
  },
  "noms": {},
  "application": {
    "id": "APP-002",
    "titre": "Portail distributeurs"
  },
  "architecture": {
    "application": "APP-002",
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
  "applicationsDuGraphe": [
    {
      "id": "APP-001",
      "titre": "ERP gestion commerciale"
    },
    {
      "id": "APP-004",
      "titre": "Plateforme d'échanges"
    },
    {
      "id": "APP-006",
      "titre": "Facturation clients"
    },
    {
      "id": "APP-003",
      "titre": "CRM ventes"
    },
    {
      "id": "APP-008",
      "titre": "Annuaire et SSO"
    }
  ],
  "sources": {
    "citees": [
      "Portail-distributeurs-architecture.pptx",
      "Transcription · design authority du 03/12/2026"
    ],
    "nombre": 3
  },
  "etape": "verdicts",
  "schemas": {
    "c1": {
      "largeur": 980,
      "hauteur": 684,
      "noeuds": [
        {
          "cle": "distributeur",
          "nom": "Distributeur",
          "type": "personne",
          "description": "",
          "interne": false,
          "x": 40,
          "y": 232,
          "l": 220,
          "h": 92
        },
        {
          "cle": "adv",
          "nom": "Assistant ADV",
          "type": "personne",
          "description": "",
          "interne": false,
          "x": 40,
          "y": 360,
          "l": 220,
          "h": 92
        },
        {
          "cle": "systeme",
          "nom": "Portail distributeurs",
          "type": "systeme",
          "description": "",
          "interne": true,
          "x": 380,
          "y": 296,
          "l": 220,
          "h": 92
        },
        {
          "cle": "erp",
          "nom": "ERP gestion commerciale",
          "type": "externe",
          "description": "",
          "interne": false,
          "x": 720,
          "y": 40,
          "l": 220,
          "h": 92
        },
        {
          "cle": "bus",
          "nom": "Plateforme d'échanges",
          "type": "externe",
          "description": "",
          "interne": false,
          "x": 720,
          "y": 168,
          "l": 220,
          "h": 92
        },
        {
          "cle": "factu",
          "nom": "Facturation clients",
          "type": "externe",
          "description": "",
          "interne": false,
          "x": 720,
          "y": 296,
          "l": 220,
          "h": 92
        },
        {
          "cle": "crm",
          "nom": "CRM ventes",
          "type": "externe",
          "description": "",
          "interne": false,
          "x": 720,
          "y": 424,
          "l": 220,
          "h": 92
        },
        {
          "cle": "sso",
          "nom": "Annuaire et SSO",
          "type": "externe",
          "description": "",
          "interne": false,
          "x": 720,
          "y": 552,
          "l": 220,
          "h": 92
        }
      ],
      "perimetre": null,
      "liens": [
        {
          "de": "distributeur",
          "vers": "systeme",
          "libelle": "Passe et suit ses commandes",
          "technologie": "",
          "x1": 260,
          "y1": 299,
          "x2": 380,
          "y2": 321,
          "via": null,
          "lx": 320,
          "ly": 310
        },
        {
          "de": "adv",
          "vers": "systeme",
          "libelle": "Valide les comptes",
          "technologie": "",
          "x1": 260,
          "y1": 385,
          "x2": 380,
          "y2": 363,
          "via": null,
          "lx": 320,
          "ly": 374
        },
        {
          "de": "systeme",
          "vers": "sso",
          "libelle": "Authentification OIDC",
          "technologie": "",
          "x1": 551,
          "y1": 388,
          "x2": 769,
          "y2": 552,
          "via": null,
          "lx": 660,
          "ly": 470
        },
        {
          "de": "systeme",
          "vers": "erp",
          "libelle": "Créer la commande",
          "technologie": "",
          "x1": 520,
          "y1": 296,
          "x2": 720,
          "y2": 118,
          "via": {
            "x": 614,
            "y": 149
          },
          "lx": 614,
          "ly": 149
        },
        {
          "de": "systeme",
          "vers": "erp",
          "libelle": "Lire les tarifs du distributeur",
          "technologie": "",
          "x1": 543,
          "y1": 289,
          "x2": 761,
          "y2": 125,
          "via": null,
          "lx": 652,
          "ly": 207
        },
        {
          "de": "systeme",
          "vers": "bus",
          "libelle": "CommandeValidée",
          "technologie": "",
          "x1": 603,
          "y1": 312,
          "x2": 723,
          "y2": 267,
          "via": null,
          "lx": 663,
          "ly": 290
        },
        {
          "de": "systeme",
          "vers": "bus",
          "libelle": "DemandeStock, attend StockRéservé",
          "technologie": "",
          "x1": 597,
          "y1": 289,
          "x2": 717,
          "y2": 244,
          "via": null,
          "lx": 657,
          "ly": 266
        },
        {
          "de": "bus",
          "vers": "factu",
          "libelle": "Abonnement à CommandeValidée",
          "technologie": "",
          "x1": 830,
          "y1": 260,
          "x2": 830,
          "y2": 296,
          "via": null,
          "lx": 830,
          "ly": 278
        },
        {
          "de": "systeme",
          "vers": "crm",
          "libelle": "Export nocturne des contacts",
          "technologie": "",
          "x1": 600,
          "y1": 383,
          "x2": 720,
          "y2": 429,
          "via": null,
          "lx": 660,
          "ly": 406
        }
      ]
    },
    "c2": {
      "largeur": 1716,
      "hauteur": 684,
      "noeuds": [
        {
          "cle": "distributeur",
          "nom": "Distributeur",
          "type": "personne",
          "description": "",
          "interne": false,
          "x": 40,
          "y": 232,
          "l": 220,
          "h": 92
        },
        {
          "cle": "adv",
          "nom": "Assistant ADV",
          "type": "personne",
          "description": "",
          "interne": false,
          "x": 40,
          "y": 360,
          "l": 220,
          "h": 92
        },
        {
          "cle": "web",
          "nom": "Application web",
          "type": "composant",
          "description": "SPA",
          "interne": true,
          "x": 408,
          "y": 311,
          "l": 220,
          "h": 92
        },
        {
          "cle": "api",
          "nom": "API commandes",
          "type": "composant",
          "description": "API REST v2",
          "interne": true,
          "x": 748,
          "y": 311,
          "l": 220,
          "h": 92
        },
        {
          "cle": "base",
          "nom": "Base commandes",
          "type": "composant",
          "description": "PostgreSQL",
          "interne": true,
          "x": 1088,
          "y": 311,
          "l": 220,
          "h": 92
        },
        {
          "cle": "erp",
          "nom": "ERP gestion commerciale",
          "type": "externe",
          "description": "",
          "interne": false,
          "x": 1456,
          "y": 40,
          "l": 220,
          "h": 92
        },
        {
          "cle": "bus",
          "nom": "Plateforme d'échanges",
          "type": "externe",
          "description": "",
          "interne": false,
          "x": 1456,
          "y": 168,
          "l": 220,
          "h": 92
        },
        {
          "cle": "factu",
          "nom": "Facturation clients",
          "type": "externe",
          "description": "",
          "interne": false,
          "x": 1456,
          "y": 296,
          "l": 220,
          "h": 92
        },
        {
          "cle": "crm",
          "nom": "CRM ventes",
          "type": "externe",
          "description": "",
          "interne": false,
          "x": 1456,
          "y": 424,
          "l": 220,
          "h": 92
        },
        {
          "cle": "sso",
          "nom": "Annuaire et SSO",
          "type": "externe",
          "description": "",
          "interne": false,
          "x": 1456,
          "y": 552,
          "l": 220,
          "h": 92
        }
      ],
      "perimetre": {
        "x": 380,
        "y": 253,
        "l": 956,
        "h": 178
      },
      "liens": [
        {
          "de": "distributeur",
          "vers": "web",
          "libelle": "Passe et suit ses commandes",
          "technologie": "",
          "x1": 260,
          "y1": 302,
          "x2": 408,
          "y2": 333,
          "via": null,
          "lx": 334,
          "ly": 318
        },
        {
          "de": "adv",
          "vers": "web",
          "libelle": "Valide les comptes",
          "technologie": "",
          "x1": 260,
          "y1": 391,
          "x2": 408,
          "y2": 372,
          "via": null,
          "lx": 334,
          "ly": 382
        },
        {
          "de": "web",
          "vers": "api",
          "libelle": "REST /v2/commandes",
          "technologie": "",
          "x1": 628,
          "y1": 357,
          "x2": 748,
          "y2": 357,
          "via": null,
          "lx": 688,
          "ly": 357
        },
        {
          "de": "web",
          "vers": "sso",
          "libelle": "Authentification OIDC",
          "technologie": "",
          "x1": 628,
          "y1": 382,
          "x2": 1456,
          "y2": 573,
          "via": null,
          "lx": 1042,
          "ly": 478
        },
        {
          "de": "api",
          "vers": "erp",
          "libelle": "Créer la commande",
          "technologie": "",
          "x1": 965,
          "y1": 305,
          "x2": 1453,
          "y2": 118,
          "via": null,
          "lx": 1209,
          "ly": 212
        },
        {
          "de": "api",
          "vers": "erp",
          "libelle": "Lire les tarifs du distributeur",
          "technologie": "",
          "x1": 971,
          "y1": 325,
          "x2": 1459,
          "y2": 138,
          "via": null,
          "lx": 1215,
          "ly": 231
        },
        {
          "de": "api",
          "vers": "bus",
          "libelle": "CommandeValidée",
          "technologie": "",
          "x1": 966,
          "y1": 325,
          "x2": 1454,
          "y2": 226,
          "via": null,
          "lx": 1210,
          "ly": 275
        },
        {
          "de": "api",
          "vers": "bus",
          "libelle": "DemandeStock, attend StockRéservé",
          "technologie": "",
          "x1": 962,
          "y1": 311,
          "x2": 1456,
          "y2": 212,
          "via": {
            "x": 1196,
            "y": 208
          },
          "lx": 1196,
          "ly": 208
        },
        {
          "de": "bus",
          "vers": "factu",
          "libelle": "Abonnement à CommandeValidée",
          "technologie": "",
          "x1": 1566,
          "y1": 260,
          "x2": 1566,
          "y2": 296,
          "via": null,
          "lx": 1566,
          "ly": 278
        },
        {
          "de": "api",
          "vers": "crm",
          "libelle": "Export nocturne des contacts",
          "technologie": "",
          "x1": 966,
          "y1": 403,
          "x2": 1456,
          "y2": 480,
          "via": {
            "x": 1198,
            "y": 502
          },
          "lx": 1198,
          "ly": 502
        },
        {
          "de": "api",
          "vers": "base",
          "libelle": "SQL",
          "technologie": "",
          "x1": 968,
          "y1": 357,
          "x2": 1088,
          "y2": 357,
          "via": null,
          "lx": 1028,
          "ly": 357
        }
      ]
    }
  },
  "traits": {
    "c1": [
      {
        "mode": "utilisation",
        "enQuestion": false
      },
      {
        "mode": "utilisation",
        "enQuestion": false
      },
      {
        "mode": "api_synchrone",
        "enQuestion": false
      },
      {
        "mode": "api_synchrone",
        "enQuestion": true
      },
      {
        "mode": "api_synchrone",
        "enQuestion": false
      },
      {
        "mode": "evenement",
        "enQuestion": false
      },
      {
        "mode": "commande",
        "enQuestion": false
      },
      {
        "mode": "evenement",
        "enQuestion": false
      },
      {
        "mode": "batch",
        "enQuestion": false
      }
    ],
    "c2": [
      {
        "mode": "utilisation",
        "enQuestion": false
      },
      {
        "mode": "utilisation",
        "enQuestion": false
      },
      {
        "mode": "api_synchrone",
        "enQuestion": false
      },
      {
        "mode": "api_synchrone",
        "enQuestion": false
      },
      {
        "mode": "api_synchrone",
        "enQuestion": true
      },
      {
        "mode": "api_synchrone",
        "enQuestion": false
      },
      {
        "mode": "evenement",
        "enQuestion": false
      },
      {
        "mode": "commande",
        "enQuestion": false
      },
      {
        "mode": "evenement",
        "enQuestion": false
      },
      {
        "mode": "batch",
        "enQuestion": false
      },
      {
        "mode": "api_synchrone",
        "enQuestion": false
      }
    ]
  },
  "familles": [
    {
      "famille": "donnees",
      "regles": [
        {
          "id": "REG-DON-01",
          "titre": "Un référentiel maître par donnée",
          "niveau": "standard_technique",
          "verification": "entretien",
          "critere": "Chaque donnée a un seul système maître identifié.",
          "verdict": {
            "regle": "REG-DON-01",
            "statut": "ecart",
            "gravite": "mineure",
            "question": null,
            "raison": null,
            "explication": "Les contacts sont créés dans le portail et dans le CRM (APP-003).",
            "preuve": null,
            "appui": null,
            "nc": "NC-001",
            "par": "a.durand",
            "le": "2026-12-05"
          },
          "effectif": "ecart",
          "ncACreer": false,
          "proposition": null,
          "affiche": "ecart",
          "preuveSource": null
        },
        {
          "id": "REG-DON-02",
          "titre": "Données personnelles hébergées dans l'UE",
          "niveau": "standard_technique",
          "verification": "entretien",
          "critere": "Hébergement et sous-traitants situés dans l'Union européenne.",
          "verdict": {
            "regle": "REG-DON-02",
            "statut": "conforme",
            "gravite": null,
            "question": null,
            "raison": null,
            "explication": null,
            "preuve": null,
            "appui": null,
            "nc": null,
            "par": "a.durand",
            "le": "2026-12-05"
          },
          "effectif": "conforme",
          "ncACreer": false,
          "proposition": null,
          "affiche": "conforme",
          "preuveSource": null
        }
      ]
    },
    {
      "famille": "integration",
      "regles": [
        {
          "id": "REG-INT-01",
          "titre": "Pas d'intégration point à point",
          "niveau": "principe",
          "verification": "flux",
          "critere": "Tout échange passe par la plateforme d'échanges.",
          "verdict": {
            "regle": "REG-INT-01",
            "statut": "ecart",
            "gravite": "moyenne",
            "question": null,
            "raison": null,
            "explication": "L'API commandes lit les tarifs directement dans l'ERP (APP-001), sans passer par la plateforme.",
            "preuve": {
              "source": "Transcription · design authority du 03/12/2026",
              "repere": "00:16:20",
              "extrait": "Les prix, on les lit encore en direct dans l'ERP."
            },
            "appui": "e6",
            "nc": null,
            "par": "a.durand",
            "le": "2026-12-05"
          },
          "effectif": "ecart",
          "ncACreer": true,
          "proposition": null,
          "affiche": "ecart",
          "preuveSource": null
        },
        {
          "id": "REG-INT-02",
          "titre": "Toute API est décrite en OpenAPI",
          "niveau": "standard_technique",
          "verification": "code",
          "critere": "Une spécification OpenAPI versionnée accompagne chaque API.",
          "verdict": {
            "regle": "REG-INT-02",
            "statut": "conforme",
            "gravite": null,
            "question": null,
            "raison": null,
            "explication": null,
            "preuve": {
              "source": "Portail-distributeurs-architecture.pptx",
              "repere": "diapositive 4",
              "extrait": "Contrat : openapi-commandes-v2.yaml"
            },
            "appui": null,
            "nc": null,
            "par": "a.durand",
            "le": "2026-12-05"
          },
          "effectif": "conforme",
          "ncACreer": false,
          "proposition": null,
          "affiche": "conforme",
          "preuveSource": null
        },
        {
          "id": "REG-INT-03",
          "titre": "Pas de request / reply sur un bus d'événements",
          "niveau": "standard_technique",
          "verification": "flux",
          "critere": "Un échange qui attend une réponse passe par une API, pas par le bus.",
          "verdict": {
            "regle": "REG-INT-03",
            "statut": "ecart",
            "gravite": "moyenne",
            "question": null,
            "raison": null,
            "explication": "L'API commandes publie DemandeStock et attend StockRéservé sur la plateforme d'échanges.",
            "preuve": null,
            "appui": "e8",
            "nc": null,
            "par": "a.durand",
            "le": "2026-12-05"
          },
          "effectif": "ecart",
          "ncACreer": true,
          "proposition": null,
          "affiche": "ecart",
          "preuveSource": null
        }
      ]
    },
    {
      "famille": "build",
      "regles": [
        {
          "id": "REG-BLD-01",
          "titre": "Chaîne CI/CD standard",
          "niveau": "standard_technique",
          "verification": "code",
          "critere": "Les builds passent par la chaîne d'intégration continue commune.",
          "verdict": {
            "regle": "REG-BLD-01",
            "statut": "a_confirmer",
            "gravite": null,
            "question": "Le portail est-il construit et déployé par la chaîne commune ?",
            "raison": null,
            "explication": null,
            "preuve": null,
            "appui": null,
            "nc": null,
            "par": "a.durand",
            "le": "2026-12-05"
          },
          "effectif": "a_confirmer",
          "ncACreer": false,
          "proposition": null,
          "affiche": "a_confirmer",
          "preuveSource": null
        }
      ]
    },
    {
      "famille": "saas",
      "regles": [
        {
          "id": "REG-SAAS-01",
          "titre": "SSO obligatoire pour tout SaaS",
          "niveau": "standard_technique",
          "verification": "entretien",
          "critere": "Tout SaaS s'authentifie par le SSO de l'entreprise.",
          "verdict": {
            "regle": "REG-SAAS-01",
            "statut": "non_applicable",
            "gravite": null,
            "question": null,
            "raison": "APP-002 est un développement, pas un SaaS.",
            "explication": null,
            "preuve": null,
            "appui": null,
            "nc": null,
            "par": "a.durand",
            "le": "2026-12-05"
          },
          "effectif": "non_applicable",
          "ncACreer": false,
          "proposition": null,
          "affiche": "non_applicable",
          "preuveSource": null
        },
        {
          "id": "REG-SAAS-02",
          "titre": "Clause de réversibilité",
          "niveau": "standard_technique",
          "verification": "entretien",
          "critere": "Tout contrat SaaS prévoit la réversibilité des données.",
          "verdict": {
            "regle": "REG-SAAS-02",
            "statut": "non_applicable",
            "gravite": null,
            "question": null,
            "raison": "APP-002 est un développement, pas un SaaS.",
            "explication": null,
            "preuve": null,
            "appui": null,
            "nc": null,
            "par": "a.durand",
            "le": "2026-12-05"
          },
          "effectif": "non_applicable",
          "ncACreer": false,
          "proposition": null,
          "affiche": "non_applicable",
          "preuveSource": null
        }
      ]
    },
    {
      "famille": "code",
      "regles": [
        {
          "id": "REG-COD-01",
          "titre": "Revue de code et tests automatisés",
          "niveau": "standard_technique",
          "verification": "code",
          "critere": "Aucune livraison sans revue de code ni tests automatisés.",
          "verdict": {
            "regle": "REG-COD-01",
            "statut": "a_confirmer",
            "gravite": null,
            "question": "Le module de tarification a-t-il des tests automatisés aujourd'hui ?",
            "raison": null,
            "explication": null,
            "preuve": null,
            "appui": null,
            "nc": null,
            "par": "a.durand",
            "le": "2026-12-05"
          },
          "effectif": "a_confirmer",
          "ncACreer": false,
          "proposition": null,
          "affiche": "a_confirmer",
          "preuveSource": null
        }
      ]
    },
    {
      "famille": "securite",
      "regles": [
        {
          "id": "REG-SEC-01",
          "titre": "Chiffrement des données en transit",
          "niveau": "standard_technique",
          "verification": "flux",
          "critere": "TLS 1.2 minimum sur tous les flux.",
          "verdict": {
            "regle": "REG-SEC-01",
            "statut": "conforme",
            "gravite": null,
            "question": null,
            "raison": null,
            "explication": null,
            "preuve": null,
            "appui": "e5",
            "nc": null,
            "par": "a.durand",
            "le": "2026-12-05"
          },
          "effectif": "a_confirmer",
          "ncACreer": false,
          "proposition": null,
          "affiche": "a_confirmer",
          "preuveSource": null
        },
        {
          "id": "REG-SEC-02",
          "titre": "Journalisation centralisée des accès",
          "niveau": "standard_technique",
          "verification": "code",
          "critere": "Les accès sont journalisés dans le collecteur central.",
          "verdict": {
            "regle": "REG-SEC-02",
            "statut": "conforme",
            "gravite": null,
            "question": null,
            "raison": null,
            "explication": null,
            "preuve": null,
            "appui": null,
            "nc": null,
            "par": "a.durand",
            "le": "2026-12-05"
          },
          "effectif": "conforme",
          "ncACreer": false,
          "proposition": null,
          "affiche": "conforme",
          "preuveSource": null
        }
      ]
    }
  ],
  "compteurs": {
    "applicables": 9,
    "conformes": 3,
    "ecarts": 3,
    "aConfirmer": 3,
    "nonApplicables": 2,
    "nonEvaluees": 0
  },
  "compteursAffiches": {
    "applicables": 9,
    "conformes": 3,
    "ecarts": 3,
    "aConfirmer": 3,
    "nonApplicables": 2,
    "nonEvaluees": 0,
    "proposes": 0
  },
  "comptesParFamille": [
    {
      "famille": "donnees",
      "conformes": 1,
      "ecarts": 1,
      "aConfirmer": 0,
      "nonApplicables": 0
    },
    {
      "famille": "integration",
      "conformes": 1,
      "ecarts": 2,
      "aConfirmer": 0,
      "nonApplicables": 0
    },
    {
      "famille": "build",
      "conformes": 0,
      "ecarts": 0,
      "aConfirmer": 1,
      "nonApplicables": 0
    },
    {
      "famille": "saas",
      "conformes": 0,
      "ecarts": 0,
      "aConfirmer": 0,
      "nonApplicables": 2
    },
    {
      "famille": "code",
      "conformes": 0,
      "ecarts": 0,
      "aConfirmer": 1,
      "nonApplicables": 0
    },
    {
      "famille": "securite",
      "conformes": 1,
      "ecarts": 0,
      "aConfirmer": 1,
      "nonApplicables": 0
    }
  ],
  "contradictionsOuvertes": [],
  "echangesEnQuestion": [
    "e5"
  ],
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
    "creerNc": null,
    "redigerAdr": {
      "permis": false,
      "raison": "extension_inactive"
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
      "permis": false,
      "raison": "assistant_inactif"
    },
    "propositions": {
      "permis": true,
      "raison": null
    },
    "creerNcPropose": null,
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
    "nc": null,
    "questions": 3,
    "points": 6,
    "prochaineSeance": {
      "id": "REV-2026-12",
      "titre": "Design authority du 17/12/2026",
      "date": "2026-12-17"
    }
  },
  "propositions": null,
  "propositionArchitecture": null
}

export const ongletEvaluations: OngletEvaluationsApi = {
  "evaluations": [
    {
      "id": "EVA-001",
      "titre": "Évaluation d'architecture du 06/12/2026",
      "statut": "brouillon",
      "etape": "graphe",
      "creeLe": "2026-12-06",
      "grapheValideLe": null,
      "valideeLe": null,
      "compteurs": {
        "applicables": 11,
        "conformes": 0,
        "ecarts": 0,
        "aConfirmer": 0,
        "nonApplicables": 0,
        "nonEvaluees": 11
      },
      "creePar": "a.durand",
      "note": null
    },
    {
      "id": "EVA-002",
      "titre": "Évaluation d'architecture du 04/12/2026",
      "statut": "brouillon",
      "etape": "verdicts",
      "creeLe": "2026-12-04",
      "grapheValideLe": "2026-12-05",
      "valideeLe": null,
      "compteurs": {
        "applicables": 9,
        "conformes": 3,
        "ecarts": 3,
        "aConfirmer": 3,
        "nonApplicables": 2,
        "nonEvaluees": 0
      },
      "creePar": "a.durand",
      "note": null
    }
  ],
  "gestes": {
    "lancer": {
      "permis": true,
      "raison": null
    }
  }
}

export const ongletEvaluationsLecteur: OngletEvaluationsApi = {
  "evaluations": [
    {
      "id": "EVA-001",
      "titre": "Évaluation d'architecture du 06/12/2026",
      "statut": "brouillon",
      "etape": "graphe",
      "creeLe": "2026-12-06",
      "grapheValideLe": null,
      "valideeLe": null,
      "compteurs": {
        "applicables": 11,
        "conformes": 0,
        "ecarts": 0,
        "aConfirmer": 0,
        "nonApplicables": 0,
        "nonEvaluees": 11
      },
      "creePar": "a.durand",
      "note": null
    },
    {
      "id": "EVA-002",
      "titre": "Évaluation d'architecture du 04/12/2026",
      "statut": "brouillon",
      "etape": "verdicts",
      "creeLe": "2026-12-04",
      "grapheValideLe": "2026-12-05",
      "valideeLe": null,
      "compteurs": {
        "applicables": 9,
        "conformes": 3,
        "ecarts": 3,
        "aConfirmer": 3,
        "nonApplicables": 2,
        "nonEvaluees": 0
      },
      "creePar": "a.durand",
      "note": null
    }
  ],
  "gestes": {
    "lancer": {
      "permis": false,
      "raison": "role"
    }
  }
}

export const noteArchitecture: ArchitectureApi = {
  "application": "APP-002",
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
}

export const ecranSeuils: EcranSeuilsApi = {
  "seuils": {
    "prioriteRefonte": {
      "adequationMax": 3,
      "utilisateursHaute": 1000,
      "utilisateursMoyenne": 300
    },
    "delaiRevueMois": 12,
    "horizonFinSupportMois": 6,
    "synchronisationAuto": true
  },
  "defauts": {
    "prioriteRefonte": {
      "adequationMax": 3,
      "utilisateursHaute": 1000,
      "utilisateursMoyenne": 300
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
  ]
}

export const ecranSeuilsLecteur: EcranSeuilsApi = {
  "seuils": {
    "prioriteRefonte": {
      "adequationMax": 3,
      "utilisateursHaute": 1000,
      "utilisateursMoyenne": 300
    },
    "delaiRevueMois": 12,
    "horizonFinSupportMois": 6,
    "synchronisationAuto": true
  },
  "defauts": {
    "prioriteRefonte": {
      "adequationMax": 3,
      "utilisateursHaute": 1000,
      "utilisateursMoyenne": 300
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
  ]
}

export const apercuSeuils: ApercuSeuilsApi = {
  "actuel": {
    "haute": 2,
    "moyenne": 1,
    "basse": 1,
    "sansPriorite": 4,
    "aRevoir": 2,
    "finProche": 3
  },
  "apercu": {
    "haute": 1,
    "moyenne": 2,
    "basse": 1,
    "sansPriorite": 4,
    "aRevoir": 8,
    "finProche": 3
  },
  "ecart": {
    "haute": -1,
    "moyenne": 1,
    "basse": 0,
    "sansPriorite": 0,
    "aRevoir": 6,
    "finProche": 0
  },
  "erreur": null
}

export const apercuSeuilsRefus: ApercuSeuilsApi = {
  "actuel": {
    "haute": 2,
    "moyenne": 1,
    "basse": 1,
    "sansPriorite": 4,
    "aRevoir": 2,
    "finProche": 3
  },
  "apercu": null,
  "ecart": null,
  "erreur": {
    "chemin": "prioriteRefonte.utilisateursMoyenne",
    "detail": "seuils_incoherents"
  }
}
