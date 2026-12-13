// Généré par packages/application/tests/chat-source-l3-fixtures.test.ts (remplir depuis une source, Qualification vers Valeur, UX-E13-L3) : ne pas modifier à la main.
import type { BlocAction, ConversationVueApi, PropositionVueApi } from '~/utils/chat'
import type { NoteApi } from '~/utils/historique'
import type { ApercuValeurApi } from '~/utils/valeur'

/** F06, texte collé (scénario 6) : démarrage remplacé et porteur posé, chacun avec son extrait ; « échéance » non trouvée, priorité écartée. */
export const texteColle: PropositionVueApi = {
  "id": "PRO-1",
  "creeLe": "2026-12-08T10:00:00.000Z",
  "expireLe": "2026-12-08T10:30:00.000Z",
  "statut": "en_attente",
  "fondeeSurDonnees": true,
  "synthese": [],
  "resultat": [],
  "erreur": null,
  "collecte": null,
  "raisonAnnulation": null,
  "modifiable": false,
  "commande": null,
  "masse": null,
  "jeton": "111111111111111111111111111111111111111111111111",
  "prealables": [],
  "creation": null,
  "modification": {
    "cible": "INI-006",
    "type": "initiative",
    "titre": "Référentiel client unique",
    "lignes": [
      {
        "champ": "demarrage",
        "avant": {
          "genre": "trimestre",
          "trimestre": "2028-T1"
        },
        "apres": {
          "genre": "trimestre",
          "trimestre": "2027-T3"
        },
        "derive": false,
        "note": null,
        "appui": {
          "extraits": [
            {
              "extrait": "démarrera au troisième trimestre 2027",
              "repere": {
                "genre": "message"
              }
            }
          ],
          "motif": null,
          "remplace": true
        }
      },
      {
        "champ": "porteur",
        "avant": {
          "genre": "vide"
        },
        "apres": {
          "genre": "texte",
          "texte": "m.martin"
        },
        "derive": false,
        "note": null,
        "appui": {
          "extraits": [
            {
              "extrait": "porteur : m.martin",
              "repere": {
                "genre": "message"
              }
            }
          ],
          "motif": null,
          "remplace": false
        }
      }
    ],
    "alertes": [],
    "infos": [
      {
        "code": "fondee_sur_donnees",
        "parametres": {}
      }
    ],
    "bilan": [],
    "source": {
      "lecture": "SRC-1",
      "genre": "texte_colle",
      "fichier": null,
      "nom": null,
      "nonTrouves": [
        "echeance"
      ],
      "ecartees": [
        {
          "champ": "priorite",
          "raison": "champ_hors_cible"
        }
      ],
      "contradictions": [],
      "lus": 1,
      "nonValidees": 0
    }
  }
}

/** Ancienne forme, relue telle quelle (avant la décision du 8 décembre : la question vient AVANT la carte, voir `conversationPrecision`) : carte partielle, budget écarté (`a_preciser`). */
export const texteCollePrecisionDemandee: PropositionVueApi = {
  "id": "PRO-2",
  "creeLe": "2026-12-08T10:00:00.000Z",
  "expireLe": "2026-12-08T10:30:00.000Z",
  "statut": "remplacee",
  "fondeeSurDonnees": true,
  "synthese": [],
  "resultat": [],
  "erreur": null,
  "collecte": null,
  "raisonAnnulation": null,
  "modifiable": false,
  "commande": null,
  "masse": null,
  "jeton": null,
  "prealables": [],
  "creation": null,
  "modification": {
    "cible": "INI-006",
    "type": "initiative",
    "titre": "Référentiel client unique",
    "lignes": [
      {
        "champ": "demarrage",
        "avant": {
          "genre": "trimestre",
          "trimestre": "2028-T1"
        },
        "apres": {
          "genre": "trimestre",
          "trimestre": "2027-T3"
        },
        "derive": false,
        "note": null,
        "appui": {
          "extraits": [
            {
              "extrait": "démarrera au troisième trimestre 2027",
              "repere": {
                "genre": "message"
              }
            }
          ],
          "motif": null,
          "remplace": true
        }
      }
    ],
    "alertes": [],
    "infos": [
      {
        "code": "fondee_sur_donnees",
        "parametres": {}
      }
    ],
    "bilan": [],
    "source": {
      "lecture": "SRC-1",
      "genre": "texte_colle",
      "fichier": null,
      "nom": null,
      "nonTrouves": [],
      "ecartees": [
        {
          "champ": "sousEnveloppes",
          "raison": "a_preciser"
        }
      ],
      "contradictions": [],
      "lus": 1,
      "nonValidees": 0
    }
  }
}

