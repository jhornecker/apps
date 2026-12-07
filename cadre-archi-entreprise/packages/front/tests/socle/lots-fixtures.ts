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
      "equipe": "Socle",
      "taille": null,
      "chargeJh": null,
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
      "equipe": "Paiement",
      "taille": null,
      "chargeJh": null,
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
      "taille": null,
      "chargeJh": null,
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
      "taille": null,
      "chargeJh": null,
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
  "equipes": [
    "Données",
    "Paiement",
    "Socle"
  ]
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
      "equipe": "Socle",
      "taille": null,
      "chargeJh": null,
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
      "equipe": "Paiement",
      "taille": null,
      "chargeJh": null,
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
      "taille": null,
      "chargeJh": null,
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
      "taille": null,
      "chargeJh": null,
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
  "equipes": [
    "Données",
    "Paiement",
    "Socle"
  ]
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
      "taille": null,
      "chargeJh": null,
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
      "taille": null,
      "chargeJh": null,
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
  "equipes": []
}
