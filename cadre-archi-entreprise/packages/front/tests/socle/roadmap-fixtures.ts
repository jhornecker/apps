// Généré par packages/application/tests/roadmap-fixtures.test.ts (sorties de lireRoadmapVues sur le monde fictif) : ne pas modifier à la main.
import type { LectureRoadmapApi } from '~/utils/roadmap'

export const roadmapAvecBudget: LectureRoadmapApi = {
  "fenetre": {
    "annee": 2027,
    "trimestres": [
      "2027-T1",
      "2027-T2",
      "2027-T3",
      "2027-T4",
      "2028-T1",
      "2028-T2",
      "2028-T3",
      "2028-T4"
    ],
    "annees": []
  },
  "budget": {
    "exercice": "EXE-2027",
    "annee": 2027,
    "nonRetenues": false,
    "nonRetenuesMasquees": 2,
    "exercices": [
      {
        "id": "EXE-2027",
        "annee": 2027,
        "statut": "ouvert"
      }
    ]
  },
  "bandes": [
    {
      "genre": "portefeuille",
      "code": "digital",
      "lignes": [
        {
          "initiative": "INI-012",
          "titre": "Initiative INI-012",
          "portefeuille": "digital",
          "priorite": "p2",
          "teinte": 1,
          "debut": "2027-T1",
          "duree": 3,
          "fin": "2027-T3",
          "horsFenetre": false,
          "situation": "projetee",
          "montantExercice": 450000,
          "montantTotal": 450000,
          "dependances": null,
          "lots": []
        },
        {
          "initiative": "INI-004",
          "titre": "Initiative INI-004",
          "portefeuille": "digital",
          "priorite": "p1",
          "teinte": 1,
          "debut": "2027-T3",
          "duree": 4,
          "fin": "2028-T2",
          "horsFenetre": false,
          "situation": "retenue",
          "montantExercice": 300000,
          "montantTotal": 600000,
          "dependances": {
            "nombre": 1,
            "niveau": "rouge"
          },
          "lots": [
            {
              "lot": "INI-004-L1",
              "titre": "Lot 1",
              "statut": "a_planifier",
              "equipe": "Socle",
              "debut": "2027-T2",
              "duree": 1,
              "fin": "2027-T2",
              "aLaSuite": false,
              "suiteDe": null,
              "avantDemarrage": true,
              "horsFenetre": false
            },
            {
              "lot": "INI-004-L2",
              "titre": "Lot 2",
              "statut": "a_planifier",
              "equipe": "Facturation",
              "debut": "2027-T3",
              "duree": 2,
              "fin": "2027-T4",
              "aLaSuite": true,
              "suiteDe": "INI-004-L1",
              "avantDemarrage": false,
              "horsFenetre": false
            },
            {
              "lot": "INI-004-L3",
              "titre": "Lot 3",
              "statut": "a_planifier",
              "equipe": null,
              "debut": "2028-T1",
              "duree": 1,
              "fin": "2028-T1",
              "aLaSuite": true,
              "suiteDe": "INI-004-L2",
              "avantDemarrage": false,
              "horsFenetre": false
            }
          ]
        }
      ]
    },
    {
      "genre": "portefeuille",
      "code": "finance",
      "lignes": [
        {
          "initiative": "INI-041",
          "titre": "Initiative INI-041",
          "portefeuille": "finance",
          "priorite": "p1",
          "teinte": 2,
          "debut": "2027-T2",
          "duree": 5,
          "fin": "2028-T2",
          "horsFenetre": false,
          "situation": "projetee",
          "montantExercice": 180000,
          "montantTotal": 300000,
          "dependances": null,
          "lots": [
            {
              "lot": "INI-041-L1",
              "titre": "Lot 1",
              "statut": "a_planifier",
              "equipe": "Paiement",
              "debut": "2027-T2",
              "duree": 1,
              "fin": "2027-T2",
              "aLaSuite": true,
              "suiteDe": null,
              "avantDemarrage": false,
              "horsFenetre": false
            }
          ]
        }
      ]
    }
  ],
  "aDater": [
    {
      "initiative": "INI-050",
      "titre": "Initiative INI-050",
      "portefeuille": "data",
      "priorite": "p2",
      "dateSouhaitee": "2028-T1",
      "situation": "projetee"
    }
  ],
  "metro": {
    "bandes": [
      {
        "portefeuille": "digital",
        "noeuds": [
          {
            "noeud": "INI-004-L1",
            "initiative": "INI-004",
            "lot": "INI-004-L1",
            "titre": "Lot 1",
            "equipe": "Socle",
            "debut": "2027-T2",
            "duree": 1,
            "fin": "2027-T2",
            "horsFenetre": false,
            "avantDemarrage": true,
            "rang": 0,
            "nonTenu": "rouge"
          },
          {
            "noeud": "INI-004-L2",
            "initiative": "INI-004",
            "lot": "INI-004-L2",
            "titre": "Lot 2",
            "equipe": "Facturation",
            "debut": "2027-T3",
            "duree": 2,
            "fin": "2027-T4",
            "horsFenetre": false,
            "avantDemarrage": false,
            "rang": 0,
            "nonTenu": null
          },
          {
            "noeud": "INI-004-L3",
            "initiative": "INI-004",
            "lot": "INI-004-L3",
            "titre": "Lot 3",
            "equipe": null,
            "debut": "2028-T1",
            "duree": 1,
            "fin": "2028-T1",
            "horsFenetre": false,
            "avantDemarrage": false,
            "rang": 0,
            "nonTenu": null
          },
          {
            "noeud": "INI-012",
            "initiative": "INI-012",
            "lot": null,
            "titre": "Initiative INI-012",
            "equipe": null,
            "debut": "2027-T1",
            "duree": 3,
            "fin": "2027-T3",
            "horsFenetre": false,
            "avantDemarrage": false,
            "rang": 0,
            "nonTenu": null
          }
        ]
      },
      {
        "portefeuille": "finance",
        "noeuds": [
          {
            "noeud": "INI-041-L1",
            "initiative": "INI-041",
            "lot": "INI-041-L1",
            "titre": "Lot 1",
            "equipe": "Paiement",
            "debut": "2027-T2",
            "duree": 1,
            "fin": "2027-T2",
            "horsFenetre": false,
            "avantDemarrage": false,
            "rang": 0,
            "nonTenu": null
          }
        ]
      }
    ],
    "liens": [
      {
        "id": "INI-004>INI-041",
        "attend": "INI-004-L1",
        "attendTitre": "Initiative INI-004",
        "fournit": "INI-041-L1",
        "cible": "INI-041",
        "cibleTitre": "Initiative INI-041",
        "nature": "fin_debut",
        "criticite": "bloquante",
        "etat": "non_tenue",
        "niveau": "rouge",
        "ecartTrimestres": 1,
        "dateTenable": "2027-T3"
      }
    ]
  },
  "capacitaire": {
    "etp": {
      "exercice": "EXE-2027",
      "campagne": "EXE-2027-A"
    },
    "groupes": [
      {
        "portefeuille": "digital",
        "libelle": "Digital",
        "capacite": 2,
        "trimestres": [
          {
            "charge": 0,
            "capacite": 2,
            "pourcentage": 0,
            "niveau": null
          },
          {
            "charge": 1,
            "capacite": 2,
            "pourcentage": 50,
            "niveau": "normal"
          },
          {
            "charge": 0,
            "capacite": 2,
            "pourcentage": 0,
            "niveau": null
          },
          {
            "charge": 0,
            "capacite": 2,
            "pourcentage": 0,
            "niveau": null
          },
          {
            "charge": 0,
            "capacite": 2,
            "pourcentage": 0,
            "niveau": null
          },
          {
            "charge": 0,
            "capacite": 2,
            "pourcentage": 0,
            "niveau": null
          },
          {
            "charge": 0,
            "capacite": 2,
            "pourcentage": 0,
            "niveau": null
          },
          {
            "charge": 0,
            "capacite": 2,
            "pourcentage": 0,
            "niveau": null
          }
        ],
        "equipes": [
          {
            "equipe": "socle",
            "libelle": "Socle",
            "portefeuille": "digital",
            "personnes": 2,
            "active": true,
            "trimestres": [
              {
                "charge": 0,
                "capacite": 2,
                "pourcentage": 0,
                "niveau": null
              },
              {
                "charge": 1,
                "capacite": 2,
                "pourcentage": 50,
                "niveau": "normal"
              },
              {
                "charge": 0,
                "capacite": 2,
                "pourcentage": 0,
                "niveau": null
              },
              {
                "charge": 0,
                "capacite": 2,
                "pourcentage": 0,
                "niveau": null
              },
              {
                "charge": 0,
                "capacite": 2,
                "pourcentage": 0,
                "niveau": null
              },
              {
                "charge": 0,
                "capacite": 2,
                "pourcentage": 0,
                "niveau": null
              },
              {
                "charge": 0,
                "capacite": 2,
                "pourcentage": 0,
                "niveau": null
              },
              {
                "charge": 0,
                "capacite": 2,
                "pourcentage": 0,
                "niveau": null
              }
            ]
          }
        ]
      },
      {
        "portefeuille": "finance",
        "libelle": "Finance",
        "capacite": 1,
        "trimestres": [
          {
            "charge": 0,
            "capacite": 1,
            "pourcentage": 0,
            "niveau": null
          },
          {
            "charge": 1,
            "capacite": 1,
            "pourcentage": 100,
            "niveau": "normal"
          },
          {
            "charge": 0,
            "capacite": 1,
            "pourcentage": 0,
            "niveau": null
          },
          {
            "charge": 0,
            "capacite": 1,
            "pourcentage": 0,
            "niveau": null
          },
          {
            "charge": 0,
            "capacite": 1,
            "pourcentage": 0,
            "niveau": null
          },
          {
            "charge": 0,
            "capacite": 1,
            "pourcentage": 0,
            "niveau": null
          },
          {
            "charge": 0,
            "capacite": 1,
            "pourcentage": 0,
            "niveau": null
          },
          {
            "charge": 0,
            "capacite": 1,
            "pourcentage": 0,
            "niveau": null
          }
        ],
        "equipes": [
          {
            "equipe": "paiement",
            "libelle": "Paiement",
            "portefeuille": "finance",
            "personnes": 1,
            "active": true,
            "trimestres": [
              {
                "charge": 0,
                "capacite": 1,
                "pourcentage": 0,
                "niveau": null
              },
              {
                "charge": 1,
                "capacite": 1,
                "pourcentage": 100,
                "niveau": "normal"
              },
              {
                "charge": 0,
                "capacite": 1,
                "pourcentage": 0,
                "niveau": null
              },
              {
                "charge": 0,
                "capacite": 1,
                "pourcentage": 0,
                "niveau": null
              },
              {
                "charge": 0,
                "capacite": 1,
                "pourcentage": 0,
                "niveau": null
              },
              {
                "charge": 0,
                "capacite": 1,
                "pourcentage": 0,
                "niveau": null
              },
              {
                "charge": 0,
                "capacite": 1,
                "pourcentage": 0,
                "niveau": null
              },
              {
                "charge": 0,
                "capacite": 1,
                "pourcentage": 0,
                "niveau": null
              }
            ]
          }
        ]
      },
      {
        "portefeuille": null,
        "libelle": null,
        "capacite": 1,
        "trimestres": [
          {
            "charge": 0,
            "capacite": 1,
            "pourcentage": 0,
            "niveau": null
          },
          {
            "charge": 0,
            "capacite": 1,
            "pourcentage": 0,
            "niveau": null
          },
          {
            "charge": 0,
            "capacite": 1,
            "pourcentage": 0,
            "niveau": null
          },
          {
            "charge": 0,
            "capacite": 1,
            "pourcentage": 0,
            "niveau": null
          },
          {
            "charge": 0,
            "capacite": 1,
            "pourcentage": 0,
            "niveau": null
          },
          {
            "charge": 0,
            "capacite": 1,
            "pourcentage": 0,
            "niveau": null
          },
          {
            "charge": 0,
            "capacite": 1,
            "pourcentage": 0,
            "niveau": null
          },
          {
            "charge": 0,
            "capacite": 1,
            "pourcentage": 0,
            "niveau": null
          }
        ],
        "equipes": [
          {
            "equipe": "securite",
            "libelle": "Sécurité",
            "portefeuille": null,
            "personnes": 1,
            "active": true,
            "trimestres": [
              {
                "charge": 0,
                "capacite": 1,
                "pourcentage": 0,
                "niveau": null
              },
              {
                "charge": 0,
                "capacite": 1,
                "pourcentage": 0,
                "niveau": null
              },
              {
                "charge": 0,
                "capacite": 1,
                "pourcentage": 0,
                "niveau": null
              },
              {
                "charge": 0,
                "capacite": 1,
                "pourcentage": 0,
                "niveau": null
              },
              {
                "charge": 0,
                "capacite": 1,
                "pourcentage": 0,
                "niveau": null
              },
              {
                "charge": 0,
                "capacite": 1,
                "pourcentage": 0,
                "niveau": null
              },
              {
                "charge": 0,
                "capacite": 1,
                "pourcentage": 0,
                "niveau": null
              },
              {
                "charge": 0,
                "capacite": 1,
                "pourcentage": 0,
                "niveau": null
              }
            ]
          }
        ]
      }
    ],
    "sansEquipe": [
      {
        "charge": 3.57,
        "capacite": null,
        "pourcentage": null,
        "niveau": null
      },
      {
        "charge": 3.57,
        "capacite": null,
        "pourcentage": null,
        "niveau": null
      },
      {
        "charge": 3.57,
        "capacite": null,
        "pourcentage": null,
        "niveau": null
      },
      {
        "charge": 0,
        "capacite": null,
        "pourcentage": null,
        "niveau": null
      },
      {
        "charge": 1,
        "capacite": null,
        "pourcentage": null,
        "niveau": null
      },
      {
        "charge": 0,
        "capacite": null,
        "pourcentage": null,
        "niveau": null
      },
      {
        "charge": 0,
        "capacite": null,
        "pourcentage": null,
        "niveau": null
      },
      {
        "charge": 0,
        "capacite": null,
        "pourcentage": null,
        "niveau": null
      }
    ],
    "nonReconnues": [
      {
        "texte": "Facturation",
        "trimestres": [
          {
            "charge": 0,
            "capacite": null,
            "pourcentage": null,
            "niveau": null
          },
          {
            "charge": 0,
            "capacite": null,
            "pourcentage": null,
            "niveau": null
          },
          {
            "charge": 1,
            "capacite": null,
            "pourcentage": null,
            "niveau": null
          },
          {
            "charge": 1,
            "capacite": null,
            "pourcentage": null,
            "niveau": null
          },
          {
            "charge": 0,
            "capacite": null,
            "pourcentage": null,
            "niveau": null
          },
          {
            "charge": 0,
            "capacite": null,
            "pourcentage": null,
            "niveau": null
          },
          {
            "charge": 0,
            "capacite": null,
            "pourcentage": null,
            "niveau": null
          },
          {
            "charge": 0,
            "capacite": null,
            "pourcentage": null,
            "niveau": null
          }
        ]
      }
    ]
  }
}