/** F06, après la réponse : la carte complète, la ligne du budget porte la note « précisé par vous » (voir aussi `conversationPrecision`). */
export const texteCollePrecise: PropositionVueApi = {
  "id": "PRO-3",
  "creeLe": "2026-12-08T10:00:00.000Z",
  "expireLe": "2026-12-08T10:30:00.000Z",
  "statut": "en_attente",
  "fondeeSurDonnees": true,
  "synthese": [],
  "resultat": [],
  "erreur": null,
  "collecte": null,
  "raisonAnnulation": null,
  "modifiable": false,
  "commande": null,
  "masse": null,
  "jeton": "333333333333333333333333333333333333333333333333",
  "prealables": [],
  "creation": null,
  "modification": {
    "cible": "INI-006",
    "type": "initiative",
    "titre": "Référentiel client unique",
    "lignes": [
      {
        "champ": "demarrage",
        "avant": {
          "genre": "trimestre",
          "trimestre": "2028-T1"
        },
        "apres": {
          "genre": "trimestre",
          "trimestre": "2027-T3"
        },
        "derive": false,
        "note": null,
        "appui": {
          "extraits": [
            {
              "extrait": "démarrera au troisième trimestre 2027",
              "repere": {
                "genre": "message"
              }
            }
          ],
          "motif": null,
          "remplace": true
        }
      },
      {
        "champ": "sousEnveloppes",
        "avant": {
          "genre": "vide"
        },
        "apres": {
          "genre": "sous_enveloppes",
          "lignes": [
            {
              "montant": 300000,
              "nature": "capex",
              "source": "externe",
              "libelle": null
            }
          ],
          "total": 300000
        },
        "derive": false,
        "note": {
          "code": "precise_par_vous",
          "parametres": {}
        },
        "appui": {
          "extraits": [
            {
              "extrait": "budget de 300 k",
              "repere": {
                "genre": "message"
              }
            }
          ],
          "motif": null,
          "remplace": false
        }
      }
    ],
    "alertes": [],
    "infos": [
      {
        "code": "fondee_sur_donnees",
        "parametres": {}
      }
    ],
    "bilan": [],
    "source": {
      "lecture": "SRC-1",
      "genre": "texte_colle",
      "fichier": null,
      "nom": null,
      "nonTrouves": [],
      "ecartees": [],
      "contradictions": [],
      "lus": 1,
      "nonValidees": 0
    }
  }
}

