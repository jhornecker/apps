// Généré par packages/application/tests/chat-source-l5-fixtures.test.ts (masse depuis une source libre, UX-E13-L5) : ne pas modifier à la main.
import type { ConversationVueApi } from '~/utils/chat'

/** Scénario 25 : plus de 5 décisions, un fichier à télécharger (`gestes.telecharger`), aucune question de ligne. */
export const conversationFichier: ConversationVueApi = {
  "id": "CNV-000000000001",
  "titre": "",
  "creeLe": "2026-12-08T10:00:00.000Z",
  "modifieLe": "2026-12-08T10:00:00.000Z",
  "enCours": false,
  "messages": [
    {
      "role": "utilisateur",
      "date": "2026-12-08T10:00:00.000Z",
      "texte": "Mets à jour avec ce tableau",
      "fichiers": [],
      "tableauMasque": true
    }
  ],
  "fichiers": [],
  "propositions": [
    {
      "id": "PRO-1",
      "creeLe": "2026-12-08T10:00:00.000Z",
      "expireLe": "2026-12-08T10:00:00.000Z",
      "statut": "en_attente",
      "fondeeSurDonnees": true,
      "synthese": [],
      "resultat": [],
      "erreur": null,
      "collecte": null,
      "modifiable": false,
      "masse": {
        "origine": {
          "genre": "source",
          "source": {
            "lecture": "TAB-1",
            "genre": "document",
            "fichier": "F1",
            "nom": "suivi.xlsx",
            "feuille": "Projets",
            "type": "initiative",
            "colonnes": [
              {
                "rang": 2,
                "entete": "Montant",
                "role": "champ",
                "champ": "coutBuild",
                "etat": "sure",
                "raison": null,
                "unite": null,
                "format": null
              }
            ],
            "comptes": {
              "lues": 3,
              "sures": 2,
              "problemes": 1,
              "decisions": 6,
              "nonModifiables": 0,
              "inchangees": 0,
              "sansCorrespondance": 0,
              "colonnesUtilisees": 1,
              "colonnesIncertainesIgnorees": 0
            },
            "arbitrage": "fichier",
            "depuisArbitrage": false
          }
        },
        "comptes": {
          "lignes": 2,
          "modifiees": 2,
          "inchangees": 0,
          "refusees": 0
        },
        "alertes": [],
        "infos": [],
        "traitees": 0,
        "bilan": null,
        "arretDemande": false,
        "gestes": {
          "arreter": false,
          "reprendre": false,
          "telecharger": true
        },
        "lignes": [
          {
            "cible": "INI-101",
            "rang": 11,
            "titre": "Initiative 1",
            "issue": "modifiee",
            "raison": null,
            "motif": null,
            "champ": null,
            "valeurs": [
              {
                "champ": "coutBuild",
                "avant": {
                  "genre": "montant",
                  "euros": 1000
                },
                "apres": {
                  "genre": "montant",
                  "euros": 2000
                }
              }
            ],
            "bilan": null
          },
          {
            "cible": "INI-102",
            "rang": 12,
            "titre": "Initiative 2",
            "issue": "modifiee",
            "raison": null,
            "motif": null,
            "champ": null,
            "valeurs": [
              {
                "champ": "coutBuild",
                "avant": {
                  "genre": "montant",
                  "euros": 1000
                },
                "apres": {
                  "genre": "montant",
                  "euros": 2000
                }
              }
            ],
            "bilan": null
          }
        ],
        "pages": 1,
        "effectifs": {
          "toutes": 2,
          "echec": 0,
          "refusee": 0,
          "non_tentee": 0,
          "modifiee": 2,
          "inchangee": 0
        },
        "affichage": "complet"
      },
      "jeton": "aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa",
      "prealables": [],
      "creation": null,
      "modification": null
    }
  ],
  "correspondances": [],
  "questions": [
    {
      "id": "QST-1",
      "nature": "colonne",
      "code": "unite_contradictoire",
      "colonne": 2,
      "entete": "Montant",
      "ligne": null,
      "champ": "coutBuild",
      "brut": null,
      "choix": [
        {
          "cle": "euros",
          "objet": null,
          "titre": null
        },
        {
          "cle": "milliers_euros",
          "objet": null,
          "titre": null
        },
        {
          "cle": "ne_pas_utiliser",
          "objet": null,
          "titre": null
        }
      ],
      "reponse": null,
      "lecture": "TAB-1"
    }
  ]
}

