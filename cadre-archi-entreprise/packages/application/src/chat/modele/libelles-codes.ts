// GÉNÉRÉ par scripts/generer-libelles-codes.mjs : ne pas modifier à la main (pnpm exec node scripts/generer-libelles-codes.mjs).
// Source : packages/front/app/locales/fr/code.json et statut.json.

/** Libellés des codes, par champ de sortie (typeInstance, priorite…). */
export const LIBELLES_CHAMPS: Readonly<Record<string, Readonly<Record<string, string>>>> = {
  "typeInstance": {
    "comite_portefeuille": "Comité de portefeuille",
    "comite_dsi": "Comité DSI",
    "revue_architecture": "Design Authority",
    "comite_mep": "Comité de mise en production",
    "comite_investissement": "Comité d'investissement"
  },
  "typeDecision": {
    "arbitrage": "Arbitrage",
    "porte": "Porte",
    "avis_architecture": "Avis d'architecture",
    "adr": "Décision d'architecture",
    "arbitrage_budgetaire": "Arbitrage budgétaire"
  },
  "priorite": {
    "basse": "Basse",
    "moyenne": "Moyenne",
    "haute": "Haute"
  },
  "criticite": {
    "basse": "Basse",
    "moyenne": "Moyenne",
    "haute": "Haute"
  },
  "gravite": {
    "mineure": "Mineure",
    "moyenne": "Moyenne",
    "majeure": "Majeure"
  },
  "categorie": {
    "nouveau_produit": "Nouveau produit",
    "evolution": "Évolution",
    "remplacement": "Remplacement",
    "tactique": "Tactique"
  },
  "origine": {
    "architecte": "Architecte",
    "adr": "Décision d'architecture",
    "sdsi": "SDSI",
    "initiative": "Initiative",
    "metier": "Métier",
    "architecture": "Architecture",
    "technique": "Technique",
    "modernisation": "Modernisation",
    "reglementaire": "Réglementaire"
  },
  "nature": {
    "developpement": "Développement",
    "progiciel": "Progiciel",
    "saas": "SaaS"
  },
  "hebergement": {
    "on_premise": "Sur site",
    "cloud": "Cloud",
    "saas": "SaaS",
    "hds": "Hébergeur de santé (HDS)"
  },
  "time": {
    "tolerate": "Tolérer",
    "invest": "Investir",
    "migrate": "Migrer",
    "eliminate": "Éliminer"
  },
  "niveau": {
    "principe": "Principe",
    "urbanisme": "Urbanisme",
    "standard_technique": "Standard technique"
  },
  "force": {
    "obligatoire": "Obligatoire",
    "recommandee": "Recommandée"
  },
  "verification": {
    "code": "Code",
    "flux": "Flux",
    "entretien": "Entretien"
  },
  "source": {
    "instruction": "Instruction",
    "audit": "Audit",
    "edb": "Expression de besoin",
    "etude_opportunite": "Étude d'opportunité",
    "saisie": "Saisie",
    "cadre": "Ce que Cadre sait déjà",
    "evaluation": "Évaluation d'architecture",
    "notation": "Notation de la fiche",
    "comite_mep": "Comité de mise en production"
  },
  "famille": {
    "donnees": "Données",
    "integration": "Intégration",
    "build": "Build",
    "saas": "SaaS",
    "code": "Code",
    "securite": "Sécurité"
  },
  "classement": {
    "cible": "Classement : cible",
    "transitoire": "Classement : transitoire",
    "tactique": "Classement : tactique",
    "hors_trajectoire": "Hors trajectoire"
  }
}

/** Libellés des statuts, par type d'objet puis par code. */
export const LIBELLES_STATUTS: Readonly<Record<string, Readonly<Record<string, string>>>> = {
  "regle": {
    "brouillon": "Brouillon",
    "active": "Active",
    "retiree": "Retirée"
  },
  "exercice": {
    "ouvert": "Ouvert",
    "clos": "Clos"
  },
  "capacite": {
    "active": "Active",
    "retiree": "Retirée"
  },
  "enjeu": {
    "propose": "Proposé",
    "valide": "Validé",
    "abandonne": "Abandonné"
  },
  "gap": {
    "ouvert": "Ouvert",
    "couvert": "Couvert",
    "resorbe": "Résorbé",
    "abandonne": "Abandonné"
  },
  "application": {
    "actuelle": "Actuelle",
    "cible": "Cible",
    "a_decommissionner": "À décommissionner",
    "decommissionnee": "Décommissionnée"
  },
  "initiative": {
    "brouillon": "Brouillon",
    "en_qualification": "En qualification",
    "en_instruction": "En instruction",
    "en_arbitrage": "En arbitrage",
    "decidee": "Décidée",
    "en_realisation": "En réalisation",
    "cloturee": "Clôturée",
    "abandonnee": "Abandonnée"
  },
  "decision": {
    "brouillon": "Brouillon",
    "soumise": "À trancher",
    "acceptee": "Acceptée",
    "rejetee": "Rejetée",
    "remplacee": "Remplacée",
    "depreciee": "Dépréciée"
  },
  "instance": {
    "planifiee": "Planifiée",
    "ordre_du_jour_valide": "Ordre du jour validé",
    "tenue": "Tenue",
    "close": "Clôturée"
  },
  "nc": {
    "ouverte": "Ouverte",
    "acceptee": "Acceptée",
    "en_remediation": "En remédiation",
    "levee": "Levée"
  },
  "technologie": {
    "active": "Active",
    "retiree": "Retirée"
  },
  "donnee_maitre": {
    "active": "Active",
    "retiree": "Retirée"
  },
  "idee": {
    "a_l_etude": "À l'étude",
    "incorporee": "Incorporée",
    "ecartee": "Écartée",
    "archivee": "Archivée"
  }
}
