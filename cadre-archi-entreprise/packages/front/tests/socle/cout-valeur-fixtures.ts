// Généré par packages/application/tests/cout-valeur-fixtures.test.ts (sorties des requêtes sur le portefeuille fictif) : ne pas modifier à la main.
import type { CoutValeurApi } from '~/utils/cout-valeur'
import type { FicheArbitrageApi } from '~/utils/fiche-arbitrage'
import type { GrilleCampagneApi } from '~/utils/grille-campagne'

export const t1: CoutValeurApi = {
  "campagne": "EXE-2027-T1",
  "nature": "periode",
  "portefeuilles": [
    "dig",
    "dat"
  ],
  "ordrePortefeuilles": [
    "dig",
    "fin",
    "dat"
  ],
  "portefeuille": null,
  "seuilValeur": 3,
  "medianeCout": 600000,
  "effectifs": {
    "quick_wins": 2,
    "projets_majeurs": 2,
    "petits_gains": 1,
    "a_questionner": 1
  },
  "points": [
    {
      "initiative": "INI-001",
      "titre": "Portail self-service distributeurs",
      "portefeuille": "dig",
      "cout": 3100000,
      "dedans": true,
      "situation": "retenue",
      "valeur": 3.5,
      "notes": {
        "valeurMetier": 4,
        "urgence": 3,
        "reductionRisque": 2,
        "effetLevier": 5
      },
      "comptees": 4,
      "quadrant": "projets_majeurs"
    },
    {
      "initiative": "INI-006",
      "titre": "Référentiel client unique",
      "portefeuille": "dat",
      "cout": 1400000,
      "dedans": true,
      "situation": "retenue",
      "valeur": 3.5,
      "notes": {
        "valeurMetier": 4,
        "urgence": 3,
        "reductionRisque": 3,
        "effetLevier": 4
      },
      "comptees": 4,
      "quadrant": "projets_majeurs"
    },
    {
      "initiative": "INI-012",
      "titre": "Signature électronique des contrats",
      "portefeuille": "dig",
      "cout": 900000,
      "dedans": true,
      "situation": "retenue",
      "valeur": 2.3,
      "notes": {
        "valeurMetier": 2,
        "urgence": 3,
        "reductionRisque": 2,
        "effetLevier": 2
      },
      "comptees": 4,
      "quadrant": "a_questionner"
    },
    {
      "initiative": "INI-015",
      "titre": "Tableau de bord du risque",
      "portefeuille": "dat",
      "cout": 400000,
      "dedans": true,
      "situation": "retenue",
      "valeur": 3,
      "notes": {
        "valeurMetier": 4,
        "urgence": 3,
        "reductionRisque": 3,
        "effetLevier": 2
      },
      "comptees": 4,
      "quadrant": "quick_wins"
    },
    {
      "initiative": "INI-018",
      "titre": "Mobilité des équipes terrain",
      "portefeuille": "dig",
      "cout": 520000,
      "dedans": true,
      "situation": "retenue",
      "valeur": 2,
      "notes": {
        "valeurMetier": 3,
        "urgence": 2,
        "reductionRisque": 1,
        "effetLevier": 2
      },
      "comptees": 4,
      "quadrant": "petits_gains"
    },
    {
      "initiative": "INI-020",
      "titre": "Socle data lake",
      "portefeuille": "dat",
      "cout": 600000,
      "dedans": false,
      "situation": "non_retenue",
      "valeur": 3.5,
      "notes": {
        "valeurMetier": 3,
        "urgence": 4,
        "reductionRisque": 3,
        "effetLevier": 4
      },
      "comptees": 4,
      "quadrant": "quick_wins"
    }
  ],
  "nonPlacees": [
    {
      "initiative": "INI-024",
      "titre": "Assistant conversationnel client",
      "portefeuille": "dig",
      "cout": 210000,
      "dedans": false,
      "situation": "non_retenue"
    }
  ]
}