export const roadmapAvecBudgetNonRetenues: LectureRoadmapApi = {
  "fenetre": {
    "annee": 2027,
    "trimestres": [
      "2027-T1",
      "2027-T2",
      "2027-T3",
      "2027-T4",
      "2028-T1",
      "2028-T2",
      "2028-T3",
      "2028-T4"
    ],
    "annees": []
  },
  "budget": {
    "exercice": "EXE-2027",
    "annee": 2027,
    "nonRetenues": true,
    "nonRetenuesMasquees": 0,
    "exercices": [
      {
        "id": "EXE-2027",
        "annee": 2027,
        "statut": "ouvert"
      }
    ]
  },
  "bandes": [
    {
      "genre": "portefeuille",
      "code": "digital",
      "lignes": [
        {
          "initiative": "INI-012",
          "titre": "Initiative INI-012",
          "portefeuille": "digital",
          "priorite": "p2",
          "teinte": 1,
          "debut": "2027-T1",
          "duree": 3,
          "fin": "2027-T3",
          "horsFenetre": false,
          "situation": "projetee",
          "montantExercice": 450000,
          "montantTotal": 450000,
          "dependances": null,
          "lots": []
        },
        {
          "initiative": "INI-004",
          "titre": "Initiative INI-004",
          "portefeuille": "digital",
          "priorite": "p1",
          "teinte": 1,
          "debut": "2027-T3",
          "duree": 4,
          "fin": "2028-T2",
          "horsFenetre": false,
          "situation": "retenue",
          "montantExercice": 300000,
          "montantTotal": 600000,
          "dependances": {
            "nombre": 1,
            "niveau": "rouge"
          },
          "lots": [
            {
              "lot": "INI-004-L1",
              "titre": "Lot 1",
              "statut": "a_planifier",
              "equipe": "Socle",
              "debut": "2027-T2",
              "duree": 1,
              "fin": "2027-T2",
              "aLaSuite": false,
              "suiteDe": null,
              "avantDemarrage": true,
              "horsFenetre": false
            },
            {
              "lot": "INI-004-L2",
              "titre": "Lot 2",
              "statut": "a_planifier",
              "equipe": "Facturation",
              "debut": "2027-T3",
              "duree": 2,
              "fin": "2027-T4",
              "aLaSuite": true,
              "suiteDe": "INI-004-L1",
              "avantDemarrage": false,
              "horsFenetre": false
            },
            {
              "lot": "INI-004-L3",
              "titre": "Lot 3",
              "statut": "a_planifier",
              "equipe": null,
              "debut": "2028-T1",
              "duree": 1,
              "fin": "2028-T1",
              "aLaSuite": true,
              "suiteDe": "INI-004-L2",
              "avantDemarrage": false,
              "horsFenetre": false
            }
          ]
        }
      ]
    },
    {
      "genre": "portefeuille",
      "code": "finance",
      "lignes": [
        {
          "initiative": "INI-043",
          "titre": "Initiative INI-043",
          "portefeuille": "finance",
          "priorite": "p3",
          "teinte": 2,
          "debut": "2027-T1",
          "duree": 4,
          "fin": "2027-T4",
          "horsFenetre": false,
          "situation": "non_retenue",
          "montantExercice": 120000,
          "montantTotal": 120000,
          "dependances": null,
          "lots": []
        },
        {
          "initiative": "INI-041",
          "titre": "Initiative INI-041",
          "portefeuille": "finance",
          "priorite": "p1",
          "teinte": 2,
          "debut": "2027-T2",
          "duree": 5,
          "fin": "2028-T2",
          "horsFenetre": false,
          "situation": "projetee",
          "montantExercice": 180000,
          "montantTotal": 300000,
          "dependances": null,
          "lots": [
            {
              "lot": "INI-041-L1",
              "titre": "Lot 1",
              "statut": "a_planifier",
              "equipe": "Paiement",
              "debut": "2027-T2",
              "duree": 1,
              "fin": "2027-T2",
              "aLaSuite": true,
              "suiteDe": null,
              "avantDemarrage": false,
              "horsFenetre": false
            }
          ]
        }
      ]
    },
    {
      "genre": "portefeuille",
      "code": null,
      "lignes": [
        {
          "initiative": "INI-060",
          "titre": "Initiative INI-060",
          "portefeuille": null,
          "priorite": "p3",
          "teinte": 0,
          "debut": "2027-T4",
          "duree": 1,
          "fin": "2027-T4",
          "horsFenetre": false,
          "situation": "non_retenue",
          "montantExercice": 0,
          "montantTotal": 0,
          "dependances": null,
          "lots": []
        }
      ]
    }
  ],
  "aDater": [
    {
      "initiative": "INI-050",
      "titre": "Initiative INI-050",
      "portefeuille": "data",
      "priorite": "p2",
      "dateSouhaitee": "2028-T1",
      "situation": "projetee"
    }
  ],
  "metro": {
    "bandes": [
      {
        "portefeuille": "digital",
        "noeuds": [
          {
            "noeud": "INI-004-L1",
            "initiative": "INI-004",
            "lot": "INI-004-L1",
            "titre": "Lot 1",
            "equipe": "Socle",
            "debut": "2027-T2",
            "duree": 1,
            "fin": "2027-T2",
            "horsFenetre": false,
            "avantDemarrage": true,
            "rang": 0,
            "nonTenu": "rouge"
          },
          {
            "noeud": "INI-004-L2",
            "initiative": "INI-004",
            "lot": "INI-004-L2",
            "titre": "Lot 2",
            "equipe": "Facturation",
            "debut": "2027-T3",
            "duree": 2,
            "fin": "2027-T4",
            "horsFenetre": false,
            "avantDemarrage": false,
            "rang": 0,
            "nonTenu": null
          },
          {
            "noeud": "INI-004-L3",
            "initiative": "INI-004",
            "lot": "INI-004-L3",
            "titre": "Lot 3",
            "equipe": null,
            "debut": "2028-T1",
            "duree": 1,
            "fin": "2028-T1",
            "horsFenetre": false,
            "avantDemarrage": false,
            "rang": 0,
            "nonTenu": null
          },
          {
            "noeud": "INI-012",
            "initiative": "INI-012",
            "lot": null,
            "titre": "Initiative INI-012",
            "equipe": null,
            "debut": "2027-T1",
            "duree": 3,
            "fin": "2027-T3",
            "horsFenetre": false,
            "avantDemarrage": false,
            "rang": 0,
            "nonTenu": null
          }
        ]
      },
      {
        "portefeuille": "finance",
        "noeuds": [
          {
            "noeud": "INI-041-L1",
            "initiative": "INI-041",
            "lot": "INI-041-L1",
            "titre": "Lot 1",
            "equipe": "Paiement",
            "debut": "2027-T2",
            "duree": 1,
            "fin": "2027-T2",
            "horsFenetre": false,
            "avantDemarrage": false,
            "rang": 0,
            "nonTenu": null
          },
          {
            "noeud": "INI-043",
            "initiative": "INI-043",
            "lot": null,
            "titre": "Initiative INI-043",
            "equipe": null,
            "debut": "2027-T1",
            "duree": 4,
            "fin": "2027-T4",
            "horsFenetre": false,
            "avantDemarrage": false,
            "rang": 0,
            "nonTenu": null
          }
        ]
      },
      {
        "portefeuille": null,
        "noeuds": [
          {
            "noeud": "INI-060",
            "initiative": "INI-060",
            "lot": null,
            "titre": "Initiative INI-060",
            "equipe": null,
            "debut": "2027-T4",
            "duree": 1,
            "fin": "2027-T4",
            "horsFenetre": false,
            "avantDemarrage": false,
            "rang": 0,
            "nonTenu": null
          }
        ]
      }
    ],
    "liens": [
      {
        "id": "INI-004>INI-041",
        "attend": "INI-004-L1",
        "attendTitre": "Initiative INI-004",
        "fournit": "INI-041-L1",
        "cible": "INI-041",
        "cibleTitre": "Initiative INI-041",
        "nature": "fin_debut",
        "criticite": "bloquante",
        "etat": "non_tenue",
        "niveau": "rouge",
        "ecartTrimestres": 1,
        "dateTenable": "2027-T3"
      }
    ]
  },
  "capacitaire": {
    "etp": {
      "exercice": "EXE-2027",
      "campagne": "EXE-2027-A"
    },
    "groupes": [
      {
        "portefeuille": "digital",
        "libelle": "Digital",
        "capacite": 2,
        "trimestres": [
          {
            "charge": 0,
            "capacite": 2,
            "pourcentage": 0,
            "niveau": null
          },
          {
            "charge": 1,
            "capacite": 2,
            "pourcentage": 50,
            "niveau": "normal"
          },
          {
            "charge": 0,
            "capacite": 2,
            "pourcentage": 0,
            "niveau": null
          },
          {
            "charge": 0,
            "capacite": 2,
            "pourcentage": 0,
            "niveau": null
          },
          {
            "charge": 0,
            "capacite": 2,
            "pourcentage": 0,
            "niveau": null
          },
          {
            "charge": 0,
            "capacite": 2,
            "pourcentage": 0,
            "niveau": null
          },
          {
            "charge": 0,
            "capacite": 2,
            "pourcentage": 0,
            "niveau": null
          },
          {
            "charge": 0,
            "capacite": 2,
            "pourcentage": 0,
            "niveau": null
          }
        ],
        "equipes": [
          {
            "equipe": "socle",
            "libelle": "Socle",
            "portefeuille": "digital",
            "personnes": 2,
            "active": true,
            "trimestres": [
              {
                "charge": 0,
                "capacite": 2,
                "pourcentage": 0,
                "niveau": null
              },
              {
                "charge": 1,
                "capacite": 2,
                "pourcentage": 50,
                "niveau": "normal"
              },
              {
                "charge": 0,
                "capacite": 2,
                "pourcentage": 0,
                "niveau": null
              },
              {
                "charge": 0,
                "capacite": 2,
                "pourcentage": 0,
                "niveau": null
              },
              {
                "charge": 0,
                "capacite": 2,
                "pourcentage": 0,
                "niveau": null
              },
              {
                "charge": 0,
                "capacite": 2,
                "pourcentage": 0,
                "niveau": null
              },
              {
                "charge": 0,
                "capacite": 2,
                "pourcentage": 0,
                "niveau": null
              },
              {
                "charge": 0,
                "capacite": 2,
                "pourcentage": 0,
                "niveau": null
              }
            ]
          }
        ]
      },
      {
        "portefeuille": "finance",
        "libelle": "Finance",
        "capacite": 1,
        "trimestres": [
          {
            "charge": 0,
            "capacite": 1,
            "pourcentage": 0,
            "niveau": null
          },
          {
            "charge": 1,
            "capacite": 1,
            "pourcentage": 100,
            "niveau": "normal"
          },
          {
            "charge": 0,
            "capacite": 1,
            "pourcentage": 0,
            "niveau": null
          },
          {
            "charge": 0,
            "capacite": 1,
            "pourcentage": 0,
            "niveau": null
          },
          {
            "charge": 0,
            "capacite": 1,
            "pourcentage": 0,
            "niveau": null
          },
          {
            "charge": 0,
            "capacite": 1,
            "pourcentage": 0,
            "niveau": null
          },
          {
            "charge": 0,
            "capacite": 1,
            "pourcentage": 0,
            "niveau": null
          },
          {
            "charge": 0,
            "capacite": 1,
            "pourcentage": 0,
            "niveau": null
          }
        ],
        "equipes": [
          {
            "equipe": "paiement",
            "libelle": "Paiement",
            "portefeuille": "finance",
            "personnes": 1,
            "active": true,
            "trimestres": [
              {
                "charge": 0,
                "capacite": 1,
                "pourcentage": 0,
                "niveau": null
              },
              {
                "charge": 1,
                "capacite": 1,
                "pourcentage": 100,
                "niveau": "normal"
              },
              {
                "charge": 0,
                "capacite": 1,
                "pourcentage": 0,
                "niveau": null
              },
              {
                "charge": 0,
                "capacite": 1,
                "pourcentage": 0,
                "niveau": null
              },
              {
                "charge": 0,
                "capacite": 1,
                "pourcentage": 0,
                "niveau": null
              },
              {
                "charge": 0,
                "capacite": 1,
                "pourcentage": 0,
                "niveau": null
              },
              {
                "charge": 0,
                "capacite": 1,
                "pourcentage": 0,
                "niveau": null
              },
              {
                "charge": 0,
                "capacite": 1,
                "pourcentage": 0,
                "niveau": null
              }
            ]
          }
        ]
      },
      {
        "portefeuille": null,
        "libelle": null,
        "capacite": 1,
        "trimestres": [
          {
            "charge": 0,
            "capacite": 1,
            "pourcentage": 0,
            "niveau": null
          },
          {
            "charge": 0,
            "capacite": 1,
            "pourcentage": 0,
            "niveau": null
          },
          {
            "charge": 0,
            "capacite": 1,
            "pourcentage": 0,
            "niveau": null
          },
          {
            "charge": 0,
            "capacite": 1,
            "pourcentage": 0,
            "niveau": null
          },
          {
            "charge": 0,
            "capacite": 1,
            "pourcentage": 0,
            "niveau": null
          },
          {
            "charge": 0,
            "capacite": 1,
            "pourcentage": 0,
            "niveau": null
          },
          {
            "charge": 0,
            "capacite": 1,
            "pourcentage": 0,
            "niveau": null
          },
          {
            "charge": 0,
            "capacite": 1,
            "pourcentage": 0,
            "niveau": null
          }
        ],
        "equipes": [
          {
            "equipe": "securite",
            "libelle": "Sécurité",
            "portefeuille": null,
            "personnes": 1,
            "active": true,
            "trimestres": [
              {
                "charge": 0,
                "capacite": 1,
                "pourcentage": 0,
                "niveau": null
              },
              {
                "charge": 0,
                "capacite": 1,
                "pourcentage": 0,
                "niveau": null
              },
              {
                "charge": 0,
                "capacite": 1,
                "pourcentage": 0,
                "niveau": null
              },
              {
                "charge": 0,
                "capacite": 1,
                "pourcentage": 0,
                "niveau": null
              },
              {
                "charge": 0,
                "capacite": 1,
                "pourcentage": 0,
                "niveau": null
              },
              {
                "charge": 0,
                "capacite": 1,
                "pourcentage": 0,
                "niveau": null
              },
              {
                "charge": 0,
                "capacite": 1,
                "pourcentage": 0,
                "niveau": null
              },
              {
                "charge": 0,
                "capacite": 1,
                "pourcentage": 0,
                "niveau": null
              }
            ]
          }
        ]
      }
    ],
    "sansEquipe": [
      {
        "charge": 4.29,
        "capacite": null,
        "pourcentage": null,
        "niveau": null
      },
      {
        "charge": 4.29,
        "capacite": null,
        "pourcentage": null,
        "niveau": null
      },
      {
        "charge": 4.29,
        "capacite": null,
        "pourcentage": null,
        "niveau": null
      },
      {
        "charge": 1.71,
        "capacite": null,
        "pourcentage": null,
        "niveau": null
      },
      {
        "charge": 1,
        "capacite": null,
        "pourcentage": null,
        "niveau": null
      },
      {
        "charge": 0,
        "capacite": null,
        "pourcentage": null,
        "niveau": null
      },
      {
        "charge": 0,
        "capacite": null,
        "pourcentage": null,
        "niveau": null
      },
      {
        "charge": 0,
        "capacite": null,
        "pourcentage": null,
        "niveau": null
      }
    ],
    "nonReconnues": [
      {
        "texte": "Facturation",
        "trimestres": [
          {
            "charge": 0,
            "capacite": null,
            "pourcentage": null,
            "niveau": null
          },
          {
            "charge": 0,
            "capacite": null,
            "pourcentage": null,
            "niveau": null
          },
          {
            "charge": 1,
            "capacite": null,
            "pourcentage": null,
            "niveau": null
          },
          {
            "charge": 1,
            "capacite": null,
            "pourcentage": null,
            "niveau": null
          },
          {
            "charge": 0,
            "capacite": null,
            "pourcentage": null,
            "niveau": null
          },
          {
            "charge": 0,
            "capacite": null,
            "pourcentage": null,
            "niveau": null
          },
          {
            "charge": 0,
            "capacite": null,
            "pourcentage": null,
            "niveau": null
          },
          {
            "charge": 0,
            "capacite": null,
            "pourcentage": null,
            "niveau": null
          }
        ]
      }
    ]
  }
}