/** Scénario 24 : peu de décisions, questions directes dans le chat, pas de fichier. */
export const conversationChat: ConversationVueApi = {
  "id": "CNV-000000000002",
  "titre": "",
  "creeLe": "2026-12-08T10:00:00.000Z",
  "modifieLe": "2026-12-08T10:00:00.000Z",
  "enCours": false,
  "messages": [
    {
      "role": "utilisateur",
      "date": "2026-12-08T10:00:00.000Z",
      "texte": "Mets à jour avec ce tableau",
      "fichiers": [],
      "tableauMasque": true
    }
  ],
  "fichiers": [],
  "propositions": [
    {
      "id": "PRO-1",
      "creeLe": "2026-12-08T10:00:00.000Z",
      "expireLe": "2026-12-08T10:00:00.000Z",
      "statut": "en_attente",
      "fondeeSurDonnees": true,
      "synthese": [],
      "resultat": [],
      "erreur": null,
      "collecte": null,
      "modifiable": false,
      "masse": {
        "origine": {
          "genre": "source",
          "source": {
            "lecture": "TAB-1",
            "genre": "document",
            "fichier": "F1",
            "nom": "suivi.xlsx",
            "feuille": "Projets",
            "type": "initiative",
            "colonnes": [
              {
                "rang": 2,
                "entete": "Montant",
                "role": "champ",
                "champ": "coutBuild",
                "etat": "sure",
                "raison": null,
                "unite": null,
                "format": null
              }
            ],
            "comptes": {
              "lues": 3,
              "sures": 2,
              "problemes": 1,
              "decisions": 1,
              "nonModifiables": 0,
              "inchangees": 0,
              "sansCorrespondance": 0,
              "colonnesUtilisees": 1,
              "colonnesIncertainesIgnorees": 0
            },
            "arbitrage": "chat",
            "depuisArbitrage": false
          }
        },
        "comptes": {
          "lignes": 2,
          "modifiees": 2,
          "inchangees": 0,
          "refusees": 0
        },
        "alertes": [],
        "infos": [],
        "traitees": 0,
        "bilan": null,
        "arretDemande": false,
        "gestes": {
          "arreter": false,
          "reprendre": false,
          "telecharger": false
        },
        "lignes": [
          {
            "cible": "INI-101",
            "rang": 11,
            "titre": "Initiative 1",
            "issue": "modifiee",
            "raison": null,
            "motif": null,
            "champ": null,
            "valeurs": [
              {
                "champ": "coutBuild",
                "avant": {
                  "genre": "montant",
                  "euros": 1000
                },
                "apres": {
                  "genre": "montant",
                  "euros": 2000
                }
              }
            ],
            "bilan": null
          },
          {
            "cible": "INI-102",
            "rang": 12,
            "titre": "Initiative 2",
            "issue": "modifiee",
            "raison": null,
            "motif": null,
            "champ": null,
            "valeurs": [
              {
                "champ": "coutBuild",
                "avant": {
                  "genre": "montant",
                  "euros": 1000
                },
                "apres": {
                  "genre": "montant",
                  "euros": 2000
                }
              }
            ],
            "bilan": null
          }
        ],
        "pages": 1,
        "effectifs": {
          "toutes": 2,
          "echec": 0,
          "refusee": 0,
          "non_tentee": 0,
          "modifiee": 2,
          "inchangee": 0
        },
        "affichage": "complet"
      },
      "jeton": "aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa",
      "prealables": [],
      "creation": null,
      "modification": null
    }
  ],
  "correspondances": [],
  "questions": [
    {
      "id": "QST-1",
      "nature": "colonne",
      "code": "unite_contradictoire",
      "colonne": 2,
      "entete": "Montant",
      "ligne": null,
      "champ": "coutBuild",
      "brut": null,
      "choix": [
        {
          "cle": "euros",
          "objet": null,
          "titre": null
        },
        {
          "cle": "milliers_euros",
          "objet": null,
          "titre": null
        },
        {
          "cle": "ne_pas_utiliser",
          "objet": null,
          "titre": null
        }
      ],
      "reponse": null,
      "lecture": "TAB-1"
    }
  ]
}

/** Codes que le serveur peut émettre : chacun doit avoir son texte dans `locales/fr/chat.json`. */
export const RAISONS_COLONNE_EMISES: readonly string[] = [
  "unite_contradictoire",
  "jour_mois_indecidable",
  "sous_enveloppes_a_preciser",
  "entete_incertain",
  "type_a_confirmer",
  "champ_inconnu",
  "champ_en_double",
  "trop_de_champs",
  "valeurs_illisibles",
  "colonne_sensible",
  "colonne_masquee",
  "sans_champ",
  "trop_de_colonnes_douteuses"
]

export const RAISONS_COLONNE_INCERTAINES: readonly string[] = [
  "unite_contradictoire",
  "jour_mois_indecidable",
  "sous_enveloppes_a_preciser",
  "entete_incertain",
  "type_a_confirmer"
]

export const CODES_PROBLEME_EMIS: readonly string[] = [
  "valeur_inconnue",
  "nom_ambigu",
  "nom_proche",
  "id_nom_incoherents",
  "valeur_illisible",
  "double_dans_source"
]

export const CODES_QUESTION_LIGNE_EMIS: readonly string[] = [
  "nom_ambigu",
  "nom_proche",
  "id_nom_incoherents",
  "valeur_illisible",
  "double_dans_source"
]

export const DECISIONS_EMISES: readonly string[] = [
  "appliquer",
  "ignorer",
  "creer_valeur"
]

export const REFUS_EMIS: readonly string[] = [
  "types_melanges",
  "source_illisible",
  "source_vide",
  "trop_de_lignes",
  "aucune_colonne_utilisable",
  "type_inconnu",
  "en_tetes_introuvables",
  "trop_de_lectures"
]