/** F06, document déposé : repères de passage (diapositive, §), un extrait par passage, valeurs écartées, contradiction et champs non trouvés. */
export const document: PropositionVueApi = {
  "id": "PRO-4",
  "creeLe": "2026-12-08T10:00:00.000Z",
  "expireLe": "2026-12-08T10:30:00.000Z",
  "statut": "en_attente",
  "fondeeSurDonnees": true,
  "synthese": [],
  "resultat": [],
  "erreur": null,
  "collecte": null,
  "raisonAnnulation": null,
  "modifiable": false,
  "commande": null,
  "masse": null,
  "jeton": "444444444444444444444444444444444444444444444444",
  "prealables": [],
  "creation": null,
  "modification": {
    "cible": "INI-001",
    "type": "initiative",
    "titre": "Portail self-service distributeurs",
    "lignes": [
      {
        "champ": "demarrage",
        "avant": {
          "genre": "trimestre",
          "trimestre": "2028-T1"
        },
        "apres": {
          "genre": "trimestre",
          "trimestre": "2027-T3"
        },
        "derive": false,
        "note": null,
        "appui": {
          "extraits": [
            {
              "extrait": "lancement prévu au T3 2027",
              "repere": {
                "genre": "passage",
                "repere": "diapositive 3"
              }
            }
          ],
          "motif": null,
          "remplace": true
        }
      },
      {
        "champ": "sponsor",
        "avant": {
          "genre": "vide"
        },
        "apres": {
          "genre": "texte",
          "texte": "Direction commerciale"
        },
        "derive": false,
        "note": null,
        "appui": {
          "extraits": [
            {
              "extrait": "Sponsor : Direction commerciale",
              "repere": {
                "genre": "passage",
                "repere": "diapositive 1"
              }
            },
            {
              "extrait": "porté par la Direction commerciale",
              "repere": {
                "genre": "passage",
                "repere": "§ 2"
              }
            }
          ],
          "motif": null,
          "remplace": false
        }
      }
    ],
    "alertes": [],
    "infos": [
      {
        "code": "fondee_sur_donnees",
        "parametres": {}
      }
    ],
    "bilan": [],
    "source": {
      "lecture": "SRC-2",
      "genre": "document",
      "fichier": "F1",
      "nom": "CR comité 3 décembre.docx",
      "nonTrouves": [
        "sousEnveloppes",
        "porteur"
      ],
      "ecartees": [
        {
          "champ": "priorite",
          "raison": "champ_hors_cible"
        },
        {
          "champ": "dureeTrimestres",
          "raison": "extrait_introuvable"
        },
        {
          "champ": "echeance",
          "raison": "contradiction"
        },
        {
          "champ": "dateSouhaitee",
          "raison": "valeur_illisible"
        },
        {
          "champ": "categorie",
          "raison": "deja_a_cette_valeur"
        }
      ],
      "contradictions": [
        {
          "champ": "echeance",
          "extraits": [
            {
              "extrait": "livraison au T2 2028",
              "repere": {
                "genre": "passage",
                "repere": "§ 2"
              }
            },
            {
              "extrait": "livraison fin 2028",
              "repere": {
                "genre": "passage",
                "repere": "§ 4"
              }
            }
          ]
        }
      ],
      "lus": 8,
      "nonValidees": 0
    }
  }
}

/** F07 : notes « avant → après » avec la question citée, « réponse non validée », le motif, deux extraits ; écartés : réponse trop courte, priorité, contradiction. */
export const qualification: PropositionVueApi = {
  "id": "PRO-6",
  "creeLe": "2026-12-08T10:00:00.000Z",
  "expireLe": "2026-12-08T10:30:00.000Z",
  "statut": "en_attente",
  "fondeeSurDonnees": true,
  "synthese": [],
  "resultat": [],
  "erreur": null,
  "collecte": null,
  "raisonAnnulation": null,
  "modifiable": false,
  "commande": null,
  "masse": null,
  "jeton": "666666666666666666666666666666666666666666666666",
  "prealables": [],
  "creation": null,
  "modification": {
    "cible": "INI-024",
    "type": "initiative",
    "titre": "Assistant conversationnel client",
    "lignes": [
      {
        "champ": "urgence",
        "avant": {
          "genre": "nombre",
          "nombre": 5
        },
        "apres": {
          "genre": "nombre",
          "nombre": 3
        },
        "derive": false,
        "note": null,
        "appui": {
          "extraits": [
            {
              "extrait": "mise en conformité attendue fin 2027",
              "repere": {
                "genre": "question",
                "question": "contraintes",
                "validee": false
              }
            }
          ],
          "motif": "Échéance réglementaire à moyen terme.",
          "remplace": true
        }
      },
      {
        "champ": "valeurMetier",
        "avant": {
          "genre": "vide"
        },
        "apres": {
          "genre": "nombre",
          "nombre": 4
        },
        "derive": false,
        "note": null,
        "appui": {
          "extraits": [
            {
              "extrait": "réduit de moitié les appels au support",
              "repere": {
                "genre": "question",
                "question": "enjeu",
                "validee": true
              }
            },
            {
              "extrait": "quatre mille clients concernés",
              "repere": {
                "genre": "question",
                "question": "utilisateurs",
                "validee": true
              }
            }
          ],
          "motif": "Gain mesurable sur un grand nombre d'utilisateurs.",
          "remplace": false
        }
      },
      {
        "champ": "natureValeur",
        "avant": {
          "genre": "vide"
        },
        "apres": {
          "genre": "codes",
          "codes": [
            "cout_evite",
            "qualitatif"
          ]
        },
        "derive": false,
        "note": null,
        "appui": {
          "extraits": [
            {
              "extrait": "économie de 400 k€ de support par an",
              "repere": {
                "genre": "question",
                "question": "enjeu",
                "validee": true
              }
            }
          ],
          "motif": "Un gain chiffré et un gain d'image.",
          "remplace": false
        }
      }
    ],
    "alertes": [],
    "infos": [
      {
        "code": "fondee_sur_donnees",
        "parametres": {}
      }
    ],
    "bilan": [],
    "source": {
      "lecture": "SRC-3",
      "genre": "qualification",
      "fichier": null,
      "nom": null,
      "nonTrouves": [
        "valeurAttendue"
      ],
      "ecartees": [
        {
          "champ": "taille",
          "raison": "appui_insuffisant"
        },
        {
          "champ": "priorite",
          "raison": "champ_hors_cible"
        },
        {
          "champ": "reductionRisque",
          "raison": "contradiction"
        }
      ],
      "contradictions": [
        {
          "champ": "reductionRisque",
          "extraits": [
            {
              "extrait": "aucun enjeu de sécurité identifié",
              "repere": {
                "genre": "question",
                "question": "donnees",
                "validee": true
              }
            },
            {
              "extrait": "données sensibles de paiement",
              "repere": {
                "genre": "question",
                "question": "contraintes",
                "validee": false
              }
            }
          ]
        }
      ],
      "lus": 10,
      "nonValidees": 1
    }
  }
}

