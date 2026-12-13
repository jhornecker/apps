// Généré par packages/application/tests/chat-modification-fixtures.test.ts (saisie par l'assistant, UX-E13-L1) : ne pas modifier à la main.
import type { ConversationVueApi, PropositionVueApi } from '~/utils/chat'
import type { EntreeHistoriqueApi } from '~/utils/historique'

/** Scénario 1 : « la priorité est 1 » sur INI-007 (maquette assistant-saisie). */
export const prioriteEnAttente: PropositionVueApi = {
  "id": "PRO-1",
  "creeLe": "2026-12-08T10:00:00.000Z",
  "expireLe": "2026-12-08T10:30:00.000Z",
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
  "jeton": "111111111111111111111111111111111111111111111111",
  "prealables": [],
  "creation": null,
  "modification": {
    "cible": "INI-007",
    "type": "initiative",
    "titre": "Entrepôt de données cloud",
    "lignes": [
      {
        "champ": "priorite",
        "avant": {
          "genre": "code",
          "code": "p2"
        },
        "apres": {
          "genre": "code",
          "code": "p1"
        },
        "derive": false,
        "note": null,
        "appui": null
      }
    ],
    "alertes": [],
    "infos": [
      {
        "code": "plafond_p1_respecte",
        "parametres": {
          "portefeuille": "finance",
          "nombre": 3,
          "plafond": 3
        }
      }
    ],
    "bilan": [],
    "source": null
  }
}

export const prioriteExecutee: PropositionVueApi = {
  "id": "PRO-2",
  "creeLe": "2026-12-08T10:00:00.000Z",
  "expireLe": "2026-12-08T10:30:00.000Z",
  "statut": "executee",
  "fondeeSurDonnees": false,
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
    "cible": "INI-007",
    "type": "initiative",
    "titre": "Entrepôt de données cloud",
    "lignes": [
      {
        "champ": "priorite",
        "avant": {
          "genre": "code",
          "code": "p2"
        },
        "apres": {
          "genre": "code",
          "code": "p1"
        },
        "derive": false,
        "note": null,
        "appui": null
      }
    ],
    "alertes": [],
    "infos": [
      {
        "code": "plafond_p1_respecte",
        "parametres": {
          "portefeuille": "finance",
          "nombre": 3,
          "plafond": 3
        }
      }
    ],
    "bilan": [],
    "source": null
  }
}

/** Scénario 2 : capex externe et run sur INI-001 ; le run prend ses valeurs par défaut. */
export const budgetEnAttente: PropositionVueApi = {
  "id": "PRO-3",
  "creeLe": "2026-12-08T10:00:00.000Z",
  "expireLe": "2026-12-08T10:30:00.000Z",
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
  "jeton": "333333333333333333333333333333333333333333333333",
  "prealables": [],
  "creation": null,
  "modification": {
    "cible": "INI-001",
    "type": "initiative",
    "titre": "Portail self-service distributeurs",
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
              "montant": 500000,
              "nature": "capex",
              "source": "externe",
              "libelle": null
            }
          ],
          "total": 500000
        },
        "derive": false,
        "note": null,
        "appui": null
      },
      {
        "champ": "run",
        "avant": {
          "genre": "vide"
        },
        "apres": {
          "genre": "run",
          "annuel": 50000,
          "nature": "autre",
          "debut": "livraison"
        },
        "derive": false,
        "note": null,
        "appui": null
      },
      {
        "champ": "coutTotalDemande",
        "avant": {
          "genre": "montant",
          "euros": 0
        },
        "apres": {
          "genre": "montant",
          "euros": 500000
        },
        "derive": true,
        "note": null,
        "appui": null
      }
    ],
    "alertes": [],
    "infos": [
      {
        "code": "valeur_par_defaut",
        "parametres": {
          "champ": "run"
        }
      }
    ],
    "bilan": [],
    "source": null
  }
}

