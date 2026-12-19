// Généré par packages/application/tests/lots-fixtures.test.ts (sorties de lireLotsInitiative sur le monde fictif) : ne pas modifier à la main.
import type { LotsInitiativeApi } from '~/utils/lots'

export const lotsDates: LotsInitiativeApi = {
  "initiative": "INI-004",
  "etape": "en_instruction",
  "modifiable": true,
  "demarrage": "2027-T3",
  "dureeTrimestres": 4,
  "minimum": 5,
  "reste": 0,
  "lots": [
    {
      "id": "INI-004-L1",
      "titre": "Lot 1",
      "statut": "a_planifier",
      "livrables": null,
      "dureeTrimestres": null,
      "demarrage": "2027-T4",
      "equipe": "paiement",
      "equipePropre": {
        "genre": "declaree",
        "code": "paiement",
        "libelle": "Paiement",
        "portefeuille": "digital",
        "active": true
      },
      "equipeEffective": {
        "genre": "declaree",
        "code": "paiement",
        "libelle": "Paiement",
        "portefeuille": "digital",
        "active": true
      },
      "taille": null,
      "chargeJh": null,
      "budget": null,
      "confiance": null,
      "liens": [],
      "statutsAtteignables": [
        "planifie",
        "abandonne"
      ],
      "supprimable": true,
      "alertes": [],
      "suiteDe": null,
      "alertesDependances": [],
      "periode": {
        "debut": "2027-T4",
        "fin": "2027-T4"
      }
    },
    {
      "id": "INI-004-L2",
      "titre": "Lot 2",
      "statut": "a_planifier",
      "livrables": null,
      "dureeTrimestres": 2,
      "demarrage": null,
      "equipe": "Facturation",
      "equipePropre": {
        "genre": "non_reconnue",
        "texte": "Facturation"
      },
      "equipeEffective": {
        "genre": "non_reconnue",
        "texte": "Facturation"
      },
      "taille": null,
      "chargeJh": null,
      "budget": null,
      "confiance": null,
      "liens": [],
      "statutsAtteignables": [
        "planifie",
        "abandonne"
      ],
      "supprimable": true,
      "alertes": [],
      "suiteDe": "INI-004-L1",
      "alertesDependances": [],
      "periode": {
        "debut": "2028-T1",
        "fin": "2028-T2"
      }
    },
    {
      "id": "INI-004-L3",
      "titre": "Lot 3",
      "statut": "a_planifier",
      "livrables": null,
      "dureeTrimestres": null,
      "demarrage": "2027-T2",
      "equipe": null,
      "equipePropre": null,
      "equipeEffective": {
        "genre": "declaree",
        "code": "socle",
        "libelle": "Socle",
        "portefeuille": "digital",
        "active": true
      },
      "taille": null,
      "chargeJh": null,
      "budget": null,
      "confiance": null,
      "liens": [],
      "statutsAtteignables": [
        "planifie",
        "abandonne"
      ],
      "supprimable": true,
      "alertes": [
        "lot_avant_demarrage"
      ],
      "suiteDe": null,
      "alertesDependances": [],
      "periode": {
        "debut": "2027-T2",
        "fin": "2027-T2"
      }
    },
    {
      "id": "INI-004-L4",
      "titre": "Lot 4",
      "statut": "a_planifier",
      "livrables": null,
      "dureeTrimestres": null,
      "demarrage": null,
      "equipe": null,
      "equipePropre": null,
      "equipeEffective": {
        "genre": "declaree",
        "code": "socle",
        "libelle": "Socle",
        "portefeuille": "digital",
        "active": true
      },
      "taille": null,
      "chargeJh": null,
      "budget": null,
      "confiance": null,
      "liens": [],
      "statutsAtteignables": [
        "planifie",
        "abandonne"
      ],
      "supprimable": true,
      "alertes": [],
      "suiteDe": "INI-004-L3",
      "alertesDependances": [],
      "periode": {
        "debut": "2027-T3",
        "fin": "2027-T3"
      }
    }
  ],
  "consolidation": {
    "lots": [
      {
        "id": "INI-004-L1",
        "statut": "a_planifier",
        "implicite": false,
        "periode": {
          "debut": "2027-T4",
          "fin": "2027-T4"
        },
        "alerte": null
      },
      {
        "id": "INI-004-L2",
        "statut": "a_planifier",
        "implicite": false,
        "periode": {
          "debut": "2028-T1",
          "fin": "2028-T2"
        },
        "alerte": null
      },
      {
        "id": "INI-004-L3",
        "statut": "a_planifier",
        "implicite": false,
        "periode": {
          "debut": "2027-T2",
          "fin": "2027-T2"
        },
        "alerte": "orange"
      },
      {
        "id": "INI-004-L4",
        "statut": "a_planifier",
        "implicite": false,
        "periode": {
          "debut": "2027-T3",
          "fin": "2027-T3"
        },
        "alerte": null
      }
    ],
    "implicite": false,
    "periode": {
      "debut": "2027-T2",
      "fin": "2028-T2"
    },
    "avancement": {
      "livres": 0,
      "total": 4
    },
    "etat": "non_demarree",
    "alerte": "orange"
  },
  "equipeInitiative": {
    "genre": "declaree",
    "code": "socle",
    "libelle": "Socle",
    "portefeuille": "digital",
    "active": true
  },
  "choixEquipes": [
    {
      "code": "paiement",
      "libelle": "Paiement",
      "portefeuille": "digital",
      "groupe": "portefeuille"
    },
    {
      "code": "socle",
      "libelle": "Socle",
      "portefeuille": "digital",
      "groupe": "portefeuille"
    },
    {
      "code": "securite",
      "libelle": "Sécurité",
      "portefeuille": null,
      "groupe": "transverse"
    },
    {
      "code": "donnees",
      "libelle": "Données",
      "portefeuille": "data",
      "groupe": "autre"
    }
  ],
  "estimationJours": false
}