export const qualificationExpiree: PropositionVueApi = {
  "id": "PRO-6",
  "creeLe": "2026-12-08T10:00:00.000Z",
  "expireLe": "2026-12-08T10:30:00.000Z",
  "statut": "expiree",
  "fondeeSurDonnees": true,
  "synthese": [],
  "resultat": [],
  "erreur": null,
  "collecte": null,
  "raisonAnnulation": null,
  "modifiable": false,
  "commande": null,
  "masse": null,
  "jeton": null,
  "prealables": [],
  "creation": null,
  "modification": {
    "cible": "INI-024",
    "type": "initiative",
    "titre": "Assistant conversationnel client",
    "lignes": [
      {
        "champ": "urgence",
        "avant": {
          "genre": "nombre",
          "nombre": 5
        },
        "apres": {
          "genre": "nombre",
          "nombre": 3
        },
        "derive": false,
        "note": null,
        "appui": {
          "extraits": [
            {
              "extrait": "mise en conformité attendue fin 2027",
              "repere": {
                "genre": "question",
                "question": "contraintes",
                "validee": false
              }
            }
          ],
          "motif": "Échéance réglementaire à moyen terme.",
          "remplace": true
        }
      },
      {
        "champ": "valeurMetier",
        "avant": {
          "genre": "vide"
        },
        "apres": {
          "genre": "nombre",
          "nombre": 4
        },
        "derive": false,
        "note": null,
        "appui": {
          "extraits": [
            {
              "extrait": "réduit de moitié les appels au support",
              "repere": {
                "genre": "question",
                "question": "enjeu",
                "validee": true
              }
            },
            {
              "extrait": "quatre mille clients concernés",
              "repere": {
                "genre": "question",
                "question": "utilisateurs",
                "validee": true
              }
            }
          ],
          "motif": "Gain mesurable sur un grand nombre d'utilisateurs.",
          "remplace": false
        }
      },
      {
        "champ": "natureValeur",
        "avant": {
          "genre": "vide"
        },
        "apres": {
          "genre": "codes",
          "codes": [
            "cout_evite",
            "qualitatif"
          ]
        },
        "derive": false,
        "note": null,
        "appui": {
          "extraits": [
            {
              "extrait": "économie de 400 k€ de support par an",
              "repere": {
                "genre": "question",
                "question": "enjeu",
                "validee": true
              }
            }
          ],
          "motif": "Un gain chiffré et un gain d'image.",
          "remplace": false
        }
      }
    ],
    "alertes": [],
    "infos": [
      {
        "code": "fondee_sur_donnees",
        "parametres": {}
      }
    ],
    "bilan": [],
    "source": {
      "lecture": "SRC-3",
      "genre": "qualification",
      "fichier": null,
      "nom": null,
      "nonTrouves": [
        "valeurAttendue"
      ],
      "ecartees": [
        {
          "champ": "taille",
          "raison": "appui_insuffisant"
        },
        {
          "champ": "priorite",
          "raison": "champ_hors_cible"
        },
        {
          "champ": "reductionRisque",
          "raison": "contradiction"
        }
      ],
      "contradictions": [
        {
          "champ": "reductionRisque",
          "extraits": [
            {
              "extrait": "aucun enjeu de sécurité identifié",
              "repere": {
                "genre": "question",
                "question": "donnees",
                "validee": true
              }
            },
            {
              "extrait": "données sensibles de paiement",
              "repere": {
                "genre": "question",
                "question": "contraintes",
                "validee": false
              }
            }
          ]
        }
      ],
      "lus": 10,
      "nonValidees": 1
    }
  }
}

