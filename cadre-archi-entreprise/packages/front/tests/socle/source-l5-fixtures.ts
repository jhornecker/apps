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
      "raisonAnnulation": null,
      "modifiable": false,
      "commande": null,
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
                "champ": "run",
                "etat": "sure",
                "raison": null,
                "unite": null,
                "format": null
              }
            ],
            "comptes": {
              "lues": 6,
              "sures": 2,
              "aCreer": 0,
              "ecartees": 0,
              "nonReprises": 0,
              "lignesFeuille": 0,
              "problemes": 1,
              "decisions": 6,
              "nonModifiables": 0,
              "inchangees": 1,
              "sansCorrespondance": 1,
              "ignorees": 1,
              "lignesFichier": 2,
              "colonnesUtilisees": 1,
              "colonnesIncertainesIgnorees": 0,
              "parType": [],
              "liens": {
                "aCreer": 0,
                "existants": 0,
                "ecartes": 0,
                "nonTentes": 0
              }
            },
            "associations": [
              {
                "rang": 2,
                "entete": "Montant",
                "champ": "run"
              }
            ],
            "arbitrage": "fichier",
            "depuisArbitrage": false,
            "methode": "profils",
            "ecartees": [],
            "nonReprises": [],
            "feuillesIgnorees": [],
            "types": []
          }
        },
        "comptes": {
          "lignes": 3,
          "modifiees": 2,
          "inchangees": 1,
          "refusees": 0,
          "creations": 0
        },
        "liens": [],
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
            "type": null,
            "rang": 11,
            "titre": "Initiative 1",
            "issue": "modifiee",
            "raison": null,
            "motif": null,
            "champ": null,
            "valeurs": [
              {
                "champ": "run",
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
            "type": null,
            "rang": 12,
            "titre": "Initiative 2",
            "issue": "modifiee",
            "raison": null,
            "motif": null,
            "champ": null,
            "valeurs": [
              {
                "champ": "run",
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
            "cible": "INI-103",
            "type": null,
            "rang": 13,
            "titre": "Initiative 3",
            "issue": "inchangee",
            "raison": null,
            "motif": null,
            "champ": null,
            "valeurs": [
              {
                "champ": "run",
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
        "creations": [],
        "pagesCreations": 1,
        "pages": 1,
        "effectifs": {
          "toutes": 3,
          "echec": 0,
          "refusee": 0,
          "non_tentee": 0,
          "modifiee": 2,
          "inchangee": 1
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
      "champ": "run",
      "brut": null,
      "type": null,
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
      "progression": null,
      "parType": [],
      "lecture": "TAB-1"
    },
    {
      "id": "QST-2",
      "nature": "ligne",
      "code": "nom_ambigu",
      "colonne": null,
      "entete": null,
      "ligne": 37,
      "champ": null,
      "brut": "Passerelle API",
      "type": "initiative",
      "choix": [
        {
          "cle": "INI-021",
          "objet": "INI-021",
          "titre": "Passerelle API"
        },
        {
          "cle": "INI-034",
          "objet": "INI-034",
          "titre": "Passerelle API v2"
        },
        {
          "cle": "ignorer_ligne",
          "objet": null,
          "titre": null
        }
      ],
      "reponse": null,
      "progression": null,
      "parType": [],
      "lecture": "TAB-1"
    },
    {
      "id": "QST-3",
      "nature": "ligne",
      "code": "double_dans_source",
      "colonne": null,
      "entete": null,
      "ligne": 58,
      "champ": null,
      "brut": "Facturation électronique",
      "type": "initiative",
      "choix": [
        {
          "cle": "ligne_58",
          "objet": null,
          "titre": null
        },
        {
          "cle": "ligne_143",
          "objet": null,
          "titre": null
        },
        {
          "cle": "ignorer_ligne",
          "objet": null,
          "titre": null
        }
      ],
      "reponse": null,
      "progression": null,
      "parType": [],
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
      "raisonAnnulation": null,
      "modifiable": false,
      "commande": null,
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
                "champ": "run",
                "etat": "sure",
                "raison": null,
                "unite": null,
                "format": null
              }
            ],
            "comptes": {
              "lues": 6,
              "sures": 2,
              "aCreer": 0,
              "ecartees": 0,
              "nonReprises": 0,
              "lignesFeuille": 0,
              "problemes": 1,
              "decisions": 1,
              "nonModifiables": 0,
              "inchangees": 1,
              "sansCorrespondance": 1,
              "ignorees": 1,
              "lignesFichier": 0,
              "colonnesUtilisees": 1,
              "colonnesIncertainesIgnorees": 0,
              "parType": [],
              "liens": {
                "aCreer": 0,
                "existants": 0,
                "ecartes": 0,
                "nonTentes": 0
              }
            },
            "associations": [
              {
                "rang": 2,
                "entete": "Montant",
                "champ": "run"
              }
            ],
            "arbitrage": "chat",
            "depuisArbitrage": false,
            "methode": "profils",
            "ecartees": [],
            "nonReprises": [],
            "feuillesIgnorees": [],
            "types": []
          }
        },
        "comptes": {
          "lignes": 3,
          "modifiees": 2,
          "inchangees": 1,
          "refusees": 0,
          "creations": 0
        },
        "liens": [],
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
            "type": null,
            "rang": 11,
            "titre": "Initiative 1",
            "issue": "modifiee",
            "raison": null,
            "motif": null,
            "champ": null,
            "valeurs": [
              {
                "champ": "run",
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
            "type": null,
            "rang": 12,
            "titre": "Initiative 2",
            "issue": "modifiee",
            "raison": null,
            "motif": null,
            "champ": null,
            "valeurs": [
              {
                "champ": "run",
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
            "cible": "INI-103",
            "type": null,
            "rang": 13,
            "titre": "Initiative 3",
            "issue": "inchangee",
            "raison": null,
            "motif": null,
            "champ": null,
            "valeurs": [
              {
                "champ": "run",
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
        "creations": [],
        "pagesCreations": 1,
        "pages": 1,
        "effectifs": {
          "toutes": 3,
          "echec": 0,
          "refusee": 0,
          "non_tentee": 0,
          "modifiee": 2,
          "inchangee": 1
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
      "champ": "run",
      "brut": null,
      "type": null,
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
      "progression": null,
      "parType": [],
      "lecture": "TAB-1"
    },
    {
      "id": "QST-2",
      "nature": "ligne",
      "code": "nom_ambigu",
      "colonne": null,
      "entete": null,
      "ligne": 37,
      "champ": null,
      "brut": "Passerelle API",
      "type": "initiative",
      "choix": [
        {
          "cle": "INI-021",
          "objet": "INI-021",
          "titre": "Passerelle API"
        },
        {
          "cle": "INI-034",
          "objet": "INI-034",
          "titre": "Passerelle API v2"
        },
        {
          "cle": "ignorer_ligne",
          "objet": null,
          "titre": null
        }
      ],
      "reponse": null,
      "progression": null,
      "parType": [],
      "lecture": "TAB-1"
    },
    {
      "id": "QST-3",
      "nature": "ligne",
      "code": "double_dans_source",
      "colonne": null,
      "entete": null,
      "ligne": 58,
      "champ": null,
      "brut": "Facturation électronique",
      "type": "initiative",
      "choix": [
        {
          "cle": "ligne_58",
          "objet": null,
          "titre": null
        },
        {
          "cle": "ligne_143",
          "objet": null,
          "titre": null
        },
        {
          "cle": "ignorer_ligne",
          "objet": null,
          "titre": null
        }
      ],
      "reponse": null,
      "progression": null,
      "parType": [],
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
  "trop_de_lectures",
  "fichier_retire"
]

/** Champs qu'une source peut mettre à jour (massables, hors référence) pour au moins un type : chacun doit avoir son libellé (`chat.champ.*` ou `fiche.champ.*`). */
export const CHAMPS_MASSABLES_EMIS: readonly string[] = [
  "applicabilite",
  "build",
  "categorie",
  "confiance",
  "corps",
  "critere",
  "criticite",
  "date",
  "decideur",
  "demarrage",
  "domaine",
  "dureeMin",
  "dureeTrimestres",
  "echeance",
  "editeur",
  "effetLevier",
  "equipe",
  "etatActuel",
  "etatCible",
  "finSupport",
  "force",
  "gravite",
  "hebergement",
  "horizon",
  "livrables",
  "lots",
  "maturiteActuelle",
  "maturiteCible",
  "membres",
  "modulation",
  "nature",
  "natureValeur",
  "niveau",
  "organe",
  "origine",
  "portefeuille",
  "porteur",
  "priorite",
  "reductionRisque",
  "responsable",
  "responsableIt",
  "responsableMetier",
  "run",
  "source",
  "sousEnveloppes",
  "sponsor",
  "stack",
  "statut",
  "statutBudget",
  "tags",
  "taille",
  "time",
  "timeJustification",
  "transversesPct",
  "typeInstance",
  "urgence",
  "valeurAttendue",
  "valeurMetier",
  "verification",
  "version"
]