export const budgetExecutee: PropositionVueApi = {
  "id": "PRO-4",
  "creeLe": "2026-12-08T10:00:00.000Z",
  "expireLe": "2026-12-08T10:30:00.000Z",
  "statut": "executee",
  "fondeeSurDonnees": false,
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
        "champ": "sousEnveloppes",
        "avant": {
          "genre": "vide"
        },
        "apres": {
          "genre": "sous_enveloppes",
          "lignes": [
            {
              "montant": 500000,
              "nature": "capex",
              "source": "externe",
              "libelle": null
            }
          ],
          "total": 500000
        },
        "derive": false,
        "note": null,
        "appui": null
      },
      {
        "champ": "run",
        "avant": {
          "genre": "vide"
        },
        "apres": {
          "genre": "run",
          "annuel": 50000,
          "nature": "autre",
          "debut": "livraison"
        },
        "derive": false,
        "note": null,
        "appui": null
      },
      {
        "champ": "coutTotalDemande",
        "avant": {
          "genre": "montant",
          "euros": 0
        },
        "apres": {
          "genre": "montant",
          "euros": 500000
        },
        "derive": true,
        "note": null,
        "appui": null
      }
    ],
    "alertes": [],
    "infos": [
      {
        "code": "valeur_par_defaut",
        "parametres": {
          "champ": "run"
        }
      }
    ],
    "bilan": [
      {
        "commande": "definirSousEnveloppes",
        "statut": "appliquee",
        "erreur": null
      },
      {
        "commande": "definirRunInitiative",
        "statut": "appliquee",
        "erreur": null
      }
    ],
    "source": null
  }
}

/** Scénario 3 : alerte de plafond de P1 sur INI-011, qui ne bloque pas. */
export const plafondEnAttente: PropositionVueApi = {
  "id": "PRO-5",
  "creeLe": "2026-12-08T10:00:00.000Z",
  "expireLe": "2026-12-08T10:30:00.000Z",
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
  "jeton": "555555555555555555555555555555555555555555555555",
  "prealables": [],
  "creation": null,
  "modification": {
    "cible": "INI-011",
    "type": "initiative",
    "titre": "Observabilité de la plateforme",
    "lignes": [
      {
        "champ": "priorite",
        "avant": {
          "genre": "code",
          "code": "p2"
        },
        "apres": {
          "genre": "code",
          "code": "p1"
        },
        "derive": false,
        "note": null,
        "appui": null
      }
    ],
    "alertes": [
      {
        "code": "plafond_p1_depasse",
        "parametres": {
          "portefeuille": "socle",
          "plafond": 4,
          "nombre": 5
        }
      }
    ],
    "infos": [
      {
        "code": "alerte_non_bloquante",
        "parametres": {}
      }
    ],
    "bilan": [],
    "source": null
  }
}

export const plafondExecutee: PropositionVueApi = {
  "id": "PRO-6",
  "creeLe": "2026-12-08T10:00:00.000Z",
  "expireLe": "2026-12-08T10:30:00.000Z",
  "statut": "executee",
  "fondeeSurDonnees": false,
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
    "cible": "INI-011",
    "type": "initiative",
    "titre": "Observabilité de la plateforme",
    "lignes": [
      {
        "champ": "priorite",
        "avant": {
          "genre": "code",
          "code": "p2"
        },
        "apres": {
          "genre": "code",
          "code": "p1"
        },
        "derive": false,
        "note": null,
        "appui": null
      }
    ],
    "alertes": [
      {
        "code": "plafond_p1_depasse",
        "parametres": {
          "portefeuille": "socle",
          "plafond": 4,
          "nombre": 5
        }
      }
    ],
    "infos": [
      {
        "code": "alerte_non_bloquante",
        "parametres": {}
      }
    ],
    "bilan": [
      {
        "commande": "definirPriorite",
        "statut": "appliquee",
        "erreur": null
      }
    ],
    "source": null
  }
}

/** Cas limites : exécution partielle (bilan par étape), conflit d'empreinte, expirée, lot avec texte long et trimestre. */
export const partielle: PropositionVueApi = {
  "id": "PRO-7",
  "creeLe": "2026-12-08T10:00:00.000Z",
  "expireLe": "2026-12-08T10:30:00.000Z",
  "statut": "echec",
  "fondeeSurDonnees": false,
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
        "champ": "priorite",
        "avant": {
          "genre": "code",
          "code": "p2"
        },
        "apres": {
          "genre": "code",
          "code": "p1"
        },
        "derive": false,
        "note": null,
        "appui": null
      },
      {
        "champ": "statutBudget",
        "avant": {
          "genre": "code",
          "code": "qualifiee"
        },
        "apres": {
          "genre": "code",
          "code": "engagee"
        },
        "derive": false,
        "note": null,
        "appui": null
      },
      {
        "champ": "statut",
        "avant": {
          "genre": "code",
          "code": "en_qualification"
        },
        "apres": {
          "genre": "code",
          "code": "en_instruction"
        },
        "derive": false,
        "note": null,
        "appui": null
      }
    ],
    "alertes": [],
    "infos": [],
    "bilan": [
      {
        "commande": "definirPriorite",
        "statut": "appliquee",
        "erreur": null
      },
      {
        "commande": "definirStatutBudget",
        "statut": "echec",
        "erreur": {
          "code": "non_autorise"
        }
      },
      {
        "commande": "changerStatut",
        "statut": "non_tentee",
        "erreur": null
      }
    ],
    "source": null
  }
}