/** Conversation relue (ancienne forme : la question suit la carte) : document déposé, carte, question, « oui », résultat. Les lectures n'y figurent jamais. */
export const conversationDocument: ConversationVueApi = {
  "id": "CNV-0123456789ab",
  "titre": "Remplit la fiche depuis un compte rendu",
  "creeLe": "2026-12-08T10:00:00.000Z",
  "modifieLe": "2026-12-08T10:00:00.000Z",
  "enCours": false,
  "messages": [
    {
      "role": "utilisateur",
      "date": "2026-12-08T10:00:00.000Z",
      "texte": "Remplis la fiche avec le document F1.",
      "fichiers": [
        "F1"
      ],
      "tableauMasque": false
    },
    {
      "role": "assistant",
      "date": "2026-12-08T10:00:00.000Z",
      "texte": "J'ai trouvé le démarrage au T3 2027 et le sponsor ; je n'ai pas trouvé le budget ni le porteur. Je confirme ?",
      "outils": [],
      "blocs": [
        {
          "type": "proposition",
          "proposition": "PRO-5"
        }
      ],
      "coupee": false
    },
    {
      "role": "assistant",
      "date": "2026-12-08T10:00:00.000Z",
      "texte": "Le budget de 300 k : capex ou opex, interne ou externe ?",
      "outils": [],
      "blocs": [
        {
          "type": "question",
          "question": "Le budget de 300 k : capex ou opex, interne ou externe ?",
          "choix": [
            "capex externe",
            "capex interne",
            "opex externe",
            "opex interne"
          ],
          "extrait": null,
          "groupes": []
        }
      ],
      "coupee": false
    },
    {
      "role": "utilisateur",
      "date": "2026-12-08T10:00:00.000Z",
      "texte": "oui",
      "fichiers": [],
      "tableauMasque": false
    },
    {
      "role": "assistant",
      "date": "2026-12-08T10:00:00.000Z",
      "texte": "",
      "outils": [],
      "blocs": [
        {
          "type": "resultat",
          "proposition": "PRO-5"
        }
      ],
      "coupee": false
    }
  ],
  "fichiers": [
    {
      "id": "F1",
      "nom": "CR comité 3 décembre.docx",
      "format": "docx",
      "taille": 20480,
      "caracteres": 3200,
      "deposeLe": "2026-12-08T10:00:00.000Z",
      "retireLe": null
    }
  ],
  "propositions": [
    {
      "id": "PRO-5",
      "creeLe": "2026-12-08T10:00:00.000Z",
      "expireLe": "2026-12-08T10:30:00.000Z",
      "statut": "executee",
      "fondeeSurDonnees": true,
      "synthese": [],
      "resultat": [],
      "erreur": null,
      "collecte": null,
      "raisonAnnulation": null,
      "modifiable": false,
      "commande": null,
      "masse": null,
      "jeton": null,
      "prealables": [],
      "creation": null,
      "modification": {
        "cible": "INI-001",
        "type": "initiative",
        "titre": "Portail self-service distributeurs",
        "lignes": [
          {
            "champ": "demarrage",
            "avant": {
              "genre": "trimestre",
              "trimestre": "2028-T1"
            },
            "apres": {
              "genre": "trimestre",
              "trimestre": "2027-T3"
            },
            "derive": false,
            "note": null,
            "appui": {
              "extraits": [
                {
                  "extrait": "lancement prévu au T3 2027",
                  "repere": {
                    "genre": "passage",
                    "repere": "diapositive 3"
                  }
                }
              ],
              "motif": null,
              "remplace": true
            }
          }
        ],
        "alertes": [],
        "infos": [
          {
            "code": "fondee_sur_donnees",
            "parametres": {}
          }
        ],
        "bilan": [
          {
            "commande": "definirDemarrage",
            "statut": "appliquee",
            "erreur": null
          }
        ],
        "source": {
          "lecture": "SRC-2",
          "genre": "document",
          "fichier": "F1",
          "nom": "CR comité 3 décembre.docx",
          "nonTrouves": [],
          "ecartees": [],
          "contradictions": [],
          "lus": 8,
          "nonValidees": 0
        }
      }
    }
  ],
  "correspondances": [],
  "questions": []
}