export const t1Digital: CoutValeurApi = {
  "campagne": "EXE-2027-T1",
  "nature": "periode",
  "portefeuilles": [
    "dig",
    "dat"
  ],
  "ordrePortefeuilles": [
    "dig",
    "fin",
    "dat"
  ],
  "portefeuille": "dig",
  "seuilValeur": 3,
  "medianeCout": 900000,
  "effectifs": {
    "quick_wins": 0,
    "projets_majeurs": 1,
    "petits_gains": 2,
    "a_questionner": 0
  },
  "points": [
    {
      "initiative": "INI-001",
      "titre": "Portail self-service distributeurs",
      "portefeuille": "dig",
      "cout": 3100000,
      "dedans": true,
      "situation": "retenue",
      "valeur": 3.5,
      "notes": {
        "valeurMetier": 4,
        "urgence": 3,
        "reductionRisque": 2,
        "effetLevier": 5
      },
      "comptees": 4,
      "quadrant": "projets_majeurs"
    },
    {
      "initiative": "INI-012",
      "titre": "Signature électronique des contrats",
      "portefeuille": "dig",
      "cout": 900000,
      "dedans": true,
      "situation": "retenue",
      "valeur": 2.3,
      "notes": {
        "valeurMetier": 2,
        "urgence": 3,
        "reductionRisque": 2,
        "effetLevier": 2
      },
      "comptees": 4,
      "quadrant": "petits_gains"
    },
    {
      "initiative": "INI-018",
      "titre": "Mobilité des équipes terrain",
      "portefeuille": "dig",
      "cout": 520000,
      "dedans": true,
      "situation": "retenue",
      "valeur": 2,
      "notes": {
        "valeurMetier": 3,
        "urgence": 2,
        "reductionRisque": 1,
        "effetLevier": 2
      },
      "comptees": 4,
      "quadrant": "petits_gains"
    }
  ],
  "nonPlacees": [
    {
      "initiative": "INI-024",
      "titre": "Assistant conversationnel client",
      "portefeuille": "dig",
      "cout": 210000,
      "dedans": false,
      "situation": "non_retenue"
    }
  ]
}

export const annuelle: CoutValeurApi = {
  "campagne": "EXE-2027-A",
  "nature": "annuelle",
  "portefeuilles": [
    "dig",
    "fin",
    "dat"
  ],
  "ordrePortefeuilles": [
    "dig",
    "fin",
    "dat"
  ],
  "portefeuille": null,
  "seuilValeur": 3,
  "medianeCout": 600000,
  "effectifs": {
    "quick_wins": 2,
    "projets_majeurs": 3,
    "petits_gains": 2,
    "a_questionner": 1
  },
  "points": [
    {
      "initiative": "INI-001",
      "titre": "Portail self-service distributeurs",
      "portefeuille": "dig",
      "cout": 3100000,
      "dedans": true,
      "situation": "retenue",
      "valeur": 3.5,
      "notes": {
        "valeurMetier": 4,
        "urgence": 3,
        "reductionRisque": 2,
        "effetLevier": 5
      },
      "comptees": 4,
      "quadrant": "projets_majeurs"
    },
    {
      "initiative": "INI-006",
      "titre": "Référentiel client unique",
      "portefeuille": "dat",
      "cout": 1400000,
      "dedans": true,
      "situation": "retenue",
      "valeur": 3.5,
      "notes": {
        "valeurMetier": 4,
        "urgence": 3,
        "reductionRisque": 3,
        "effetLevier": 4
      },
      "comptees": 4,
      "quadrant": "projets_majeurs"
    },
    {
      "initiative": "INI-009",
      "titre": "Refonte de la facturation",
      "portefeuille": "fin",
      "cout": 1600000,
      "dedans": true,
      "situation": "retenue",
      "valeur": 3.8,
      "notes": {
        "valeurMetier": 4,
        "urgence": 5,
        "reductionRisque": 4,
        "effetLevier": 2
      },
      "comptees": 4,
      "quadrant": "projets_majeurs"
    },
    {
      "initiative": "INI-012",
      "titre": "Signature électronique des contrats",
      "portefeuille": "dig",
      "cout": 900000,
      "dedans": true,
      "situation": "retenue",
      "valeur": 2.3,
      "notes": {
        "valeurMetier": 2,
        "urgence": 3,
        "reductionRisque": 2,
        "effetLevier": 2
      },
      "comptees": 4,
      "quadrant": "a_questionner"
    },
    {
      "initiative": "INI-015",
      "titre": "Tableau de bord du risque",
      "portefeuille": "dat",
      "cout": 400000,
      "dedans": true,
      "situation": "retenue",
      "valeur": 3,
      "notes": {
        "valeurMetier": 4,
        "urgence": 3,
        "reductionRisque": 3,
        "effetLevier": 2
      },
      "comptees": 4,
      "quadrant": "quick_wins"
    },
    {
      "initiative": "INI-018",
      "titre": "Mobilité des équipes terrain",
      "portefeuille": "dig",
      "cout": 520000,
      "dedans": true,
      "situation": "retenue",
      "valeur": 2,
      "notes": {
        "valeurMetier": 3,
        "urgence": 2,
        "reductionRisque": 1,
        "effetLevier": 2
      },
      "comptees": 4,
      "quadrant": "petits_gains"
    },
    {
      "initiative": "INI-020",
      "titre": "Socle data lake",
      "portefeuille": "dat",
      "cout": 600000,
      "dedans": true,
      "situation": "projetee",
      "valeur": 3.5,
      "notes": {
        "valeurMetier": 3,
        "urgence": 4,
        "reductionRisque": 3,
        "effetLevier": 4
      },
      "comptees": 4,
      "quadrant": "quick_wins"
    },
    {
      "initiative": "INI-022",
      "titre": "GED des pièces comptables",
      "portefeuille": "fin",
      "cout": 300000,
      "dedans": true,
      "situation": "projetee",
      "valeur": 2,
      "notes": {
        "valeurMetier": 3,
        "urgence": 2,
        "reductionRisque": 2,
        "effetLevier": 1
      },
      "comptees": 4,
      "quadrant": "petits_gains"
    }
  ],
  "nonPlacees": [
    {
      "initiative": "INI-024",
      "titre": "Assistant conversationnel client",
      "portefeuille": "dig",
      "cout": 210000,
      "dedans": true,
      "situation": "projetee"
    }
  ]
}