export const conflit: PropositionVueApi = {
  "id": "PRO-8",
  "creeLe": "2026-12-08T10:00:00.000Z",
  "expireLe": "2026-12-08T10:30:00.000Z",
  "statut": "echec",
  "fondeeSurDonnees": false,
  "synthese": [],
  "resultat": [],
  "erreur": {
    "code": "conflit_modification"
  },
  "collecte": null,
  "raisonAnnulation": null,
  "modifiable": false,
  "commande": null,
  "masse": null,
  "jeton": null,
  "prealables": [],
  "creation": null,
  "modification": {
    "cible": "INI-011",
    "type": "initiative",
    "titre": "Observabilité de la plateforme",
    "lignes": [
      {
        "champ": "priorite",
        "avant": {
          "genre": "code",
          "code": "p2"
        },
        "apres": {
          "genre": "code",
          "code": "p1"
        },
        "derive": false,
        "note": null,
        "appui": null
      }
    ],
    "alertes": [],
    "infos": [],
    "bilan": [],
    "source": null
  }
}

export const expiree: PropositionVueApi = {
  "id": "PRO-9",
  "creeLe": "2026-12-08T10:00:00.000Z",
  "expireLe": "2026-12-08T10:30:00.000Z",
  "statut": "expiree",
  "fondeeSurDonnees": false,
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
    "cible": "INI-007",
    "type": "initiative",
    "titre": "Entrepôt de données cloud",
    "lignes": [
      {
        "champ": "priorite",
        "avant": {
          "genre": "code",
          "code": "p2"
        },
        "apres": {
          "genre": "code",
          "code": "p1"
        },
        "derive": false,
        "note": null,
        "appui": null
      }
    ],
    "alertes": [],
    "infos": [],
    "bilan": [],
    "source": null
  }
}

export const lot: PropositionVueApi = {
  "id": "PRO-10",
  "creeLe": "2026-12-08T10:00:00.000Z",
  "expireLe": "2026-12-08T10:30:00.000Z",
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
  "jeton": "101010101010101010101010101010101010101010101010",
  "prealables": [],
  "creation": null,
  "modification": {
    "cible": "INI-009-L1",
    "type": "lot",
    "titre": "Cadrage",
    "lignes": [
      {
        "champ": "livrables",
        "avant": {
          "genre": "texte_long",
          "extrait": "Note de cadrage",
          "longueur": 15
        },
        "apres": {
          "genre": "texte_long",
          "extrait": "Note de cadrage et plan de migration",
          "longueur": 36
        },
        "derive": false,
        "note": null,
        "appui": null
      },
      {
        "champ": "demarrage",
        "avant": {
          "genre": "vide"
        },
        "apres": {
          "genre": "trimestre",
          "trimestre": "2027-T3"
        },
        "derive": false,
        "note": null,
        "appui": null
      }
    ],
    "alertes": [],
    "infos": [],
    "bilan": [],
    "source": null
  }
}