/** F06, champ à préciser, parcours réel : le texte collé, la question posée AVANT la carte (extrait, quatre choix en deux groupes), la réponse, puis la carte complète (note « précisé par vous »). */
export const conversationPrecision: ConversationVueApi = {
  "id": "CNV-000000000001",
  "titre": "Remplis la fiche avec ce texte : Point du 5 décembre. Budget",
  "creeLe": "2026-11-29T10:00:00.000Z",
  "modifieLe": "2026-11-29T10:00:00.000Z",
  "enCours": false,
  "messages": [
    {
      "role": "utilisateur",
      "date": "2026-11-29T10:00:00.000Z",
      "texte": "Remplis la fiche avec ce texte : Point du 5 décembre. Budget de 300 k€ pour l'entrepôt. Démarrage au quatrième trimestre 2027.",
      "fichiers": [],
      "tableauMasque": false
    },
    {
      "role": "assistant",
      "date": "2026-11-29T10:00:00.000Z",
      "texte": "",
      "outils": [
        "remplir_depuis_source"
      ],
      "blocs": [
        {
          "type": "question",
          "question": "Sous-enveloppes du chiffrage : de quelle sorte est ce montant ? Interne : réalisé par vos équipes ; externe : par un prestataire.",
          "choix": [
            "Capex · interne",
            "Capex · externe",
            "Opex · interne",
            "Opex · externe"
          ],
          "extrait": {
            "extrait": "Budget de 300 k€ pour l'entrepôt",
            "repere": {
              "genre": "message"
            }
          },
          "groupes": [
            {
              "libelle": "capex (investissement)",
              "choix": [
                "Capex · interne",
                "Capex · externe"
              ]
            },
            {
              "libelle": "opex (fonctionnement)",
              "choix": [
                "Opex · interne",
                "Opex · externe"
              ]
            }
          ]
        }
      ],
      "coupee": false
    },
    {
      "role": "utilisateur",
      "date": "2026-11-29T10:00:00.000Z",
      "texte": "Capex · externe",
      "fichiers": [],
      "tableauMasque": false
    },
    {
      "role": "assistant",
      "date": "2026-11-29T10:00:00.000Z",
      "texte": "",
      "outils": [
        "remplir_depuis_source"
      ],
      "blocs": [
        {
          "type": "proposition",
          "proposition": "PRO-1"
        }
      ],
      "coupee": false
    }
  ],
  "fichiers": [],
  "propositions": [
    {
      "id": "PRO-1",
      "creeLe": "2026-11-29T10:00:00.000Z",
      "expireLe": "2026-11-29T10:30:00.000Z",
      "statut": "en_attente",
      "fondeeSurDonnees": false,
      "synthese": [],
      "resultat": [],
      "erreur": null,
      "collecte": null,
      "raisonAnnulation": null,
      "modifiable": false,
      "commande": null,
      "masse": null,
      "jeton": "000000000000000000000000000000000000000000000001",
      "prealables": [],
      "creation": null,
      "modification": {
        "cible": "INI-007",
        "type": "initiative",
        "titre": "Entrepôt de données cloud",
        "lignes": [
          {
            "champ": "sousEnveloppes",
            "avant": {
              "genre": "vide"
            },
            "apres": {
              "genre": "sous_enveloppes",
              "lignes": [
                {
                  "montant": 300000,
                  "nature": "capex",
                  "source": "externe",
                  "libelle": null
                }
              ],
              "total": 300000
            },
            "derive": false,
            "note": {
              "code": "precise_par_vous",
              "parametres": {}
            },
            "appui": {
              "extraits": [
                {
                  "extrait": "Budget de 300 k€ pour l'entrepôt",
                  "repere": {
                    "genre": "message"
                  }
                }
              ],
              "motif": null,
              "remplace": false
            }
          },
          {
            "champ": "demarrage",
            "avant": {
              "genre": "trimestre",
              "trimestre": "2027-T3"
            },
            "apres": {
              "genre": "trimestre",
              "trimestre": "2027-T4"
            },
            "derive": false,
            "note": null,
            "appui": {
              "extraits": [
                {
                  "extrait": "Démarrage au quatrième trimestre 2027",
                  "repere": {
                    "genre": "message"
                  }
                }
              ],
              "motif": null,
              "remplace": true
            }
          }
        ],
        "alertes": [],
        "infos": [],
        "bilan": [],
        "source": {
          "lecture": "SRC-1",
          "genre": "texte_colle",
          "fichier": null,
          "nom": null,
          "nonTrouves": [
            "tags",
            "sponsor",
            "porteur",
            "echeance",
            "origine",
            "dateSouhaitee",
            "dureeTrimestres",
            "corps",
            "valeurMetier",
            "urgence",
            "reductionRisque",
            "effetLevier"
          ],
          "ecartees": [],
          "contradictions": [],
          "lus": 1,
          "nonValidees": 0
        }
      }
    }
  ],
  "correspondances": [],
  "questions": []
}