export const roadmapSansBudget: LectureRoadmapApi = {
  "fenetre": {
    "annee": 2027,
    "trimestres": [
      "2027-T1",
      "2027-T2",
      "2027-T3",
      "2027-T4",
      "2028-T1",
      "2028-T2",
      "2028-T3",
      "2028-T4"
    ],
    "annees": [
      2026,
      2027,
      2028,
      2029
    ]
  },
  "budget": null,
  "bandes": [
    {
      "genre": "priorite",
      "code": "p1",
      "lignes": [
        {
          "initiative": "INI-041",
          "titre": "Initiative INI-041",
          "portefeuille": "finance",
          "priorite": "p1",
          "teinte": 2,
          "debut": "2027-T2",
          "duree": 5,
          "fin": "2028-T2",
          "horsFenetre": false,
          "situation": null,
          "montantExercice": null,
          "montantTotal": null,
          "dependances": null,
          "lots": [
            {
              "lot": "INI-041-L1",
              "titre": "Lot 1",
              "statut": "a_planifier",
              "equipe": "Paiement",
              "debut": "2027-T2",
              "duree": 1,
              "fin": "2027-T2",
              "aLaSuite": true,
              "suiteDe": null,
              "avantDemarrage": false,
              "horsFenetre": false
            }
          ]
        },
        {
          "initiative": "INI-004",
          "titre": "Initiative INI-004",
          "portefeuille": "digital",
          "priorite": "p1",
          "teinte": 1,
          "debut": "2027-T3",
          "duree": 4,
          "fin": "2028-T2",
          "horsFenetre": false,
          "situation": null,
          "montantExercice": null,
          "montantTotal": null,
          "dependances": {
            "nombre": 1,
            "niveau": "rouge"
          },
          "lots": [
            {
              "lot": "INI-004-L1",
              "titre": "Lot 1",
              "statut": "a_planifier",
              "equipe": "Socle",
              "debut": "2027-T2",
              "duree": 1,
              "fin": "2027-T2",
              "aLaSuite": false,
              "suiteDe": null,
              "avantDemarrage": true,
              "horsFenetre": false
            },
            {
              "lot": "INI-004-L2",
              "titre": "Lot 2",
              "statut": "a_planifier",
              "equipe": "Facturation",
              "debut": "2027-T3",
              "duree": 2,
              "fin": "2027-T4",
              "aLaSuite": true,
              "suiteDe": "INI-004-L1",
              "avantDemarrage": false,
              "horsFenetre": false
            },
            {
              "lot": "INI-004-L3",
              "titre": "Lot 3",
              "statut": "a_planifier",
              "equipe": null,
              "debut": "2028-T1",
              "duree": 1,
              "fin": "2028-T1",
              "aLaSuite": true,
              "suiteDe": "INI-004-L2",
              "avantDemarrage": false,
              "horsFenetre": false
            }
          ]
        }
      ]
    },
    {
      "genre": "priorite",
      "code": "p2",
      "lignes": [
        {
          "initiative": "INI-012",
          "titre": "Initiative INI-012",
          "portefeuille": "digital",
          "priorite": "p2",
          "teinte": 1,
          "debut": "2027-T1",
          "duree": 3,
          "fin": "2027-T3",
          "horsFenetre": false,
          "situation": null,
          "montantExercice": null,
          "montantTotal": null,
          "dependances": null,
          "lots": []
        }
      ]
    },
    {
      "genre": "priorite",
      "code": "p3",
      "lignes": [
        {
          "initiative": "INI-043",
          "titre": "Initiative INI-043",
          "portefeuille": "finance",
          "priorite": "p3",
          "teinte": 2,
          "debut": "2027-T1",
          "duree": 4,
          "fin": "2027-T4",
          "horsFenetre": false,
          "situation": null,
          "montantExercice": null,
          "montantTotal": null,
          "dependances": null,
          "lots": []
        },
        {
          "initiative": "INI-060",
          "titre": "Initiative INI-060",
          "portefeuille": null,
          "priorite": "p3",
          "teinte": 0,
          "debut": "2027-T4",
          "duree": 1,
          "fin": "2027-T4",
          "horsFenetre": false,
          "situation": null,
          "montantExercice": null,
          "montantTotal": null,
          "dependances": null,
          "lots": []
        }
      ]
    }
  ],
  "aDater": [
    {
      "initiative": "INI-050",
      "titre": "Initiative INI-050",
      "portefeuille": "data",
      "priorite": "p2",
      "dateSouhaitee": "2028-T1",
      "situation": null
    }
  ],
  "metro": {
    "bandes": [
      {
        "portefeuille": "digital",
        "noeuds": [
          {
            "noeud": "INI-004-L1",
            "initiative": "INI-004",
            "lot": "INI-004-L1",
            "titre": "Lot 1",
            "equipe": "Socle",
            "debut": "2027-T2",
            "duree": 1,
            "fin": "2027-T2",
            "horsFenetre": false,
            "avantDemarrage": true,
            "rang": 0,
            "nonTenu": "rouge"
          },
          {
            "noeud": "INI-004-L2",
            "initiative": "INI-004",
            "lot": "INI-004-L2",
            "titre": "Lot 2",
            "equipe": "Facturation",
            "debut": "2027-T3",
            "duree": 2,
            "fin": "2027-T4",
            "horsFenetre": false,
            "avantDemarrage": false,
            "rang": 0,
            "nonTenu": null
          },
          {
            "noeud": "INI-004-L3",
            "initiative": "INI-004",
            "lot": "INI-004-L3",
            "titre": "Lot 3",
            "equipe": null,
            "debut": "2028-T1",
            "duree": 1,
            "fin": "2028-T1",
            "horsFenetre": false,
            "avantDemarrage": false,
            "rang": 0,
            "nonTenu": null
          },
          {
            "noeud": "INI-012",
            "initiative": "INI-012",
            "lot": null,
            "titre": "Initiative INI-012",
            "equipe": null,
            "debut": "2027-T1",
            "duree": 3,
            "fin": "2027-T3",
            "horsFenetre": false,
            "avantDemarrage": false,
            "rang": 0,
            "nonTenu": null
          }
        ]
      },
      {
        "portefeuille": "finance",
        "noeuds": [
          {
            "noeud": "INI-041-L1",
            "initiative": "INI-041",
            "lot": "INI-041-L1",
            "titre": "Lot 1",
            "equipe": "Paiement",
            "debut": "2027-T2",
            "duree": 1,
            "fin": "2027-T2",
            "horsFenetre": false,
            "avantDemarrage": false,
            "rang": 0,
            "nonTenu": null
          },
          {
            "noeud": "INI-043",
            "initiative": "INI-043",
            "lot": null,
            "titre": "Initiative INI-043",
            "equipe": null,
            "debut": "2027-T1",
            "duree": 4,
            "fin": "2027-T4",
            "horsFenetre": false,
            "avantDemarrage": false,
            "rang": 0,
            "nonTenu": null
          }
        ]
      },
      {
        "portefeuille": null,
        "noeuds": [
          {
            "noeud": "INI-060",
            "initiative": "INI-060",
            "lot": null,
            "titre": "Initiative INI-060",
            "equipe": null,
            "debut": "2027-T4",
            "duree": 1,
            "fin": "2027-T4",
            "horsFenetre": false,
            "avantDemarrage": false,
            "rang": 0,
            "nonTenu": null
          }
        ]
      }
    ],
    "liens": [
      {
        "id": "INI-004>INI-041",
        "attend": "INI-004-L1",
        "attendTitre": "Initiative INI-004",
        "fournit": "INI-041-L1",
        "cible": "INI-041",
        "cibleTitre": "Initiative INI-041",
        "nature": "fin_debut",
        "criticite": "bloquante",
        "etat": "non_tenue",
        "niveau": "rouge",
        "ecartTrimestres": 1,
        "dateTenable": "2027-T3"
      }
    ]
  },
  "capacitaire": {
    "etp": null,
    "groupes": [
      {
        "portefeuille": "digital",
        "libelle": "Digital",
        "capacite": 2,
        "trimestres": [
          {
            "charge": 0,
            "capacite": 2,
            "pourcentage": 0,
            "niveau": null
          },
          {
            "charge": 1,
            "capacite": 2,
            "pourcentage": 50,
            "niveau": "normal"
          },
          {
            "charge": 0,
            "capacite": 2,
            "pourcentage": 0,
            "niveau": null
          },
          {
            "charge": 0,
            "capacite": 2,
            "pourcentage": 0,
            "niveau": null
          },
          {
            "charge": 0,
            "capacite": 2,
            "pourcentage": 0,
            "niveau": null
          },
          {
            "charge": 0,
            "capacite": 2,
            "pourcentage": 0,
            "niveau": null
          },
          {
            "charge": 0,
            "capacite": 2,
            "pourcentage": 0,
            "niveau": null
          },
          {
            "charge": 0,
            "capacite": 2,
            "pourcentage": 0,
            "niveau": null
          }
        ],
        "equipes": [
          {
            "equipe": "socle",
            "libelle": "Socle",
            "portefeuille": "digital",
            "personnes": 2,
            "active": true,
            "trimestres": [
              {
                "charge": 0,
                "capacite": 2,
                "pourcentage": 0,
                "niveau": null
              },
              {
                "charge": 1,
                "capacite": 2,
                "pourcentage": 50,
                "niveau": "normal"
              },
              {
                "charge": 0,
                "capacite": 2,
                "pourcentage": 0,
                "niveau": null
              },
              {
                "charge": 0,
                "capacite": 2,
                "pourcentage": 0,
                "niveau": null
              },
              {
                "charge": 0,
                "capacite": 2,
                "pourcentage": 0,
                "niveau": null
              },
              {
                "charge": 0,
                "capacite": 2,
                "pourcentage": 0,
                "niveau": null
              },
              {
                "charge": 0,
                "capacite": 2,
                "pourcentage": 0,
                "niveau": null
              },
              {
                "charge": 0,
                "capacite": 2,
                "pourcentage": 0,
                "niveau": null
              }
            ]
          }
        ]
      },
      {
        "portefeuille": "finance",
        "libelle": "Finance",
        "capacite": 1,
        "trimestres": [
          {
            "charge": 0,
            "capacite": 1,
            "pourcentage": 0,
            "niveau": null
          },
          {
            "charge": 1,
            "capacite": 1,
            "pourcentage": 100,
            "niveau": "normal"
          },
          {
            "charge": 0,
            "capacite": 1,
            "pourcentage": 0,
            "niveau": null
          },
          {
            "charge": 0,
            "capacite": 1,
            "pourcentage": 0,
            "niveau": null
          },
          {
            "charge": 0,
            "capacite": 1,
            "pourcentage": 0,
            "niveau": null
          },
          {
            "charge": 0,
            "capacite": 1,
            "pourcentage": 0,
            "niveau": null
          },
          {
            "charge": 0,
            "capacite": 1,
            "pourcentage": 0,
            "niveau": null
          },
          {
            "charge": 0,
            "capacite": 1,
            "pourcentage": 0,
            "niveau": null
          }
        ],
        "equipes": [
          {
            "equipe": "paiement",
            "libelle": "Paiement",
            "portefeuille": "finance",
            "personnes": 1,
            "active": true,
            "trimestres": [
              {
                "charge": 0,
                "capacite": 1,
                "pourcentage": 0,
                "niveau": null
              },
              {
                "charge": 1,
                "capacite": 1,
                "pourcentage": 100,
                "niveau": "normal"
              },
              {
                "charge": 0,
                "capacite": 1,
                "pourcentage": 0,
                "niveau": null
              },
              {
                "charge": 0,
                "capacite": 1,
                "pourcentage": 0,
                "niveau": null
              },
              {
                "charge": 0,
                "capacite": 1,
                "pourcentage": 0,
                "niveau": null
              },
              {
                "charge": 0,
                "capacite": 1,
                "pourcentage": 0,
                "niveau": null
              },
              {
                "charge": 0,
                "capacite": 1,
                "pourcentage": 0,
                "niveau": null
              },
              {
                "charge": 0,
                "capacite": 1,
                "pourcentage": 0,
                "niveau": null
              }
            ]
          }
        ]
      },
      {
        "portefeuille": null,
        "libelle": null,
        "capacite": 1,
        "trimestres": [
          {
            "charge": 0,
            "capacite": 1,
            "pourcentage": 0,
            "niveau": null
          },
          {
            "charge": 0,
            "capacite": 1,
            "pourcentage": 0,
            "niveau": null
          },
          {
            "charge": 0,
            "capacite": 1,
            "pourcentage": 0,
            "niveau": null
          },
          {
            "charge": 0,
            "capacite": 1,
            "pourcentage": 0,
            "niveau": null
          },
          {
            "charge": 0,
            "capacite": 1,
            "pourcentage": 0,
            "niveau": null
          },
          {
            "charge": 0,
            "capacite": 1,
            "pourcentage": 0,
            "niveau": null
          },
          {
            "charge": 0,
            "capacite": 1,
            "pourcentage": 0,
            "niveau": null
          },
          {
            "charge": 0,
            "capacite": 1,
            "pourcentage": 0,
            "niveau": null
          }
        ],
        "equipes": [
          {
            "equipe": "securite",
            "libelle": "Sécurité",
            "portefeuille": null,
            "personnes": 1,
            "active": true,
            "trimestres": [
              {
                "charge": 0,
                "capacite": 1,
                "pourcentage": 0,
                "niveau": null
              },
              {
                "charge": 0,
                "capacite": 1,
                "pourcentage": 0,
                "niveau": null
              },
              {
                "charge": 0,
                "capacite": 1,
                "pourcentage": 0,
                "niveau": null
              },
              {
                "charge": 0,
                "capacite": 1,
                "pourcentage": 0,
                "niveau": null
              },
              {
                "charge": 0,
                "capacite": 1,
                "pourcentage": 0,
                "niveau": null
              },
              {
                "charge": 0,
                "capacite": 1,
                "pourcentage": 0,
                "niveau": null
              },
              {
                "charge": 0,
                "capacite": 1,
                "pourcentage": 0,
                "niveau": null
              },
              {
                "charge": 0,
                "capacite": 1,
                "pourcentage": 0,
                "niveau": null
              }
            ]
          }
        ]
      }
    ],
    "sansEquipe": [
      {
        "charge": 2,
        "capacite": null,
        "pourcentage": null,
        "niveau": null
      },
      {
        "charge": 2,
        "capacite": null,
        "pourcentage": null,
        "niveau": null
      },
      {
        "charge": 2,
        "capacite": null,
        "pourcentage": null,
        "niveau": null
      },
      {
        "charge": 2,
        "capacite": null,
        "pourcentage": null,
        "niveau": null
      },
      {
        "charge": 1,
        "capacite": null,
        "pourcentage": null,
        "niveau": null
      },
      {
        "charge": 0,
        "capacite": null,
        "pourcentage": null,
        "niveau": null
      },
      {
        "charge": 0,
        "capacite": null,
        "pourcentage": null,
        "niveau": null
      },
      {
        "charge": 0,
        "capacite": null,
        "pourcentage": null,
        "niveau": null
      }
    ],
    "nonReconnues": [
      {
        "texte": "Facturation",
        "trimestres": [
          {
            "charge": 0,
            "capacite": null,
            "pourcentage": null,
            "niveau": null
          },
          {
            "charge": 0,
            "capacite": null,
            "pourcentage": null,
            "niveau": null
          },
          {
            "charge": 1,
            "capacite": null,
            "pourcentage": null,
            "niveau": null
          },
          {
            "charge": 1,
            "capacite": null,
            "pourcentage": null,
            "niveau": null
          },
          {
            "charge": 0,
            "capacite": null,
            "pourcentage": null,
            "niveau": null
          },
          {
            "charge": 0,
            "capacite": null,
            "pourcentage": null,
            "niveau": null
          },
          {
            "charge": 0,
            "capacite": null,
            "pourcentage": null,
            "niveau": null
          },
          {
            "charge": 0,
            "capacite": null,
            "pourcentage": null,
            "niveau": null
          }
        ]
      }
    ]
  }
}