/** Conversation relue : message avec contexte, carte, « oui » tapé, bloc `resultat`. */
export const conversationAvecResultat: ConversationVueApi = {
  "id": "CNV-0123456789ab",
  "titre": "La priorité est 1",
  "creeLe": "2026-12-08T10:00:00.000Z",
  "modifieLe": "2026-12-08T10:00:00.000Z",
  "enCours": false,
  "messages": [
    {
      "role": "utilisateur",
      "date": "2026-12-08T10:00:00.000Z",
      "texte": "la priorité est 1",
      "fichiers": [],
      "tableauMasque": false
    },
    {
      "role": "assistant",
      "date": "2026-12-08T10:00:00.000Z",
      "texte": "Je passe INI-007 Entrepôt de données cloud en P1 (elle est en P2). Je confirme ?",
      "outils": [],
      "blocs": [
        {
          "type": "proposition",
          "proposition": "PRO-2"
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
          "proposition": "PRO-2"
        }
      ],
      "coupee": false
    }
  ],
  "fichiers": [],
  "propositions": [
    {
      "id": "PRO-1",
      "creeLe": "2026-12-08T10:00:00.000Z",
      "expireLe": "2026-12-08T10:30:00.000Z",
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
      "jeton": "111111111111111111111111111111111111111111111111",
      "prealables": [],
      "creation": null,
      "modification": {
        "cible": "INI-007",
        "type": "initiative",
        "titre": "Entrepôt de données cloud",
        "lignes": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p2"
            },
            "apres": {
              "genre": "code",
              "code": "p1"
            },
            "derive": false,
            "note": null,
            "appui": null
          }
        ],
        "alertes": [],
        "infos": [
          {
            "code": "plafond_p1_respecte",
            "parametres": {
              "portefeuille": "finance",
              "nombre": 3,
              "plafond": 3
            }
          }
        ],
        "bilan": [],
        "source": null
      }
    },
    {
      "id": "PRO-2",
      "creeLe": "2026-12-08T10:00:00.000Z",
      "expireLe": "2026-12-08T10:30:00.000Z",
      "statut": "executee",
      "fondeeSurDonnees": false,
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
        "cible": "INI-007",
        "type": "initiative",
        "titre": "Entrepôt de données cloud",
        "lignes": [
          {
            "champ": "priorite",
            "avant": {
              "genre": "code",
              "code": "p2"
            },
            "apres": {
              "genre": "code",
              "code": "p1"
            },
            "derive": false,
            "note": null,
            "appui": null
          }
        ],
        "alertes": [],
        "infos": [
          {
            "code": "plafond_p1_respecte",
            "parametres": {
              "portefeuille": "finance",
              "nombre": 3,
              "plafond": 3
            }
          }
        ],
        "bilan": [],
        "source": null
      }
    }
  ],
  "correspondances": [],
  "questions": []
}

/** Entrée d'historique d'une écriture de l'assistant (`canal`, `saisie`). */
export const historiqueAssistant: EntreeHistoriqueApi = {
  "instant": "2026-12-08T10:00:00.000Z",
  "auteur": "a.durand",
  "horsApplication": false,
  "note": {
    "action": "definirPriorite",
    "motif": null,
    "snapshot": null,
    "canal": "assistant",
    "saisie": "CNV-0123456789ab.PRO-2",
    "source": null
  },
  "changements": [
    {
      "champ": "priorite",
      "cle": null,
      "avant": "p2",
      "apres": "p1"
    }
  ],
  "corpsModifie": false
}

/** Champs du catalogue de saisie, par type : chacun doit avoir son libellé (`chat.champ` ou `fiche.champ`). */
export const CHAMPS_SAISIE: Record<string, readonly string[]> = {
  "initiative": [
    "titre",
    "tags",
    "categorie",
    "sponsor",
    "porteur",
    "echeance",
    "portefeuille",
    "origine",
    "dateSouhaitee",
    "dureeTrimestres",
    "corps",
    "chargeJh",
    "confiance",
    "accompagnementPct",
    "priorite",
    "valeurMetier",
    "urgence",
    "reductionRisque",
    "effetLevier",
    "taille",
    "natureValeur",
    "valeurAttendue",
    "sousEnveloppes",
    "run",
    "demarrage",
    "statutBudget",
    "statut"
  ],
  "lot": [
    "titre",
    "livrables",
    "dureeTrimestres",
    "demarrage",
    "equipe",
    "statut"
  ],
  "application": [
    "titre",
    "domaine",
    "responsableMetier",
    "responsableIt",
    "nature",
    "editeur",
    "version",
    "stack",
    "hebergement",
    "finSupport",
    "time",
    "timeJustification",
    "criticite",
    "corps",
    "statut"
  ],
  "decision": [
    "titre",
    "decideur",
    "typeInstance",
    "portefeuille",
    "tags",
    "corps",
    "statut"
  ],
  "nc": [
    "titre",
    "gravite",
    "source",
    "responsable",
    "echeance",
    "tags",
    "corps",
    "statut"
  ],
  "capacite": [
    "titre",
    "responsableMetier",
    "maturiteActuelle",
    "maturiteCible",
    "criticite",
    "tags",
    "corps",
    "statut"
  ],
  "regle": [
    "titre",
    "niveau",
    "force",
    "verification",
    "critere",
    "applicabilite",
    "source",
    "corps",
    "statut"
  ],
  "enjeu": [
    "titre",
    "origine",
    "porteur",
    "horizon",
    "tags",
    "corps",
    "statut"
  ],
  "gap": [
    "titre",
    "priorite",
    "etatActuel",
    "etatCible",
    "echeance",
    "tags",
    "corps",
    "statut"
  ],
  "instance": [
    "titre",
    "typeInstance",
    "organe",
    "portefeuille",
    "date",
    "dureeMin",
    "membres",
    "tags",
    "corps",
    "statut"
  ]
}