/** F06, contradiction, parcours réel : le document (11 paragraphes lus), la question (un choix par passage cité, « Aucune des deux »), la réponse, puis la carte où le passage choisi appuie la ligne. */
export const conversationContradiction: ConversationVueApi = {
  "id": "CNV-000000000001",
  "titre": "Remplis la fiche avec ce compte rendu.",
  "creeLe": "2026-11-29T10:00:00.000Z",
  "modifieLe": "2026-11-29T10:00:00.000Z",
  "enCours": false,
  "messages": [
    {
      "role": "utilisateur",
      "date": "2026-11-29T10:00:00.000Z",
      "texte": "Remplis la fiche avec ce compte rendu.",
      "fichiers": [],
      "tableauMasque": false
    },
    {
      "role": "assistant",
      "date": "2026-11-29T10:00:00.000Z",
      "texte": "",
      "outils": [
        "remplir_depuis_source"
      ],
      "blocs": [
        {
          "type": "question",
          "question": "Démarrage (trimestre) : la source dit deux choses. Laquelle retenir ?",
          "choix": [
            "Le démarrage est prévu au deuxième trimestre 2028. (paragraphe 5)",
            "Le démarrage est repoussé au quatrième trimestre 2028. (paragraphe 9)",
            "Aucune des deux"
          ],
          "extrait": null,
          "groupes": []
        }
      ],
      "coupee": false
    },
    {
      "role": "utilisateur",
      "date": "2026-11-29T10:00:00.000Z",
      "texte": "Le démarrage est repoussé au quatrième trimestre 2028. (paragraphe 9)",
      "fichiers": [],
      "tableauMasque": false
    },
    {
      "role": "assistant",
      "date": "2026-11-29T10:00:00.000Z",
      "texte": "",
      "outils": [
        "remplir_depuis_source"
      ],
      "blocs": [
        {
          "type": "proposition",
          "proposition": "PRO-1"
        }
      ],
      "coupee": false
    }
  ],
  "fichiers": [
    {
      "id": "F1",
      "nom": "Compte rendu comité 3 décembre.docx",
      "format": "docx",
      "taille": 344,
      "caracteres": 344,
      "deposeLe": "2026-11-29T10:00:00.000Z",
      "retireLe": null
    }
  ],
  "propositions": [
    {
      "id": "PRO-1",
      "creeLe": "2026-11-29T10:00:00.000Z",
      "expireLe": "2026-11-29T10:30:00.000Z",
      "statut": "en_attente",
      "fondeeSurDonnees": true,
      "synthese": [],
      "resultat": [],
      "erreur": null,
      "collecte": null,
      "raisonAnnulation": null,
      "modifiable": false,
      "commande": null,
      "masse": null,
      "jeton": "000000000000000000000000000000000000000000000001",
      "prealables": [],
      "creation": null,
      "modification": {
        "cible": "INI-006",
        "type": "initiative",
        "titre": "Référentiel client unique",
        "lignes": [
          {
            "champ": "sponsor",
            "avant": {
              "genre": "vide"
            },
            "apres": {
              "genre": "texte",
              "texte": "Direction commerciale"
            },
            "derive": false,
            "note": null,
            "appui": {
              "extraits": [
                {
                  "extrait": "Le sponsor du référentiel client est la direction commerciale.",
                  "repere": {
                    "genre": "passage",
                    "repere": "paragraphe 2"
                  }
                }
              ],
              "motif": null,
              "remplace": false
            }
          },
          {
            "champ": "demarrage",
            "avant": {
              "genre": "trimestre",
              "trimestre": "2028-T1"
            },
            "apres": {
              "genre": "trimestre",
              "trimestre": "2028-T4"
            },
            "derive": false,
            "note": {
              "code": "precise_par_vous",
              "parametres": {}
            },
            "appui": {
              "extraits": [
                {
                  "extrait": "Le démarrage est repoussé au quatrième trimestre 2028.",
                  "repere": {
                    "genre": "passage",
                    "repere": "paragraphe 9"
                  }
                }
              ],
              "motif": null,
              "remplace": true
            }
          }
        ],
        "alertes": [
          {
            "code": "fondee_sur_donnees",
            "parametres": {}
          }
        ],
        "infos": [
          {
            "code": "alerte_non_bloquante",
            "parametres": {}
          }
        ],
        "bilan": [],
        "source": {
          "lecture": "SRC-1",
          "genre": "document",
          "fichier": "F1",
          "nom": "Compte rendu comité 3 décembre.docx",
          "nonTrouves": [
            "tags",
            "porteur",
            "echeance",
            "origine",
            "dateSouhaitee",
            "dureeTrimestres",
            "corps",
            "valeurMetier",
            "urgence",
            "reductionRisque",
            "effetLevier",
            "taille"
          ],
          "ecartees": [],
          "contradictions": [],
          "lus": 11,
          "nonValidees": 0
        }
      }
    }
  ],
  "correspondances": [],
  "questions": []
}

