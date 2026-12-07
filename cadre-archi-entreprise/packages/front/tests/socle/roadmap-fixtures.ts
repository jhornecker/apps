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
              "equipe": "Paiement",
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
          "dependances": null,
          "lots": [
            {
              "lot": "INI-041-L1",
              "titre": "Lot 1",
              "statut": "a_planifier",
              "equipe": "Socle",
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
        "lignes": 2,
        "lignesMetro": 1,
        "barres": [
          {
            "initiative": "INI-004",
            "titre": "Initiative INI-004",
            "debut": "2027-T3",
            "duree": 4,
            "fin": "2028-T2",
            "ligne": 1,
            "ligneMetro": 0,
            "horsFenetre": false,
            "nonTenu": "rouge",
            "adherences": 0,
            "enRelation": true
          },
          {
            "initiative": "INI-012",
            "titre": "Initiative INI-012",
            "debut": "2027-T1",
            "duree": 3,
            "fin": "2027-T3",
            "ligne": 0,
            "ligneMetro": -1,
            "horsFenetre": false,
            "nonTenu": null,
            "adherences": 0,
            "enRelation": false
          }
        ]
      },
      {
        "portefeuille": "finance",
        "lignes": 1,
        "lignesMetro": 1,
        "barres": [
          {
            "initiative": "INI-041",
            "titre": "Initiative INI-041",
            "debut": "2027-T2",
            "duree": 5,
            "fin": "2028-T2",
            "ligne": 0,
            "ligneMetro": 0,
            "horsFenetre": false,
            "nonTenu": null,
            "adherences": 0,
            "enRelation": true
          }
        ]
      }
    ],
    "correspondances": [
      {
        "cle": "INI-041>INI-004",
        "fournit": "INI-041",
        "attend": "INI-004",
        "fournitPortefeuille": "finance",
        "attendPortefeuille": "digital",
        "source": "INI-004",
        "cible": "INI-041",
        "nature": "fin_debut",
        "criticite": "bloquante",
        "etat": "non_tenue",
        "niveau": "rouge",
        "ecartTrimestres": 1,
        "ecartMois": 3,
        "dateTenable": "2027-T3",
        "margeTrimestres": null,
        "margeMois": null,
        "finFournit": "2027-T2",
        "debutAttend": "2027-T2",
        "decision": null,
        "fournitTitre": "Initiative INI-041",
        "attendTitre": "Initiative INI-004",
        "ecartJours": 90
      }
    ],
    "noeuds": [],
    "masquees": 1
  },
  "capacitaire": {
    "etp": {
      "exercice": "EXE-2027",
      "campagne": "EXE-2027-A"
    },
    "equipes": [
      {
        "equipe": "Paiement",
        "trimestres": [
          0,
          0,
          1,
          1,
          0,
          0,
          0,
          0
        ]
      },
      {
        "equipe": "Socle",
        "trimestres": [
          0,
          2,
          0,
          0,
          0,
          0,
          0,
          0
        ]
      },
      {
        "equipe": null,
        "trimestres": [
          0,
          0,
          0,
          0,
          1,
          0,
          0,
          0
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
              "equipe": "Paiement",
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
          "dependances": null,
          "lots": [
            {
              "lot": "INI-041-L1",
              "titre": "Lot 1",
              "statut": "a_planifier",
              "equipe": "Socle",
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
        "lignes": 2,
        "lignesMetro": 1,
        "barres": [
          {
            "initiative": "INI-004",
            "titre": "Initiative INI-004",
            "debut": "2027-T3",
            "duree": 4,
            "fin": "2028-T2",
            "ligne": 1,
            "ligneMetro": 0,
            "horsFenetre": false,
            "nonTenu": "rouge",
            "adherences": 0,
            "enRelation": true
          },
          {
            "initiative": "INI-012",
            "titre": "Initiative INI-012",
            "debut": "2027-T1",
            "duree": 3,
            "fin": "2027-T3",
            "ligne": 0,
            "ligneMetro": -1,
            "horsFenetre": false,
            "nonTenu": null,
            "adherences": 0,
            "enRelation": false
          }
        ]
      },
      {
        "portefeuille": "finance",
        "lignes": 2,
        "lignesMetro": 1,
        "barres": [
          {
            "initiative": "INI-041",
            "titre": "Initiative INI-041",
            "debut": "2027-T2",
            "duree": 5,
            "fin": "2028-T2",
            "ligne": 1,
            "ligneMetro": 0,
            "horsFenetre": false,
            "nonTenu": null,
            "adherences": 0,
            "enRelation": true
          },
          {
            "initiative": "INI-043",
            "titre": "Initiative INI-043",
            "debut": "2027-T1",
            "duree": 4,
            "fin": "2027-T4",
            "ligne": 0,
            "ligneMetro": -1,
            "horsFenetre": false,
            "nonTenu": null,
            "adherences": 0,
            "enRelation": false
          }
        ]
      }
    ],
    "correspondances": [
      {
        "cle": "INI-041>INI-004",
        "fournit": "INI-041",
        "attend": "INI-004",
        "fournitPortefeuille": "finance",
        "attendPortefeuille": "digital",
        "source": "INI-004",
        "cible": "INI-041",
        "nature": "fin_debut",
        "criticite": "bloquante",
        "etat": "non_tenue",
        "niveau": "rouge",
        "ecartTrimestres": 1,
        "ecartMois": 3,
        "dateTenable": "2027-T3",
        "margeTrimestres": null,
        "margeMois": null,
        "finFournit": "2027-T2",
        "debutAttend": "2027-T2",
        "decision": null,
        "fournitTitre": "Initiative INI-041",
        "attendTitre": "Initiative INI-004",
        "ecartJours": 90
      }
    ],
    "noeuds": [],
    "masquees": 2
  },
  "capacitaire": {
    "etp": {
      "exercice": "EXE-2027",
      "campagne": "EXE-2027-A"
    },
    "equipes": [
      {
        "equipe": "Paiement",
        "trimestres": [
          0,
          0,
          1,
          1,
          0,
          0,
          0,
          0
        ]
      },
      {
        "equipe": "Socle",
        "trimestres": [
          0,
          2,
          0,
          0,
          0,
          0,
          0,
          0
        ]
      },
      {
        "equipe": null,
        "trimestres": [
          0,
          0,
          0,
          0,
          1,
          0,
          0,
          0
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
          "dependances": null,
          "lots": [
            {
              "lot": "INI-041-L1",
              "titre": "Lot 1",
              "statut": "a_planifier",
              "equipe": "Socle",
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
              "equipe": "Paiement",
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
        "lignes": 2,
        "lignesMetro": 1,
        "barres": [
          {
            "initiative": "INI-004",
            "titre": "Initiative INI-004",
            "debut": "2027-T3",
            "duree": 4,
            "fin": "2028-T2",
            "ligne": 1,
            "ligneMetro": 0,
            "horsFenetre": false,
            "nonTenu": "rouge",
            "adherences": 0,
            "enRelation": true
          },
          {
            "initiative": "INI-012",
            "titre": "Initiative INI-012",
            "debut": "2027-T1",
            "duree": 3,
            "fin": "2027-T3",
            "ligne": 0,
            "ligneMetro": -1,
            "horsFenetre": false,
            "nonTenu": null,
            "adherences": 0,
            "enRelation": false
          }
        ]
      },
      {
        "portefeuille": "finance",
        "lignes": 2,
        "lignesMetro": 1,
        "barres": [
          {
            "initiative": "INI-041",
            "titre": "Initiative INI-041",
            "debut": "2027-T2",
            "duree": 5,
            "fin": "2028-T2",
            "ligne": 1,
            "ligneMetro": 0,
            "horsFenetre": false,
            "nonTenu": null,
            "adherences": 0,
            "enRelation": true
          },
          {
            "initiative": "INI-043",
            "titre": "Initiative INI-043",
            "debut": "2027-T1",
            "duree": 4,
            "fin": "2027-T4",
            "ligne": 0,
            "ligneMetro": -1,
            "horsFenetre": false,
            "nonTenu": null,
            "adherences": 0,
            "enRelation": false
          }
        ]
      }
    ],
    "correspondances": [
      {
        "cle": "INI-041>INI-004",
        "fournit": "INI-041",
        "attend": "INI-004",
        "fournitPortefeuille": "finance",
        "attendPortefeuille": "digital",
        "source": "INI-004",
        "cible": "INI-041",
        "nature": "fin_debut",
        "criticite": "bloquante",
        "etat": "non_tenue",
        "niveau": "rouge",
        "ecartTrimestres": 1,
        "ecartMois": 3,
        "dateTenable": "2027-T3",
        "margeTrimestres": null,
        "margeMois": null,
        "finFournit": "2027-T2",
        "debutAttend": "2027-T2",
        "decision": null,
        "fournitTitre": "Initiative INI-041",
        "attendTitre": "Initiative INI-004",
        "ecartJours": 90
      }
    ],
    "noeuds": [],
    "masquees": 2
  },
  "capacitaire": {
    "etp": null,
    "equipes": [
      {
        "equipe": "Paiement",
        "trimestres": [
          0,
          0,
          1,
          1,
          0,
          0,
          0,
          0
        ]
      },
      {
        "equipe": "Socle",
        "trimestres": [
          0,
          2,
          0,
          0,
          0,
          0,
          0,
          0
        ]
      },
      {
        "equipe": null,
        "trimestres": [
          0,
          0,
          0,
          0,
          1,
          0,
          0,
          0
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
              "equipe": "Paiement",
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
          "dependances": null,
          "lots": [
            {
              "lot": "INI-041-L1",
              "titre": "Lot 1",
              "statut": "a_planifier",
              "equipe": "Socle",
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
        "lignes": 2,
        "lignesMetro": 1,
        "barres": [
          {
            "initiative": "INI-004",
            "titre": "Initiative INI-004",
            "debut": "2027-T3",
            "duree": 4,
            "fin": "2028-T2",
            "ligne": 1,
            "ligneMetro": 0,
            "horsFenetre": false,
            "nonTenu": "rouge",
            "adherences": 0,
            "enRelation": true
          },
          {
            "initiative": "INI-012",
            "titre": "Initiative INI-012",
            "debut": "2027-T1",
            "duree": 3,
            "fin": "2027-T3",
            "ligne": 0,
            "ligneMetro": -1,
            "horsFenetre": false,
            "nonTenu": null,
            "adherences": 0,
            "enRelation": false
          }
        ]
      },
      {
        "portefeuille": "finance",
        "lignes": 1,
        "lignesMetro": 1,
        "barres": [
          {
            "initiative": "INI-041",
            "titre": "Initiative INI-041",
            "debut": "2027-T2",
            "duree": 5,
            "fin": "2028-T2",
            "ligne": 0,
            "ligneMetro": 0,
            "horsFenetre": false,
            "nonTenu": null,
            "adherences": 0,
            "enRelation": true
          }
        ]
      }
    ],
    "correspondances": [
      {
        "cle": "INI-041>INI-004",
        "fournit": "INI-041",
        "attend": "INI-004",
        "fournitPortefeuille": "finance",
        "attendPortefeuille": "digital",
        "source": "INI-004",
        "cible": "INI-041",
        "nature": "fin_debut",
        "criticite": "bloquante",
        "etat": "non_tenue",
        "niveau": "rouge",
        "ecartTrimestres": 1,
        "ecartMois": 3,
        "dateTenable": "2027-T3",
        "margeTrimestres": null,
        "margeMois": null,
        "finFournit": "2027-T2",
        "debutAttend": "2027-T2",
        "decision": null,
        "fournitTitre": "Initiative INI-041",
        "attendTitre": "Initiative INI-004",
        "ecartJours": 90
      }
    ],
    "noeuds": [],
    "masquees": 1
  },
  "capacitaire": {
    "etp": null,
    "equipes": [
      {
        "equipe": "Paiement",
        "trimestres": [
          0,
          0,
          1,
          1,
          0,
          0,
          0,
          0
        ]
      },
      {
        "equipe": "Socle",
        "trimestres": [
          0,
          2,
          0,
          0,
          0,
          0,
          0,
          0
        ]
      },
      {
        "equipe": null,
        "trimestres": [
          0,
          0,
          0,
          0,
          1,
          0,
          0,
          0
        ]
      }
    ]
  }
}