export const grilleT1: GrilleCampagneApi = {
  "campagne": "EXE-2027-T1",
  "exercice": "EXE-2027",
  "periode": "t1",
  "nature": "periode",
  "etat": "en_cours",
  "trimestres": [
    "2027-T1"
  ],
  "criteres": {
    "affichage": "classique",
    "tri": null
  },
  "blocs": [
    {
      "portefeuille": null,
      "base": 1600000,
      "retenu": 1925000,
      "ecart": 325000,
      "atterrissage": null,
      "ventilation": null,
      "groupes": [
        {
          "groupe": "engagees_avant",
          "lignes": []
        },
        {
          "groupe": "retenues",
          "lignes": [
            {
              "initiative": "INI-001",
              "titre": "Portail self-service distributeurs",
              "portefeuille": "dig",
              "empreinte": "113ba7ed26fa4",
              "priorite": "p1",
              "statutBudget": "engagee",
              "reliquat": false,
              "datee": true,
              "demarrage": "2027-T1",
              "souhaite": null,
              "buildExercice": 3100000,
              "buildNominal": 3100000,
              "plafondBuild": 3100000,
              "etalee": false,
              "partPeriode": 775000,
              "cumul": 775000,
              "auDela": false,
              "dedans": true,
              "choix": {
                "nature": "case",
                "coche": true,
                "campagne": "EXE-2027-T1"
              },
              "alertes": [],
              "dependancesNonTenues": [],
              "annotation": null,
              "modifiable": {
                "choix": true,
                "retention": true,
                "priorite": true,
                "planification": true,
                "etalement": true
              },
              "choixRetention": [
                {
                  "statut": "planifiee",
                  "campagne": "EXE-2027-T1",
                  "courant": true,
                  "indisponible": null
                },
                {
                  "statut": "non_retenue",
                  "campagne": null,
                  "courant": false,
                  "indisponible": null
                }
              ]
            },
            {
              "initiative": "INI-006",
              "titre": "Référentiel client unique",
              "portefeuille": "dat",
              "empreinte": "174409cc7ea20b",
              "priorite": "p2",
              "statutBudget": "engagee",
              "reliquat": false,
              "datee": true,
              "demarrage": "2027-T1",
              "souhaite": null,
              "buildExercice": 1400000,
              "buildNominal": 1400000,
              "plafondBuild": 1400000,
              "etalee": false,
              "partPeriode": 700000,
              "cumul": 1475000,
              "auDela": false,
              "dedans": true,
              "choix": {
                "nature": "case",
                "coche": true,
                "campagne": "EXE-2027-T1"
              },
              "alertes": [
                "datee_sans_p1"
              ],
              "dependancesNonTenues": [],
              "annotation": null,
              "modifiable": {
                "choix": true,
                "retention": true,
                "priorite": true,
                "planification": true,
                "etalement": true
              },
              "choixRetention": [
                {
                  "statut": "planifiee",
                  "campagne": "EXE-2027-T1",
                  "courant": true,
                  "indisponible": null
                },
                {
                  "statut": "non_retenue",
                  "campagne": null,
                  "courant": false,
                  "indisponible": null
                }
              ]
            },
            {
              "initiative": "INI-012",
              "titre": "Signature électronique des contrats",
              "portefeuille": "dig",
              "empreinte": "13245f2761c1b3",
              "priorite": "p2",
              "statutBudget": "engagee",
              "reliquat": false,
              "datee": true,
              "demarrage": "2027-T1",
              "souhaite": null,
              "buildExercice": 900000,
              "buildNominal": 900000,
              "plafondBuild": 900000,
              "etalee": false,
              "partPeriode": 450000,
              "cumul": 1925000,
              "auDela": true,
              "dedans": true,
              "choix": {
                "nature": "case",
                "coche": true,
                "campagne": "EXE-2027-T1"
              },
              "alertes": [
                "datee_sans_p1"
              ],
              "dependancesNonTenues": [],
              "annotation": null,
              "modifiable": {
                "choix": true,
                "retention": true,
                "priorite": true,
                "planification": true,
                "etalement": true
              },
              "choixRetention": [
                {
                  "statut": "planifiee",
                  "campagne": "EXE-2027-T1",
                  "courant": true,
                  "indisponible": null
                },
                {
                  "statut": "non_retenue",
                  "campagne": null,
                  "courant": false,
                  "indisponible": null
                }
              ]
            },
            {
              "initiative": "INI-015",
              "titre": "Tableau de bord du risque",
              "portefeuille": "dat",
              "empreinte": "db0215cbb86b5",
              "priorite": "p3",
              "statutBudget": "engagee",
              "reliquat": false,
              "datee": true,
              "demarrage": "2027-T2",
              "souhaite": null,
              "buildExercice": 400000,
              "buildNominal": 400000,
              "plafondBuild": 400000,
              "etalee": false,
              "partPeriode": 0,
              "cumul": 1925000,
              "auDela": true,
              "dedans": true,
              "choix": {
                "nature": "case",
                "coche": true,
                "campagne": "EXE-2027-T1"
              },
              "alertes": [
                "datee_sans_p1"
              ],
              "dependancesNonTenues": [],
              "annotation": null,
              "modifiable": {
                "choix": true,
                "retention": true,
                "priorite": true,
                "planification": true,
                "etalement": true
              },
              "choixRetention": [
                {
                  "statut": "planifiee",
                  "campagne": "EXE-2027-T1",
                  "courant": true,
                  "indisponible": null
                },
                {
                  "statut": "non_retenue",
                  "campagne": null,
                  "courant": false,
                  "indisponible": null
                }
              ]
            },
            {
              "initiative": "INI-018",
              "titre": "Mobilité des équipes terrain",
              "portefeuille": "dig",
              "empreinte": "2a34eaaad95d8",
              "priorite": "p3",
              "statutBudget": "engagee",
              "reliquat": false,
              "datee": true,
              "demarrage": "2027-T3",
              "souhaite": null,
              "buildExercice": 520000,
              "buildNominal": 520000,
              "plafondBuild": 520000,
              "etalee": false,
              "partPeriode": 0,
              "cumul": 1925000,
              "auDela": true,
              "dedans": true,
              "choix": {
                "nature": "case",
                "coche": true,
                "campagne": "EXE-2027-T1"
              },
              "alertes": [
                "datee_sans_p1"
              ],
              "dependancesNonTenues": [],
              "annotation": null,
              "modifiable": {
                "choix": true,
                "retention": true,
                "priorite": true,
                "planification": true,
                "etalement": true
              },
              "choixRetention": [
                {
                  "statut": "planifiee",
                  "campagne": "EXE-2027-T1",
                  "courant": true,
                  "indisponible": null
                },
                {
                  "statut": "non_retenue",
                  "campagne": null,
                  "courant": false,
                  "indisponible": null
                }
              ]
            }
          ]
        },
        {
          "groupe": "a_arbitrer_dabord",
          "lignes": []
        },
        {
          "groupe": "autres",
          "lignes": [
            {
              "initiative": "INI-020",
              "titre": "Socle data lake",
              "portefeuille": "dat",
              "empreinte": "188d254635ae84",
              "priorite": "p3",
              "statutBudget": "qualifiee",
              "reliquat": false,
              "datee": false,
              "demarrage": null,
              "souhaite": "2027-T2",
              "buildExercice": 600000,
              "buildNominal": 600000,
              "plafondBuild": 600000,
              "etalee": false,
              "partPeriode": null,
              "cumul": null,
              "auDela": false,
              "dedans": false,
              "choix": {
                "nature": "case",
                "coche": false,
                "campagne": null
              },
              "alertes": [],
              "dependancesNonTenues": [],
              "annotation": null,
              "modifiable": {
                "choix": true,
                "retention": true,
                "priorite": true,
                "planification": true,
                "etalement": true
              },
              "choixRetention": [
                {
                  "statut": "non_retenue",
                  "campagne": null,
                  "courant": false,
                  "indisponible": null
                },
                {
                  "statut": "retenue",
                  "campagne": null,
                  "courant": true,
                  "indisponible": null
                },
                {
                  "statut": "planifiee",
                  "campagne": "EXE-2027-T1",
                  "courant": false,
                  "indisponible": null
                },
                {
                  "statut": "planifiee",
                  "campagne": "EXE-2027-S1",
                  "courant": false,
                  "indisponible": "hors_portefeuille"
                },
                {
                  "statut": "planifiee",
                  "campagne": "EXE-2027-T2",
                  "courant": false,
                  "indisponible": "campagne_a_ouvrir"
                },
                {
                  "statut": "planifiee",
                  "campagne": "EXE-2027-T3",
                  "courant": false,
                  "indisponible": "campagne_a_ouvrir"
                },
                {
                  "statut": "planifiee",
                  "campagne": "EXE-2027-S2",
                  "courant": false,
                  "indisponible": "campagne_a_ouvrir"
                },
                {
                  "statut": "planifiee",
                  "campagne": "EXE-2027-T4",
                  "courant": false,
                  "indisponible": "campagne_a_ouvrir"
                }
              ]
            },
            {
              "initiative": "INI-024",
              "titre": "Assistant conversationnel client",
              "portefeuille": "dig",
              "empreinte": "bee8e7ddfab16",
              "priorite": "p3",
              "statutBudget": "qualifiee",
              "reliquat": false,
              "datee": false,
              "demarrage": null,
              "souhaite": "2027-T4",
              "buildExercice": 105000,
              "buildNominal": 105000,
              "plafondBuild": 105000,
              "etalee": false,
              "partPeriode": null,
              "cumul": null,
              "auDela": false,
              "dedans": false,
              "choix": {
                "nature": "case",
                "coche": false,
                "campagne": null
              },
              "alertes": [],
              "dependancesNonTenues": [],
              "annotation": null,
              "modifiable": {
                "choix": true,
                "retention": true,
                "priorite": true,
                "planification": true,
                "etalement": true
              },
              "choixRetention": [
                {
                  "statut": "non_retenue",
                  "campagne": null,
                  "courant": false,
                  "indisponible": null
                },
                {
                  "statut": "retenue",
                  "campagne": null,
                  "courant": true,
                  "indisponible": null
                },
                {
                  "statut": "planifiee",
                  "campagne": "EXE-2027-T1",
                  "courant": false,
                  "indisponible": null
                },
                {
                  "statut": "planifiee",
                  "campagne": "EXE-2027-S1",
                  "courant": false,
                  "indisponible": "hors_portefeuille"
                },
                {
                  "statut": "planifiee",
                  "campagne": "EXE-2027-T2",
                  "courant": false,
                  "indisponible": "campagne_a_ouvrir"
                },
                {
                  "statut": "planifiee",
                  "campagne": "EXE-2027-T3",
                  "courant": false,
                  "indisponible": "campagne_a_ouvrir"
                },
                {
                  "statut": "planifiee",
                  "campagne": "EXE-2027-S2",
                  "courant": false,
                  "indisponible": "campagne_a_ouvrir"
                },
                {
                  "statut": "planifiee",
                  "campagne": "EXE-2027-T4",
                  "courant": false,
                  "indisponible": "campagne_a_ouvrir"
                }
              ]
            }
          ]
        }
      ],
      "ligneBase": {
        "avant": "INI-012",
        "reste": null
      }
    }
  ],
  "sansBudget": [
    {
      "id": "INI-031",
      "titre": "Espace documentaire partenaires"
    }
  ],
  "horsCampagne": [],
  "atterrissage": {
    "disponible": 10000000,
    "total": 10853333,
    "ecart": 853333
  },
  "options": {
    "demarrages": [
      "2027-T1",
      "2027-T2",
      "2027-T3",
      "2027-T4",
      "2028-T1",
      "2028-T2",
      "2028-T3",
      "2028-T4"
    ]
  }
}

export const fiche: Pick<FicheArbitrageApi, 'initiative' | 'titre' | 'portefeuille' | 'valeur'> = {
  "initiative": "INI-001",
  "titre": "Portail self-service distributeurs",
  "portefeuille": "dig",
  "valeur": {
    "valeur": 3.5,
    "notes": {
      "valeurMetier": 4,
      "urgence": 3,
      "reductionRisque": 2,
      "effetLevier": 5
    },
    "comptees": 4,
    "total": 4
  }
}