export const roadmapSansCapacite: LectureRoadmapApi = {
  "fenetre": {
    "annee": 2027,
    "trimestres": [
      "2027-T1",
      "2027-T2",
      "2027-T3",
      "2027-T4",
      "2028-T1",
      "2028-T2",
      "2028-T3",
      "2028-T4"
    ],
    "annees": []
  },
  "budget": {
    "exercice": "EXE-2027",
    "annee": 2027,
    "nonRetenues": false,
    "nonRetenuesMasquees": 2,
    "exercices": [
      {
        "id": "EXE-2027",
        "annee": 2027,
        "statut": "ouvert"
      }
    ]
  },
  "bandes": [
    {
      "genre": "portefeuille",
      "code": "digital",
      "lignes": [
        {
          "initiative": "INI-012",
          "titre": "Initiative INI-012",
          "portefeuille": "digital",
          "priorite": "p2",
          "teinte": 1,
          "debut": "2027-T1",
          "duree": 3,
          "fin": "2027-T3",
          "horsFenetre": false,
          "situation": "projetee",
          "montantExercice": 450000,
          "montantTotal": 450000,
          "dependances": null,
          "lots": []
        },
        {
          "initiative": "INI-004",
          "titre": "Initiative INI-004",
          "portefeuille": "digital",
          "priorite": "p1",
          "teinte": 1,
          "debut": "2027-T3",
          "duree": 4,
          "fin": "2028-T2",
          "horsFenetre": false,
          "situation": "retenue",
          "montantExercice": 300000,
          "montantTotal": 600000,
          "dependances": {
            "nombre": 1,
            "niveau": "rouge"
          },
          "lots": [
            {
              "lot": "INI-004-L1",
              "titre": "Lot 1",
              "statut": "a_planifier",
              "equipe": "Socle",
              "debut": "2027-T2",
              "duree": 1,
              "fin": "2027-T2",
              "aLaSuite": false,
              "suiteDe": null,
              "avantDemarrage": true,
              "horsFenetre": false
            },
            {
              "lot": "INI-004-L2",
              "titre": "Lot 2",
              "statut": "a_planifier",
              "equipe": "Facturation",
              "debut": "2027-T3",
              "duree": 2,
              "fin": "2027-T4",
              "aLaSuite": true,
              "suiteDe": "INI-004-L1",
              "avantDemarrage": false,
              "horsFenetre": false
            },
            {
              "lot": "INI-004-L3",
              "titre": "Lot 3",
              "statut": "a_planifier",
              "equipe": null,
              "debut": "2028-T1",
              "duree": 1,
              "fin": "2028-T1",
              "aLaSuite": true,
              "suiteDe": "INI-004-L2",
              "avantDemarrage": false,
              "horsFenetre": false
            }
          ]
        }
      ]
    },
    {
      "genre": "portefeuille",
      "code": "finance",
      "lignes": [
        {
          "initiative": "INI-041",
          "titre": "Initiative INI-041",
          "portefeuille": "finance",
          "priorite": "p1",
          "teinte": 2,
          "debut": "2027-T2",
          "duree": 5,
          "fin": "2028-T2",
          "horsFenetre": false,
          "situation": "projetee",
          "montantExercice": 180000,
          "montantTotal": 300000,
          "dependances": null,
          "lots": [
            {
              "lot": "INI-041-L1",
              "titre": "Lot 1",
              "statut": "a_planifier",
              "equipe": "Paiement",
              "debut": "2027-T2",
              "duree": 1,
              "fin": "2027-T2",
              "aLaSuite": true,
              "suiteDe": null,
              "avantDemarrage": false,
              "horsFenetre": false
            }
          ]
        }
      ]
    }
  ],
  "aDater": [
    {
      "initiative": "INI-050",
      "titre": "Initiative INI-050",
      "portefeuille": "data",
      "priorite": "p2",
      "dateSouhaitee": "2028-T1",
      "situation": "projetee"
    }
  ],
  "metro": {
    "bandes": [
      {
        "portefeuille": "digital",
        "noeuds": [
          {
            "noeud": "INI-004-L1",
            "initiative": "INI-004",
            "lot": "INI-004-L1",
            "titre": "Lot 1",
            "equipe": "Socle",
            "debut": "2027-T2",
            "duree": 1,
            "fin": "2027-T2",
            "horsFenetre": false,
            "avantDemarrage": true,
            "rang": 0,
            "nonTenu": "rouge"
          },
          {
            "noeud": "INI-004-L2",
            "initiative": "INI-004",
            "lot": "INI-004-L2",
            "titre": "Lot 2",
            "equipe": "Facturation",
            "debut": "2027-T3",
            "duree": 2,
            "fin": "2027-T4",
            "horsFenetre": false,
            "avantDemarrage": false,
            "rang": 0,
            "nonTenu": null
          },
          {
            "noeud": "INI-004-L3",
            "initiative": "INI-004",
            "lot": "INI-004-L3",
            "titre": "Lot 3",
            "equipe": null,
            "debut": "2028-T1",
            "duree": 1,
            "fin": "2028-T1",
            "horsFenetre": false,
            "avantDemarrage": false,
            "rang": 0,
            "nonTenu": null
          },
          {
            "noeud": "INI-012",
            "initiative": "INI-012",
            "lot": null,
            "titre": "Initiative INI-012",
            "equipe": null,
            "debut": "2027-T1",
            "duree": 3,
            "fin": "2027-T3",
            "horsFenetre": false,
            "avantDemarrage": false,
            "rang": 0,
            "nonTenu": null
          }
        ]
      },
      {
        "portefeuille": "finance",
        "noeuds": [
          {
            "noeud": "INI-041-L1",
            "initiative": "INI-041",
            "lot": "INI-041-L1",
            "titre": "Lot 1",
            "equipe": "Paiement",
            "debut": "2027-T2",
            "duree": 1,
            "fin": "2027-T2",
            "horsFenetre": false,
            "avantDemarrage": false,
            "rang": 0,
            "nonTenu": null
          }
        ]
      }
    ],
    "liens": [
      {
        "id": "INI-004>INI-041",
        "attend": "INI-004-L1",
        "attendTitre": "Initiative INI-004",
        "fournit": "INI-041-L1",
        "cible": "INI-041",
        "cibleTitre": "Initiative INI-041",
        "nature": "fin_debut",
        "criticite": "bloquante",
        "etat": "non_tenue",
        "niveau": "rouge",
        "ecartTrimestres": 1,
        "dateTenable": "2027-T3"
      }
    ]
  },
  "capacitaire": {
    "etp": null,
    "groupes": [
      {
        "portefeuille": "digital",
        "libelle": "Digital",
        "capacite": 2,
        "trimestres": [
          {
            "charge": 0,
            "capacite": 2,
            "pourcentage": 0,
            "niveau": null
          },
          {
            "charge": 1,
            "capacite": 2,
            "pourcentage": 50,
            "niveau": "normal"
          },
          {
            "charge": 0,
            "capacite": 2,
            "pourcentage": 0,
            "niveau": null
          },
          {
            "charge": 0,
            "capacite": 2,
            "pourcentage": 0,
            "niveau": null
          },
          {
            "charge": 0,
            "capacite": 2,
            "pourcentage": 0,
            "niveau": null
          },
          {
            "charge": 0,
            "capacite": 2,
            "pourcentage": 0,
            "niveau": null
          },
          {
            "charge": 0,
            "capacite": 2,
            "pourcentage": 0,
            "niveau": null
          },
          {
            "charge": 0,
            "capacite": 2,
            "pourcentage": 0,
            "niveau": null
          }
        ],
        "equipes": [
          {
            "equipe": "socle",
            "libelle": "Socle",
            "portefeuille": "digital",
            "personnes": 2,
            "active": true,
            "trimestres": [
              {
                "charge": 0,
                "capacite": 2,
                "pourcentage": 0,
                "niveau": null
              },
              {
                "charge": 1,
                "capacite": 2,
                "pourcentage": 50,
                "niveau": "normal"
              },
              {
                "charge": 0,
                "capacite": 2,
                "pourcentage": 0,
                "niveau": null
              },
              {
                "charge": 0,
                "capacite": 2,
                "pourcentage": 0,
                "niveau": null
              },
              {
                "charge": 0,
                "capacite": 2,
                "pourcentage": 0,
                "niveau": null
              },
              {
                "charge": 0,
                "capacite": 2,
                "pourcentage": 0,
                "niveau": null
              },
              {
                "charge": 0,
                "capacite": 2,
                "pourcentage": 0,
                "niveau": null
              },
              {
                "charge": 0,
                "capacite": 2,
                "pourcentage": 0,
                "niveau": null
              }
            ]
          }
        ]
      },
      {
        "portefeuille": "finance",
        "libelle": "Finance",
        "capacite": 1,
        "trimestres": [
          {
            "charge": 0,
            "capacite": 1,
            "pourcentage": 0,
            "niveau": null
          },
          {
            "charge": 1,
            "capacite": 1,
            "pourcentage": 100,
            "niveau": "normal"
          },
          {
            "charge": 0,
            "capacite": 1,
            "pourcentage": 0,
            "niveau": null
          },
          {
            "charge": 0,
            "capacite": 1,
            "pourcentage": 0,
            "niveau": null
          },
          {
            "charge": 0,
            "capacite": 1,
            "pourcentage": 0,
            "niveau": null
          },
          {
            "charge": 0,
            "capacite": 1,
            "pourcentage": 0,
            "niveau": null
          },
          {
            "charge": 0,
            "capacite": 1,
            "pourcentage": 0,
            "niveau": null
          },
          {
            "charge": 0,
            "capacite": 1,
            "pourcentage": 0,
            "niveau": null
          }
        ],
        "equipes": [
          {
            "equipe": "paiement",
            "libelle": "Paiement",
            "portefeuille": "finance",
            "personnes": 1,
            "active": true,
            "trimestres": [
              {
                "charge": 0,
                "capacite": 1,
                "pourcentage": 0,
                "niveau": null
              },
              {
                "charge": 1,
                "capacite": 1,
                "pourcentage": 100,
                "niveau": "normal"
              },
              {
                "charge": 0,
                "capacite": 1,
                "pourcentage": 0,
                "niveau": null
              },
              {
                "charge": 0,
                "capacite": 1,
                "pourcentage": 0,
                "niveau": null
              },
              {
                "charge": 0,
                "capacite": 1,
                "pourcentage": 0,
                "niveau": null
              },
              {
                "charge": 0,
                "capacite": 1,
                "pourcentage": 0,
                "niveau": null
              },
              {
                "charge": 0,
                "capacite": 1,
                "pourcentage": 0,
                "niveau": null
              },
              {
                "charge": 0,
                "capacite": 1,
                "pourcentage": 0,
                "niveau": null
              }
            ]
          }
        ]
      },
      {
        "portefeuille": null,
        "libelle": null,
        "capacite": 1,
        "trimestres": [
          {
            "charge": 0,
            "capacite": 1,
            "pourcentage": 0,
            "niveau": null
          },
          {
            "charge": 0,
            "capacite": 1,
            "pourcentage": 0,
            "niveau": null
          },
          {
            "charge": 0,
            "capacite": 1,
            "pourcentage": 0,
            "niveau": null
          },
          {
            "charge": 0,
            "capacite": 1,
            "pourcentage": 0,
            "niveau": null
          },
          {
            "charge": 0,
            "capacite": 1,
            "pourcentage": 0,
            "niveau": null
          },
          {
            "charge": 0,
            "capacite": 1,
            "pourcentage": 0,
            "niveau": null
          },
          {
            "charge": 0,
            "capacite": 1,
            "pourcentage": 0,
            "niveau": null
          },
          {
            "charge": 0,
            "capacite": 1,
            "pourcentage": 0,
            "niveau": null
          }
        ],
        "equipes": [
          {
            "equipe": "securite",
            "libelle": "Sécurité",
            "portefeuille": null,
            "personnes": 1,
            "active": true,
            "trimestres": [
              {
                "charge": 0,
                "capacite": 1,
                "pourcentage": 0,
                "niveau": null
              },
              {
                "charge": 0,
                "capacite": 1,
                "pourcentage": 0,
                "niveau": null
              },
              {
                "charge": 0,
                "capacite": 1,
                "pourcentage": 0,
                "niveau": null
              },
              {
                "charge": 0,
                "capacite": 1,
                "pourcentage": 0,
                "niveau": null
              },
              {
                "charge": 0,
                "capacite": 1,
                "pourcentage": 0,
                "niveau": null
              },
              {
                "charge": 0,
                "capacite": 1,
                "pourcentage": 0,
                "niveau": null
              },
              {
                "charge": 0,
                "capacite": 1,
                "pourcentage": 0,
                "niveau": null
              },
              {
                "charge": 0,
                "capacite": 1,
                "pourcentage": 0,
                "niveau": null
              }
            ]
          }
        ]
      }
    ],
    "sansEquipe": [
      {
        "charge": 3.57,
        "capacite": null,
        "pourcentage": null,
        "niveau": null
      },
      {
        "charge": 3.57,
        "capacite": null,
        "pourcentage": null,
        "niveau": null
      },
      {
        "charge": 3.57,
        "capacite": null,
        "pourcentage": null,
        "niveau": null
      },
      {
        "charge": 0,
        "capacite": null,
        "pourcentage": null,
        "niveau": null
      },
      {
        "charge": 1,
        "capacite": null,
        "pourcentage": null,
        "niveau": null
      },
      {
        "charge": 0,
        "capacite": null,
        "pourcentage": null,
        "niveau": null
      },
      {
        "charge": 0,
        "capacite": null,
        "pourcentage": null,
        "niveau": null
      },
      {
        "charge": 0,
        "capacite": null,
        "pourcentage": null,
        "niveau": null
      }
    ],
    "nonReconnues": [
      {
        "texte": "Facturation",
        "trimestres": [
          {
            "charge": 0,
            "capacite": null,
            "pourcentage": null,
            "niveau": null
          },
          {
            "charge": 0,
            "capacite": null,
            "pourcentage": null,
            "niveau": null
          },
          {
            "charge": 1,
            "capacite": null,
            "pourcentage": null,
            "niveau": null
          },
          {
            "charge": 1,
            "capacite": null,
            "pourcentage": null,
            "niveau": null
          },
          {
            "charge": 0,
            "capacite": null,
            "pourcentage": null,
            "niveau": null
          },
          {
            "charge": 0,
            "capacite": null,
            "pourcentage": null,
            "niveau": null
          },
          {
            "charge": 0,
            "capacite": null,
            "pourcentage": null,
            "niveau": null
          },
          {
            "charge": 0,
            "capacite": null,
            "pourcentage": null,
            "niveau": null
          }
        ]
      }
    ]
  }
}