/** F07, Qualification vide : le geste que le serveur propose (code neutre et initiative) ; le texte du bouton est celui du front. */
export const blocActionQualification: BlocAction = {
  "type": "action",
  "code": "ouvrir_qualification",
  "objet": "INI-008"
}

/** F07 : les quatre états du geste « Remplir avec l'assistant » dans l'aperçu de la Valeur. */
export const apercuPermis: ApercuValeurApi = {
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
    "permis": true,
    "raison": null
  }
}

export const apercuAssistantInactif: ApercuValeurApi = {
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

export const apercuRole: ApercuValeurApi = {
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
    "raison": "role"
  }
}

export const apercuQualificationVide: ApercuValeurApi = {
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
    "raison": "qualification_vide"
  }
}

/** Notes d'historique : une par genre de source, et une sans source (écriture de l'assistant d'avant L3). */
export const noteTexteColle: NoteApi = {
  "action": "definirDemarrage",
  "motif": null,
  "snapshot": null,
  "canal": "assistant",
  "saisie": "CNV-0123456789ab.PRO-2",
  "source": {
    "genre": "texte_colle",
    "nom": null
  }
}

export const noteDocument: NoteApi = {
  "action": "definirDemarrage",
  "motif": null,
  "snapshot": null,
  "canal": "assistant",
  "saisie": "CNV-0123456789ab.PRO-5",
  "source": {
    "genre": "document",
    "nom": "CR comité 3 décembre.docx"
  }
}

export const noteQualification: NoteApi = {
  "action": "noterValeur",
  "motif": null,
  "snapshot": null,
  "canal": "assistant",
  "saisie": "CNV-0123456789ab.PRO-4",
  "source": {
    "genre": "qualification",
    "nom": null
  }
}

export const noteSansSource: NoteApi = {
  "action": "definirDemarrage",
  "motif": null,
  "snapshot": null,
  "canal": "assistant",
  "saisie": "CNV-0123456789ab.PRO-3",
  "source": null
}

/** Ce que les fixtures émettent : chaque code doit avoir son texte (genres de source, raisons d'écart, questions citées, signaux). */
export const GENRES_EMIS: readonly string[] = [
  "document",
  "qualification",
  "texte_colle"
]

export const RAISONS_EMISES: readonly string[] = [
  "a_preciser",
  "appui_insuffisant",
  "champ_hors_cible",
  "contradiction",
  "deja_a_cette_valeur",
  "extrait_introuvable",
  "valeur_illisible"
]

export const QUESTIONS_EMISES: readonly string[] = [
  "contraintes",
  "enjeu",
  "utilisateurs"
]

export const SIGNAUX_EMIS: readonly string[] = [
  "alerte_non_bloquante",
  "fondee_sur_donnees",
  "precise_par_vous"
]

/** Codes de geste émis (blocs `action`) : chacun doit avoir son texte de bouton. */
export const ACTIONS_EMISES: readonly string[] = [
  "ouvrir_qualification"
]
