/**
 * Exemples de la section « Schémas YAML du MVP » de docs/spec.md, tels que l'adaptateur `fichiers`
 * les remettra au domaine (clés en camelCase, dates en chaînes, valeurs en codes neutres).
 */
const communs = {
  tags: [],
  creeLe: '2026-11-20',
  creePar: 'a.durand',
  modifieLe: '2026-11-28',
  modifiePar: 'a.durand',
} as const

export const REGLE = {
  ...communs,
  id: 'REG-DON-01',
  type: 'regle',
  titre: 'Toute donnée client est maîtrisée par le référentiel client',
  statut: 'active',
  famille: 'donnees',
  niveau: 'principe',
  force: 'obligatoire',
  verification: 'flux',
  critere: "L'initiative crée-t-elle ou copie-t-elle des données client hors référentiel ?",
  applicabilite: ['donnees_client', 'build', 'saas'],
  source: 'SDSI cible, slide 14',
  origine: 'architecte',
  version: 3,
}

export const CAPACITE = {
  ...communs,
  id: 'CAP-05',
  type: 'capacite',
  titre: 'Souscription',
  statut: 'active',
  niveau: 'ilot',
  parent: 'CAP-02',
  responsableMetier: 'Direction distribution',
  maturiteActuelle: 2,
  maturiteCible: 4,
  criticite: 'haute',
}

export const ENJEU = {
  ...communs,
  id: 'ENJ-02',
  type: 'enjeu',
  titre: 'Distribution et partenaires',
  statut: 'valide',
  origine: 'sdsi',
  porteur: 'Direction distribution',
  indicateur: '70 % des souscriptions distributeur en ligne',
  horizon: 2028,
}

export const GAP = {
  ...communs,
  id: 'G-03',
  type: 'gap',
  titre: 'Souscription distributeur manuelle',
  statut: 'ouvert',
  priorite: 'haute',
  etatActuel: 'Formulaires PDF ressaisis en gestion',
  etatCible: 'Souscription en ligne, intégrée à la gestion Vie',
  liens: [
    { type: 'sert', cible: 'ENJ-02' },
    { type: 'porte_sur', cible: 'APP-030' },
  ],
}

export const APPLICATION = {
  ...communs,
  id: 'APP-007',
  type: 'application',
  titre: 'Rentes',
  statut: 'actuelle',
  domaine: 'contrats',
  responsableMetier: 'Direction Rentes',
  responsableIt: 'p.martin',
  nature: 'developpement',
  editeur: null,
  version: null,
  stack: ['cobol', 'db2'],
  hebergement: 'on_premise',
  finSupport: 2027,
  time: 'migrate',
  timeJustification: 'Fonctionnellement juste, dépendante de deux sachants',
  criticite: 'haute',
  adequationFonctionnelle: 4,
  santeTechnique: 2,
}

export const INITIATIVE = {
  ...communs,
  id: 'INI-009',
  type: 'initiative',
  titre: 'Portail distributeur – souscription en ligne',
  statut: 'en_instruction',
  categorie: 'nouveau_produit',
  classement: 'cible',
  classementEcheance: null,
  sponsor: 'Direction commerciale',
  porteur: 'c.leroy',
  qualification: {
    enjeu: { reponse: '...', source: 'edb', valide: true },
    sponsor: { reponse: '...', source: 'edb', valide: true },
    nature: { reponse: '...', source: 'saisie', valide: true },
    perimetre: { reponse: '...', source: 'edb', valide: true },
    donnees: { reponse: '...', source: 'edb', valide: true },
    utilisateurs: { reponse: '...', source: 'edb', valide: true },
    realisation: { reponse: '...', source: 'etude_opportunite', valide: true },
    integrations: { reponse: '...', source: 'saisie', valide: false },
    contraintes: { reponse: '...', source: 'edb', valide: true },
    dureeDeVie: { reponse: null },
  },
  completude: 8,
  valeur: {
    cout: { build: 420000, runAnnuel: 60000, devise: 'EUR' },
    nature: ['productivite', 'croissance'],
    valeurAttendue: '−35 % de temps de souscription, +8 % de volume distributeurs',
    horizonMois: 18,
  },
  liens: [
    { type: 'vise', cible: 'G-03', niveau: 'reduit' },
    { type: 'vise', cible: 'G-01', niveau: 'contribue' },
    { type: 'touche', cible: 'APP-030', nature: 'decommissionne' },
    { type: 'evaluee_sur', cible: 'REG-SAAS-02', evaluation: 'ecart' },
  ],
}