export const lotsDatesLecteur: LotsInitiativeApi = {
  "initiative": "INI-004",
  "etape": "en_instruction",
  "modifiable": false,
  "demarrage": "2027-T3",
  "dureeTrimestres": 4,
  "minimum": 5,
  "reste": 0,
  "lots": [
    {
      "id": "INI-004-L1",
      "titre": "Lot 1",
      "statut": "a_planifier",
      "livrables": null,
      "dureeTrimestres": null,
      "demarrage": "2027-T4",
      "equipe": "paiement",
      "equipePropre": {
        "genre": "declaree",
        "code": "paiement",
        "libelle": "Paiement",
        "portefeuille": "digital",
        "active": true
      },
      "equipeEffective": {
        "genre": "declaree",
        "code": "paiement",
        "libelle": "Paiement",
        "portefeuille": "digital",
        "active": true
      },
      "taille": null,
      "chargeJh": null,
      "budget": null,
      "confiance": null,
      "liens": [],
      "statutsAtteignables": [
        "planifie",
        "abandonne"
      ],
      "supprimable": true,
      "alertes": [],
      "suiteDe": null,
      "alertesDependances": [],
      "periode": {
        "debut": "2027-T4",
        "fin": "2027-T4"
      }
    },
    {
      "id": "INI-004-L2",
      "titre": "Lot 2",
      "statut": "a_planifier",
      "livrables": null,
      "dureeTrimestres": 2,
      "demarrage": null,
      "equipe": "Facturation",
      "equipePropre": {
        "genre": "non_reconnue",
        "texte": "Facturation"
      },
      "equipeEffective": {
        "genre": "non_reconnue",
        "texte": "Facturation"
      },
      "taille": null,
      "chargeJh": null,
      "budget": null,
      "confiance": null,
      "liens": [],
      "statutsAtteignables": [
        "planifie",
        "abandonne"
      ],
      "supprimable": true,
      "alertes": [],
      "suiteDe": "INI-004-L1",
      "alertesDependances": [],
      "periode": {
        "debut": "2028-T1",
        "fin": "2028-T2"
      }
    },
    {
      "id": "INI-004-L3",
      "titre": "Lot 3",
      "statut": "a_planifier",
      "livrables": null,
      "dureeTrimestres": null,
      "demarrage": "2027-T2",
      "equipe": null,
      "equipePropre": null,
      "equipeEffective": {
        "genre": "declaree",
        "code": "socle",
        "libelle": "Socle",
        "portefeuille": "digital",
        "active": true
      },
      "taille": null,
      "chargeJh": null,
      "budget": null,
      "confiance": null,
      "liens": [],
      "statutsAtteignables": [
        "planifie",
        "abandonne"
      ],
      "supprimable": true,
      "alertes": [
        "lot_avant_demarrage"
      ],
      "suiteDe": null,
      "alertesDependances": [],
      "periode": {
        "debut": "2027-T2",
        "fin": "2027-T2"
      }
    },
    {
      "id": "INI-004-L4",
      "titre": "Lot 4",
      "statut": "a_planifier",
      "livrables": null,
      "dureeTrimestres": null,
      "demarrage": null,
      "equipe": null,
      "equipePropre": null,
      "equipeEffective": {
        "genre": "declaree",
        "code": "socle",
        "libelle": "Socle",
        "portefeuille": "digital",
        "active": true
      },
      "taille": null,
      "chargeJh": null,
      "budget": null,
      "confiance": null,
      "liens": [],
      "statutsAtteignables": [
        "planifie",
        "abandonne"
      ],
      "supprimable": true,
      "alertes": [],
      "suiteDe": "INI-004-L3",
      "alertesDependances": [],
      "periode": {
        "debut": "2027-T3",
        "fin": "2027-T3"
      }
    }
  ],
  "consolidation": {
    "lots": [
      {
        "id": "INI-004-L1",
        "statut": "a_planifier",
        "implicite": false,
        "periode": {
          "debut": "2027-T4",
          "fin": "2027-T4"
        },
        "alerte": null
      },
      {
        "id": "INI-004-L2",
        "statut": "a_planifier",
        "implicite": false,
        "periode": {
          "debut": "2028-T1",
          "fin": "2028-T2"
        },
        "alerte": null
      },
      {
        "id": "INI-004-L3",
        "statut": "a_planifier",
        "implicite": false,
        "periode": {
          "debut": "2027-T2",
          "fin": "2027-T2"
        },
        "alerte": "orange"
      },
      {
        "id": "INI-004-L4",
        "statut": "a_planifier",
        "implicite": false,
        "periode": {
          "debut": "2027-T3",
          "fin": "2027-T3"
        },
        "alerte": null
      }
    ],
    "implicite": false,
    "periode": {
      "debut": "2027-T2",
      "fin": "2028-T2"
    },
    "avancement": {
      "livres": 0,
      "total": 4
    },
    "etat": "non_demarree",
    "alerte": "orange"
  },
  "equipeInitiative": {
    "genre": "declaree",
    "code": "socle",
    "libelle": "Socle",
    "portefeuille": "digital",
    "active": true
  },
  "choixEquipes": [
    {
      "code": "paiement",
      "libelle": "Paiement",
      "portefeuille": "digital",
      "groupe": "portefeuille"
    },
    {
      "code": "socle",
      "libelle": "Socle",
      "portefeuille": "digital",
      "groupe": "portefeuille"
    },
    {
      "code": "securite",
      "libelle": "Sécurité",
      "portefeuille": null,
      "groupe": "transverse"
    },
    {
      "code": "donnees",
      "libelle": "Données",
      "portefeuille": "data",
      "groupe": "autre"
    }
  ],
  "estimationJours": false
}

