// Généré par packages/application/tests/notation-fixtures.test.ts (sorties des requêtes sur le parc fictif) : ne pas modifier à la main.
import type { ApercuNotation, CarteTimeApi, NotationParcApi, OngletNotationApi, SyntheseNotationApi } from '~/utils/notation'
import type { AdequationFonctionnelleApi, AdequationTechniqueApi, SyntheseAdequationApi } from '~/api/adequation.types'

export const parc: NotationParcApi = {
  "compteurs": {
    "applications": 10,
    "placees": 8,
    "sansNote": 2,
    "aRevoir": 4,
    "propositions": 0
  },
  "tri": null,
  "lignes": [
    {
      "application": "APP-006",
      "titre": "Facturation clients",
      "criticite": "haute",
      "utilisateurs": 2100,
      "sante": {
        "retenue": 2,
        "mode": "forcee",
        "motif": "Correctifs de sécurité passés",
        "proposee": 1,
        "options": [
          {
            "valeur": "proposee",
            "note": 1,
            "mode": "proposee"
          },
          {
            "valeur": "2",
            "note": 2,
            "mode": "forcee"
          },
          {
            "valeur": "3",
            "note": 3,
            "mode": "forcee"
          },
          {
            "valeur": "4",
            "note": 4,
            "mode": "forcee"
          },
          {
            "valeur": "5",
            "note": 5,
            "mode": "forcee"
          }
        ],
        "assistant": null
      },
      "adequation": {
        "retenue": 2,
        "mode": "proposee",
        "motif": null,
        "proposee": 2,
        "options": [
          {
            "valeur": "proposee",
            "note": 2,
            "mode": "proposee"
          },
          {
            "valeur": "1",
            "note": 1,
            "mode": "forcee"
          },
          {
            "valeur": "3",
            "note": 3,
            "mode": "forcee"
          },
          {
            "valeur": "4",
            "note": 4,
            "mode": "forcee"
          },
          {
            "valeur": "5",
            "note": 5,
            "mode": "forcee"
          }
        ],
        "assistant": null
      },
      "time": {
        "propose": "eliminate",
        "decide": "eliminate",
        "ecart": false
      },
      "marques": {
        "placeeALaMain": false,
        "forcee": true,
        "sansMotif": false
      },
      "prioriteRefonte": "haute",
      "revue": {
        "statut": "a_jour",
        "motifs": []
      },
      "modifiable": true
    },
    {
      "application": "APP-002",
      "titre": "Portail distributeurs",
      "criticite": "haute",
      "utilisateurs": 1400,
      "sante": {
        "retenue": 3,
        "mode": "forcee",
        "motif": "Montée de version du socle planifiée en T1 2027 (INI-001)",
        "proposee": 4,
        "options": [
          {
            "valeur": "proposee",
            "note": 4,
            "mode": "proposee"
          },
          {
            "valeur": "1",
            "note": 1,
            "mode": "forcee"
          },
          {
            "valeur": "2",
            "note": 2,
            "mode": "forcee"
          },
          {
            "valeur": "3",
            "note": 3,
            "mode": "forcee"
          },
          {
            "valeur": "5",
            "note": 5,
            "mode": "forcee"
          }
        ],
        "assistant": null
      },
      "adequation": {
        "retenue": 3,
        "mode": "proposee",
        "motif": null,
        "proposee": 3,
        "options": [
          {
            "valeur": "proposee",
            "note": 3,
            "mode": "proposee"
          },
          {
            "valeur": "1",
            "note": 1,
            "mode": "forcee"
          },
          {
            "valeur": "2",
            "note": 2,
            "mode": "forcee"
          },
          {
            "valeur": "4",
            "note": 4,
            "mode": "forcee"
          },
          {
            "valeur": "5",
            "note": 5,
            "mode": "forcee"
          }
        ],
        "assistant": null
      },
      "time": {
        "propose": "invest",
        "decide": "invest",
        "ecart": false
      },
      "marques": {
        "placeeALaMain": false,
        "forcee": true,
        "sansMotif": false
      },
      "prioriteRefonte": "haute",
      "revue": {
        "statut": "a_revoir",
        "motifs": [
          {
            "motif": "livraison",
            "ref": "INI-014",
            "le": "2026-11-28",
            "objet": null,
            "fin": null,
            "dansMois": null
          },
          {
            "motif": "fin_support",
            "ref": "TEC-001:22",
            "le": "2026-10-30",
            "objet": "Node.js 22",
            "fin": "2027-04-30",
            "dansMois": 4
          }
        ]
      },
      "modifiable": true
    },
    {
      "application": "APP-001",
      "titre": "ERP gestion commerciale",
      "criticite": "haute",
      "utilisateurs": 850,
      "sante": {
        "retenue": 2,
        "mode": "proposee",
        "motif": null,
        "proposee": 2,
        "options": [
          {
            "valeur": "proposee",
            "note": 2,
            "mode": "proposee"
          },
          {
            "valeur": "1",
            "note": 1,
            "mode": "forcee"
          },
          {
            "valeur": "3",
            "note": 3,
            "mode": "forcee"
          },
          {
            "valeur": "4",
            "note": 4,
            "mode": "forcee"
          },
          {
            "valeur": "5",
            "note": 5,
            "mode": "forcee"
          }
        ],
        "assistant": null
      },
      "adequation": {
        "retenue": 2,
        "mode": "proposee",
        "motif": null,
        "proposee": 2,
        "options": [
          {
            "valeur": "proposee",
            "note": 2,
            "mode": "proposee"
          },
          {
            "valeur": "1",
            "note": 1,
            "mode": "forcee"
          },
          {
            "valeur": "3",
            "note": 3,
            "mode": "forcee"
          },
          {
            "valeur": "4",
            "note": 4,
            "mode": "forcee"
          },
          {
            "valeur": "5",
            "note": 5,
            "mode": "forcee"
          }
        ],
        "assistant": null
      },
      "time": {
        "propose": "eliminate",
        "decide": "migrate",
        "ecart": true
      },
      "marques": {
        "placeeALaMain": false,
        "forcee": false,
        "sansMotif": false
      },
      "prioriteRefonte": "haute",
      "revue": {
        "statut": "a_revoir",
        "motifs": [
          {
            "motif": "revue_planifiee",
            "ref": null,
            "le": "2026-09-14",
            "objet": null,
            "fin": null,
            "dansMois": null
          }
        ]
      },
      "modifiable": true
    },
    {
      "application": "APP-005",
      "titre": "Entrepôt de données",
      "criticite": "moyenne",
      "utilisateurs": 210,
      "sante": {
        "retenue": 4,
        "mode": "proposee",
        "motif": null,
        "proposee": 4,
        "options": [
          {
            "valeur": "proposee",
            "note": 4,
            "mode": "proposee"
          },
          {
            "valeur": "1",
            "note": 1,
            "mode": "forcee"
          },
          {
            "valeur": "2",
            "note": 2,
            "mode": "forcee"
          },
          {
            "valeur": "3",
            "note": 3,
            "mode": "forcee"
          },
          {
            "valeur": "5",
            "note": 5,
            "mode": "forcee"
          }
        ],
        "assistant": null
      },
      "adequation": {
        "retenue": 2,
        "mode": "proposee",
        "motif": null,
        "proposee": 2,
        "options": [
          {
            "valeur": "proposee",
            "note": 2,
            "mode": "proposee"
          },
          {
            "valeur": "1",
            "note": 1,
            "mode": "forcee"
          },
          {
            "valeur": "3",
            "note": 3,
            "mode": "forcee"
          },
          {
            "valeur": "4",
            "note": 4,
            "mode": "forcee"
          },
          {
            "valeur": "5",
            "note": 5,
            "mode": "forcee"
          }
        ],
        "assistant": null
      },
      "time": {
        "propose": "tolerate",
        "decide": "tolerate",
        "ecart": false
      },
      "marques": {
        "placeeALaMain": false,
        "forcee": false,
        "sansMotif": false
      },
      "prioriteRefonte": "moyenne",
      "revue": {
        "statut": "a_jour",
        "motifs": []
      },
      "modifiable": true
    },
    {
      "application": "APP-008",
      "titre": "Annuaire et SSO",
      "criticite": "haute",
      "utilisateurs": 3800,
      "sante": {
        "retenue": 5,
        "mode": "proposee",
        "motif": null,
        "proposee": 5,
        "options": [
          {
            "valeur": "proposee",
            "note": 5,
            "mode": "proposee"
          },
          {
            "valeur": "1",
            "note": 1,
            "mode": "forcee"
          },
          {
            "valeur": "2",
            "note": 2,
            "mode": "forcee"
          },
          {
            "valeur": "3",
            "note": 3,
            "mode": "forcee"
          },
          {
            "valeur": "4",
            "note": 4,
            "mode": "forcee"
          }
        ],
        "assistant": null
      },
      "adequation": {
        "retenue": 5,
        "mode": "proposee",
        "motif": null,
        "proposee": 5,
        "options": [
          {
            "valeur": "proposee",
            "note": 5,
            "mode": "proposee"
          },
          {
            "valeur": "1",
            "note": 1,
            "mode": "forcee"
          },
          {
            "valeur": "2",
            "note": 2,
            "mode": "forcee"
          },
          {
            "valeur": "3",
            "note": 3,
            "mode": "forcee"
          },
          {
            "valeur": "4",
            "note": 4,
            "mode": "forcee"
          }
        ],
        "assistant": null
      },
      "time": {
        "propose": "invest",
        "decide": "invest",
        "ecart": false
      },
      "marques": {
        "placeeALaMain": false,
        "forcee": false,
        "sansMotif": false
      },
      "prioriteRefonte": null,
      "revue": {
        "statut": "a_revoir",
        "motifs": [
          {
            "motif": "revue_planifiee",
            "ref": null,
            "le": "2026-11-05",
            "objet": null,
            "fin": null,
            "dansMois": null
          }
        ]
      },
      "modifiable": true
    },
    {
      "application": "APP-009",
      "titre": "Application mobile terrain",
      "criticite": "moyenne",
      "utilisateurs": 600,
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
        "proposee": 4,
        "options": [
          {
            "valeur": "proposee",
            "note": 4,
            "mode": "proposee"
          },
          {
            "valeur": "1",
            "note": 1,
            "mode": "forcee"
          },
          {
            "valeur": "2",
            "note": 2,
            "mode": "forcee"
          },
          {
            "valeur": "3",
            "note": 3,
            "mode": "forcee"
          },
          {
            "valeur": "5",
            "note": 5,
            "mode": "forcee"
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
    },
    {
      "application": "APP-003",
      "titre": "CRM ventes",
      "criticite": "moyenne",
      "utilisateurs": 320,
      "sante": {
        "retenue": 4,
        "mode": "proposee",
        "motif": null,
        "proposee": 4,
        "options": [
          {
            "valeur": "proposee",
            "note": 4,
            "mode": "proposee"
          },
          {
            "valeur": "1",
            "note": 1,
            "mode": "forcee"
          },
          {
            "valeur": "2",
            "note": 2,
            "mode": "forcee"
          },
          {
            "valeur": "3",
            "note": 3,
            "mode": "forcee"
          },
          {
            "valeur": "5",
            "note": 5,
            "mode": "forcee"
          }
        ],
        "assistant": null
      },
      "adequation": {
        "retenue": 4,
        "mode": "proposee",
        "motif": null,
        "proposee": 4,
        "options": [
          {
            "valeur": "proposee",
            "note": 4,
            "mode": "proposee"
          },
          {
            "valeur": "1",
            "note": 1,
            "mode": "forcee"
          },
          {
            "valeur": "2",
            "note": 2,
            "mode": "forcee"
          },
          {
            "valeur": "3",
            "note": 3,
            "mode": "forcee"
          },
          {
            "valeur": "5",
            "note": 5,
            "mode": "forcee"
          }
        ],
        "assistant": null
      },
      "time": {
        "propose": "invest",
        "decide": "invest",
        "ecart": false
      },
      "marques": {
        "placeeALaMain": false,
        "forcee": false,
        "sansMotif": false
      },
      "prioriteRefonte": null,
      "revue": {
        "statut": "a_jour",
        "motifs": []
      },
      "modifiable": true
    },
    {
      "application": "APP-007",
      "titre": "Gestion des contrats",
      "criticite": "moyenne",
      "utilisateurs": 140,
      "sante": {
        "retenue": 2,
        "mode": "proposee",
        "motif": null,
        "proposee": 2,
        "options": [
          {
            "valeur": "proposee",
            "note": 2,
            "mode": "proposee"
          },
          {
            "valeur": "1",
            "note": 1,
            "mode": "forcee"
          },
          {
            "valeur": "3",
            "note": 3,
            "mode": "forcee"
          },
          {
            "valeur": "4",
            "note": 4,
            "mode": "forcee"
          },
          {
            "valeur": "5",
            "note": 5,
            "mode": "forcee"
          }
        ],
        "assistant": null
      },
      "adequation": {
        "retenue": 4,
        "mode": "proposee",
        "motif": null,
        "proposee": 4,
        "options": [
          {
            "valeur": "proposee",
            "note": 4,
            "mode": "proposee"
          },
          {
            "valeur": "1",
            "note": 1,
            "mode": "forcee"
          },
          {
            "valeur": "2",
            "note": 2,
            "mode": "forcee"
          },
          {
            "valeur": "3",
            "note": 3,
            "mode": "forcee"
          },
          {
            "valeur": "5",
            "note": 5,
            "mode": "forcee"
          }
        ],
        "assistant": null
      },
      "time": {
        "propose": "migrate",
        "decide": "migrate",
        "ecart": false
      },
      "marques": {
        "placeeALaMain": false,
        "forcee": false,
        "sansMotif": false
      },
      "prioriteRefonte": null,
      "revue": {
        "statut": "a_revoir",
        "motifs": [
          {
            "motif": "fin_support",
            "ref": "TEC-008:11",
            "le": "2026-10-30",
            "objet": "Java 11",
            "fin": "2027-04-30",
            "dansMois": 4
          }
        ]
      },
      "modifiable": true
    },
    {
      "application": "APP-010",
      "titre": "GED documentaire",
      "criticite": "basse",
      "utilisateurs": 90,
      "sante": {
        "retenue": null,
        "mode": null,
        "motif": null,
        "proposee": 5,
        "options": [
          {
            "valeur": "proposee",
            "note": 5,
            "mode": "proposee"
          },
          {
            "valeur": "1",
            "note": 1,
            "mode": "forcee"
          },
          {
            "valeur": "2",
            "note": 2,
            "mode": "forcee"
          },
          {
            "valeur": "3",
            "note": 3,
            "mode": "forcee"
          },
          {
            "valeur": "4",
            "note": 4,
            "mode": "forcee"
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
        "decide": "tolerate",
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
      "application": "APP-004",
      "titre": "Plateforme d'échanges",
      "criticite": "haute",
      "utilisateurs": null,
      "sante": {
        "retenue": 3,
        "mode": "proposee",
        "motif": null,
        "proposee": 3,
        "options": [
          {
            "valeur": "proposee",
            "note": 3,
            "mode": "proposee"
          },
          {
            "valeur": "1",
            "note": 1,
            "mode": "forcee"
          },
          {
            "valeur": "2",
            "note": 2,
            "mode": "forcee"
          },
          {
            "valeur": "4",
            "note": 4,
            "mode": "forcee"
          },
          {
            "valeur": "5",
            "note": 5,
            "mode": "forcee"
          }
        ],
        "assistant": null
      },
      "adequation": {
        "retenue": 5,
        "mode": "proposee",
        "motif": null,
        "proposee": 5,
        "options": [
          {
            "valeur": "proposee",
            "note": 5,
            "mode": "proposee"
          },
          {
            "valeur": "1",
            "note": 1,
            "mode": "forcee"
          },
          {
            "valeur": "2",
            "note": 2,
            "mode": "forcee"
          },
          {
            "valeur": "3",
            "note": 3,
            "mode": "forcee"
          },
          {
            "valeur": "4",
            "note": 4,
            "mode": "forcee"
          }
        ],
        "assistant": null
      },
      "time": {
        "propose": "invest",
        "decide": "invest",
        "ecart": false
      },
      "marques": {
        "placeeALaMain": false,
        "forcee": false,
        "sansMotif": false
      },
      "prioriteRefonte": null,
      "revue": {
        "statut": "a_jour",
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
      "permis": false,
      "raison": "assistant_inactif"
    },
    "propositions": {
      "permis": true,
      "raison": null
    }
  }
}

export const parcLecteur: NotationParcApi = {
  "compteurs": {
    "applications": 10,
    "placees": 8,
    "sansNote": 2,
    "aRevoir": 4,
    "propositions": 0
  },
  "tri": null,
  "lignes": [
    {
      "application": "APP-006",
      "titre": "Facturation clients",
      "criticite": "haute",
      "utilisateurs": 2100,
      "sante": {
        "retenue": 2,
        "mode": "forcee",
        "motif": "Correctifs de sécurité passés",
        "proposee": 1,
        "options": [],
        "assistant": null
      },
      "adequation": {
        "retenue": 2,
        "mode": "proposee",
        "motif": null,
        "proposee": 2,
        "options": [],
        "assistant": null
      },
      "time": {
        "propose": "eliminate",
        "decide": "eliminate",
        "ecart": false
      },
      "marques": {
        "placeeALaMain": false,
        "forcee": true,
        "sansMotif": false
      },
      "prioriteRefonte": "haute",
      "revue": {
        "statut": "a_jour",
        "motifs": []
      },
      "modifiable": false
    },
    {
      "application": "APP-002",
      "titre": "Portail distributeurs",
      "criticite": "haute",
      "utilisateurs": 1400,
      "sante": {
        "retenue": 3,
        "mode": "forcee",
        "motif": "Montée de version du socle planifiée en T1 2027 (INI-001)",
        "proposee": 4,
        "options": [],
        "assistant": null
      },
      "adequation": {
        "retenue": 3,
        "mode": "proposee",
        "motif": null,
        "proposee": 3,
        "options": [],
        "assistant": null
      },
      "time": {
        "propose": "invest",
        "decide": "invest",
        "ecart": false
      },
      "marques": {
        "placeeALaMain": false,
        "forcee": true,
        "sansMotif": false
      },
      "prioriteRefonte": "haute",
      "revue": {
        "statut": "a_revoir",
        "motifs": [
          {
            "motif": "livraison",
            "ref": "INI-014",
            "le": "2026-11-28",
            "objet": null,
            "fin": null,
            "dansMois": null
          },
          {
            "motif": "fin_support",
            "ref": "TEC-001:22",
            "le": "2026-10-30",
            "objet": "Node.js 22",
            "fin": "2027-04-30",
            "dansMois": 4
          }
        ]
      },
      "modifiable": false
    },
    {
      "application": "APP-001",
      "titre": "ERP gestion commerciale",
      "criticite": "haute",
      "utilisateurs": 850,
      "sante": {
        "retenue": 2,
        "mode": "proposee",
        "motif": null,
        "proposee": 2,
        "options": [],
        "assistant": null
      },
      "adequation": {
        "retenue": 2,
        "mode": "proposee",
        "motif": null,
        "proposee": 2,
        "options": [],
        "assistant": null
      },
      "time": {
        "propose": "eliminate",
        "decide": "migrate",
        "ecart": true
      },
      "marques": {
        "placeeALaMain": false,
        "forcee": false,
        "sansMotif": false
      },
      "prioriteRefonte": "haute",
      "revue": {
        "statut": "a_revoir",
        "motifs": [
          {
            "motif": "revue_planifiee",
            "ref": null,
            "le": "2026-09-14",
            "objet": null,
            "fin": null,
            "dansMois": null
          }
        ]
      },
      "modifiable": false
    },
    {
      "application": "APP-005",
      "titre": "Entrepôt de données",
      "criticite": "moyenne",
      "utilisateurs": 210,
      "sante": {
        "retenue": 4,
        "mode": "proposee",
        "motif": null,
        "proposee": 4,
        "options": [],
        "assistant": null
      },
      "adequation": {
        "retenue": 2,
        "mode": "proposee",
        "motif": null,
        "proposee": 2,
        "options": [],
        "assistant": null
      },
      "time": {
        "propose": "tolerate",
        "decide": "tolerate",
        "ecart": false
      },
      "marques": {
        "placeeALaMain": false,
        "forcee": false,
        "sansMotif": false
      },
      "prioriteRefonte": "moyenne",
      "revue": {
        "statut": "a_jour",
        "motifs": []
      },
      "modifiable": false
    },
    {
      "application": "APP-008",
      "titre": "Annuaire et SSO",
      "criticite": "haute",
      "utilisateurs": 3800,
      "sante": {
        "retenue": 5,
        "mode": "proposee",
        "motif": null,
        "proposee": 5,
        "options": [],
        "assistant": null
      },
      "adequation": {
        "retenue": 5,
        "mode": "proposee",
        "motif": null,
        "proposee": 5,
        "options": [],
        "assistant": null
      },
      "time": {
        "propose": "invest",
        "decide": "invest",
        "ecart": false
      },
      "marques": {
        "placeeALaMain": false,
        "forcee": false,
        "sansMotif": false
      },
      "prioriteRefonte": null,
      "revue": {
        "statut": "a_revoir",
        "motifs": [
          {
            "motif": "revue_planifiee",
            "ref": null,
            "le": "2026-11-05",
            "objet": null,
            "fin": null,
            "dansMois": null
          }
        ]
      },
      "modifiable": false
    },
    {
      "application": "APP-009",
      "titre": "Application mobile terrain",
      "criticite": "moyenne",
      "utilisateurs": 600,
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
        "proposee": 4,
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
    },
    {
      "application": "APP-003",
      "titre": "CRM ventes",
      "criticite": "moyenne",
      "utilisateurs": 320,
      "sante": {
        "retenue": 4,
        "mode": "proposee",
        "motif": null,
        "proposee": 4,
        "options": [],
        "assistant": null
      },
      "adequation": {
        "retenue": 4,
        "mode": "proposee",
        "motif": null,
        "proposee": 4,
        "options": [],
        "assistant": null
      },
      "time": {
        "propose": "invest",
        "decide": "invest",
        "ecart": false
      },
      "marques": {
        "placeeALaMain": false,
        "forcee": false,
        "sansMotif": false
      },
      "prioriteRefonte": null,
      "revue": {
        "statut": "a_jour",
        "motifs": []
      },
      "modifiable": false
    },
    {
      "application": "APP-007",
      "titre": "Gestion des contrats",
      "criticite": "moyenne",
      "utilisateurs": 140,
      "sante": {
        "retenue": 2,
        "mode": "proposee",
        "motif": null,
        "proposee": 2,
        "options": [],
        "assistant": null
      },
      "adequation": {
        "retenue": 4,
        "mode": "proposee",
        "motif": null,
        "proposee": 4,
        "options": [],
        "assistant": null
      },
      "time": {
        "propose": "migrate",
        "decide": "migrate",
        "ecart": false
      },
      "marques": {
        "placeeALaMain": false,
        "forcee": false,
        "sansMotif": false
      },
      "prioriteRefonte": null,
      "revue": {
        "statut": "a_revoir",
        "motifs": [
          {
            "motif": "fin_support",
            "ref": "TEC-008:11",
            "le": "2026-10-30",
            "objet": "Java 11",
            "fin": "2027-04-30",
            "dansMois": 4
          }
        ]
      },
      "modifiable": false
    },
    {
      "application": "APP-010",
      "titre": "GED documentaire",
      "criticite": "basse",
      "utilisateurs": 90,
      "sante": {
        "retenue": null,
        "mode": null,
        "motif": null,
        "proposee": 5,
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
        "decide": "tolerate",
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
      "application": "APP-004",
      "titre": "Plateforme d'échanges",
      "criticite": "haute",
      "utilisateurs": null,
      "sante": {
        "retenue": 3,
        "mode": "proposee",
        "motif": null,
        "proposee": 3,
        "options": [],
        "assistant": null
      },
      "adequation": {
        "retenue": 5,
        "mode": "proposee",
        "motif": null,
        "proposee": 5,
        "options": [],
        "assistant": null
      },
      "time": {
        "propose": "invest",
        "decide": "invest",
        "ecart": false
      },
      "marques": {
        "placeeALaMain": false,
        "forcee": false,
        "sansMotif": false
      },
      "prioriteRefonte": null,
      "revue": {
        "statut": "a_jour",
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

export const carte: CarteTimeApi = {
  "compteurs": {
    "applications": 10,
    "placees": 8,
    "nonPlacees": 2,
    "ecarts": 1,
    "aRevoir": 4
  },
  "points": [
    {
      "application": "APP-001",
      "titre": "ERP gestion commerciale",
      "criticite": "haute",
      "sante": 2,
      "adequation": 2,
      "utilisateurs": 850,
      "rayon": 16,
      "rang": 0,
      "tranche": "moyenne",
      "propose": "eliminate",
      "decide": "migrate",
      "ecart": true,
      "aRevoir": true,
      "marques": {
        "placeeALaMain": false,
        "forcee": false,
        "sansMotif": false
      }
    },
    {
      "application": "APP-002",
      "titre": "Portail distributeurs",
      "criticite": "haute",
      "sante": 3,
      "adequation": 3,
      "utilisateurs": 1400,
      "rayon": 20.6,
      "rang": 0,
      "tranche": "proche",
      "propose": "invest",
      "decide": "invest",
      "ecart": false,
      "aRevoir": true,
      "marques": {
        "placeeALaMain": false,
        "forcee": true,
        "sansMotif": false
      }
    },
    {
      "application": "APP-003",
      "titre": "CRM ventes",
      "criticite": "moyenne",
      "sante": 4,
      "adequation": 4,
      "utilisateurs": 320,
      "rayon": 9.8,
      "rang": 0,
      "tranche": "sans_objet",
      "propose": "invest",
      "decide": "invest",
      "ecart": false,
      "aRevoir": false,
      "marques": {
        "placeeALaMain": false,
        "forcee": false,
        "sansMotif": false
      }
    },
    {
      "application": "APP-004",
      "titre": "Plateforme d'échanges",
      "criticite": "haute",
      "sante": 3,
      "adequation": 5,
      "utilisateurs": null,
      "rayon": null,
      "rang": 0,
      "tranche": "sans_objet",
      "propose": "invest",
      "decide": "invest",
      "ecart": false,
      "aRevoir": false,
      "marques": {
        "placeeALaMain": false,
        "forcee": false,
        "sansMotif": false
      }
    },
    {
      "application": "APP-005",
      "titre": "Entrepôt de données",
      "criticite": "moyenne",
      "sante": 4,
      "adequation": 2,
      "utilisateurs": 210,
      "rayon": 8,
      "rang": 0,
      "tranche": "lointaine",
      "propose": "tolerate",
      "decide": "tolerate",
      "ecart": false,
      "aRevoir": false,
      "marques": {
        "placeeALaMain": false,
        "forcee": false,
        "sansMotif": false
      }
    },
    {
      "application": "APP-006",
      "titre": "Facturation clients",
      "criticite": "haute",
      "sante": 2,
      "adequation": 2,
      "utilisateurs": 2100,
      "rayon": 25.2,
      "rang": 1,
      "tranche": "proche",
      "propose": "eliminate",
      "decide": "eliminate",
      "ecart": false,
      "aRevoir": false,
      "marques": {
        "placeeALaMain": false,
        "forcee": true,
        "sansMotif": false
      }
    },
    {
      "application": "APP-007",
      "titre": "Gestion des contrats",
      "criticite": "moyenne",
      "sante": 2,
      "adequation": 4,
      "utilisateurs": 140,
      "rayon": 8,
      "rang": 0,
      "tranche": "proche",
      "propose": "migrate",
      "decide": "migrate",
      "ecart": false,
      "aRevoir": true,
      "marques": {
        "placeeALaMain": false,
        "forcee": false,
        "sansMotif": false
      }
    },
    {
      "application": "APP-008",
      "titre": "Annuaire et SSO",
      "criticite": "haute",
      "sante": 5,
      "adequation": 5,
      "utilisateurs": 3800,
      "rayon": 33.9,
      "rang": 0,
      "tranche": "sans_objet",
      "propose": "invest",
      "decide": "invest",
      "ecart": false,
      "aRevoir": true,
      "marques": {
        "placeeALaMain": false,
        "forcee": false,
        "sansMotif": false
      }
    }
  ],
  "priorites": [
    {
      "application": "APP-006",
      "titre": "Facturation clients",
      "utilisateurs": 2100,
      "adequation": 2,
      "priorite": "haute",
      "propose": "eliminate"
    },
    {
      "application": "APP-002",
      "titre": "Portail distributeurs",
      "utilisateurs": 1400,
      "adequation": 3,
      "priorite": "haute",
      "propose": "invest"
    },
    {
      "application": "APP-001",
      "titre": "ERP gestion commerciale",
      "utilisateurs": 850,
      "adequation": 2,
      "priorite": "haute",
      "propose": "eliminate"
    },
    {
      "application": "APP-005",
      "titre": "Entrepôt de données",
      "utilisateurs": 210,
      "adequation": 2,
      "priorite": "moyenne",
      "propose": "tolerate"
    }
  ],
  "nonPlacees": [
    {
      "application": "APP-009",
      "titre": "Application mobile terrain",
      "decide": null,
      "manques": [
        {
          "axe": "sante",
          "proposee": null,
          "assistant": null
        },
        {
          "axe": "adequation",
          "proposee": 4,
          "assistant": null
        }
      ]
    },
    {
      "application": "APP-010",
      "titre": "GED documentaire",
      "decide": "tolerate",
      "manques": [
        {
          "axe": "sante",
          "proposee": 5,
          "assistant": null
        },
        {
          "axe": "adequation",
          "proposee": null,
          "assistant": null
        }
      ]
    }
  ],
  "aRevoir": [
    {
      "application": "APP-001",
      "titre": "ERP gestion commerciale",
      "motif": {
        "motif": "revue_planifiee",
        "ref": null,
        "le": "2026-09-14",
        "objet": null,
        "fin": null,
        "dansMois": null
      }
    },
    {
      "application": "APP-002",
      "titre": "Portail distributeurs",
      "motif": {
        "motif": "livraison",
        "ref": "INI-014",
        "le": "2026-11-28",
        "objet": null,
        "fin": null,
        "dansMois": null
      }
    },
    {
      "application": "APP-007",
      "titre": "Gestion des contrats",
      "motif": {
        "motif": "fin_support",
        "ref": "TEC-008:11",
        "le": "2026-10-30",
        "objet": "Java 11",
        "fin": "2027-04-30",
        "dansMois": 4
      }
    },
    {
      "application": "APP-008",
      "titre": "Annuaire et SSO",
      "motif": {
        "motif": "revue_planifiee",
        "ref": null,
        "le": "2026-11-05",
        "objet": null,
        "fin": null,
        "dansMois": null
      }
    }
  ],
  "enDifficulte": [
    {
      "application": "APP-006",
      "titre": "Facturation clients",
      "criticite": "haute",
      "motifs": [
        "fin_support_proche",
        "eliminer",
        "refonte_haute"
      ]
    },
    {
      "application": "APP-001",
      "titre": "ERP gestion commerciale",
      "criticite": "haute",
      "motifs": [
        "migrer_critique",
        "refonte_haute"
      ]
    },
    {
      "application": "APP-002",
      "titre": "Portail distributeurs",
      "criticite": "haute",
      "motifs": [
        "fin_support_proche",
        "refonte_haute"
      ]
    },
    {
      "application": "APP-007",
      "titre": "Gestion des contrats",
      "criticite": "moyenne",
      "motifs": [
        "fin_support_proche"
      ]
    }
  ],
  "ecarts": [
    {
      "application": "APP-001",
      "titre": "ERP gestion commerciale",
      "propose": "eliminate",
      "decide": "migrate",
      "justification": "Remplacement par le futur ERP"
    }
  ],
  "legende": {
    "tailles": [
      {
        "utilisateurs": 100,
        "rayon": 8
      },
      {
        "utilisateurs": 1000,
        "rayon": 17.4
      },
      {
        "utilisateurs": 3000,
        "rayon": 30.1
      }
    ],
    "tranches": [
      {
        "code": "proche",
        "de": null,
        "a": 2027
      },
      {
        "code": "moyenne",
        "de": 2028,
        "a": 2029
      },
      {
        "code": "lointaine",
        "de": 2030,
        "a": null
      },
      {
        "code": "sans_objet",
        "de": null,
        "a": null
      }
    ]
  },
  "filtres": {
    "domaines": [
      "Finance",
      "Intégration",
      "Juridique",
      "Pilotage",
      "Sécurité",
      "Support",
      "Ventes"
    ],
    "domaine": null,
    "criticite": null
  },
  "gestes": {
    "exporterPptx": {
      "permis": true,
      "raison": null
    },
    "noter": {
      "permis": true,
      "raison": null
    }
  }
}

export const onglet: OngletNotationApi = {
  "application": {
    "id": "APP-002",
    "titre": "Portail distributeurs",
    "criticite": "haute"
  },
  "notation": {
    "application": "APP-002",
    "criteres": {
      "dette": {
        "valeur": "moyenne",
        "provenance": "saisi",
        "par": "a.durand",
        "le": "2026-03-18"
      },
      "stabilite": {
        "valeur": "bonne",
        "provenance": "saisi",
        "par": "a.durand",
        "le": "2026-03-18"
      },
      "completude": {
        "valeur": "partielle",
        "provenance": "saisi",
        "par": "a.durand",
        "le": "2026-03-18"
      },
      "satisfaction": {
        "valeur": "moyenne",
        "provenance": "saisi",
        "par": "a.durand",
        "le": "2026-03-18"
      },
      "contournements": null
    },
    "nombreUtilisateurs": {
      "valeur": 1400,
      "provenance": "saisi",
      "par": "a.durand",
      "le": "2026-03-18"
    },
    "sante": {
      "proposition": {
        "note": 4,
        "moyenne": 3.6666666666666665,
        "comptes": [
          {
            "critere": "fin_support",
            "valeur": 3
          },
          {
            "critere": "dette",
            "valeur": 3
          },
          {
            "critere": "stabilite",
            "valeur": 5
          }
        ],
        "plafonnee": false,
        "criteresAuPlusBas": []
      },
      "retenue": 3,
      "mode": "forcee",
      "implicite": false,
      "motif": "Montée de version du socle planifiée en T1 2027 (INI-001)",
      "proposeeAuGeste": 4,
      "provenance": "saisi",
      "par": "a.durand",
      "le": "2026-03-18",
      "nouvelleProposition": null
    },
    "adequation": {
      "proposition": {
        "note": 3,
        "moyenne": 3,
        "comptes": [
          {
            "critere": "completude",
            "valeur": 3
          },
          {
            "critere": "satisfaction",
            "valeur": 3
          }
        ],
        "plafonnee": false,
        "criteresAuPlusBas": []
      },
      "retenue": 3,
      "mode": "proposee",
      "implicite": false,
      "motif": null,
      "proposeeAuGeste": 3,
      "provenance": "saisi",
      "par": "a.durand",
      "le": "2026-03-18",
      "nouvelleProposition": null
    },
    "time": {
      "propose": "invest",
      "decide": "invest",
      "justification": null,
      "ecart": false
    },
    "marques": {
      "placeeALaMain": false,
      "forcee": true,
      "sansMotif": false
    },
    "prioriteRefonte": "haute",
    "finDeSupport": {
      "le": "2027-04-30",
      "atteinte": false,
      "connueLe": null,
      "ref": "TEC-001:22",
      "source": "technologie",
      "niveau": "moins_de_2_ans"
    },
    "revue": {
      "statut": "a_revoir",
      "aRevoir": true,
      "revueLe": "2026-03-18",
      "revueImplicite": false,
      "prochaineRevue": "2027-03-18",
      "motifs": [
        {
          "motif": "livraison",
          "ref": "INI-014",
          "le": "2026-11-28"
        },
        {
          "motif": "fin_support",
          "ref": "TEC-001:22",
          "le": "2026-10-30"
        }
      ]
    },
    "seuils": {
      "prioriteRefonte": {
        "adequationMax": 3
      },
      "delaiRevueMois": 12,
      "horizonFinSupportMois": 6,
      "synchronisationAuto": true
    }
  },
  "apercu": {
    "sante": {
      "proposition": {
        "note": 4,
        "moyenne": 3.6666666666666665,
        "comptes": [
          {
            "critere": "fin_support",
            "valeur": 3
          },
          {
            "critere": "dette",
            "valeur": 3
          },
          {
            "critere": "stabilite",
            "valeur": 5
          }
        ],
        "plafonnee": false,
        "criteresAuPlusBas": []
      },
      "options": [
        {
          "valeur": "proposee",
          "note": 4,
          "mode": "proposee"
        },
        {
          "valeur": "1",
          "note": 1,
          "mode": "forcee"
        },
        {
          "valeur": "2",
          "note": 2,
          "mode": "forcee"
        },
        {
          "valeur": "3",
          "note": 3,
          "mode": "forcee"
        },
        {
          "valeur": "5",
          "note": 5,
          "mode": "forcee"
        }
      ],
      "choix": {
        "mode": "forcee",
        "note": 3
      },
      "motifDemande": true
    },
    "adequation": {
      "proposition": {
        "note": 3,
        "moyenne": 3,
        "comptes": [
          {
            "critere": "completude",
            "valeur": 3
          },
          {
            "critere": "satisfaction",
            "valeur": 3
          }
        ],
        "plafonnee": false,
        "criteresAuPlusBas": []
      },
      "options": [
        {
          "valeur": "proposee",
          "note": 3,
          "mode": "proposee"
        },
        {
          "valeur": "1",
          "note": 1,
          "mode": "forcee"
        },
        {
          "valeur": "2",
          "note": 2,
          "mode": "forcee"
        },
        {
          "valeur": "4",
          "note": 4,
          "mode": "forcee"
        },
        {
          "valeur": "5",
          "note": 5,
          "mode": "forcee"
        }
      ],
      "choix": {
        "mode": "proposee",
        "note": 3
      },
      "motifDemande": false
    },
    "finDeSupport": {
      "niveau": "moins_de_2_ans",
      "le": "2027-04-30",
      "ref": "TEC-001:22",
      "objet": "Node.js 22"
    },
    "time": {
      "propose": "invest",
      "decide": "invest",
      "ecart": false
    },
    "prioriteRefonte": "haute"
  },
  "choix": {
    "sante": "3",
    "adequation": "proposee"
  },
  "technologies": [
    {
      "technologie": "TEC-001",
      "titre": "Node.js",
      "versions": [
        {
          "cycle": "22",
          "fin": "2027-04-30",
          "atteinte": false,
          "niveau": "moins_de_2_ans"
        }
      ],
      "niveau": "moins_de_2_ans"
    },
    {
      "technologie": "TEC-002",
      "titre": "PostgreSQL",
      "versions": [
        {
          "cycle": "15",
          "fin": "2027-11-11",
          "atteinte": false,
          "niveau": "moins_de_2_ans"
        }
      ],
      "niveau": "moins_de_2_ans"
    },
    {
      "technologie": "TEC-005",
      "titre": "Vue",
      "versions": [
        {
          "cycle": "3",
          "fin": null,
          "atteinte": false,
          "niveau": null
        }
      ],
      "niveau": null
    }
  ],
  "ajoutables": [
    {
      "technologie": "TEC-006",
      "titre": "GED documentaire",
      "versions": [
        "7"
      ]
    },
    {
      "technologie": "TEC-008",
      "titre": "Java",
      "versions": [
        "8",
        "11",
        "21"
      ]
    },
    {
      "technologie": "TEC-004",
      "titre": "Oracle Database",
      "versions": [
        "23"
      ]
    },
    {
      "technologie": "TEC-003",
      "titre": "Progiciel ERP",
      "versions": [
        "6"
      ]
    }
  ],
  "signaux": [
    {
      "motif": "livraison",
      "ref": "INI-014",
      "le": "2026-11-28",
      "objet": null,
      "fin": null,
      "dansMois": null
    },
    {
      "motif": "fin_support",
      "ref": "TEC-001:22",
      "le": "2026-10-30",
      "objet": "Node.js 22",
      "fin": "2027-04-30",
      "dansMois": 4
    }
  ],
  "propositions": null,
  "gestes": {
    "noter": {
      "permis": true,
      "raison": null
    },
    "revue": {
      "permis": true,
      "raison": null
    },
    "technologies": {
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
    }
  },
  "noms": {}
}

export const ongletLecteur: OngletNotationApi = {
  "application": {
    "id": "APP-002",
    "titre": "Portail distributeurs",
    "criticite": "haute"
  },
  "notation": {
    "application": "APP-002",
    "criteres": {
      "dette": {
        "valeur": "moyenne",
        "provenance": "saisi",
        "par": "a.durand",
        "le": "2026-03-18"
      },
      "stabilite": {
        "valeur": "bonne",
        "provenance": "saisi",
        "par": "a.durand",
        "le": "2026-03-18"
      },
      "completude": {
        "valeur": "partielle",
        "provenance": "saisi",
        "par": "a.durand",
        "le": "2026-03-18"
      },
      "satisfaction": {
        "valeur": "moyenne",
        "provenance": "saisi",
        "par": "a.durand",
        "le": "2026-03-18"
      },
      "contournements": null
    },
    "nombreUtilisateurs": {
      "valeur": 1400,
      "provenance": "saisi",
      "par": "a.durand",
      "le": "2026-03-18"
    },
    "sante": {
      "proposition": {
        "note": 4,
        "moyenne": 3.6666666666666665,
        "comptes": [
          {
            "critere": "fin_support",
            "valeur": 3
          },
          {
            "critere": "dette",
            "valeur": 3
          },
          {
            "critere": "stabilite",
            "valeur": 5
          }
        ],
        "plafonnee": false,
        "criteresAuPlusBas": []
      },
      "retenue": 3,
      "mode": "forcee",
      "implicite": false,
      "motif": "Montée de version du socle planifiée en T1 2027 (INI-001)",
      "proposeeAuGeste": 4,
      "provenance": "saisi",
      "par": "a.durand",
      "le": "2026-03-18",
      "nouvelleProposition": null
    },
    "adequation": {
      "proposition": {
        "note": 3,
        "moyenne": 3,
        "comptes": [
          {
            "critere": "completude",
            "valeur": 3
          },
          {
            "critere": "satisfaction",
            "valeur": 3
          }
        ],
        "plafonnee": false,
        "criteresAuPlusBas": []
      },
      "retenue": 3,
      "mode": "proposee",
      "implicite": false,
      "motif": null,
      "proposeeAuGeste": 3,
      "provenance": "saisi",
      "par": "a.durand",
      "le": "2026-03-18",
      "nouvelleProposition": null
    },
    "time": {
      "propose": "invest",
      "decide": "invest",
      "justification": null,
      "ecart": false
    },
    "marques": {
      "placeeALaMain": false,
      "forcee": true,
      "sansMotif": false
    },
    "prioriteRefonte": "haute",
    "finDeSupport": {
      "le": "2027-04-30",
      "atteinte": false,
      "connueLe": null,
      "ref": "TEC-001:22",
      "source": "technologie",
      "niveau": "moins_de_2_ans"
    },
    "revue": {
      "statut": "a_revoir",
      "aRevoir": true,
      "revueLe": "2026-03-18",
      "revueImplicite": false,
      "prochaineRevue": "2027-03-18",
      "motifs": [
        {
          "motif": "livraison",
          "ref": "INI-014",
          "le": "2026-11-28"
        },
        {
          "motif": "fin_support",
          "ref": "TEC-001:22",
          "le": "2026-10-30"
        }
      ]
    },
    "seuils": {
      "prioriteRefonte": {
        "adequationMax": 3
      },
      "delaiRevueMois": 12,
      "horizonFinSupportMois": 6,
      "synchronisationAuto": true
    }
  },
  "apercu": {
    "sante": {
      "proposition": {
        "note": 4,
        "moyenne": 3.6666666666666665,
        "comptes": [
          {
            "critere": "fin_support",
            "valeur": 3
          },
          {
            "critere": "dette",
            "valeur": 3
          },
          {
            "critere": "stabilite",
            "valeur": 5
          }
        ],
        "plafonnee": false,
        "criteresAuPlusBas": []
      },
      "options": [
        {
          "valeur": "proposee",
          "note": 4,
          "mode": "proposee"
        },
        {
          "valeur": "1",
          "note": 1,
          "mode": "forcee"
        },
        {
          "valeur": "2",
          "note": 2,
          "mode": "forcee"
        },
        {
          "valeur": "3",
          "note": 3,
          "mode": "forcee"
        },
        {
          "valeur": "5",
          "note": 5,
          "mode": "forcee"
        }
      ],
      "choix": {
        "mode": "forcee",
        "note": 3
      },
      "motifDemande": true
    },
    "adequation": {
      "proposition": {
        "note": 3,
        "moyenne": 3,
        "comptes": [
          {
            "critere": "completude",
            "valeur": 3
          },
          {
            "critere": "satisfaction",
            "valeur": 3
          }
        ],
        "plafonnee": false,
        "criteresAuPlusBas": []
      },
      "options": [
        {
          "valeur": "proposee",
          "note": 3,
          "mode": "proposee"
        },
        {
          "valeur": "1",
          "note": 1,
          "mode": "forcee"
        },
        {
          "valeur": "2",
          "note": 2,
          "mode": "forcee"
        },
        {
          "valeur": "4",
          "note": 4,
          "mode": "forcee"
        },
        {
          "valeur": "5",
          "note": 5,
          "mode": "forcee"
        }
      ],
      "choix": {
        "mode": "proposee",
        "note": 3
      },
      "motifDemande": false
    },
    "finDeSupport": {
      "niveau": "moins_de_2_ans",
      "le": "2027-04-30",
      "ref": "TEC-001:22",
      "objet": "Node.js 22"
    },
    "time": {
      "propose": "invest",
      "decide": "invest",
      "ecart": false
    },
    "prioriteRefonte": "haute"
  },
  "choix": {
    "sante": "3",
    "adequation": "proposee"
  },
  "technologies": [
    {
      "technologie": "TEC-001",
      "titre": "Node.js",
      "versions": [
        {
          "cycle": "22",
          "fin": "2027-04-30",
          "atteinte": false,
          "niveau": "moins_de_2_ans"
        }
      ],
      "niveau": "moins_de_2_ans"
    },
    {
      "technologie": "TEC-002",
      "titre": "PostgreSQL",
      "versions": [
        {
          "cycle": "15",
          "fin": "2027-11-11",
          "atteinte": false,
          "niveau": "moins_de_2_ans"
        }
      ],
      "niveau": "moins_de_2_ans"
    },
    {
      "technologie": "TEC-005",
      "titre": "Vue",
      "versions": [
        {
          "cycle": "3",
          "fin": null,
          "atteinte": false,
          "niveau": null
        }
      ],
      "niveau": null
    }
  ],
  "ajoutables": [
    {
      "technologie": "TEC-006",
      "titre": "GED documentaire",
      "versions": [
        "7"
      ]
    },
    {
      "technologie": "TEC-008",
      "titre": "Java",
      "versions": [
        "8",
        "11",
        "21"
      ]
    },
    {
      "technologie": "TEC-004",
      "titre": "Oracle Database",
      "versions": [
        "23"
      ]
    },
    {
      "technologie": "TEC-003",
      "titre": "Progiciel ERP",
      "versions": [
        "6"
      ]
    }
  ],
  "signaux": [
    {
      "motif": "livraison",
      "ref": "INI-014",
      "le": "2026-11-28",
      "objet": null,
      "fin": null,
      "dansMois": null
    },
    {
      "motif": "fin_support",
      "ref": "TEC-001:22",
      "le": "2026-10-30",
      "objet": "Node.js 22",
      "fin": "2027-04-30",
      "dansMois": 4
    }
  ],
  "propositions": null,
  "gestes": {
    "noter": {
      "permis": false,
      "raison": "role"
    },
    "revue": {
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
  },
  "noms": {}
}

export const apercuDetteForte: ApercuNotation = {
  "sante": {
    "proposition": {
      "note": 2,
      "moyenne": 3,
      "comptes": [
        {
          "critere": "fin_support",
          "valeur": 3
        },
        {
          "critere": "dette",
          "valeur": 1
        },
        {
          "critere": "stabilite",
          "valeur": 5
        }
      ],
      "plafonnee": true,
      "criteresAuPlusBas": [
        "dette"
      ]
    },
    "options": [
      {
        "valeur": "proposee",
        "note": 2,
        "mode": "proposee"
      },
      {
        "valeur": "1",
        "note": 1,
        "mode": "forcee"
      },
      {
        "valeur": "3",
        "note": 3,
        "mode": "forcee"
      },
      {
        "valeur": "4",
        "note": 4,
        "mode": "forcee"
      },
      {
        "valeur": "5",
        "note": 5,
        "mode": "forcee"
      }
    ],
    "choix": {
      "mode": "proposee",
      "note": 2
    },
    "motifDemande": false
  },
  "adequation": {
    "proposition": {
      "note": 3,
      "moyenne": 3,
      "comptes": [
        {
          "critere": "completude",
          "valeur": 3
        },
        {
          "critere": "satisfaction",
          "valeur": 3
        }
      ],
      "plafonnee": false,
      "criteresAuPlusBas": []
    },
    "options": [
      {
        "valeur": "proposee",
        "note": 3,
        "mode": "proposee"
      },
      {
        "valeur": "1",
        "note": 1,
        "mode": "forcee"
      },
      {
        "valeur": "2",
        "note": 2,
        "mode": "forcee"
      },
      {
        "valeur": "4",
        "note": 4,
        "mode": "forcee"
      },
      {
        "valeur": "5",
        "note": 5,
        "mode": "forcee"
      }
    ],
    "choix": {
      "mode": "proposee",
      "note": 3
    },
    "motifDemande": false
  },
  "finDeSupport": {
    "niveau": "moins_de_2_ans",
    "le": "2027-04-30",
    "ref": "TEC-001:22",
    "objet": "Node.js 22"
  },
  "time": {
    "propose": "migrate",
    "decide": "invest",
    "ecart": true
  },
  "prioriteRefonte": "haute"
}

export const apercuForce: ApercuNotation = {
  "sante": {
    "proposition": {
      "note": 4,
      "moyenne": 3.6666666666666665,
      "comptes": [
        {
          "critere": "fin_support",
          "valeur": 3
        },
        {
          "critere": "dette",
          "valeur": 3
        },
        {
          "critere": "stabilite",
          "valeur": 5
        }
      ],
      "plafonnee": false,
      "criteresAuPlusBas": []
    },
    "options": [
      {
        "valeur": "proposee",
        "note": 4,
        "mode": "proposee"
      },
      {
        "valeur": "1",
        "note": 1,
        "mode": "forcee"
      },
      {
        "valeur": "2",
        "note": 2,
        "mode": "forcee"
      },
      {
        "valeur": "3",
        "note": 3,
        "mode": "forcee"
      },
      {
        "valeur": "5",
        "note": 5,
        "mode": "forcee"
      }
    ],
    "choix": {
      "mode": "forcee",
      "note": 2
    },
    "motifDemande": true
  },
  "adequation": {
    "proposition": {
      "note": 3,
      "moyenne": 3,
      "comptes": [
        {
          "critere": "completude",
          "valeur": 3
        },
        {
          "critere": "satisfaction",
          "valeur": 3
        }
      ],
      "plafonnee": false,
      "criteresAuPlusBas": []
    },
    "options": [
      {
        "valeur": "proposee",
        "note": 3,
        "mode": "proposee"
      },
      {
        "valeur": "1",
        "note": 1,
        "mode": "forcee"
      },
      {
        "valeur": "2",
        "note": 2,
        "mode": "forcee"
      },
      {
        "valeur": "4",
        "note": 4,
        "mode": "forcee"
      },
      {
        "valeur": "5",
        "note": 5,
        "mode": "forcee"
      }
    ],
    "choix": {
      "mode": "proposee",
      "note": 3
    },
    "motifDemande": false
  },
  "finDeSupport": {
    "niveau": "moins_de_2_ans",
    "le": "2027-04-30",
    "ref": "TEC-001:22",
    "objet": "Node.js 22"
  },
  "time": {
    "propose": "migrate",
    "decide": "invest",
    "ecart": true
  },
  "prioriteRefonte": "haute"
}

export const synthese: SyntheseNotationApi = {
  "notation": {
    "application": "APP-002",
    "criteres": {
      "dette": {
        "valeur": "moyenne",
        "provenance": "saisi",
        "par": "a.durand",
        "le": "2026-03-18"
      },
      "stabilite": {
        "valeur": "bonne",
        "provenance": "saisi",
        "par": "a.durand",
        "le": "2026-03-18"
      },
      "completude": {
        "valeur": "partielle",
        "provenance": "saisi",
        "par": "a.durand",
        "le": "2026-03-18"
      },
      "satisfaction": {
        "valeur": "moyenne",
        "provenance": "saisi",
        "par": "a.durand",
        "le": "2026-03-18"
      },
      "contournements": null
    },
    "nombreUtilisateurs": {
      "valeur": 1400,
      "provenance": "saisi",
      "par": "a.durand",
      "le": "2026-03-18"
    },
    "sante": {
      "proposition": {
        "note": 4,
        "moyenne": 3.6666666666666665,
        "comptes": [
          {
            "critere": "fin_support",
            "valeur": 3
          },
          {
            "critere": "dette",
            "valeur": 3
          },
          {
            "critere": "stabilite",
            "valeur": 5
          }
        ],
        "plafonnee": false,
        "criteresAuPlusBas": []
      },
      "retenue": 3,
      "mode": "forcee",
      "implicite": false,
      "motif": "Montée de version du socle planifiée en T1 2027 (INI-001)",
      "proposeeAuGeste": 4,
      "provenance": "saisi",
      "par": "a.durand",
      "le": "2026-03-18",
      "nouvelleProposition": null
    },
    "adequation": {
      "proposition": {
        "note": 3,
        "moyenne": 3,
        "comptes": [
          {
            "critere": "completude",
            "valeur": 3
          },
          {
            "critere": "satisfaction",
            "valeur": 3
          }
        ],
        "plafonnee": false,
        "criteresAuPlusBas": []
      },
      "retenue": 3,
      "mode": "proposee",
      "implicite": false,
      "motif": null,
      "proposeeAuGeste": 3,
      "provenance": "saisi",
      "par": "a.durand",
      "le": "2026-03-18",
      "nouvelleProposition": null
    },
    "time": {
      "propose": "invest",
      "decide": "invest",
      "justification": null,
      "ecart": false
    },
    "marques": {
      "placeeALaMain": false,
      "forcee": true,
      "sansMotif": false
    },
    "prioriteRefonte": "haute",
    "finDeSupport": {
      "le": "2027-04-30",
      "atteinte": false,
      "connueLe": null,
      "ref": "TEC-001:22",
      "source": "technologie",
      "niveau": "moins_de_2_ans"
    },
    "revue": {
      "statut": "a_revoir",
      "aRevoir": true,
      "revueLe": "2026-03-18",
      "revueImplicite": false,
      "prochaineRevue": "2027-03-18",
      "motifs": [
        {
          "motif": "livraison",
          "ref": "INI-014",
          "le": "2026-11-28"
        },
        {
          "motif": "fin_support",
          "ref": "TEC-001:22",
          "le": "2026-10-30"
        }
      ]
    },
    "seuils": {
      "prioriteRefonte": {
        "adequationMax": 3
      },
      "delaiRevueMois": 12,
      "horizonFinSupportMois": 6,
      "synchronisationAuto": true
    }
  },
  "decisionTime": {
    "id": "DEC-016",
    "le": "2026-03-18"
  },
  "signaux": [
    {
      "motif": "livraison",
      "ref": "INI-014",
      "le": "2026-11-28",
      "objet": null,
      "fin": null,
      "dansMois": null
    },
    {
      "motif": "fin_support",
      "ref": "TEC-001:22",
      "le": "2026-10-30",
      "objet": "Node.js 22",
      "fin": "2027-04-30",
      "dansMois": 4
    }
  ],
  "assistant": [],
  "noter": {
    "permis": true,
    "raison": null
  },
  "noms": {}
}

export const syntheseSansNote: SyntheseNotationApi = {
  "notation": {
    "application": "APP-010",
    "criteres": {
      "dette": null,
      "stabilite": null,
      "completude": null,
      "satisfaction": null,
      "contournements": null
    },
    "nombreUtilisateurs": {
      "valeur": 90,
      "provenance": "saisi",
      "par": "a.durand",
      "le": "2026-03-18"
    },
    "sante": {
      "proposition": {
        "note": 5,
        "moyenne": 5,
        "comptes": [
          {
            "critere": "fin_support",
            "valeur": 5
          }
        ],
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
      "decide": "tolerate",
      "justification": null,
      "ecart": false
    },
    "marques": {
      "placeeALaMain": false,
      "forcee": false,
      "sansMotif": false
    },
    "prioriteRefonte": null,
    "finDeSupport": {
      "le": "2029-06-30",
      "atteinte": false,
      "connueLe": null,
      "ref": "TEC-006:7",
      "source": "technologie",
      "niveau": "supportee"
    },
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
        "adequationMax": 3
      },
      "delaiRevueMois": 12,
      "horizonFinSupportMois": 6,
      "synchronisationAuto": true
    }
  },
  "decisionTime": null,
  "signaux": [],
  "assistant": [],
  "noter": {
    "permis": true,
    "raison": null
  },
  "noms": {}
}

export const adequationTechnique: AdequationTechniqueApi = {
  "application": {
    "id": "APP-002",
    "titre": "Portail distributeurs",
    "criticite": "haute"
  },
  "criteres": {
    "dette": {
      "valeur": "moyenne",
      "provenance": "saisi",
      "par": "a.durand",
      "le": "2026-03-18"
    },
    "stabilite": {
      "valeur": "bonne",
      "provenance": "saisi",
      "par": "a.durand",
      "le": "2026-03-18"
    },
    "completude": {
      "valeur": "partielle",
      "provenance": "saisi",
      "par": "a.durand",
      "le": "2026-03-18"
    },
    "satisfaction": {
      "valeur": "moyenne",
      "provenance": "saisi",
      "par": "a.durand",
      "le": "2026-03-18"
    },
    "contournements": null
  },
  "apercu": {
    "proposition": {
      "note": 4,
      "moyenne": 3.6666666666666665,
      "comptes": [
        {
          "critere": "fin_support",
          "valeur": 3
        },
        {
          "critere": "dette",
          "valeur": 3
        },
        {
          "critere": "stabilite",
          "valeur": 5
        }
      ],
      "plafonnee": false,
      "criteresAuPlusBas": []
    },
    "options": [
      {
        "valeur": "proposee",
        "note": 4,
        "mode": "proposee"
      },
      {
        "valeur": "1",
        "note": 1,
        "mode": "forcee"
      },
      {
        "valeur": "2",
        "note": 2,
        "mode": "forcee"
      },
      {
        "valeur": "3",
        "note": 3,
        "mode": "forcee"
      },
      {
        "valeur": "5",
        "note": 5,
        "mode": "forcee"
      }
    ],
    "choix": {
      "mode": "forcee",
      "note": 3
    },
    "motifDemande": true
  },
  "choix": "3",
  "finDeSupport": {
    "niveau": "moins_de_2_ans",
    "le": "2027-04-30",
    "ref": "TEC-001:22",
    "objet": "Node.js 22"
  },
  "technologies": [
    {
      "technologie": "TEC-001",
      "titre": "Node.js",
      "versions": [
        {
          "cycle": "22",
          "fin": "2027-04-30",
          "atteinte": false,
          "niveau": "moins_de_2_ans"
        }
      ],
      "niveau": "moins_de_2_ans"
    },
    {
      "technologie": "TEC-002",
      "titre": "PostgreSQL",
      "versions": [
        {
          "cycle": "15",
          "fin": "2027-11-11",
          "atteinte": false,
          "niveau": "moins_de_2_ans"
        }
      ],
      "niveau": "moins_de_2_ans"
    },
    {
      "technologie": "TEC-005",
      "titre": "Vue",
      "versions": [
        {
          "cycle": "3",
          "fin": null,
          "atteinte": false,
          "niveau": null
        }
      ],
      "niveau": null
    }
  ],
  "conformite": {
    "note": null,
    "etat": null,
    "calculee": null,
    "globale": null,
    "familles": [],
    "bareme": {
      "conforme": 5,
      "moyennement_conforme": 3,
      "non_conforme": 1
    },
    "niveauxDesNotes": [
      "non_conforme",
      "non_conforme",
      "moyennement_conforme",
      "conforme",
      "conforme"
    ],
    "comptes": {
      "conforme": 0,
      "moyennement": 0,
      "nonConforme": 0,
      "nonApplicable": 0,
      "nonNotees": 0
    }
  },
  "graphe": {
    "graphe": {
      "elements": [],
      "echanges": [],
      "contradictions": [],
      "valideLe": null,
      "validePar": null
    },
    "valide": false,
    "contradictionsOuvertes": [],
    "echangesEnQuestion": [],
    "schemas": {
      "c1": null,
      "c2": null
    },
    "propres": {
      "c1": null,
      "c2": null
    },
    "traits": {
      "c1": null,
      "c2": null
    }
  },
  "propositionsVerdicts": null,
  "avis": null,
  "avisPropose": null,
  "revue": {
    "statut": "a_revoir",
    "aRevoir": true,
    "revueLe": "2026-03-18",
    "prochaineRevue": "2027-03-18",
    "motifs": [
      {
        "motif": "livraison",
        "ref": "INI-014",
        "le": "2026-11-28",
        "objet": null,
        "fin": null,
        "dansMois": null
      },
      {
        "motif": "fin_support",
        "ref": "TEC-001:22",
        "le": "2026-10-30",
        "objet": "Node.js 22",
        "fin": "2027-04-30",
        "dansMois": 4
      }
    ],
    "sansChangement": null
  },
  "gestes": {
    "noter": {
      "permis": true,
      "raison": null
    },
    "marquerRevue": {
      "permis": true,
      "raison": null
    },
    "graphe": {
      "permis": true,
      "raison": null
    },
    "validerGraphe": {
      "permis": true,
      "raison": null
    },
    "schema": {
      "permis": true,
      "raison": null
    },
    "exporter": {
      "permis": true,
      "raison": null
    },
    "ouvrirNc": {
      "permis": false,
      "raison": "aucune_nc"
    },
    "propositions": {
      "permis": true,
      "raison": null
    },
    "ncAOuvrir": 0
  },
  "noms": {}
}

export const adequationTechniqueLecteur: AdequationTechniqueApi = {
  "application": {
    "id": "APP-002",
    "titre": "Portail distributeurs",
    "criticite": "haute"
  },
  "criteres": {
    "dette": {
      "valeur": "moyenne",
      "provenance": "saisi",
      "par": "a.durand",
      "le": "2026-03-18"
    },
    "stabilite": {
      "valeur": "bonne",
      "provenance": "saisi",
      "par": "a.durand",
      "le": "2026-03-18"
    },
    "completude": {
      "valeur": "partielle",
      "provenance": "saisi",
      "par": "a.durand",
      "le": "2026-03-18"
    },
    "satisfaction": {
      "valeur": "moyenne",
      "provenance": "saisi",
      "par": "a.durand",
      "le": "2026-03-18"
    },
    "contournements": null
  },
  "apercu": {
    "proposition": {
      "note": 4,
      "moyenne": 3.6666666666666665,
      "comptes": [
        {
          "critere": "fin_support",
          "valeur": 3
        },
        {
          "critere": "dette",
          "valeur": 3
        },
        {
          "critere": "stabilite",
          "valeur": 5
        }
      ],
      "plafonnee": false,
      "criteresAuPlusBas": []
    },
    "options": [
      {
        "valeur": "proposee",
        "note": 4,
        "mode": "proposee"
      },
      {
        "valeur": "1",
        "note": 1,
        "mode": "forcee"
      },
      {
        "valeur": "2",
        "note": 2,
        "mode": "forcee"
      },
      {
        "valeur": "3",
        "note": 3,
        "mode": "forcee"
      },
      {
        "valeur": "5",
        "note": 5,
        "mode": "forcee"
      }
    ],
    "choix": {
      "mode": "forcee",
      "note": 3
    },
    "motifDemande": true
  },
  "choix": "3",
  "finDeSupport": {
    "niveau": "moins_de_2_ans",
    "le": "2027-04-30",
    "ref": "TEC-001:22",
    "objet": "Node.js 22"
  },
  "technologies": [
    {
      "technologie": "TEC-001",
      "titre": "Node.js",
      "versions": [
        {
          "cycle": "22",
          "fin": "2027-04-30",
          "atteinte": false,
          "niveau": "moins_de_2_ans"
        }
      ],
      "niveau": "moins_de_2_ans"
    },
    {
      "technologie": "TEC-002",
      "titre": "PostgreSQL",
      "versions": [
        {
          "cycle": "15",
          "fin": "2027-11-11",
          "atteinte": false,
          "niveau": "moins_de_2_ans"
        }
      ],
      "niveau": "moins_de_2_ans"
    },
    {
      "technologie": "TEC-005",
      "titre": "Vue",
      "versions": [
        {
          "cycle": "3",
          "fin": null,
          "atteinte": false,
          "niveau": null
        }
      ],
      "niveau": null
    }
  ],
  "conformite": {
    "note": null,
    "etat": null,
    "calculee": null,
    "globale": null,
    "familles": [],
    "bareme": {
      "conforme": 5,
      "moyennement_conforme": 3,
      "non_conforme": 1
    },
    "niveauxDesNotes": [
      "non_conforme",
      "non_conforme",
      "moyennement_conforme",
      "conforme",
      "conforme"
    ],
    "comptes": {
      "conforme": 0,
      "moyennement": 0,
      "nonConforme": 0,
      "nonApplicable": 0,
      "nonNotees": 0
    }
  },
  "graphe": {
    "graphe": {
      "elements": [],
      "echanges": [],
      "contradictions": [],
      "valideLe": null,
      "validePar": null
    },
    "valide": false,
    "contradictionsOuvertes": [],
    "echangesEnQuestion": [],
    "schemas": {
      "c1": null,
      "c2": null
    },
    "propres": {
      "c1": null,
      "c2": null
    },
    "traits": {
      "c1": null,
      "c2": null
    }
  },
  "propositionsVerdicts": null,
  "avis": null,
  "avisPropose": null,
  "revue": {
    "statut": "a_revoir",
    "aRevoir": true,
    "revueLe": "2026-03-18",
    "prochaineRevue": "2027-03-18",
    "motifs": [
      {
        "motif": "livraison",
        "ref": "INI-014",
        "le": "2026-11-28",
        "objet": null,
        "fin": null,
        "dansMois": null
      },
      {
        "motif": "fin_support",
        "ref": "TEC-001:22",
        "le": "2026-10-30",
        "objet": "Node.js 22",
        "fin": "2027-04-30",
        "dansMois": 4
      }
    ],
    "sansChangement": null
  },
  "gestes": {
    "noter": {
      "permis": false,
      "raison": "role"
    },
    "marquerRevue": {
      "permis": false,
      "raison": "role"
    },
    "graphe": {
      "permis": false,
      "raison": "role"
    },
    "validerGraphe": {
      "permis": false,
      "raison": "role"
    },
    "schema": {
      "permis": false,
      "raison": "role"
    },
    "exporter": {
      "permis": true,
      "raison": null
    },
    "ouvrirNc": {
      "permis": false,
      "raison": "aucune_nc"
    },
    "propositions": {
      "permis": false,
      "raison": "role"
    },
    "ncAOuvrir": 0
  },
  "noms": {}
}

export const adequationFonctionnelle: AdequationFonctionnelleApi = {
  "application": {
    "id": "APP-002",
    "titre": "Portail distributeurs",
    "criticite": "haute"
  },
  "utilisateurs": 1400,
  "criteres": {
    "dette": {
      "valeur": "moyenne",
      "provenance": "saisi",
      "par": "a.durand",
      "le": "2026-03-18"
    },
    "stabilite": {
      "valeur": "bonne",
      "provenance": "saisi",
      "par": "a.durand",
      "le": "2026-03-18"
    },
    "completude": {
      "valeur": "partielle",
      "provenance": "saisi",
      "par": "a.durand",
      "le": "2026-03-18"
    },
    "satisfaction": {
      "valeur": "moyenne",
      "provenance": "saisi",
      "par": "a.durand",
      "le": "2026-03-18"
    },
    "contournements": null
  },
  "apercu": {
    "proposition": {
      "note": 3,
      "moyenne": 3,
      "comptes": [
        {
          "critere": "completude",
          "valeur": 3
        },
        {
          "critere": "satisfaction",
          "valeur": 3
        }
      ],
      "plafonnee": false,
      "criteresAuPlusBas": []
    },
    "options": [
      {
        "valeur": "proposee",
        "note": 3,
        "mode": "proposee"
      },
      {
        "valeur": "1",
        "note": 1,
        "mode": "forcee"
      },
      {
        "valeur": "2",
        "note": 2,
        "mode": "forcee"
      },
      {
        "valeur": "4",
        "note": 4,
        "mode": "forcee"
      },
      {
        "valeur": "5",
        "note": 5,
        "mode": "forcee"
      }
    ],
    "choix": {
      "mode": "proposee",
      "note": 3
    },
    "motifDemande": false
  },
  "choix": "proposee",
  "avis": null,
  "avisPropose": null,
  "revue": {
    "statut": "a_revoir",
    "aRevoir": true,
    "revueLe": "2026-03-18",
    "prochaineRevue": "2027-03-18",
    "motifs": [
      {
        "motif": "livraison",
        "ref": "INI-014",
        "le": "2026-11-28",
        "objet": null,
        "fin": null,
        "dansMois": null
      }
    ],
    "sansChangement": null
  },
  "gestes": {
    "noter": {
      "permis": true,
      "raison": null
    },
    "marquerRevue": {
      "permis": true,
      "raison": null
    }
  },
  "noms": {}
}

export const apercuAdequationTechnique: AdequationTechniqueApi = {
  "application": {
    "id": "APP-002",
    "titre": "Portail distributeurs",
    "criticite": "haute"
  },
  "criteres": {
    "dette": {
      "valeur": "forte",
      "provenance": "saisi",
      "par": "a.durand",
      "le": "2026-12-06"
    },
    "stabilite": {
      "valeur": "bonne",
      "provenance": "saisi",
      "par": "a.durand",
      "le": "2026-03-18"
    },
    "completude": {
      "valeur": "partielle",
      "provenance": "saisi",
      "par": "a.durand",
      "le": "2026-03-18"
    },
    "satisfaction": {
      "valeur": "moyenne",
      "provenance": "saisi",
      "par": "a.durand",
      "le": "2026-03-18"
    },
    "contournements": null
  },
  "apercu": {
    "proposition": {
      "note": 2,
      "moyenne": 3,
      "comptes": [
        {
          "critere": "fin_support",
          "valeur": 3
        },
        {
          "critere": "dette",
          "valeur": 1
        },
        {
          "critere": "stabilite",
          "valeur": 5
        }
      ],
      "plafonnee": true,
      "criteresAuPlusBas": [
        "dette"
      ]
    },
    "options": [
      {
        "valeur": "proposee",
        "note": 2,
        "mode": "proposee"
      },
      {
        "valeur": "1",
        "note": 1,
        "mode": "forcee"
      },
      {
        "valeur": "3",
        "note": 3,
        "mode": "forcee"
      },
      {
        "valeur": "4",
        "note": 4,
        "mode": "forcee"
      },
      {
        "valeur": "5",
        "note": 5,
        "mode": "forcee"
      }
    ],
    "choix": {
      "mode": "forcee",
      "note": 3
    },
    "motifDemande": true
  },
  "choix": "3",
  "finDeSupport": {
    "niveau": "moins_de_2_ans",
    "le": "2027-04-30",
    "ref": "TEC-001:22",
    "objet": "Node.js 22"
  },
  "technologies": [
    {
      "technologie": "TEC-001",
      "titre": "Node.js",
      "versions": [
        {
          "cycle": "22",
          "fin": "2027-04-30",
          "atteinte": false,
          "niveau": "moins_de_2_ans"
        }
      ],
      "niveau": "moins_de_2_ans"
    },
    {
      "technologie": "TEC-002",
      "titre": "PostgreSQL",
      "versions": [
        {
          "cycle": "15",
          "fin": "2027-11-11",
          "atteinte": false,
          "niveau": "moins_de_2_ans"
        }
      ],
      "niveau": "moins_de_2_ans"
    },
    {
      "technologie": "TEC-005",
      "titre": "Vue",
      "versions": [
        {
          "cycle": "3",
          "fin": null,
          "atteinte": false,
          "niveau": null
        }
      ],
      "niveau": null
    }
  ],
  "conformite": {
    "note": 2,
    "etat": "saisie",
    "calculee": null,
    "globale": {
      "note": 2,
      "motif": null,
      "par": "a.durand",
      "le": "2026-12-06"
    },
    "familles": [],
    "bareme": {
      "conforme": 5,
      "moyennement_conforme": 3,
      "non_conforme": 1
    },
    "niveauxDesNotes": [
      "non_conforme",
      "non_conforme",
      "moyennement_conforme",
      "conforme",
      "conforme"
    ],
    "comptes": {
      "conforme": 0,
      "moyennement": 0,
      "nonConforme": 0,
      "nonApplicable": 0,
      "nonNotees": 0
    }
  },
  "graphe": {
    "graphe": {
      "elements": [],
      "echanges": [],
      "contradictions": [],
      "valideLe": null,
      "validePar": null
    },
    "valide": false,
    "contradictionsOuvertes": [],
    "echangesEnQuestion": [],
    "schemas": {
      "c1": null,
      "c2": null
    },
    "propres": {
      "c1": null,
      "c2": null
    },
    "traits": {
      "c1": null,
      "c2": null
    }
  },
  "propositionsVerdicts": null,
  "avis": null,
  "avisPropose": null,
  "revue": {
    "statut": "a_revoir",
    "aRevoir": true,
    "revueLe": "2026-03-18",
    "prochaineRevue": "2027-03-18",
    "motifs": [
      {
        "motif": "livraison",
        "ref": "INI-014",
        "le": "2026-11-28",
        "objet": null,
        "fin": null,
        "dansMois": null
      },
      {
        "motif": "fin_support",
        "ref": "TEC-001:22",
        "le": "2026-10-30",
        "objet": "Node.js 22",
        "fin": "2027-04-30",
        "dansMois": 4
      }
    ],
    "sansChangement": null
  },
  "gestes": {
    "noter": {
      "permis": true,
      "raison": null
    },
    "marquerRevue": {
      "permis": true,
      "raison": null
    },
    "graphe": {
      "permis": true,
      "raison": null
    },
    "validerGraphe": {
      "permis": true,
      "raison": null
    },
    "schema": {
      "permis": true,
      "raison": null
    },
    "exporter": {
      "permis": true,
      "raison": null
    },
    "ouvrirNc": {
      "permis": false,
      "raison": "aucune_nc"
    },
    "propositions": {
      "permis": true,
      "raison": null
    },
    "ncAOuvrir": 0
  },
  "noms": {}
}

export const syntheseAdequation: SyntheseAdequationApi = {
  "application": {
    "id": "APP-002",
    "titre": "Portail distributeurs",
    "criticite": "haute"
  },
  "poids": {
    "criticite": "haute",
    "utilisateurs": 1400,
    "prioriteRefonte": "haute",
    "signaux": [
      {
        "motif": "livraison",
        "ref": "INI-014",
        "le": "2026-11-28",
        "objet": null,
        "fin": null,
        "dansMois": null
      },
      {
        "motif": "fin_support",
        "ref": "TEC-001:22",
        "le": "2026-10-30",
        "objet": "Node.js 22",
        "fin": "2027-04-30",
        "dansMois": 4
      }
    ]
  },
  "time": {
    "propose": "invest",
    "decide": "invest",
    "ecart": false
  },
  "fonctionnelle": {
    "note": 3,
    "mode": "proposee",
    "proposee": 3,
    "motif": null,
    "avis": null,
    "revue": {
      "statut": "a_revoir",
      "aRevoir": true,
      "revueLe": "2026-03-18",
      "prochaineRevue": "2027-03-18",
      "motifs": [
        {
          "motif": "livraison",
          "ref": "INI-014",
          "le": "2026-11-28",
          "objet": null,
          "fin": null,
          "dansMois": null
        }
      ],
      "sansChangement": null
    }
  },
  "technique": {
    "note": 3,
    "mode": "forcee",
    "proposee": 4,
    "motif": "Montée de version du socle planifiée en T1 2027 (INI-001)",
    "avis": null,
    "revue": {
      "statut": "a_revoir",
      "aRevoir": true,
      "revueLe": "2026-03-18",
      "prochaineRevue": "2027-03-18",
      "motifs": [
        {
          "motif": "livraison",
          "ref": "INI-014",
          "le": "2026-11-28",
          "objet": null,
          "fin": null,
          "dansMois": null
        },
        {
          "motif": "fin_support",
          "ref": "TEC-001:22",
          "le": "2026-10-30",
          "objet": "Node.js 22",
          "fin": "2027-04-30",
          "dansMois": 4
        }
      ],
      "sansChangement": null
    }
  },
  "gestes": {
    "noterFonctionnelle": {
      "permis": true,
      "raison": null
    },
    "noterTechnique": {
      "permis": true,
      "raison": null
    },
    "marquerRevue": {
      "permis": true,
      "raison": null
    }
  },
  "noms": {}
}
