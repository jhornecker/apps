// Jeu de données fictif — exercice « Budget 2027 ». Montants en K€.
// Trimestres indexés : 0 = 2027 T1 … 7 = 2028 T4 ; négatif = 2026.
window.CADRE_SEED = {
  exercice: { nom: "Budget 2027", annee: 2027 },
  params: {
    enveloppe: 7200,
    structure: 1500,
    runExistant: 2600,
    tj: 700,
    joursEtpAn: 200,
    accompagnementPct: 15,
    montéeMaxPct: 20,
    integrationJours: 20
  },
  portefeuilles: [
    { id: "DIG", nom: "Digital & Distribution", enveloppe: 900, capacite: 12, tj: null, couleur: "#4f6bed" },
    { id: "FIN", nom: "Finance & Pilotage", enveloppe: 400, capacite: 4, tj: null, couleur: "#1e9e8a" },
    { id: "DAT", nom: "Data", enveloppe: 600, capacite: 5, tj: 800, couleur: "#c2771d" },
    { id: "SOC", nom: "Socle technique", enveloppe: null, capacite: 5, tj: null, couleur: "#8a5cc2" }
  ],
  transverses: [
    { id: "ARC", nom: "Architecture", pct: 5, capacite: 2, actif: true },
    { id: "SEC", nom: "Sécurité", pct: 3, capacite: 1, actif: true },
    { id: "DEV", nom: "DevOps / plateforme", pct: 5, capacite: 2, actif: true },
    { id: "PRD", nom: "Production / exploitation", pct: 5, capacite: 2, actif: true },
    { id: "DAT", nom: "Data", pct: 3, capacite: 1, actif: true },
    { id: "PMO", nom: "PMO / gouvernance", pct: 2, capacite: 1, actif: true }
  ],
  instances: [
    { id: "CB", nom: "Council budgétaire", perimetre: ["*"] },
    { id: "CD", nom: "Council Digital", perimetre: ["DIG"] },
    { id: "CDA", nom: "Comité Data", perimetre: ["DAT"] }
  ],
  initiatives: [
    // Reliquats engagés (démarrés en 2026)
    { id: "INI-101", titre: "Refonte espace client", ptf: "DIG", origine: "Métier", statut: "Engagée", prio: "P1",
      dem: { int: 600, ext: 200, run: 60 }, runNature: "TMA", runDebut: "livraison",
      souhaite: -2, duree: 4, demarrage: -2, deps: [], reliquat: true,
      lots: [ { id: "INI-101-L1", budget: 400, fin: -1 }, { id: "INI-101-L2", budget: 380, fin: 1 } ] },
    { id: "INI-102", titre: "Migration comptabilité fournisseurs", ptf: "FIN", origine: "Technique", statut: "Engagée", prio: "P1",
      dem: { int: 300, ext: 300, run: 40 }, runNature: "Licences", runDebut: "livraison",
      souhaite: -1, duree: 3, demarrage: -1, deps: [], reliquat: true,
      lots: [ { id: "INI-102-L1", budget: 350, fin: 0 }, { id: "INI-102-L2", budget: 230, fin: 1 } ] },

    // Nouvelles demandes
    { id: "INI-001", titre: "Parcours de souscription en ligne", ptf: "DIG", origine: "Métier", statut: "Qualifiée", prio: "P1",
      dem: { int: 400, ext: 0, run: 30 }, runNature: "TMA", runDebut: "livraison", souhaite: 0, duree: 2, demarrage: 0, deps: [] },
    { id: "INI-002", titre: "Application mobile conseillers", ptf: "DIG", origine: "Métier", statut: "Entrant roadmap", prio: "P2",
      dem: { int: 250, ext: 300, run: 50 }, runNature: "Licences", runDebut: "livraison", souhaite: 1, duree: 3, demarrage: null, deps: [] },
    { id: "INI-003", titre: "Signature électronique généralisée", ptf: "DIG", origine: "Réglementaire", statut: "Entrant roadmap", prio: "P1",
      dem: { int: 80, ext: 120, run: 25 }, runNature: "Licences", runDebut: "demarrage", souhaite: 0, duree: 2, demarrage: 1, deps: [] },
    { id: "INI-004", titre: "Portail partenaires", ptf: "DIG", origine: "Métier", statut: "Entrant roadmap", prio: null,
      dem: { int: 350, ext: 150, run: 40 }, runNature: "Hébergement", runDebut: "livraison", souhaite: 1, duree: 3, demarrage: null, deps: ["INI-101"] },
    { id: "INI-005", titre: "Chatbot service client", ptf: "DIG", origine: "Métier", statut: "Entrant roadmap", prio: null,
      dem: { int: 120, ext: 200, run: 60 }, runNature: "Licences", runDebut: "livraison", souhaite: 1, duree: 2, demarrage: null, deps: [] },
    { id: "INI-018", titre: "Espace documentaire GED", ptf: "DIG", origine: "Modernisation", statut: "Entrant roadmap", prio: null,
      dem: { int: 150, ext: 250, run: 40 }, runNature: "Licences", runDebut: "livraison", souhaite: 4, duree: 3, demarrage: null, deps: [] },

    { id: "INI-006", titre: "Refonte du reporting réglementaire", ptf: "FIN", origine: "Réglementaire", statut: "Qualifiée", prio: "P1",
      dem: { int: 200, ext: 100, run: 20 }, runNature: "TMA", runDebut: "livraison", souhaite: 0, duree: 3, demarrage: 0, deps: [] },
    { id: "INI-007", titre: "Outil de prévision de trésorerie", ptf: "FIN", origine: "Métier", statut: "Entrant roadmap", prio: null,
      dem: { int: 0, ext: 180, run: 35 }, runNature: "Licences", runDebut: "demarrage", souhaite: 1, duree: 2, demarrage: null, deps: [] },
    { id: "INI-008", titre: "Dématérialisation des factures entrantes", ptf: "FIN", origine: "Réglementaire", statut: "Entrant roadmap", prio: null,
      dem: { int: 90, ext: 150, run: 30 }, runNature: "Licences", runDebut: "livraison", souhaite: 1, duree: 2, demarrage: null, deps: ["INI-102"] },

    { id: "INI-009", titre: "Plateforme data (lakehouse)", ptf: "DAT", origine: "Architecture", statut: "Qualifiée", prio: "P1",
      dem: { int: 500, ext: 200, run: 120 }, runNature: "Hébergement", runDebut: "demarrage", souhaite: 0, duree: 4, demarrage: 0, deps: [] },
    { id: "INI-010", titre: "Référentiel client unique", ptf: "DAT", origine: "Architecture", statut: "Entrant roadmap", prio: "P2",
      dem: { int: 350, ext: 0, run: 20 }, runNature: "TMA", runDebut: "livraison", souhaite: 1, duree: 3, demarrage: null, deps: ["INI-009"] },
    { id: "INI-011", titre: "Tableaux de bord de direction", ptf: "DAT", origine: "Métier", statut: "Entrant roadmap", prio: null,
      dem: { int: 150, ext: 0, run: 15 }, runNature: "Licences", runDebut: "livraison", souhaite: 3, duree: 2, demarrage: null, deps: ["INI-009"] },
    { id: "INI-012", titre: "Scoring IA de l'attrition", ptf: "DAT", origine: "Métier", statut: "Entrant roadmap", prio: null,
      dem: { int: 180, ext: 80, run: 30 }, runNature: "Hébergement", runDebut: "livraison", souhaite: 4, duree: 2, demarrage: null, deps: ["INI-010"] },

    { id: "INI-013", titre: "Décommissionnement de l'ancien CRM", ptf: "SOC", origine: "Modernisation", statut: "Entrant roadmap", prio: null,
      dem: { int: 120, ext: 0, run: -90 }, runNature: "Licences", runDebut: "livraison", souhaite: 2, duree: 2, demarrage: null, deps: ["INI-101"] },
    { id: "INI-014", titre: "Usine logicielle CI/CD", ptf: "SOC", origine: "Technique", statut: "Qualifiée", prio: "P1",
      dem: { int: 220, ext: 60, run: 25 }, runNature: "Licences", runDebut: "demarrage", souhaite: 0, duree: 3, demarrage: 0, deps: [] },
    { id: "INI-015", titre: "Gateway API", ptf: "SOC", origine: "Architecture", statut: "Entrant roadmap", prio: null,
      dem: { int: 160, ext: 40, run: 35 }, runNature: "Licences", runDebut: "livraison", souhaite: 1, duree: 2, demarrage: null, deps: [] },
    { id: "INI-016", titre: "Montée de version base de données", ptf: "SOC", origine: "Technique", statut: "Qualifiée", prio: "P1",
      dem: { int: 90, ext: 0, run: 0 }, runNature: "Autre", runDebut: "livraison", souhaite: 0, duree: 1, demarrage: 0, deps: [] },
    { id: "INI-017", titre: "Bus événementiel Kafka", ptf: "SOC", origine: "Architecture", statut: "Entrant roadmap", prio: null,
      dem: { int: 200, ext: 100, run: 45 }, runNature: "Hébergement", runDebut: "livraison", souhaite: 3, duree: 3, demarrage: null, deps: ["INI-015"] }
  ]
};
