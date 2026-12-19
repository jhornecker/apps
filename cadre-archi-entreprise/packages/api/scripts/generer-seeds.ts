/**
 * Génère le jeu de données fictif de démonstration (`seeds/referentiel/`) : une dizaine d'objets par type, cohérents entre eux
 * (liens, cycles de vie, règles de cohérence du domaine). Entreprise imaginaire : « Distrinova », distributeur d'équipements.
 *
 * Usage : `pnpm seeds:generer` (depuis la racine). Les fichiers sont écrits par le sérialiseur du dépôt, donc relisibles par
 * l'application telle quelle. Le script échoue, sans rien écrire, si une règle du domaine est violée.
 */
import { mkdirSync, rmSync, writeFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { DepotDocumentsFigesFichiers, DOSSIER_PAR_TYPE, convertirLotParDefaut, ParametrageChecklistMepFichiers, ParametragePortefeuillesFichiers, serialiser } from '@cadre/adaptateur-fichiers'
import { calculerLignes, DepotObjetsMemoire, HorlogeFixe, IdentiteMemoire, IndexMemoire, JournalAccesMemoire } from '@cadre/application'
import { avecCompletude, Cliche, MODELE_CADRE, type ClicheId, erreursCoherence, Initiative, instantane, Objet, photographierBudget, QUESTIONS_QUALIFICATION, validationDepuisStatut, type Decision, type EffetRevue, type RevueEngagement } from '@cadre/domaine'

// `CADRE_SEEDS_SORTIE` : dossier de sortie alternatif (le test de non-dérive régénère ailleurs que dans le dépôt).
const SORTIE = process.env['CADRE_SEEDS_SORTIE'] ?? resolve(dirname(fileURLToPath(import.meta.url)), '../../../seeds/referentiel')

// Personnes fictives (identifiants de l'IdP, `prenom.nom`).
const ARCHI = 'a.durand'
const PORTEUR = { commerce: 'm.martin', si: 'k.leroy', finance: 'l.petit', ops: 'j.roux' }
const DECIDEUR = 'c.bernard'
/** Le décideur des décisions de porte est une personne de l'annuaire (UX-E21, § 8.8), jamais un code d'instance. */
const DECIDEUR_NOMME = { annuaire: DECIDEUR }

const commun = (creeLe: string, creePar: string, modifieLe = creeLe) => ({ tags: [] as string[], creeLe, creePar, modifieLe, modifiePar: creePar })
const comm = (auteur: string, date: string, texte: string) => ({ auteur, date, source: 'manuel' as const, texte })

const brut: Record<string, unknown>[] = []
const ajouter = (o: Record<string, unknown>): void => {
  brut.push(o)
}

// --- Capacités métier (carte d'urbanisme POS : zone fonctionnelle > quartier > îlot > capacité métier) ---------------------------
// Jeu fictif sur le thème de l'assurance : 3 zones, 6 quartiers, 12 îlots, 25 capacités métier, plus 3 orphelines (CAP-47 à CAP-49).
type NiveauCap = 'zone' | 'quartier' | 'ilot' | 'capacite_metier'
type Criticite = 'basse' | 'moyenne' | 'haute'
const LIBELLE_NIVEAU: Record<NiveauCap, string> = { zone: 'zone fonctionnelle', quartier: 'quartier', ilot: 'îlot', capacite_metier: 'capacité métier' }
// [id, titre, niveau, parent, maturité actuelle, maturité cible, criticité]
const CAPACITES: [string, string, NiveauCap, string | null, number | null, number | null, Criticite | null][] = [
  ['CAP-01', 'Frontaux et distribution', 'zone', null, null, null, null],
  ['CAP-02', 'Cœur d\'assurance', 'zone', null, null, null, null],
  ['CAP-03', 'Pilotage et support', 'zone', null, null, null, null],
  ['CAP-04', 'Relation et connaissance client', 'quartier', 'CAP-01', null, null, null],
  ['CAP-05', 'Distribution multicanale', 'quartier', 'CAP-01', null, null, null],
  ['CAP-06', 'Souscription et contrats', 'quartier', 'CAP-02', null, null, null],
  ['CAP-07', 'Sinistres et prestations', 'quartier', 'CAP-02', null, null, null],
  ['CAP-08', 'Finance et comptabilité', 'quartier', 'CAP-03', null, null, null],
  ['CAP-09', 'Données, documents et conformité', 'quartier', 'CAP-03', null, null, null],
  ['CAP-10', 'Gestion de la prospection', 'ilot', 'CAP-04', 2, 4, 'moyenne'],
  ['CAP-11', 'Connaissance du client', 'ilot', 'CAP-04', 2, 4, 'haute'],
  ['CAP-12', 'Libre-service et espaces en ligne', 'ilot', 'CAP-05', 1, 3, 'moyenne'],
  ['CAP-13', 'Animation des réseaux d\'intermédiaires', 'ilot', 'CAP-05', 2, 3, 'basse'],
  ['CAP-14', 'Souscription', 'ilot', 'CAP-06', 3, 4, 'haute'],
  ['CAP-15', 'Gestion des contrats', 'ilot', 'CAP-06', 3, 3, 'moyenne'],
  ['CAP-16', 'Gestion des sinistres', 'ilot', 'CAP-07', 2, 4, 'haute'],
  ['CAP-17', 'Prestations santé et prévoyance', 'ilot', 'CAP-07', 3, 4, 'haute'],
  ['CAP-18', 'Facturation et encaissement', 'ilot', 'CAP-08', 3, 4, 'haute'],
  ['CAP-19', 'Comptabilité et reporting réglementaire', 'ilot', 'CAP-08', 3, 4, 'moyenne'],
  ['CAP-20', 'Gestion documentaire', 'ilot', 'CAP-09', 2, 3, 'basse'],
  ['CAP-21', 'Conformité et maîtrise des risques', 'ilot', 'CAP-09', 2, 4, 'moyenne'],
  ['CAP-22', 'Qualifier un prospect', 'capacite_metier', 'CAP-10', 3, 4, 'moyenne'],
  ['CAP-23', 'Suivre une campagne commerciale', 'capacite_metier', 'CAP-10', 2, 4, 'basse'],
  ['CAP-24', 'Maintenir la fiche client unique', 'capacite_metier', 'CAP-11', 2, 4, 'haute'],
  ['CAP-25', 'Segmenter la clientèle', 'capacite_metier', 'CAP-11', 3, 4, 'moyenne'],
  ['CAP-26', 'Ouvrir un espace client', 'capacite_metier', 'CAP-12', 1, 3, 'moyenne'],
  ['CAP-27', 'Déclarer un sinistre en ligne', 'capacite_metier', 'CAP-12', 1, 4, 'moyenne'],
  ['CAP-28', 'Consulter ses contrats en ligne', 'capacite_metier', 'CAP-12', 3, 3, 'basse'],
  ['CAP-29', 'Tarifer un risque', 'capacite_metier', 'CAP-14', 3, 4, 'haute'],
  ['CAP-30', 'Émettre un contrat', 'capacite_metier', 'CAP-14', 3, 4, 'haute'],
  ['CAP-31', 'Modifier un contrat en cours de vie', 'capacite_metier', 'CAP-15', 2, 3, 'moyenne'],
  ['CAP-32', 'Gérer les échéances et les résiliations', 'capacite_metier', 'CAP-15', 3, 3, 'moyenne'],
  ['CAP-33', 'Enregistrer une déclaration de sinistre', 'capacite_metier', 'CAP-16', 2, 4, 'haute'],
  ['CAP-34', 'Évaluer et indemniser un sinistre', 'capacite_metier', 'CAP-16', 2, 4, 'haute'],
  ['CAP-35', 'Liquider une prestation santé', 'capacite_metier', 'CAP-17', 4, 4, 'moyenne'],
  ['CAP-36', 'Verser une rente', 'capacite_metier', 'CAP-17', 3, 4, 'haute'],
  ['CAP-37', 'Émettre un appel de cotisation', 'capacite_metier', 'CAP-18', 3, 4, 'haute'],
  ['CAP-38', 'Encaisser une cotisation', 'capacite_metier', 'CAP-18', 3, 4, 'moyenne'],
  ['CAP-39', 'Produire les états réglementaires', 'capacite_metier', 'CAP-19', 3, 4, 'moyenne'],
  ['CAP-40', 'Clôturer les comptes', 'capacite_metier', 'CAP-19', 3, 3, 'moyenne'],
  ['CAP-41', 'Archiver légalement un document', 'capacite_metier', 'CAP-20', 1, 3, 'basse'],
  ['CAP-42', 'Numériser le courrier entrant', 'capacite_metier', 'CAP-20', 2, 3, 'basse'],
  ['CAP-43', 'Générer les documents contractuels', 'capacite_metier', 'CAP-20', 3, 3, 'moyenne'],
  ['CAP-44', 'Lutter contre le blanchiment et le financement du terrorisme', 'capacite_metier', 'CAP-21', 2, 4, 'haute'],
  ['CAP-45', 'Gérer les consentements', 'capacite_metier', 'CAP-21', 2, 4, 'moyenne'],
  ['CAP-46', 'Suivre les risques opérationnels', 'capacite_metier', 'CAP-21', 1, 3, 'moyenne'],
  // Orphelines (ADR projet `capacites-orphelines`) : un quartier sans zone, un îlot sans quartier avec sa capacité métier rattachée.
  ['CAP-47', 'Bancassurance et partenariats', 'quartier', null, 1, 3, 'moyenne'],
  ['CAP-48', 'Animation des partenaires bancaires', 'ilot', null, 1, 3, 'moyenne'],
  ['CAP-49', 'Suivre les commissions des partenaires', 'capacite_metier', 'CAP-48', 1, 3, 'basse'],
]
// Applications qui servent la capacité (couverture : totale ou partielle). Couleurs de la carte, par couverture : couverte (CAP-22),
// partielle (CAP-23, qui compte aussi comme redondance : deux servantes), redondante (CAP-24, CAP-30, CAP-38), sans application (CAP-27, CAP-33, CAP-41 par une servante décommissionnée,
// CAP-42, et l'îlot CAP-13 sans capacité métier). Criticité à risque : CAP-36 et CAP-37, servies uniquement par une application à éliminer.
const SERVIE_PAR: Record<string, [string, 'totale' | 'partielle'][]> = {
  'CAP-22': [['APP-003', 'totale']],
  'CAP-23': [['APP-003', 'partielle'], ['APP-009', 'partielle']],
  'CAP-24': [['APP-003', 'totale'], ['APP-001', 'totale']],
  'CAP-25': [['APP-005', 'totale']],
  'CAP-26': [['APP-002', 'partielle']],
  'CAP-28': [['APP-002', 'totale']],
  'CAP-29': [['APP-007', 'totale']],
  'CAP-30': [['APP-007', 'totale'], ['APP-001', 'totale']],
  'CAP-31': [['APP-007', 'partielle']],
  'CAP-32': [['APP-007', 'totale']],
  'CAP-34': [['APP-001', 'partielle']],
  'CAP-35': [['APP-007', 'totale']],
  'CAP-36': [['APP-006', 'totale']],
  'CAP-37': [['APP-006', 'totale']],
  'CAP-38': [['APP-006', 'totale'], ['APP-001', 'totale']],
  'CAP-39': [['APP-005', 'totale']],
  'CAP-40': [['APP-001', 'partielle']],
  'CAP-41': [['APP-010', 'totale']],
  'CAP-43': [['APP-007', 'partielle']],
  'CAP-44': [['APP-005', 'partielle']],
  'CAP-45': [['APP-003', 'partielle']],
  'CAP-46': [['APP-005', 'partielle']],
  'CAP-49': [['APP-003', 'partielle']],
}
const GAPS_SUR_CAPACITE: Record<string, string[]> = {
  'G-01': ['CAP-24'], 'G-02': ['CAP-34'], 'G-03': ['CAP-37'], 'G-04': ['CAP-30'], 'G-05': ['CAP-26', 'CAP-27'], 'G-06': ['CAP-34'], 'G-09': ['CAP-39', 'CAP-46'],
}
// Un enjeu vise une capacité à n'importe quel niveau.
const ENJEUX_VISANT: Record<string, string[]> = { 'ENJ-04': ['CAP-11', 'CAP-24'], 'ENJ-03': ['CAP-12', 'CAP-26'], 'ENJ-08': ['CAP-18', 'CAP-37'], 'ENJ-02': ['CAP-14', 'CAP-30'] }
for (const [id, titre, niveau, parent, maturiteActuelle, maturiteCible, criticite] of CAPACITES) {
  ajouter({
    ...commun('2026-03-02', ARCHI, '2026-10-20'), id, type: 'capacite', titre, statut: 'active', niveau, parent, maturiteActuelle, maturiteCible, criticite,
    responsableMetier: niveau === 'zone' ? null : [PORTEUR.commerce, PORTEUR.finance, PORTEUR.ops][Number(id.slice(-2)) % 3],
    corps: `## Description\n\n${titre} (${LIBELLE_NIVEAU[niveau]}) : exemple fictif de la carte des capacités.\n`,
  })
}

// --- Enjeux -----------------------------------------------------------------------------------------------------------------
const ENJEUX: [string, string, 'sdsi' | 'initiative', 'valide' | 'propose', string, string, number][] = [
  ['ENJ-01', 'Fiabiliser la chaîne commande-livraison', 'sdsi', 'valide', PORTEUR.ops, 'Commandes livrées à l\'heure ≥ 95 %', 2027],
  ['ENJ-02', 'Réduire la dette applicative on-premise', 'sdsi', 'valide', PORTEUR.si, 'Part des applications on-premise < 30 %', 2028],
  ['ENJ-03', 'Ouvrir un portail self-service aux distributeurs', 'sdsi', 'valide', PORTEUR.commerce, 'Commandes passées en libre-service ≥ 60 %', 2027],
  ['ENJ-04', 'Unifier la donnée client', 'sdsi', 'valide', PORTEUR.commerce, 'Un seul identifiant client dans tous les SI', 2028],
  ['ENJ-05', 'Réduire de 15 % le coût de run du SI', 'sdsi', 'valide', PORTEUR.finance, 'Coût de run annuel (M€)', 2027],
  ['ENJ-06', 'Renforcer la cybersécurité des accès', 'sdsi', 'valide', PORTEUR.si, 'Applications derrière le SSO = 100 %', 2027],
  ['ENJ-07', 'Industrialiser l\'intégration entre applications', 'initiative', 'valide', PORTEUR.si, 'Flux point à point recensés', 2027],
  ['ENJ-08', 'Se conformer à la facturation électronique', 'sdsi', 'valide', PORTEUR.finance, 'Factures émises au format réglementaire', 2027],
  ['ENJ-09', 'Améliorer l\'expérience des commerciaux terrain', 'initiative', 'propose', PORTEUR.commerce, 'Note de satisfaction des utilisateurs', 2027],
  ['ENJ-10', 'Préparer l\'adoption de l\'IA générative', 'initiative', 'propose', PORTEUR.si, 'Cas d\'usage cadrés et approuvés', 2028],
]
// Enjeux en OKR (LLD enjeux-okr) : 3 enjeux stratégiques, chaque enjeu opérationnel répond à un seul ; ENJ-10 reste non rattaché.
const STRATEGIQUES: [string, string, string, number][] = [
  ['ENJ-11', 'Une chaîne de valeur fiable et ouverte', PORTEUR.ops, 2028],
  ['ENJ-12', 'Un SI modernisé et sobre', PORTEUR.si, 2028],
  ['ENJ-13', 'Conformité et confiance', PORTEUR.finance, 2027],
]
const REPOND_A: Record<string, string> = {
  'ENJ-01': 'ENJ-11', 'ENJ-03': 'ENJ-11', 'ENJ-04': 'ENJ-11', 'ENJ-02': 'ENJ-12', 'ENJ-05': 'ENJ-12', 'ENJ-07': 'ENJ-12', 'ENJ-06': 'ENJ-13', 'ENJ-08': 'ENJ-13', 'ENJ-09': 'ENJ-13',
}
type ModeSeed = 'saisi' | 'jalon'
const RESULTATS: Record<string, [string, ModeSeed, string, number | null, number, number]> = {
  'ENJ-01': ['Commandes livrées à l\'heure', 'saisi', 'pourcentage', 88, 91, 95],
  'ENJ-02': ['Part des applications on-premise', 'saisi', 'pourcentage', 55, 48, 30],
  'ENJ-03': ['Commandes passées en libre-service', 'saisi', 'pourcentage', 5, 12, 60],
  'ENJ-04': ['Systèmes sur l\'identifiant client unique', 'jalon', 'nombre', null, 1, 4],
  'ENJ-05': ['Coût de run annuel (M€)', 'saisi', 'nombre', 9.5, 9.1, 8.1],
  'ENJ-06': ['Applications derrière le SSO', 'saisi', 'pourcentage', 40, 62, 100],
  'ENJ-07': ['Flux point à point recensés', 'saisi', 'nombre', 32, 27, 10],
  'ENJ-08': ['Factures émises au format réglementaire', 'saisi', 'pourcentage', 0, 0, 100],
  'ENJ-09': ['Note de satisfaction des utilisateurs', 'saisi', 'nombre', 3.1, 3.4, 4.2],
  'ENJ-10': ['Cas d\'usage cadrés et approuvés', 'jalon', 'nombre', null, 0, 5],
}
for (const [id, titre, origine, statut, porteur, indicateur, horizon] of ENJEUX) {
  const [libelle, mode, unite, depart, actuel, cible] = RESULTATS[id] ?? ['', 'saisi', 'nombre', null, 0, 0]
  const parent = REPOND_A[id]
  ajouter({
    ...commun('2026-02-02', ARCHI, '2026-09-14'), id, type: 'enjeu', niveau: 'operationnel', titre, origine, statut, porteur, indicateur: null, horizon,
    resultatsCles: [{ id: 'KR-1', libelle, mode, unite, depart, actuel, cible, echeance: null, calcul: null, misAJourLe: '2026-09-14' }],
    liens: [...(parent === undefined ? [] : [{ type: 'repond_a', cible: parent }]), ...(ENJEUX_VISANT[id] ?? []).map((cible) => ({ type: 'vise', cible }))],
    corps: `## Pourquoi\n\n${titre}. Enjeu repris du schéma directeur.\n\n## Indicateur\n\n${indicateur}.\n`,
  })
}
for (const [id, titre, porteur, horizon] of STRATEGIQUES) {
  ajouter({
    ...commun('2026-02-02', ARCHI, '2026-09-14'), id, type: 'enjeu', niveau: 'strategique', titre, origine: 'sdsi', statut: 'valide', porteur, indicateur: null, horizon, liens: [],
    corps: `## Ambition\n\n${titre}. Enjeu stratégique du schéma directeur, décliné en enjeux opérationnels.\n`,
  })
}

// --- Applications -----------------------------------------------------------------------------------------------------------
type Nature = 'developpement' | 'progiciel' | 'saas'
type Heberg = 'on_premise' | 'cloud' | 'saas'
const APPS: [string, string, string, Nature, Heberg, string, string | null, string | null, 'basse' | 'moyenne' | 'haute', string | null, number | null, string[]][] = [
  ['APP-001', 'ERP gestion commerciale', 'actuelle', 'progiciel', 'on_premise', 'Ventes', 'MaxiGest', '9.2', 'haute', 'migrate', 2028, ['java', 'oracle']],
  ['APP-002', 'Portail distributeurs', 'actuelle', 'developpement', 'cloud', 'Ventes', null, '3.1', 'haute', 'invest', null, ['vue', 'node', 'postgresql']],
  ['APP-003', 'CRM ventes', 'actuelle', 'saas', 'saas', 'Ventes', 'Relatio', null, 'moyenne', 'tolerate', null, []],
  ['APP-004', 'Plateforme d\'échanges (bus)', 'cible', 'developpement', 'cloud', 'Intégration', null, null, 'haute', 'invest', null, ['kafka', 'kubernetes']],
  ['APP-005', 'Entrepôt de données', 'actuelle', 'progiciel', 'cloud', 'Pilotage', 'DataNord', '5.0', 'moyenne', 'invest', null, ['sql']],
  ['APP-006', 'Facturation clients', 'a_decommissionner', 'developpement', 'on_premise', 'Finance', null, '2.4', 'haute', 'eliminate', 2027, ['cobol', 'db2']],
  ['APP-007', 'Gestion des contrats', 'actuelle', 'progiciel', 'on_premise', 'Juridique', 'ContratPlus', '7.5', 'moyenne', 'migrate', 2027, ['dotnet']],
  ['APP-008', 'Annuaire et SSO', 'actuelle', 'saas', 'saas', 'Sécurité', 'IdentiaCloud', null, 'haute', 'tolerate', null, []],
  ['APP-009', 'Application mobile terrain', 'actuelle', 'developpement', 'cloud', 'Ventes', null, '1.8', 'moyenne', 'invest', null, ['flutter']],
  ['APP-010', 'GED documentaire', 'decommissionnee', 'progiciel', 'on_premise', 'Support', 'DocuSafe', '4.1', 'basse', 'eliminate', 2025, ['java']],
]
// --- Technologies (UX-E10-F04) : catalogue fictif ; dates de cycle de vie indicatives, saisies ou « synchronisées » à la main -----
type CategorieTec = 'socle_execution' | 'base_de_donnees' | 'systeme' | 'integration_plateforme' | 'framework' | 'progiciel' | 'autre'
type VersionDemo = { cycle: string; sortie?: string; finSecurite?: string; lts?: boolean; source?: 'endoflife' | 'manuelle'; motif?: string; position?: 'invest' | 'strategic' | 'tolerate' | 'decommission' }
const TECHNOLOGIES: [string, string, CategorieTec, string | null, VersionDemo[]][] = [
  ['TEC-001', 'Node.js', 'socle_execution', 'nodejs', [
    { cycle: '20', sortie: '2023-04-18', finSecurite: '2026-04-30', lts: true, source: 'endoflife', position: 'decommission' },
    { cycle: '22', sortie: '2024-04-24', finSecurite: '2027-04-30', lts: true, source: 'endoflife', position: 'invest' },
  ]],
  ['TEC-002', 'PostgreSQL', 'base_de_donnees', 'postgresql', [
    { cycle: '15', sortie: '2022-10-13', finSecurite: '2027-11-11', source: 'endoflife', position: 'tolerate' },
    { cycle: '16', sortie: '2023-09-14', finSecurite: '2028-11-09', source: 'endoflife', position: 'strategic' },
  ]],
  ['TEC-003', 'Java (Temurin)', 'socle_execution', 'eclipse-temurin', [
    { cycle: '11', sortie: '2018-09-25', finSecurite: '2027-10-31', lts: true, source: 'endoflife', position: 'tolerate' },
    { cycle: '17', sortie: '2021-09-14', finSecurite: '2027-10-31', lts: true, source: 'endoflife', position: 'invest' },
  ]],
  ['TEC-004', 'Oracle Database', 'base_de_donnees', 'oracle-database', [{ cycle: '19', sortie: '2019-04-25', finSecurite: '2027-04-30', source: 'manuelle', motif: 'Support étendu souscrit', position: 'tolerate' }]],
  ['TEC-005', 'Vue.js', 'framework', 'vue', [{ cycle: '3', sortie: '2020-09-18', source: 'endoflife', position: 'invest' }]],
  ['TEC-006', 'Kubernetes', 'integration_plateforme', 'kubernetes', [{ cycle: '1.30', sortie: '2024-04-17', finSecurite: '2025-06-28', source: 'endoflife', position: 'decommission' }]],
  ['TEC-007', 'Apache Kafka', 'integration_plateforme', 'apache-kafka', [{ cycle: '3.7', sortie: '2024-02-27', finSecurite: '2025-11-07', source: 'endoflife', position: 'tolerate' }]],
  ['TEC-008', '.NET', 'socle_execution', 'dotnet', [
    { cycle: '6', sortie: '2021-11-08', finSecurite: '2024-11-12', lts: true, source: 'endoflife', position: 'decommission' },
    { cycle: '8', sortie: '2023-11-14', finSecurite: '2026-11-10', lts: true, source: 'endoflife', position: 'strategic' },
  ]],
  ['TEC-009', 'Flutter', 'framework', 'flutter', [{ cycle: '3', sortie: '2022-05-11', source: 'manuelle' }]],
  ['TEC-010', 'Db2 pour z/OS', 'base_de_donnees', null, [{ cycle: '12', sortie: '2019-10-25', finSecurite: '2026-12-31', source: 'manuelle', motif: 'Date communiquée par l\'éditeur', position: 'decommission' }]],
]
for (const [id, titre, categorie, produitEndoflife, versions] of TECHNOLOGIES) {
  ajouter({ ...commun('2026-11-20', ARCHI, '2026-12-01'), id, type: 'technologie', statut: 'active', titre, categorie, produitEndoflife, versions, liens: [], corps: '' })
}
/** Liens `utilise` des applications : technologie et versions employées. */
const UTILISE: Record<string, [string, string[]][]> = {
  'APP-001': [['TEC-003', ['11']], ['TEC-004', ['19']]],
  'APP-002': [['TEC-001', ['20', '22']], ['TEC-002', ['15']], ['TEC-005', ['3']]],
  'APP-004': [['TEC-006', ['1.30']], ['TEC-007', ['3.7']]],
  'APP-006': [['TEC-010', ['12']]],
  'APP-007': [['TEC-008', ['6']]],
  'APP-009': [['TEC-009', ['3']]],
}

APPS.forEach(([id, titre, statut, nature, hebergement, domaine, editeur, version, criticite, time, finSupport, stack], i) => {
  ajouter({
    ...commun('2026-01-12', ARCHI, '2026-10-02'), id, type: 'application', titre, statut, nature, hebergement, domaine, editeur, version, criticite, time,
    // Étiquettes de démonstration (mode « calculé par Cadre » des résultats clés) : socle groupe, exposition en API.
    tags: [...(['APP-001', 'APP-003', 'APP-007', 'APP-009'].includes(id) ? ['socle groupe'] : []), ...(['APP-001', 'APP-002', 'APP-006', 'APP-007'].includes(id) ? ['api'] : [])],
    liens: [
      ...Object.entries(SERVIE_PAR).flatMap(([cap, apps]) => apps.filter(([a]) => a === id).map(([, couverture]) => ({ type: 'sert', cible: cap, couverture }))),
      ...(UTILISE[id] ?? []).map(([cible, versions]) => ({ type: 'utilise', cible, versions })),
    ],
    finSupport, stack, responsableMetier: [PORTEUR.commerce, PORTEUR.finance, PORTEUR.ops][i % 3], responsableIt: PORTEUR.si,
    timeJustification: time === null ? null : `Classement « ${{ invest: 'Investir', migrate: 'Migrer', tolerate: 'Tolérer', eliminate: 'Décommissionner' }[time] ?? time} » retenu avec les responsables lors de la revue annuelle du portefeuille.`,
    adequationFonctionnelle: 2 + (i % 4), santeTechnique: 1 + ((i * 2) % 5),
    corps: `## Description\n\n${titre}, domaine ${domaine}.\n`,
  })
})

// --- Règles -----------------------------------------------------------------------------------------------------------------
type FamilleRegle = 'donnees' | 'integration' | 'build' | 'saas' | 'code' | 'securite'
const REGLES: [string, string, 'active' | 'brouillon', FamilleRegle, 'principe' | 'urbanisme' | 'standard_technique', 'obligatoire' | 'recommandee', 'code' | 'flux' | 'entretien', string, string[]][] = [
  ['REG-DON-01', 'Un référentiel maître par donnée', 'active', 'donnees', 'principe', 'obligatoire', 'entretien', 'Chaque donnée a un seul système maître identifié', ['nouveau_produit', 'evolution']],
  ['REG-DON-02', 'Données personnelles hébergées dans l\'UE', 'active', 'donnees', 'standard_technique', 'obligatoire', 'entretien', 'Hébergement et sous-traitants situés dans l\'Union européenne', ['nouveau_produit', 'remplacement']],
  ['REG-INT-01', 'Pas d\'intégration point à point', 'active', 'integration', 'urbanisme', 'obligatoire', 'flux', 'Tout échange passe par la plateforme d\'échanges', ['nouveau_produit', 'evolution', 'remplacement']],
  ['REG-INT-02', 'Toute API est décrite en OpenAPI', 'active', 'integration', 'standard_technique', 'recommandee', 'code', 'Une spécification OpenAPI versionnée accompagne chaque API', ['nouveau_produit', 'evolution']],
  ['REG-SAAS-01', 'SSO obligatoire pour tout SaaS', 'active', 'saas', 'standard_technique', 'obligatoire', 'entretien', 'L\'authentification passe par l\'annuaire d\'entreprise', ['nouveau_produit', 'remplacement', 'evolution']],
  ['REG-SAAS-02', 'Clause de réversibilité', 'active', 'saas', 'principe', 'obligatoire', 'entretien', 'Le contrat prévoit la restitution des données dans un format ouvert', ['nouveau_produit', 'remplacement']],
  ['REG-SEC-01', 'Chiffrement des données en transit', 'active', 'securite', 'standard_technique', 'obligatoire', 'flux', 'TLS 1.2 minimum sur tous les flux', ['nouveau_produit', 'evolution', 'remplacement', 'tactique']],
  ['REG-SEC-02', 'Journalisation centralisée des accès', 'active', 'securite', 'standard_technique', 'recommandee', 'code', 'Les accès sont journalisés dans le collecteur central', ['nouveau_produit', 'evolution']],
  ['REG-COD-01', 'Instance de code et tests automatisés', 'brouillon', 'code', 'standard_technique', 'recommandee', 'code', 'Aucune livraison sans revue de code ni tests automatisés', ['nouveau_produit', 'evolution']],
  ['REG-BLD-01', 'Chaîne CI/CD standard', 'active', 'build', 'standard_technique', 'recommandee', 'code', 'Les builds passent par la chaîne d\'intégration continue commune', ['nouveau_produit', 'evolution']],
]
for (const [id, titre, statut, famille, niveau, force, verification, critere, applicabilite] of REGLES) {
  ajouter({
    ...commun('2026-01-20', ARCHI, '2026-06-01'), id, type: 'regle', titre, statut, famille, niveau, force, verification, critere, applicabilite,
    origine: 'architecte', version: 1, source: 'Cadre d\'architecture Distrinova 2026',
    corps: `## Énoncé\n\n${critere}.\n\n## Justification\n\nCette règle vise à limiter la dette d'architecture sur le périmètre ${famille}.\n`,
  })
}

// --- Gaps -------------------------------------------------------------------------------------------------------------------
const GAPS: [string, string, 'ouvert' | 'couvert' | 'resorbe', 'basse' | 'moyenne' | 'haute', string, string, string, string[]][] = [
  ['G-01', 'Pas de référentiel client unique', 'ouvert', 'haute', 'Trois bases clients non réconciliées', 'Un référentiel client maître alimente tous les SI', 'ENJ-04', ['APP-001', 'APP-003']],
  ['G-02', 'Intégrations point à point', 'ouvert', 'haute', 'Une trentaine de flux directs entre applications', 'Tous les flux transitent par la plateforme d\'échanges', 'ENJ-07', ['APP-001', 'APP-004']],
  ['G-03', 'Facturation non conforme à la facturation électronique', 'ouvert', 'haute', 'Factures PDF sans format structuré', 'Factures émises au format structuré réglementaire', 'ENJ-08', ['APP-006']],
  ['G-04', 'ERP proche de la fin de support', 'ouvert', 'haute', 'ERP 9.2 supporté jusqu\'en 2028', 'ERP remplacé avant la fin de support', 'ENJ-02', ['APP-001']],
  ['G-05', 'Aucun portail self-service', 'ouvert', 'moyenne', 'Commandes par mail et téléphone', 'Commandes passées en libre-service', 'ENJ-03', ['APP-002']],
  ['G-06', 'Supervision de bout en bout incomplète', 'ouvert', 'moyenne', 'Supervision par application, sans vue globale', 'Tableau de bord unique de la chaîne', 'ENJ-01', ['APP-005']],
  ['G-07', 'Authentification non unifiée', 'couvert', 'haute', 'Comptes locaux sur plusieurs SaaS', 'SSO sur 100 % des applications', 'ENJ-06', ['APP-008']],
  ['G-08', 'Licences CRM sous-utilisées', 'resorbe', 'basse', '30 % de licences inutilisées', 'Licences ajustées au besoin réel', 'ENJ-05', ['APP-003']],
  ['G-09', 'Données de pilotage dispersées', 'ouvert', 'moyenne', 'Tableaux de bord construits dans des tableurs', 'Un entrepôt unique alimente le pilotage', 'ENJ-04', ['APP-005']],
  ['G-10', 'Aucun cadre d\'usage de l\'IA', 'ouvert', 'basse', 'Usages individuels non encadrés', 'Charte et cas d\'usage approuvés', 'ENJ-10', []],
]
const ECHEANCES_GAP: Record<string, string> = { 'G-01': '2027-12-31', 'G-03': '2027-06-30', 'G-04': '2028-06-30' }
for (const [id, titre, statut, priorite, etatActuel, etatCible, enjeu, apps] of GAPS) {
  ajouter({
    ...commun('2026-02-10', ARCHI, '2026-10-05'), id, type: 'gap', titre, statut, priorite, etatActuel, etatCible,
    ...(ECHEANCES_GAP[id] === undefined ? {} : { echeance: ECHEANCES_GAP[id] }),
    liens: [{ type: 'sert', cible: enjeu }, ...apps.map((a) => ({ type: 'porte_sur', cible: a })), ...(GAPS_SUR_CAPACITE[id] ?? []).map((c) => ({ type: 'porte_sur', cible: c }))],
    corps: `## Constat\n\n${etatActuel}.\n\n## Cible\n\n${etatCible}.\n`,
  })
}

// --- Initiatives ------------------------------------------------------------------------------------------------------------
const QUESTIONS_TEXTES: Record<(typeof QUESTIONS_QUALIFICATION)[number], string> = {
  enjeu: 'Répond à un enjeu validé du schéma directeur.',
  sponsor: 'Sponsor identifié, budget inscrit au plan.',
  nature: 'Projet de transformation avec une part de développement spécifique.',
  perimetre: 'Périmètre limité à la France, deux métiers concernés.',
  donnees: 'Données clients et commandes, dont des données personnelles.',
  utilisateurs: 'Environ 300 utilisateurs internes et 120 distributeurs.',
  realisation: 'Réalisation par une équipe interne appuyée par un intégrateur.',
  integrations: 'Intégrations avec l\'ERP, le CRM et l\'annuaire.',
  contraintes: 'Mise en production avant la clôture comptable.',
  dureeDeVie: 'Durée de vie attendue : 7 ans.',
}
const reponseQualification = (q: (typeof QUESTIONS_QUALIFICATION)[number], i: number, valides: number, source: 'edb' | 'etude_opportunite' | 'saisie') => {
  if (i < valides) return { reponse: QUESTIONS_TEXTES[q], source, valide: true }
  if (i < valides + 2) return { reponse: QUESTIONS_TEXTES[q], source, valide: false }
  return { reponse: null, valide: false }
}
const qualification = (valides: number, source: 'edb' | 'etude_opportunite' | 'saisie' = 'edb') =>
  Object.fromEntries(
    QUESTIONS_QUALIFICATION.map((q, i) => [q, reponseQualification(q, i, valides, source)]),
  )

type Evaluation = 'conforme' | 'ecart' | 'a_confirmer'
type IniDef = {
  id: string; titre: string; statut: string; categorie: string; classement: string | null; classementEcheance?: string; porteur: string; sponsor: string
  valides: number; vise: [string, 'reduit' | 'contribue'][]; touche: [string, 'cree' | 'modifie' | 'decommissionne'][]
  regles: [string, Evaluation][]; valeur?: Record<string, unknown>; corps: string
  /** Rattachement (L4-E01) : absent = « à rattacher » (alerte, jamais un blocage). */
  portefeuille?: string; origine?: string; dateSouhaitee?: string; demarrage?: string
  lots?: { id?: string; titre: string; statut: string; livrables?: string; liens?: object[]; demarrage?: string; dureeTrimestres?: number; equipe?: string }[]; compteurLots?: number
}
/** Rattachement et lots des initiatives de démonstration : trois portefeuilles, cinq origines, quelques lots avec dépendances. */
const RATTACHEMENT: Record<string, Pick<IniDef, 'portefeuille' | 'origine' | 'dateSouhaitee' | 'demarrage' | 'lots' | 'compteurLots'>> = {
  'INI-001': { portefeuille: 'digital', origine: 'metier', dateSouhaitee: '2027-T2', compteurLots: 2, lots: [
    { titre: 'Commande en ligne', statut: 'planifie', demarrage: '2027-T2', equipe: 'Équipe Portail', livrables: 'Parcours de commande, intégration ERP', liens: [{ type: 'touche', cible: 'APP-002', nature: 'modifie' }] },
    { titre: 'Suivi et facturation', statut: 'a_planifier', demarrage: '2027-T3', equipe: 'équipe portail', livrables: 'Suivi des livraisons, factures en ligne', liens: [{ type: 'depend_de', cible: 'INI-001-L1', nature: 'fin_debut', criticite: 'bloquante', justification: 'Le suivi lit les commandes créées par le parcours' }] },
  ] },
  'INI-002': { portefeuille: 'socle', origine: 'modernisation', dateSouhaitee: '2028-T1', demarrage: '2028-T1' },
  'INI-003': { portefeuille: 'socle', origine: 'architecture', dateSouhaitee: '2027-T1', compteurLots: 1, lots: [
    { titre: 'Plateforme d\'événements', statut: 'planifie', livrables: 'Bus en production, catalogue d\'événements', liens: [{ type: 'touche', cible: 'APP-004', nature: 'cree' }] },
  ] },
  'INI-004': { portefeuille: 'finance', origine: 'reglementaire', dateSouhaitee: '2027-T1', compteurLots: 4, lots: [
    { titre: 'Émission des factures structurées', statut: 'en_cours', demarrage: '2026-T3', equipe: 'Facturation', livrables: 'Format Factur-X en émission' },
    { titre: 'Réception des factures fournisseurs', statut: 'a_planifier', demarrage: '2026-T2', liens: [{ type: 'depend_de', cible: 'INI-004-L1', nature: 'debut_debut', criticite: 'souhaitable' }] },
    // L3 a été supprimé (le compteur garde son ID) ; L4 est le lot ajouté par la revue intermédiaire (UX-E21, § 3.1). Sa dépendance à L1 est posée par le scénario de la maquette.
    { id: 'INI-004-L4', titre: 'Archivage légal des factures', statut: 'a_planifier', demarrage: '2027-T1', dureeTrimestres: 1, livrables: 'Coffre-fort numérique, restitution à 10 ans' },
  ] },
  'INI-005': { portefeuille: 'socle', origine: 'technique', dateSouhaitee: '2026-T3', demarrage: '2026-T3' },
  'INI-006': { portefeuille: 'digital', origine: 'metier', dateSouhaitee: '2028-T1', demarrage: '2028-T1' },
  'INI-007': { portefeuille: 'finance', origine: 'modernisation', dateSouhaitee: '2027-T3' },
  'INI-009': { portefeuille: 'finance', origine: 'technique' },
  // INI-008 : à rattacher sur les deux axes ; INI-010 : origine seulement.
  'INI-010': { origine: 'technique' },
}
/**
 * Revues d'engagement (UX-E21, LLD § 3.1) : les portes et revues des initiatives de démonstration, rangées dans l'initiative (`INI-001-E1`…). Chaque revue tranchée reçoit
 * son `instantane`, calculé par le domaine (`instantane`) au moment de la validation du jeu ; les dates viennent des séances « Comité d'investissement » créées plus bas.
 *   - INI-001 : porte A franchie (DEC-014), porte B préparée au comité d'investissement de janvier, sans avis (alerte rouge).
 *   - INI-003 : bus d'événements en réalisation, **porte A non passée** (J4), porte B franchie à écart nul (sans décision tracée), revue intermédiaire en cours (arbitrage).
 *   - INI-004 : porte A avec budget d'études (80 k€), porte B « validée en partie » sur les lots L1 et L2 (80 + 210 = 290 k€, DEC-016, avis DEC-017), revue intermédiaire confirmée
 *     qui ajoute le lot L4 avec un budget relevé (290 + 540 = 830 k€, le coût alloué de l'initiative).
 *   - INI-007 : complexité proposée, non validée (aucune revue : le scénario de la maquette prépare sa porte B).
 * Les autres initiatives gardent le cycle déduit de leur étape. Le champ `portes` n'existe plus (R5) : les portes franchies sont les revues.
 */
type RevueDef = Record<string, unknown> & { id: string }
/** Ce que la décision a accordé quand c'est moins que la demande, pour l'instantané (écart au budget avant). */
type AccordRevue = { montant?: number; dureeTrimestres?: number }
const revue = (r: Record<string, unknown> & { id: string; type: 'a' | 'b' | 'intermediaire'; seance: string; creeLe: string }): RevueDef => ({
  perimetre: { portee: 'initiative' }, motif: null, precision: null, instance: null, nature: null, budgetPropose: null, attendus: [], instantane: null,
  avisArchi: null, avis: null, decision: null, issue: null, trancheeLe: null, creePar: ARCHI, ...r,
})
const propose = (montant: number | null, dureeTrimestres: number | null, ecartMontant: number | null, ecartDuree: number | null) => ({
  avantVu: { montant, dureeTrimestres }, ecart: { montant: ecartMontant, dureeTrimestres: ecartDuree },
})
/** Documents de gouvernance de la démo : HLD et formulaire sécurité liés (les liens sont fictifs) ; la note de cadrage et le formulaire de conformité restent à lier. */
const lienDemo = (libelle: string) => ({ url: 'https://documents.exemple.fr/demo', libelle, par: 'a.durand', le: '2026-12-15' })
const DOCUMENTS_GOUVERNANCE_DEMO: Record<string, object> = {
  'INI-001': { hld: lienDemo('HLD du portail distributeur'), securite: lienDemo('Formulaire sécurité du portail') },
}

const REVUES_INI: Record<string, { compteur: number; revues: RevueDef[] }> = {
  'INI-001': {
    compteur: 2,
    revues: [
      revue({ id: 'INI-001-E1', type: 'a', seance: 'INS-05', creeLe: '2026-09-01', decision: 'DEC-014', issue: 'go', trancheeLe: '2026-09-15' }),
      revue({ id: 'INI-001-E2', type: 'b', seance: 'INS-04', creeLe: '2026-11-10' }),
    ],
  },
  'INI-003': {
    compteur: 2,
    revues: [
      revue({ id: 'INI-003-E1', type: 'b', seance: 'INS-08', creeLe: '2026-06-01', budgetPropose: propose(480_000, 4, 0, 0), issue: 'go', trancheeLe: '2026-06-18' }),
      revue({
        id: 'INI-003-E2', type: 'intermediaire', seance: 'INS-04', creeLe: '2026-11-24', motif: 'arbitrage', nature: 'supplementaire',
        precision: 'Arbitrer l\'ordre des raccordements entre le bus et l\'ERP ; aucun budget supplémentaire demandé.', budgetPropose: propose(480_000, 4, 0, null),
      }),
    ],
  },
  'INI-004': {
    compteur: 3,
    revues: [
      revue({ id: 'INI-004-E1', type: 'a', seance: 'INS-06', creeLe: '2026-03-01', budgetPropose: propose(0, null, 80_000, null), decision: 'DEC-015', issue: 'go', trancheeLe: '2026-03-12' }),
      revue({
        id: 'INI-004-E2', type: 'b', seance: 'INS-07', creeLe: '2026-05-04', perimetre: { portee: 'lots', lots: ['INI-004-L1', 'INI-004-L2'] },
        budgetPropose: propose(80_000, null, 350_000, 4),
        avisArchi: 'DEC-017', avis: 'favorable', decision: 'DEC-016', issue: 'go_partiel', trancheeLe: '2026-05-21',
      }),
      revue({
        id: 'INI-004-E3', type: 'intermediaire', seance: 'INS-09', creeLe: '2026-11-02', perimetre: { portee: 'lots', lots: ['INI-004-L4'] }, motif: 'perimetre', nature: 'supplementaire',
        precision: 'Ajout du lot d\'archivage légal des factures, avec un budget relevé.', budgetPropose: propose(290_000, 4, 540_000, null), issue: 'confirme', trancheeLe: '2026-11-19',
      }),
    ],
  },
}
/** Accordé de la décision quand il diffère de la demande : la porte B d'INI-004 accorde 210 k€ sur les 350 k€ demandés (validé en partie). */
const ACCORD_REVUES: Record<string, AccordRevue> = { 'INI-004-E2': { montant: 210_000, dureeTrimestres: 4 } }
/** Budget du projet au moment de chaque revue tranchée (le « budget avant » du volet), par revue. */
const BUDGET_AVANT: Record<string, { montant: number | null; dureeTrimestres: number | null }> = {
  'INI-001-E1': { montant: null, dureeTrimestres: null },
  'INI-003-E1': { montant: 480_000, dureeTrimestres: 4 },
  'INI-004-E1': { montant: 0, dureeTrimestres: null },
  'INI-004-E2': { montant: 80_000, dureeTrimestres: null },
  'INI-004-E3': { montant: 290_000, dureeTrimestres: 4 },
}
const VALIDATION_INI: Record<string, Record<string, unknown>> = {
  'INI-001': { complexite: 'complexe', complexiteProposee: 'complexe', complexiteValidePar: ARCHI },
  // Bus d'événements décidé, porte B franchie : le projet est lancé (une revue intermédiaire suppose « en réalisation », RG-REV-03) ; la porte A est « non passée » (J4).
  'INI-003': { validation: 'en_realisation' },
  'INI-004': { complexite: 'moyenne', complexiteProposee: 'moyenne', complexiteValidePar: ARCHI },
  'INI-007': { complexiteProposee: 'moyenne' },
}
const INITIATIVES: IniDef[] = [
  { id: 'INI-001', titre: 'Portail self-service distributeurs', statut: 'en_instruction', categorie: 'nouveau_produit', classement: 'cible', porteur: PORTEUR.commerce, sponsor: 'Direction commerciale', valides: 8, vise: [['G-05', 'reduit']], touche: [['APP-002', 'modifie']], regles: [['REG-INT-01', 'conforme'], ['REG-SAAS-01', 'a_confirmer']], valeur: { nature: ['croissance', 'productivite'], valeurAttendue: 'Réduction de 40 % des saisies de commandes', horizonMois: 24 }, corps: '## Besoin\n\nPermettre aux distributeurs de commander, suivre et facturer sans passer par le service ADV.\n' },
  { id: 'INI-002', titre: 'Remplacement de l\'ERP commercial', statut: 'en_arbitrage', categorie: 'remplacement', classement: 'transitoire', classementEcheance: '2028', porteur: PORTEUR.si, sponsor: 'Direction générale', valides: 10, vise: [['G-04', 'reduit'], ['G-01', 'contribue']], touche: [['APP-001', 'decommissionne'], ['APP-003', 'modifie']], regles: [['REG-SAAS-02', 'ecart'], ['REG-DON-01', 'conforme'], ['REG-DON-02', 'a_confirmer']], valeur: { nature: ['cout_evite', 'risque_reduit'], valeurAttendue: 'Fin du risque d\'arrêt de support en 2028', horizonMois: 36 }, corps: '## Besoin\n\nL\'ERP actuel sort du support en 2028. Deux options sont instruites : progiciel SaaS ou évolution de l\'existant.\n' },
  { id: 'INI-003', titre: 'Bus d\'événements d\'entreprise', statut: 'decidee', categorie: 'nouveau_produit', classement: 'cible', porteur: PORTEUR.si, sponsor: 'DSI', valides: 10, vise: [['G-02', 'reduit']], touche: [['APP-004', 'cree']], regles: [['REG-INT-01', 'conforme'], ['REG-SEC-01', 'conforme']], valeur: { nature: ['productivite', 'risque_reduit'], valeurAttendue: 'Disparition des flux point à point critiques', horizonMois: 18 }, corps: '## Besoin\n\nMettre en place la plateforme d\'échanges d\'événements prévue par le schéma directeur.\n' },
  { id: 'INI-004', titre: 'Facturation électronique', statut: 'en_realisation', categorie: 'evolution', classement: 'transitoire', classementEcheance: '2027', porteur: PORTEUR.finance, sponsor: 'Direction financière', valides: 9, vise: [['G-03', 'reduit']], touche: [['APP-006', 'modifie']], regles: [['REG-INT-02', 'ecart'], ['REG-SEC-01', 'conforme']], valeur: { nature: ['reglementaire'], valeurAttendue: 'Conformité à l\'échéance réglementaire', horizonMois: 12 }, corps: '## Besoin\n\nÉmettre les factures clients au format structuré imposé par la réglementation.\n' },
  { id: 'INI-005', titre: 'SSO sur les applications SaaS', statut: 'cloturee', categorie: 'evolution', classement: 'cible', porteur: PORTEUR.si, sponsor: 'RSSI', valides: 10, vise: [['G-07', 'reduit']], touche: [['APP-003', 'modifie'], ['APP-008', 'modifie']], regles: [['REG-SAAS-01', 'conforme']], valeur: { nature: ['risque_reduit'], valeurAttendue: '100 % des SaaS derrière le SSO', horizonMois: 9 }, corps: '## Résultat\n\nTous les SaaS du périmètre sont fédérés à l\'annuaire.\n' },
  { id: 'INI-006', titre: 'Référentiel client unique', statut: 'en_qualification', categorie: 'nouveau_produit', classement: null, porteur: PORTEUR.commerce, sponsor: 'Direction commerciale', valides: 4, vise: [['G-01', 'reduit']], touche: [['APP-001', 'modifie'], ['APP-003', 'modifie']], regles: [['REG-DON-01', 'a_confirmer'], ['REG-DON-02', 'a_confirmer']], corps: '## Besoin\n\nCréer un référentiel maître des clients partagé par tous les systèmes.\n' },
  { id: 'INI-007', titre: 'Entrepôt de données cloud', statut: 'en_instruction', categorie: 'nouveau_produit', classement: 'cible', porteur: PORTEUR.finance, sponsor: 'Direction financière', valides: 6, vise: [['G-09', 'reduit'], ['G-06', 'contribue']], touche: [['APP-005', 'modifie']], regles: [['REG-DON-01', 'conforme']], valeur: { nature: ['productivite'], horizonMois: 18 }, corps: '## Besoin\n\nRemplacer les tableaux de bord sur tableur par un entrepôt de données cloud.\n' },
  { id: 'INI-008', titre: 'Application mobile terrain v2', statut: 'brouillon', categorie: 'evolution', classement: null, porteur: PORTEUR.commerce, sponsor: 'Direction commerciale', valides: 0, vise: [], touche: [['APP-009', 'modifie']], regles: [], corps: '## Besoin\n\nRefondre l\'application des commerciaux terrain (hors ligne, prise de commande).\n' },
  { id: 'INI-009', titre: 'Optimisation des licences CRM', statut: 'abandonnee', categorie: 'tactique', classement: 'tactique', porteur: PORTEUR.finance, sponsor: 'Direction financière', valides: 3, vise: [['G-08', 'contribue']], touche: [['APP-003', 'modifie']], regles: [], corps: '## Décision\n\nAbandonnée : le sujet a été traité dans le cadre du renouvellement du contrat.\n' },
  { id: 'INI-010', titre: 'Assistant IA pour le support', statut: 'brouillon', categorie: 'nouveau_produit', classement: 'hors_trajectoire', porteur: PORTEUR.si, sponsor: 'Direction du support', valides: 1, vise: [['G-10', 'contribue']], touche: [], regles: [['REG-DON-02', 'a_confirmer']], corps: '## Besoin\n\nExpérimenter un assistant IA pour répondre aux demandes de niveau 1.\n' },
]
/**
 * Priorité (P1 à P3) et notes WSJF de démonstration. Plus de rang ni de décision de priorisation (UX-E12-L4).
 * Notes du coût du retard et effet de levier sur 5 (UX-E08-F01 : 5 → 4, 8 → 5 depuis l'ancienne échelle) ; taille sur 1, 2, 3, 5, 8.
 */
const PRIORITES_DEMO: Record<string, Record<string, unknown>> = {
  'INI-001': { priorite: 'p1', wsjf: { valeurMetier: 5, urgence: 4, reductionRisque: 2, taille: 5, effetLevier: 3 } },
  'INI-006': { priorite: 'p1', wsjf: { valeurMetier: 4, urgence: 3, reductionRisque: 3, taille: 3, effetLevier: 5 } },
  'INI-003': { priorite: 'p1', wsjf: { valeurMetier: 4, urgence: 4, reductionRisque: 5, taille: 8 } },
  'INI-002': { priorite: 'p1', wsjf: { valeurMetier: 5, urgence: 3, reductionRisque: 4, taille: 8 } },
  'INI-004': { priorite: 'p1', wsjf: { valeurMetier: 5, urgence: 5, reductionRisque: 4, taille: 5 } },
  'INI-007': { priorite: 'p2' },
  'INI-008': { priorite: 'p2' },
}
/** Chiffrage fictif de démonstration (UX-E04-F02) : euros entiers ; clés omises du fichier tant qu'elles sont vides. */
const interne = (montant: number, nature: 'capex' | 'opex' = 'capex') => ({ montant, nature, source: 'interne' })
const externe = (montant: number, nature: 'capex' | 'opex' = 'capex') => ({ montant, nature, source: 'externe' })
const BUDGET_DEMO: Record<string, Record<string, unknown>> = {
  // UX-E20-F07 : un seul coût (le budget fait foi) ; INI-001 : 687 000 € de build dans sa sous-enveloppe par défaut, 90 000 € de run.
  'INI-001': { statutBudget: 'qualifiee', demarrage: '2027-T2', sousEnveloppes: [interne(687_000)], run: { annuel: 90_000, debut: 'livraison', nature: 'tma' } },
  'INI-002': { statutBudget: 'entrant_roadmap', sousEnveloppes: [interne(1_500_000), externe(900_000)], run: { annuel: 380_000, debut: 'livraison', nature: 'autre' } },
  // Reliquats engagés du cas de référence : deux initiatives `engagee` démarrées avant 2027, part 2027 (build + run) de 445 000 et 450 000
  // (895 000 au total) ; accompagnement de 15 % sur l'externe : 600 000 + 200 000 × 1,15 = 830 000 sur 4 trimestres dont 2 en 2027 → 415 000
  // de build + 30 000 de run ; 250 000 + 200 000 × 1,15 = 480 000 sur 4 trimestres dont 3 en 2027 → 360 000 de build + 90 000 de run.
  'INI-003': { statutBudget: 'engagee', demarrage: '2026-T4', dureeTrimestres: 4, sousEnveloppes: [interne(250_000), externe(200_000, 'opex')], run: { annuel: 90_000, debut: 'demarrage', nature: 'hebergement' } },
  'INI-004': { statutBudget: 'engagee', demarrage: '2026-T3', dureeTrimestres: 4, sousEnveloppes: [interne(600_000), externe(200_000)], run: { annuel: 30_000, debut: 'demarrage', nature: 'licences' } },
  'INI-006': { statutBudget: 'entrant_roadmap', sousEnveloppes: [interne(180_000)], run: { annuel: 25_000, debut: 'demarrage', nature: 'licences' } },
  'INI-007': { statutBudget: 'entrant_roadmap', demarrage: '2027-T3', sousEnveloppes: [interne(120_000), externe(200_000, 'opex')], run: { annuel: 70_000, debut: 'livraison', nature: 'hebergement' } },
}
const rattachement = (id: string): Record<string, unknown> => {
  const r = RATTACHEMENT[id]
  if (r === undefined) return {}
  return {
    ...(r.portefeuille === undefined ? {} : { portefeuille: r.portefeuille }),
    ...(r.origine === undefined ? {} : { origine: r.origine }),
    ...(r.dateSouhaitee === undefined ? {} : { dateSouhaitee: r.dateSouhaitee }),
    ...(r.demarrage === undefined ? {} : { demarrage: r.demarrage }),
    ...(r.lots === undefined ? {} : { lots: r.lots.map((l, i) => ({ id: `${id}-L${String(i + 1)}`, ...l })), compteurLots: r.compteurLots ?? r.lots.length }),
  }
}
for (const d of INITIATIVES) {
  ajouter({
    ...commun('2026-03-02', d.porteur, '2026-11-20'), id: d.id, type: 'initiative', titre: d.titre, statut: d.statut, categorie: d.categorie,
    classement: d.classement, ...(d.classementEcheance === undefined ? undefined : { classementEcheance: d.classementEcheance }),
    sponsor: d.sponsor, porteur: d.porteur, qualification: qualification(d.valides),
    valeur: d.valeur ?? {}, corps: d.corps,
    validation: validationDepuisStatut(d.statut), ...VALIDATION_INI[d.id],
    ...(DOCUMENTS_GOUVERNANCE_DEMO[d.id] === undefined ? {} : { documentsGouvernance: DOCUMENTS_GOUVERNANCE_DEMO[d.id] }),
    ...(REVUES_INI[d.id] === undefined ? {} : { revues: REVUES_INI[d.id]?.revues, compteurRevues: REVUES_INI[d.id]?.compteur }),
    ...rattachement(d.id),
    ...PRIORITES_DEMO[d.id],
    ...BUDGET_DEMO[d.id],
    liens: [
      ...d.vise.map(([cible, niveau]) => ({ type: 'vise', cible, niveau })),
      ...d.touche.map(([cible, nature]) => ({ type: 'touche', cible, nature })),
      ...d.regles.map(([cible, evaluation]) => ({ type: 'evaluee_sur', cible, evaluation })),
    ],
    commentaires: d.id === 'INI-002' ? [comm(ARCHI, '2026-11-12', 'Deux options à comparer avant l\'arbitrage : progiciel SaaS ou évolution de l\'existant.'), comm(DECIDEUR, '2026-11-18', 'Merci de chiffrer le coût de sortie du SaaS avant la revue.')] : [],
  })
}

// --- Exercice budgétaire 2027 (UX-E04-F01) : valeurs fictives du prototype (K€ → €) --------------------------------------------
ajouter({
  ...commun('2026-11-20', ARCHI, '2026-11-27'), id: 'EXE-2027', type: 'exercice', statut: 'ouvert', annee: 2027, debutMois: 1, titre: 'Budget 2027',
  enveloppe: 7_200_000, fraisStructure: 1_500_000, runExistant: 2_600_000,
  joursProductifsEtpAn: 200, accompagnementExternePct: 15, plafondMonteeChargePct: 20, coutIntegrationEtpJours: 20,
  portefeuilles: [
    { portefeuille: 'digital', enveloppe: 900_000 },
    { portefeuille: 'finance', enveloppe: 400_000 },
    { portefeuille: 'data', enveloppe: 600_000 },
    { portefeuille: 'socle', enveloppe: null },
  ],
  liens: [], corps: '',
})

// --- Revues -----------------------------------------------------------------------------------------------------------------
type Action = { libelle: string; responsable: string; echeance: string; statut: 'a_faire' | 'fait' | 'abandonne' }
type RevDef = { id: string; date: string; statut: 'close' | 'ordre_du_jour_valide' | 'planifiee'; instance: 'design_authority' | 'comite_architecture' | 'revue_technique'; duree: number; traite: string[]; actions: Action[] }
const MEMBRES = [ARCHI, DECIDEUR, PORTEUR.si, PORTEUR.commerce]
const REVUES: RevDef[] = [
  { id: 'REV-2026-01', date: '2026-02-05', statut: 'close', instance: 'design_authority', duree: 90, traite: ['INI-005'], actions: [{ libelle: 'Cadrer le périmètre du SSO', responsable: PORTEUR.si, echeance: '2026-02-28', statut: 'fait' }] },
  { id: 'REV-2026-02', date: '2026-03-12', statut: 'close', instance: 'design_authority', duree: 90, traite: ['INI-003'], actions: [] },
  { id: 'REV-2026-03', date: '2026-04-09', statut: 'close', instance: 'comite_architecture', duree: 60, traite: [], actions: [{ libelle: 'Publier le cadre d\'architecture 2026', responsable: ARCHI, echeance: '2026-04-30', statut: 'fait' }] },
  { id: 'REV-2026-04', date: '2026-05-14', statut: 'close', instance: 'design_authority', duree: 90, traite: ['INI-003'], actions: [{ libelle: 'Lancer l\'appel d\'offres du bus d\'événements', responsable: PORTEUR.si, echeance: '2026-06-15', statut: 'fait' }] },
  { id: 'REV-2026-05', date: '2026-06-11', statut: 'close', instance: 'revue_technique', duree: 60, traite: [], actions: [] },
  { id: 'REV-2026-06', date: '2026-07-09', statut: 'close', instance: 'design_authority', duree: 90, traite: ['INI-005'], actions: [{ libelle: 'Migrer les trois derniers SaaS vers le SSO', responsable: PORTEUR.si, echeance: '2026-09-30', statut: 'fait' }] },
  { id: 'REV-2026-07', date: '2026-09-10', statut: 'close', instance: 'design_authority', duree: 90, traite: ['INI-004'], actions: [{ libelle: 'Valider le format de facture avec le prestataire', responsable: PORTEUR.finance, echeance: '2026-10-15', statut: 'fait' }] },
  { id: 'REV-2026-08', date: '2026-10-08', statut: 'close', instance: 'design_authority', duree: 90, traite: ['INI-004', 'INI-007'], actions: [{ libelle: 'Documenter l\'API de facturation en OpenAPI', responsable: PORTEUR.finance, echeance: '2026-11-30', statut: 'a_faire' }, { libelle: 'Comparer deux offres d\'entrepôt de données', responsable: PORTEUR.finance, echeance: '2026-10-31', statut: 'fait' }] },
  { id: 'REV-2026-09', date: '2026-12-03', statut: 'ordre_du_jour_valide', instance: 'design_authority', duree: 120, traite: ['INI-002'], actions: [] },
  { id: 'REV-2027-01', date: '2027-01-14', statut: 'planifiee', instance: 'design_authority', duree: 90, traite: ['INI-006'], actions: [] },
]
const LIBELLE_INSTANCE: Record<string, string> = { design_authority: 'Design authority', comite_architecture: 'Comité d\'architecture' }
const ordreDuJour = (statut: string, futur: boolean, date: string): string | null => {
  if (statut === 'planifiee') return null
  return futur ? '2026-11-26' : date
}
for (const r of REVUES) {
  const futur = r.statut !== 'close'
  ajouter({
    ...commun('2026-01-15', ARCHI, r.statut === 'close' ? r.date : '2026-11-25'), id: r.id, type: 'instance', titre: `${LIBELLE_INSTANCE[r.instance] ?? 'Instance technique'} du ${r.date}`,
    statut: r.statut, typeInstance: 'revue_architecture', organe: r.instance, portefeuille: null, date: r.date, dureeMin: r.duree, membres: MEMBRES,
    ordreDuJourValideLe: ordreDuJour(r.statut, futur, r.date),
    packEnvoyeLe: r.statut === 'close' ? r.date : null, actions: r.actions,
    liens: r.traite.map((cible) => ({ type: 'traite', cible, sujet: 'information' })),
    corps: r.statut === 'close' ? `## Compte rendu\n\nRevue tenue le ${r.date}. Décisions et actions consignées ci-dessus.\n` : '',
  })
}

// --- ADR --------------------------------------------------------------------------------------------------------------------
const section = (contexte: string, options: string, decision: string, consequences: string) =>
  `## Contexte\n\n${contexte}\n\n## Options\n\n${options}\n\n## Décision\n\n${decision}\n\n## Conséquences\n\n${consequences}\n`
type AdrDef = {
  id: string; titre: string; statut: string; initiative: string; bloquant: boolean; requisAvant: string | null
  revue?: [string, number, number, string | null]; regles?: [string, 'cree' | 'modifie'][]; apps?: [string, 'time' | 'statut', string][]
  accepte?: [string, string]; remplace?: string; dateDecision?: string; corps: string
  /** Trace et tâches supplémentaires (un complément demandé hors séance, par exemple). */
  extra?: { trace?: unknown[]; taches?: unknown[] }
}
/** Statuts des ADR du jeu (écrits au vocabulaire du MVP) → statuts de décision. */
const STATUT_DECISION: Record<string, string> = { propose: 'soumise', accepte: 'acceptee', refuse: 'rejetee', remplace: 'remplacee', deprecie: 'depreciee' }
const ADRS: AdrDef[] = [
  { id: 'ADR-001', titre: 'Retenir Kafka comme bus d\'événements', statut: 'accepte', initiative: 'INI-003', bloquant: true, requisAvant: 'REV-2026-04', revue: ['REV-2026-04', 1, 20, 'accepte'], regles: [['REG-INT-01', 'modifie']], apps: [['APP-004', 'statut', 'actuelle']], dateDecision: '2026-05-14', corps: section('Les flux point à point se multiplient et fragilisent la chaîne de commande.', '- Kafka\n- RabbitMQ\n- Bus d\'un éditeur', 'Retenir Kafka, hébergé dans le cloud de l\'entreprise.', 'Formation des équipes ; exploitation par une équipe plateforme.') },
  { id: 'ADR-002', titre: 'Remplacer l\'ERP par un progiciel SaaS', statut: 'propose', initiative: 'INI-002', bloquant: true, requisAvant: 'REV-2026-09', revue: ['REV-2026-09', 1, 45, null], apps: [['APP-001', 'time', 'migrate']], extra: { trace: [{ date: '2026-10-20', auteur: DECIDEUR, nature: 'issue', issue: 'complement_demande', de: 'soumise', vers: 'soumise', revue: null, motif: 'Le chiffrage du run n\'est pas fourni : décision par écrit, en attente du complément.' }], taches: [{ id: 'T-01', libelle: 'Chiffrer le coût de run sur 5 ans (SaaS et évolution)', responsable: PORTEUR.si, echeance: '2026-12-01', statut: 'done', revue: null, issue: 'complement_demande', creeLe: '2026-10-20', creePar: DECIDEUR, clotureLe: '2026-11-18', cloturePar: PORTEUR.si, motif: '' }, { id: 'T-02', libelle: 'Obtenir l\'avis de la sécurité sur l\'hébergement de l\'éditeur', responsable: PORTEUR.ops, echeance: '2026-12-10', statut: 'todo', revue: null, issue: 'complement_demande', creeLe: '2026-10-20', creePar: DECIDEUR, clotureLe: null, cloturePar: null, motif: '' }, { id: 'T-03', libelle: 'Comparer avec une évolution de l\'ERP existant', responsable: PORTEUR.si, echeance: '2026-11-30', statut: 'abandonnee', revue: null, issue: null, creeLe: '2026-10-22', creePar: ARCHI, clotureLe: '2026-11-05', cloturePar: ARCHI, motif: 'Option déjà écartée en instruction.' }] }, corps: section('L\'ERP actuel sort du support en 2028.', '- Progiciel SaaS\n- Évolution de l\'ERP existant\n- Développement spécifique', 'Retenir un progiciel SaaS, sous réserve de la clause de réversibilité.', 'Coût de migration élevé ; dépendance à l\'éditeur à encadrer par contrat.') },
  { id: 'ADR-003', titre: 'Accepter l\'absence de réversibilité de l\'ERP SaaS', statut: 'brouillon', initiative: 'INI-002', bloquant: false, requisAvant: 'REV-2026-09', accepte: ['NC-001', '2027-06-30'], corps: section('L\'éditeur pressenti refuse la restitution des données dans un format ouvert.', '- Refuser l\'écart\n- Accepter avec un plan de sortie documenté', '_À rédiger._', '_À rédiger._') },
  { id: 'ADR-004', titre: 'Choix de l\'annuaire d\'identité pour le SSO', statut: 'accepte', initiative: 'INI-005', bloquant: true, requisAvant: 'REV-2026-01', revue: ['REV-2026-01', 1, 25, 'accepte'], apps: [['APP-008', 'statut', 'actuelle']], dateDecision: '2026-02-05', corps: section('Plusieurs SaaS gèrent leurs propres comptes.', '- Annuaire cloud\n- Annuaire sur site fédéré', 'Retenir l\'annuaire cloud avec fédération OIDC.', 'Une seule source d\'identité ; dépendance à la disponibilité du service.') },
  { id: 'ADR-005', titre: 'Adopter le format de facture Factur-X', statut: 'accepte', initiative: 'INI-004', bloquant: false, requisAvant: 'REV-2026-07', revue: ['REV-2026-07', 1, 30, 'accepte'], dateDecision: '2026-09-10', corps: section('Le format structuré doit être choisi avec le prestataire de transmission.', '- Factur-X\n- UBL', 'Adopter Factur-X.', 'Génération du PDF structuré dans la facturation existante.') },
  { id: 'ADR-006', titre: 'Héberger les données client dans l\'UE', statut: 'propose', initiative: 'INI-006', bloquant: false, requisAvant: 'fin_instruction', revue: ['REV-2027-01', 1, 30, null], regles: [['REG-DON-02', 'modifie']], corps: section('Le référentiel client contiendra des données personnelles.', '- Cloud européen qualifié\n- Hébergement sur site', 'Héberger dans un cloud européen qualifié.', 'Choix limité de fournisseurs ; conformité simplifiée.') },
  { id: 'ADR-007', titre: 'Entrepôt de données sur une offre propriétaire A', statut: 'remplace', initiative: 'INI-007', bloquant: false, requisAvant: null, revue: ['REV-2026-08', 2, 20, 'accepte'], dateDecision: '2026-10-08', corps: section('Premier choix d\'entrepôt, retenu sur le prix.', '- Offre A\n- Offre B', 'Retenir l\'offre A.', 'Remplacé par ADR-008 après analyse du coût de sortie.') },
  { id: 'ADR-008', titre: 'Entrepôt de données sur une offre ouverte B', statut: 'accepte', initiative: 'INI-007', bloquant: false, requisAvant: null, remplace: 'ADR-007', dateDecision: '2026-10-08', corps: section('Le coût de sortie de l\'offre A est jugé trop élevé.', '- Offre B (formats ouverts)\n- Statu quo', 'Retenir l\'offre B.', 'Migration des premiers jeux de données au premier trimestre.') },
  { id: 'ADR-009', titre: 'Accepter temporairement la facturation sans description OpenAPI', statut: 'accepte', initiative: 'INI-004', bloquant: false, requisAvant: null, revue: ['REV-2026-08', 1, 15, 'accepte'], accepte: ['NC-004', '2027-03-01'], dateDecision: '2026-10-08', corps: section('L\'API de facturation date d\'avant la règle et sera retirée.', '- Documenter maintenant\n- Accepter l\'écart jusqu\'à la refonte', 'Accepter l\'écart jusqu\'au 1er mars 2027.', 'À revoir à l\'échéance ; l\'action de documentation reste suivie.') },
  { id: 'ADR-010', titre: 'Cadre d\'usage de l\'IA générative', statut: 'brouillon', initiative: 'INI-010', bloquant: false, requisAvant: null, regles: [['REG-DON-02', 'modifie']], corps: section('Des usages individuels apparaissent sans cadre.', '- Charte d\'usage\n- Interdiction', '_À rédiger._', '_À rédiger._') },
]
for (const d of ADRS) {
  ajouter({
    ...commun('2026-04-20', ARCHI, d.dateDecision ?? '2026-11-24'), id: d.id, type: 'decision', typeDecision: 'adr', titre: d.titre, statut: STATUT_DECISION[d.statut] ?? d.statut, decideur: DECIDEUR,
    typeInstance: null, portefeuille: null, arbitrage: null,
    dateDecision: d.dateDecision ?? null, validePar: d.statut === 'accepte' ? DECIDEUR : null,
    trace: [
      ...(d.statut === 'accepte' || d.statut === 'remplace'
        ? [{ date: d.dateDecision ?? '2026-09-10', auteur: DECIDEUR, nature: 'issue', issue: 'accepte', de: 'soumise', vers: 'acceptee', revue: d.revue?.[0] ?? null, motif: d.revue === undefined ? 'Décision prise par écrit, hors séance.' : 'Conforme à la cible et aux règles en vigueur.' }]
        : []),
      ...(d.statut === 'remplace' ? [{ date: d.dateDecision ?? '2026-10-08', auteur: ARCHI, nature: 'transition', issue: null, de: 'acceptee', vers: 'remplacee', revue: null, motif: 'Remplacé par ADR-008' }] : []),
      ...((d.extra?.trace as object[] | undefined) ?? []),
    ],
    taches: d.extra?.taches ?? [],
    liens: [
      { type: 'decide_pour', cible: d.initiative, bloquant: d.bloquant, requisAvant: d.requisAvant },
      ...(d.revue === undefined ? [] : [{ type: 'inscrit_a', cible: d.revue[0], ordre: d.revue[1], dureeMin: d.revue[2], issue: d.revue[3] }]),
      ...(d.regles ?? []).map(([cible, action]) => ({ type: 'agit_sur', cible, action })),
      ...(d.apps ?? []).map(([cible, champ, valeur]) => ({ type: 'modifie', cible, champ, valeur })),
      ...(d.accepte === undefined ? [] : [{ type: 'accepte', cible: d.accepte[0], dateRevue: d.accepte[1] }]),
      ...(d.remplace === undefined ? [] : [{ type: 'remplace', cible: d.remplace }]),
    ],
    corps: d.corps,
  })
}

// --- Instances (comités) et décisions du registre (L4-E07) ------------------------------------------------------------------
// Les comités sont les instances nommées par `parametrage/portefeuilles.yaml` (INS-01 à INS-03) ; les revues d'architecture
// ci-dessus gardent leur ID d'avant le registre (`REV-AAAA-NN`), comme après la migration.
const COMITES: { id: string; titre: string; typeInstance: 'comite_portefeuille' | 'comite_investissement'; portefeuille: string | null; date: string; statut: 'close' | 'planifiee'; duree: number }[] = [
  { id: 'INS-01', titre: 'Comité du portefeuille Digital de décembre', typeInstance: 'comite_portefeuille', portefeuille: 'digital', date: '2026-12-10', statut: 'planifiee', duree: 90 },
  { id: 'INS-02', titre: 'Comité du portefeuille Finance de novembre', typeInstance: 'comite_portefeuille', portefeuille: 'finance', date: '2026-11-05', statut: 'close', duree: 60 },
  { id: 'INS-03', titre: 'Comité du portefeuille Socle technique de décembre', typeInstance: 'comite_portefeuille', portefeuille: 'socle', date: '2026-12-15', statut: 'planifiee', duree: 60 },
  // Comité d'investissement (UX-E21, J5) : séances globales (sans portefeuille), passées pour les revues tranchées, à venir pour celles qui se préparent.
  { id: 'INS-04', titre: 'Comité d\'investissement de janvier', typeInstance: 'comite_investissement', portefeuille: null, date: '2027-01-21', statut: 'planifiee', duree: 120 },
  { id: 'INS-05', titre: 'Comité d\'investissement de septembre', typeInstance: 'comite_investissement', portefeuille: null, date: '2026-09-15', statut: 'close', duree: 90 },
  { id: 'INS-06', titre: 'Comité d\'investissement de mars', typeInstance: 'comite_investissement', portefeuille: null, date: '2026-03-12', statut: 'close', duree: 90 },
  { id: 'INS-07', titre: 'Comité d\'investissement de mai', typeInstance: 'comite_investissement', portefeuille: null, date: '2026-05-21', statut: 'close', duree: 90 },
  { id: 'INS-08', titre: 'Comité d\'investissement de juin', typeInstance: 'comite_investissement', portefeuille: null, date: '2026-06-18', statut: 'close', duree: 90 },
  { id: 'INS-09', titre: 'Comité d\'investissement de novembre', typeInstance: 'comite_investissement', portefeuille: null, date: '2026-11-19', statut: 'close', duree: 90 },
]
for (const c of COMITES) {
  ajouter({
    ...commun('2026-10-01', ARCHI, c.statut === 'close' ? c.date : '2026-11-25'), id: c.id, type: 'instance', titre: c.titre, statut: c.statut,
    typeInstance: c.typeInstance, organe: null, portefeuille: c.portefeuille, date: c.date, dureeMin: c.duree, membres: MEMBRES,
    ordreDuJourValideLe: c.statut === 'close' ? c.date : null, packEnvoyeLe: null, actions: [], liens: [],
    corps: c.statut === 'close' ? `## Compte rendu\n\nComité tenu le ${c.date}.\n` : '',
  })
}
const decisionDuRegistre = (d: {
  id: string; typeDecision: string; titre: string; statut: string; portefeuille: string | null; liens: unknown[]; corps: string; arbitrage?: unknown; trace?: unknown[]; options?: unknown[]
}) =>
  ajouter({
    ...commun('2026-11-20', ARCHI, '2026-11-27'), id: d.id, type: 'decision', typeDecision: d.typeDecision, titre: d.titre, statut: d.statut, decideur: DECIDEUR,
    typeInstance: null, portefeuille: d.portefeuille, dateDecision: null, validePar: null, trace: d.trace ?? [], taches: [], arbitrage: d.arbitrage ?? null, liens: d.liens, corps: d.corps,
    ...(d.options === undefined ? {} : { options: d.options, compteurOptions: d.options.length }),
  })
decisionDuRegistre({
  id: 'DEC-012', typeDecision: 'arbitrage', titre: 'Arbitrer le conflit entre le remplacement de l\'ERP et le portail distributeur', statut: 'soumise', portefeuille: 'digital',
  liens: [
    { type: 'decide_pour', cible: 'INI-002', bloquant: false, requisAvant: null },
    { type: 'decide_pour', cible: 'INI-001', bloquant: false, requisAvant: null },
    { type: 'inscrit_a', cible: 'INS-01', ordre: 1, dureeMin: 30, issue: null },
  ],
  arbitrage: {
    nature: 'dependance_non_tenue', ecartJours: 45, options: [],
  },
  options: [
    { id: 'O1', titre: 'Décaler INI-001', resume: '45 jours à absorber', effet: { code: 'decaler', initiative: 'INI-001', jours: 45, trimestres: null }, origine: 'calcul' },
    { id: 'O2', titre: 'Avancer INI-002', resume: '45 jours à absorber', effet: { code: 'avancer', initiative: 'INI-002', jours: 45, trimestres: null }, origine: 'calcul' },
    { id: 'O3', titre: 'Abandonner INI-001', effet: { code: 'abandonner', initiative: 'INI-001', jours: null, trimestres: null }, origine: 'calcul' },
    { id: 'O4', titre: 'Abandonner INI-002', effet: { code: 'abandonner', initiative: 'INI-002', jours: null, trimestres: null }, origine: 'calcul' },
    { id: 'O5', titre: 'Assumer l\'écart', effet: { code: 'assumer', initiative: null, jours: null, trimestres: null }, origine: 'calcul' },
  ],
  corps: '## Contexte\n\nLe portail attend les contrats de l\'ERP, livrés quarante-cinq jours trop tard.\n\n## Options\n\nVoir les options calculées.\n',
  trace: [{ date: '2026-11-27', auteur: ARCHI, nature: 'transition', issue: null, de: 'brouillon', vers: 'soumise', revue: null, motif: '' }],
})

// Décisions de porte et avis d'architecture (L4-E10) : les portes franchies de INI-001 (porte A) et INI-004 (portes A et B).
const decisionValidation = (d: { id: string; typeDecision: 'porte' | 'avis_architecture'; titre: string; date: string; instance: string; portefeuille: string; liens: unknown[]; corps: string }): void =>
  ajouter({
    ...commun(d.date, ARCHI, d.date), id: d.id, type: 'decision', typeDecision: d.typeDecision, titre: d.titre, statut: 'acceptee', decideur: DECIDEUR_NOMME,
    typeInstance: d.instance, portefeuille: d.portefeuille, dateDecision: d.date, validePar: DECIDEUR, taches: [], arbitrage: null,
    trace: [{ date: d.date, auteur: DECIDEUR, nature: 'issue', issue: 'accepte', de: 'soumise', vers: 'acceptee', revue: null, motif: 'Attendus suffisants pour la porte.' }],
    liens: d.liens, corps: d.corps,
  })
decisionValidation({ id: 'DEC-014', typeDecision: 'porte', titre: 'Porte A · Opportunité · INI-001', date: '2026-09-15', instance: 'comite_investissement', portefeuille: 'digital', liens: [{ type: 'franchit', cible: 'INI-001', revue: 'INI-001-E1', issue: 'go' }], corps: '## Porte A · Opportunité\n\nGo : le portail distributeur est cadré en avant-projet.\n' })
decisionValidation({ id: 'DEC-015', typeDecision: 'porte', titre: 'Porte A · Opportunité · INI-004', date: '2026-03-12', instance: 'comite_investissement', portefeuille: 'finance', liens: [{ type: 'franchit', cible: 'INI-004', revue: 'INI-004-E1', issue: 'go' }], corps: '## Porte A · Opportunité\n\nGo : échéance réglementaire ; un budget d\'études de 80 k€ est accordé.\n' })
decisionValidation({ id: 'DEC-016', typeDecision: 'porte', titre: 'Porte B · Lancement · INI-004', date: '2026-05-21', instance: 'comite_investissement', portefeuille: 'finance', liens: [{ type: 'franchit', cible: 'INI-004', revue: 'INI-004-E2', issue: 'go_partiel', montant: 210_000, dureeTrimestres: 4 }], corps: '## Porte B · Lancement\n\nValidé en partie : les lots 1 et 2 sont lancés avec 210 k€ accordés sur les 350 k€ demandés ; le lot 4 repasse en revue. À documenter : l\'API de facturation.\n' })
decisionValidation({ id: 'DEC-017', typeDecision: 'avis_architecture', titre: 'Avis d\'architecture · INI-004', date: '2026-05-14', instance: 'revue_architecture', portefeuille: 'finance', liens: [{ type: 'avis_sur', cible: 'INI-004', revue: 'INI-004-E2', avis: 'favorable' }], corps: '## Avis\n\nFavorable, sous réserve de la documentation OpenAPI.\n' })

// --- Non-conformités --------------------------------------------------------------------------------------------------------
const NCS: [string, string, 'ouverte' | 'acceptee' | 'en_remediation' | 'levee', 'mineure' | 'moyenne' | 'majeure', 'instruction' | 'audit', string, string, string | null, string | null][] = [
  ['NC-001', 'Pas de clause de réversibilité dans le projet d\'ERP SaaS', 'ouverte', 'majeure', 'instruction', 'REG-SAAS-02', 'INI-002', null, '2026-12-15'],
  ['NC-002', 'Accès à l\'ERP non journalisés', 'ouverte', 'moyenne', 'audit', 'REG-SEC-02', 'APP-001', null, '2027-01-31'],
  ['NC-003', 'Flux directs entre l\'ERP et le portail', 'en_remediation', 'moyenne', 'audit', 'REG-INT-01', 'APP-001', 'G-02', '2027-06-30'],
  ['NC-004', 'API de facturation sans description OpenAPI', 'acceptee', 'mineure', 'instruction', 'REG-INT-02', 'INI-004', null, '2027-03-01'],
  ['NC-005', 'Compte local sur le CRM', 'levee', 'mineure', 'audit', 'REG-SAAS-01', 'APP-003', null, null],
  ['NC-006', 'Sous-traitant du référentiel client hors UE', 'ouverte', 'mineure', 'instruction', 'REG-DON-02', 'INI-006', null, '2027-02-15'],
  ['NC-007', 'Flux de facturation non chiffrés', 'en_remediation', 'majeure', 'audit', 'REG-SEC-01', 'APP-006', 'G-03', '2027-03-31'],
  ['NC-008', 'Application mobile livrée sans tests automatisés', 'ouverte', 'moyenne', 'audit', 'REG-COD-01', 'APP-009', null, '2027-04-30'],
  ['NC-009', 'Deux systèmes maîtres pour les données de pilotage', 'levee', 'moyenne', 'instruction', 'REG-DON-01', 'APP-005', null, null],
  ['NC-010', 'Flux point à point vers la gestion des contrats', 'ouverte', 'majeure', 'audit', 'REG-INT-01', 'APP-007', null, '2027-05-31'],
]
for (const [id, titre, statut, gravite, source, regle, concerne, gap, echeance] of NCS) {
  ajouter({
    ...commun('2026-08-18', ARCHI, '2026-11-10'), id, type: 'nc', titre, statut, gravite, source, responsable: PORTEUR.si, echeance,
    liens: [{ type: 'viole', cible: regle }, { type: 'concerne', cible: concerne }, ...(gap === null ? [] : [{ type: 'remediee_par', cible: gap }])],
    corps: `## Constat\n\n${titre}.\n\n## Règle concernée\n\n${regle}.\n`,
  })
}

// --- Adéquation technique de la fiche (UX-E19) : APP-002, graphe saisi à la main et validé, verdicts à trois niveaux, avis ---------
const preuve = (source: string, repere: string | null = null, extrait: string | null = null) => ({ source, repere, extrait })
const PPTX = 'Portail-distributeurs-architecture.pptx'
const REVUE_DA = 'Transcription de la design authority du 03/12/2026'
const conformiteApp002 = {
  graphe: {
      elements: [
        { cle: 'distributeur', type: 'acteur', nom: 'Distributeur', preuve: preuve(PPTX, 'diapositive 2', 'Forme « Distributeur (Internet) »'), confiance: 'haute' },
        { cle: 'front', type: 'conteneur', nom: 'Application web distributeurs', preuve: preuve(PPTX, 'diapositive 3', 'Forme « Front SPA »'), confiance: 'haute' },
        { cle: 'api', type: 'conteneur', nom: 'API commandes', preuve: preuve(PPTX, 'diapositive 3', 'Forme « API Commandes v2 »'), confiance: 'haute' },
        { cle: 'base', type: 'conteneur', nom: 'Base commandes', description: 'PostgreSQL', confiance: 'moyenne' },
        { cle: 'erp', type: 'systeme_externe', nom: 'ERP gestion commerciale', application: 'APP-001', preuve: preuve(PPTX, 'diapositive 2', 'Forme « ERP »'), confiance: 'haute' },
        { cle: 'bus', type: 'systeme_externe', nom: 'Plateforme d\'échanges', application: 'APP-004', preuve: preuve(PPTX, 'diapositive 2', 'Forme « Bus »'), confiance: 'haute' },
      ],
      echanges: [
        { cle: 'e1', de: 'distributeur', vers: 'front', mode: 'utilisation', libelle: 'Passe et suit ses commandes', confiance: 'haute' },
        { cle: 'e2', de: 'front', vers: 'api', mode: 'api_synchrone', libelle: 'REST /v2/commandes', confiance: 'haute' },
        { cle: 'e3', de: 'api', vers: 'base', mode: 'api_synchrone', libelle: 'SQL', confiance: 'moyenne' },
        { cle: 'e4', de: 'api', vers: 'erp', mode: 'api_synchrone', libelle: 'Lire les tarifs du distributeur', preuve: preuve(REVUE_DA, '00:16:20', 'Les prix, on les lit encore en direct dans l\'ERP.'), confiance: 'haute' },
        { cle: 'e5', de: 'api', vers: 'bus', mode: 'evenement', libelle: 'CommandeValidée', confiance: 'haute' },
      ],
      contradictions: [{
        cle: 'c1', sujet: 'Création de la commande dans l\'ERP : appel direct ou par le bus', porteSur: 'e5',
        versions: [preuve(PPTX, 'diapositive 3', 'Connecteur « Créer commande (REST) »'), preuve(REVUE_DA, '00:14:32', 'Depuis octobre, la commande part sur le bus.')], issue: 'retenue', retenue: 1,
      }],
      valideLe: '2026-12-03', validePar: ARCHI,
    },
  verdicts: [
    { regle: 'REG-INT-01', niveau: 'non_conforme', explication: 'L\'API commandes lit les tarifs directement dans l\'ERP, sans passer par la plateforme.', appui: 'e4', nc: 'NC-011', provenance: 'saisi', par: ARCHI, le: '2026-12-03' },
    { regle: 'REG-INT-02', niveau: 'conforme', preuve: preuve(PPTX, 'diapositive 4', 'Contrat : openapi-commandes-v2.yaml'), provenance: 'saisi', par: ARCHI, le: '2026-12-03' },
    { regle: 'REG-SEC-01', niveau: 'conforme', preuve: preuve(PPTX, 'diapositive 3', 'TLS 1.3 partout'), provenance: 'saisi', par: ARCHI, le: '2026-12-03' },
    { regle: 'REG-SEC-02', niveau: 'conforme', provenance: 'saisi', par: ARCHI, le: '2026-12-03' },
    { regle: 'REG-SAAS-01', niveau: 'non_applicable', raison: 'Développement spécifique, pas un SaaS.', provenance: 'saisi', par: ARCHI, le: '2026-12-03' },
    { regle: 'REG-SAAS-02', niveau: 'non_applicable', raison: 'Développement spécifique, pas un SaaS.', provenance: 'saisi', par: ARCHI, le: '2026-12-03' },
  ],
  // REG-DON-01 (maître des contacts distributeurs : le portail ou le CRM ?) reste non notée : question à poser en revue.
  familles: [{ famille: 'donnees', niveau: 'moyennement_conforme', motif: 'Maître des contacts à confirmer en revue.', par: ARCHI, le: '2026-12-04' }],
  globale: { note: 3, motif: 'Écarts connus sur l\'intégration à l\'ERP.', provenance: 'saisi', par: ARCHI, le: '2026-12-04' },
  // Demande à l'assistant du 5 décembre : deux règles non notées, une proposée conforme (avec sa preuve), l'autre « à confirmer » (la règle reste non notée).
  propositionsVerdicts: {
    demandeeLe: '2026-12-05', demandeePar: ARCHI, modele: 'assistant-demo', versionPrompt: '1',
    propositions: [
      { regle: 'REG-BLD-01', statut: 'conforme', explication: 'Les builds passent par la chaîne CI/CD commune.', preuve: preuve(PPTX, 'diapositive 5', 'Pipeline : chaîne CI/CD commune'), etat: 'propose' },
      { regle: 'REG-DON-01', statut: 'a_confirmer', question: 'Le maître des contacts distributeurs est-il le portail ou le CRM ?', etat: 'propose' },
    ],
  },
}
const app002 = brut.find((o) => o['id'] === 'APP-002')
if (app002 === undefined) throw new Error('APP-002 absente')
Object.assign(app002, {
  conformite: conformiteApp002,
  revueFonctionnelLe: '2026-11-25', revueTechniqueLe: '2026-12-04',
  avisFonctionnel: { texte: 'Le portail couvre l\'essentiel du besoin des distributeurs ; les contournements par e-mail persistent sur les avoirs.', par: ARCHI, le: '2026-11-25' },
  avisTechnique: { texte: 'Architecture saine côté portail ; le point de vigilance est la lecture directe des tarifs dans l\'ERP (NC-011).', par: ARCHI, le: '2026-12-04' },
})
ajouter({
  ...commun('2026-12-04', ARCHI, '2026-12-04'), id: 'NC-011', type: 'nc', titre: 'Lecture directe des tarifs dans l\'ERP par le portail', statut: 'ouverte', gravite: 'moyenne', source: 'notation',
  responsable: null, echeance: null, liens: [{ type: 'viole', cible: 'REG-INT-01' }, { type: 'concerne', cible: 'APP-002' }],
  corps: '## Constat\n\nL\'API commandes lit les tarifs directement dans l\'ERP, sans passer par la plateforme.\n\n## Origine\n\nVerdict de la règle REG-INT-01 sur la fiche de APP-002.\n',
})

// --- Validation puis écriture -----------------------------------------------------------------------------------------------
/** Fige les revues tranchées d'une initiative (D20) : l'instantané est calculé par le domaine, sur l'état de l'initiative juste avant et juste après la revue. */
const avecInstantanes = (ini: Initiative): Initiative => {
  const tranchees = ini.revues.filter((r) => r.issue !== null && r.trancheeLe !== null).sort((x, y) => String(x.trancheeLe).localeCompare(String(y.trancheeLe)))
  let revues: RevueEngagement[] = ini.revues
  for (const r of tranchees) {
    const issue = r.issue
    const date = r.trancheeLe
    const avantBudget = BUDGET_AVANT[r.id]
    if (issue === null || date === null || avantBudget === undefined) throw new Error(`${r.id} : budget avant non défini pour l'instantané`)
    const rang = tranchees.findIndex((t) => t.id === r.id)
    const jusqueLa = new Set(tranchees.slice(0, rang + 1).map((t) => t.id))
    // Cycle de validation au moment de la revue (la maturité du chiffrage en dépend) : avant la porte B on n'a que du macro.
    const apresCycle = r.type === 'a' ? 'avant_projet' : 'en_realisation'
    const avantCycle = r.type === 'a' ? 'idee' : r.type === 'b' ? 'avant_projet' : 'en_realisation'
    const avant = { ...ini, validation: avantCycle as Initiative['validation'], revues: revues.filter((x) => !tranchees.some((t) => t.id === x.id) || jusqueLa.has(x.id)).map((x) => (x.id === r.id ? { ...x, issue: null, trancheeLe: null, decision: null } : x)) }
    const apres = { ...ini, validation: apresCycle as Initiative['validation'], revues: revues.filter((x) => !tranchees.some((t) => t.id === x.id) || jusqueLa.has(x.id)) }
    const accord = ACCORD_REVUES[r.id]
    const effet: EffetRevue = {
      decision: r.decision as EffetRevue['decision'], issue, date, ...(accord?.montant === undefined ? {} : { montant: accord.montant }),
      ...(accord?.dureeTrimestres === undefined ? {} : { dureeTrimestres: accord.dureeTrimestres }), decideur: r.decision === null ? null : DECIDEUR_NOMME,
    }
    const figee = instantane(avant, apres, { ...r, instantane: null }, effet, { budget: null, attendus: { aujourdhui: date, budgetActif: true } }, avantBudget)
    revues = revues.map((x) => (x.id === r.id ? { ...x, instantane: figee } : x))
  }
  return { ...ini, revues }
}
const objets = brut.map((o) => {
  const lu = Objet.safeParse(o.type === 'initiative' ? avecCompletude(Objet.parse(o) as never) : o)
  if (!lu.success) throw new Error(`${String(o['id'])} invalide : ${JSON.stringify(lu.error.issues[0])}`)
  if (lu.data.type !== 'initiative') return lu.data
  // RG-LOT-01 / RG-BUD-01 : mêmes règles que l'étape de migration `lot_par_defaut`.
  const converti = convertirLotParDefaut(lu.data)
  return avecInstantanes(converti === null ? lu.data : Initiative.parse(converti.candidat))
})
const ids = new Set(objets.map((o) => o.id))
if (ids.size !== objets.length) throw new Error('identifiants en double')
const adrs = objets.filter((o): o is Decision => o.type === 'decision')
const problemes: string[] = []
for (const o of objets) {
  for (const l of o.liens) if (!ids.has(l.cible)) problemes.push(`${o.id} → ${l.cible} : cible absente`)
  for (const e of erreursCoherence(o, { adrs })) problemes.push(`${o.id} : ${JSON.stringify(e)}`)
}
if (problemes.length > 0) throw new Error(`jeu incohérent :\n${problemes.join('\n')}`)

rmSync(SORTIE, { recursive: true, force: true })
for (const o of objets) {
  const dossier = join(SORTIE, DOSSIER_PAR_TYPE[o.type])
  mkdirSync(dossier, { recursive: true })
  writeFileSync(join(dossier, `${o.id}.md`), serialiser(o), 'utf8')
}
// Paramétrage des portefeuilles et des origines (L4-E01-F01) : valeurs fictives ; les champs de l'extension Capacité sont acceptés et ignorés.
mkdirSync(join(SORTIE, 'parametrage'), { recursive: true })
writeFileSync(join(SORTIE, 'parametrage', 'portefeuilles.yaml'), `# Portefeuilles et origines de Distrinova (jeu fictif). Rechargé à chaud : aucune relance nécessaire.
origines: [metier, architecture, technique, modernisation, reglementaire]
unite_planification: trimestre
horizon_mois: 24
# TJM moyens (UX-E34) : global interne repris de l'ancien exercice, externe fictif ; surcharges facultatives par portefeuille ou équipe (équipe > portefeuille > global).
tjm: { interne: 700, externe: 820 }
portefeuilles:
  - code: digital
    libelle: Digital
    proprietaire: Directrice du digital
    instance: INS-01
    plafond_p1: 5
  - code: finance
    libelle: Finance
    proprietaire: Directeur financier
    instance: INS-02
    plafond_p1: 3
    tjm_interne: 650
  - code: socle
    libelle: Socle technique
    proprietaire: DSI
    instance: INS-03
    plafond_p1: 4
  - code: data
    libelle: Data
    proprietaire: Directeur de la donnée
    plafond_p1: 3
    tjm_interne: 750
# Équipes (Paramétrage) : la capacité staffée de chaque portefeuille en ETP se déduit de leurs personnes, trimestre par trimestre (exercice budgétaire).
equipes:
  - { code: digital_parcours, libelle: Parcours clients, portefeuille: digital, personnes: 6, internes: 4, cout_internes: 400000, externes: 2, cout_externes: 260000, tjm_externe: 760 }
  - { code: digital_mobile, libelle: Mobile, portefeuille: digital, personnes: 3, debut: 2027-T1 }
  - { code: finance_si, libelle: SI finance, portefeuille: finance, personnes: 4, internes: 4, cout_internes: 380000 }
  - { code: data_plateforme, libelle: Plateforme data, portefeuille: data, personnes: 6 }
  - { code: socle_ops, libelle: Exploitation et socle, portefeuille: socle, personnes: 3 }
# Cycle de validation (L4-E10) : noms, attendus et issues des portes sont paramétrables ; le principe des deux portes ne l'est pas.
complexites: [simple, moyenne, complexe]
portes:
  A: { libelle: Opportunité, attendus: [valeur, macro_chiffrage, complexite, archi_simple, portefeuille_origine], issues: [go, ajourne, no_go], instance: comite_investissement }
  B: { libelle: Lancement, attendus: [macro_chiffrage, lots, charge_transverse, hld, analyse_secu, conformite, avis_da, complexite, cadrage], issues: [go, go_reserves, go_partiel, ajourne, no_go], instance: comite_investissement, prerequis: avis_architecture, trimestres_fermes: 2 }
revues:
  intermediaire: { libelle: Revue intermédiaire, attendus: [budget_propose, avancement_lots, raf_reestime], issues: [confirme, reduit, refuse, suspendu, arrete], instance: comite_investissement }
# Adhérences détectées (L4-E03) : seuil de proposition et poids des signaux ; un signal absent garde le poids de la spec.
adherences:
  seuil: 4
  poids_sans_recouvrement: 2
  poids:
    - { signal: meme_application, poids: 4 }
    - { signal: decommission_croisee, poids: 5 }
    - { signal: meme_gap, poids: 2 }
    - { signal: meme_regle_en_ecart, poids: 2 }
    - { signal: meme_capacite, poids: 1 }
`, 'utf8')
// --- Snapshot officiel d'ouverture de l'exercice 2027 (UX-E04-F04) : jamais écrit à la main, construit par le domaine ---------
// La photo est celle de `prendreSnapshot` : contenu budget de la campagne, sur les données ci-dessus.
const horlogeOuverture = new HorlogeFixe('2026-12-04T09:00:00.000Z')
const indexOuverture = new IndexMemoire()
await indexOuverture.reconstruire(objets)
const depsOuverture = {
  index: indexOuverture, depot: new DepotObjetsMemoire(horlogeOuverture), horloge: horlogeOuverture, journal: new JournalAccesMemoire(),
  identite: IdentiteMemoire.avecRoles(ARCHI, 'architecte'), extensions: ['architecture', 'budget'] as const, portefeuilles: new ParametragePortefeuillesFichiers(SORTIE),
}
const exercice2027 = objets.find((o) => o.type === 'exercice' && o.id === 'EXE-2027')
if (exercice2027?.type !== 'exercice') throw new Error('EXE-2027 absent')
const clicheOuverture = Cliche.parse({
  id: 'CLI-2026-01' as ClicheId, date: '2026-12-04', auteur: ARCHI, motif: 'Ouverture de l\'exercice 2027',
  horodatage: '2026-12-04T09:00:00.000Z', nature: 'ouverture_exercice', officiel: true, restaure: null,
  budget: photographierBudget(exercice2027, await calculerLignes(depsOuverture, exercice2027)),
})
const ecrit = await new DepotDocumentsFigesFichiers(SORTIE, 'cliches', Cliche).ajouter(clicheOuverture)
if (!ecrit.ok) throw new Error(`cliché d'ouverture : ${JSON.stringify(ecrit.erreur)}`)

const parType = Object.entries(Object.groupBy(objets, (o) => o.type)).map(([t, l]) => `${t} ${String(l?.length)}`)
console.info(`${String(objets.length)} objets écrits dans ${SORTIE} (${parType.join(', ')})`)

// Périmètres du Flash par profil (LLD flash-profil, lot F2) : un manager du portefeuille Digital, un directeur de la direction commerciale.
writeFileSync(join(SORTIE, 'parametrage', 'perimetres.yaml'), `# Périmètres du Flash de Distrinova (jeu fictif). Une personne (identifiant de l'IdP) est rattachée à des portefeuilles (manager portfolio)
# ou à des directions (directeur hors DSI : le sponsor des initiatives fait office de direction, comparé sans casse ni accents).
# Le périmètre filtre le Flash seulement : il ne donne ni ne retire aucun droit. Écrit par le code (\`definirPerimetre\`), relu à chaque lecture.
utilisateurs:
  - id: m.martin
    portefeuilles: [digital]
    directions: []
  - id: k.leroy
    portefeuilles: []
    directions: [Direction commerciale]
`)

// Checklist du comité de mise en production (UX-E37, LLD seance-mep § 2.1) : le modèle Cadre, écrit par l'adaptateur (même format que `modifierChecklistMep`).
await new ParametrageChecklistMepFichiers(SORTIE).ecrire(MODELE_CADRE)