export const lotsInitiativeADater: LotsInitiativeApi = {
  "initiative": "INI-006",
  "etape": "en_instruction",
  "modifiable": true,
  "demarrage": null,
  "dureeTrimestres": null,
  "minimum": 2,
  "reste": 0,
  "lots": [
    {
      "id": "INI-006-L1",
      "titre": "Lot 1",
      "statut": "a_planifier",
      "livrables": null,
      "dureeTrimestres": null,
      "demarrage": null,
      "equipe": null,
      "equipePropre": null,
      "equipeEffective": null,
      "taille": null,
      "chargeJh": null,
      "budget": null,
      "confiance": null,
      "liens": [],
      "statutsAtteignables": [
        "planifie",
        "abandonne"
      ],
      "supprimable": true,
      "alertes": [],
      "suiteDe": null,
      "alertesDependances": [],
      "periode": null
    },
    {
      "id": "INI-006-L2",
      "titre": "Lot 2",
      "statut": "a_planifier",
      "livrables": null,
      "dureeTrimestres": null,
      "demarrage": null,
      "equipe": null,
      "equipePropre": null,
      "equipeEffective": null,
      "taille": null,
      "chargeJh": null,
      "budget": null,
      "confiance": null,
      "liens": [],
      "statutsAtteignables": [
        "planifie",
        "abandonne"
      ],
      "supprimable": true,
      "alertes": [],
      "suiteDe": null,
      "alertesDependances": [],
      "periode": null
    }
  ],
  "consolidation": {
    "lots": [
      {
        "id": "INI-006-L1",
        "statut": "a_planifier",
        "implicite": false,
        "periode": null,
        "alerte": null
      },
      {
        "id": "INI-006-L2",
        "statut": "a_planifier",
        "implicite": false,
        "periode": null,
        "alerte": null
      }
    ],
    "implicite": false,
    "periode": null,
    "avancement": {
      "livres": 0,
      "total": 2
    },
    "etat": "non_demarree",
    "alerte": null
  },
  "equipeInitiative": null,
  "choixEquipes": [
    {
      "code": "securite",
      "libelle": "Sécurité",
      "portefeuille": null,
      "groupe": "transverse"
    },
    {
      "code": "donnees",
      "libelle": "Données",
      "portefeuille": "data",
      "groupe": "autre"
    },
    {
      "code": "paiement",
      "libelle": "Paiement",
      "portefeuille": "digital",
      "groupe": "autre"
    },
    {
      "code": "socle",
      "libelle": "Socle",
      "portefeuille": "digital",
      "groupe": "autre"
    }
  ],
  "estimationJours": false
}