export const ADR = {
  ...communs,
  id: 'ADR-034',
  type: 'decision',
  typeDecision: 'adr',
  titre: 'Portail distributeur – SaaS ou développement',
  statut: 'soumise',
  decideur: 'DSI',
  typeInstance: 'revue_architecture',
  portefeuille: null,
  dateDecision: null,
  generePar: 'assistant',
  validePar: 'a.durand',
  liens: [
    { type: 'decide_pour', cible: 'INI-009', bloquant: true, requisAvant: 'REV-2026-12' },
    { type: 'inscrit_a', cible: 'REV-2026-12', ordre: 1, dureeMin: 20, issue: null },
    { type: 'agit_sur', cible: 'REG-SAAS-02', action: 'modifie' },
    { type: 'accepte', cible: 'NC-014', dateRevue: '2027-06-01' },
  ],
  corps: '## Contexte\n\n## Options\n\n## Décision\n\n## Conséquences\n',
}

export const REVUE = {
  ...communs,
  id: 'REV-2026-12',
  type: 'instance',
  titre: 'Design authority de décembre',
  statut: 'tenue',
  typeInstance: 'revue_architecture',
  organe: 'design_authority',
  portefeuille: null,
  date: '2026-12-03',
  dureeMin: 90,
  membres: ['DSI', 'RSSI', 'architectes', 'directrice_transfo_metier'],
  ordreDuJourValideLe: '2026-11-26',
  packEnvoyeLe: '2026-11-26',
  actions: [
    { libelle: 'Chiffrer la reprise des données client', responsable: 'chef_projet_data', echeance: '2026-12-15', statut: 'a_faire' },
  ],
  liens: [{ type: 'traite', cible: 'INI-019', sujet: 'information' }],
}

export const NC = {
  ...communs,
  id: 'NC-014',
  type: 'nc',
  titre: 'Pas de plan de réversibilité pour le SaaS du portail',
  statut: 'acceptee',
  gravite: 'majeure',
  source: 'instruction',
  responsable: 'a.durand',
  echeance: '2027-06-01',
  liens: [
    { type: 'viole', cible: 'REG-SAAS-02' },
    { type: 'concerne', cible: 'INI-009' },
  ],
}

export const EXERCICE = {
  ...communs,
  id: 'EXE-2027',
  type: 'exercice',
  titre: 'Budget 2027',
  joursProductifsEtpAn: 200, // exercice déjà écrit : il garde sa valeur (le défaut d'un nouvel exercice est 210)
  statut: 'ouvert',
  annee: 2027,
  enveloppe: 7_200_000,
  fraisStructure: 1_500_000,
  runExistant: 2_600_000,
}

/** Technologie fictive (UX-E10-F04) : Node.js, une version synchronisée, une corrigée à la main. */
export const TECHNOLOGIE = {
  ...communs,
  id: 'TEC-001',
  type: 'technologie',
  titre: 'Node.js',
  statut: 'active',
  categorie: 'socle_execution',
  produitEndoflife: 'nodejs',
  versions: [
    { cycle: '22', sortie: '2024-04-24', finSupportActif: '2025-10-21', finSecurite: '2027-04-30', lts: true, source: 'endoflife', position: 'strategic' },
    { cycle: '20', finSecurite: '2026-04-30', source: 'manuelle', motif: 'contrat de support étendu', valeurSource: { finSecurite: '2026-04-30' } },
  ],
}

/** Évaluation d'architecture fictive (UX-E10-F07) : APP-002, graphe validé, deux verdicts. */
export const EVALUATION = {
  ...communs,
  id: 'EVA-001',
  type: 'evaluation',
  titre: 'Portail distributeurs · 2026-12-06',
  statut: 'brouillon',
  graphe: {
    elements: [
      { cle: 'distributeur', type: 'acteur', nom: 'Distributeur', preuve: { source: 'architecture.pptx', repere: 'diapositive 2' }, confiance: 'haute' },
      { cle: 'api', type: 'conteneur', nom: 'API commandes' },
      { cle: 'erp', type: 'systeme_externe', nom: 'ERP', application: 'APP-001' },
    ],
    echanges: [
      { cle: 'e1', de: 'distributeur', vers: 'api', mode: 'utilisation', libelle: 'Passe ses commandes' },
      { cle: 'e2', de: 'api', vers: 'erp', mode: 'api_synchrone', libelle: 'Lire les tarifs' },
    ],
    contradictions: [{ cle: 'c1', sujet: 'Création de la commande', porteSur: 'e2', versions: [{ source: 'architecture.pptx' }, { source: 'transcription' }], issue: 'retenue', retenue: 1 }],
  },
  grapheValideLe: '2026-12-06',
  grapheValidePar: 'a.durand',
  verdicts: [
    { regle: 'REG-INT-01', statut: 'ecart', gravite: 'moyenne', appui: 'e2', par: 'a.durand', le: '2026-12-06' },
    { regle: 'REG-SEC-01', statut: 'conforme', par: 'a.durand', le: '2026-12-06' },
  ],
  liens: [{ type: 'porte_sur', cible: 'APP-002' }],
}

/** Idée fictive (UX-E17) : à l'étude, un enjeu visé, des gains estimés, un commentaire d'architecte. */
export const IDEE = {
  ...communs,
  id: 'IDE-007',
  type: 'idee',
  titre: 'Application de réservation de créneaux en magasin',
  statut: 'a_l_etude',
  corps: 'Réserver un créneau de retrait. Les clients évitent la file.',
  gains: { texte: 'Moins de files aux caisses', montantAnnuel: 120000 },
  portefeuille: 'commerce',
  liensDocuments: [{ libelle: 'Étude pilote magasin 12', url: 'https://exemple.fr/etude' }],
  liens: [{ type: 'sert', cible: 'ENJ-02' }],
  commentaires: [{ auteur: 'a.durand', date: '2026-12-01', source: 'manuel', texte: 'À creuser avec le commerce.', role: 'architecte' }],
}

export const DONNEE_MAITRE = {
  ...communs,
  id: 'DM-01',
  type: 'donnee_maitre',
  titre: 'Client',
  statut: 'active',
  description: 'Le client assuré, son identité et ses coordonnées.',
  resume: 'Identité et coordonnées du client',
  domaine: 'Distribution',
  circulation: {
    elements: [
      { cle: 'donnee', nom: 'Client', type: 'systeme' },
      { cle: 'crm', nom: 'CRM', type: 'application', application: 'APP-001' },
      { cle: 'portail', nom: 'Portail', type: 'application', application: 'APP-002' },
    ],
    relations: [{ de: 'crm', vers: 'donnee', libelle: 'Crée' }, { de: 'donnee', vers: 'portail', libelle: 'Lit' }],
    revision: 1,
    genese: { le: '2026-12-01', par: 'a.durand' },
    maitres: ['crm'],
  },
}

export const EXEMPLES = {
  regle: REGLE,
  enjeu: ENJEU,
  capacite: CAPACITE,
  gap: GAP,
  application: APPLICATION,
  initiative: INITIATIVE,
  decision: ADR,
  instance: REVUE,
  nc: NC,
  exercice: EXERCICE,
  technologie: TECHNOLOGIE,
  idee: IDEE,
  donnee_maitre: DONNEE_MAITRE,
} as const
