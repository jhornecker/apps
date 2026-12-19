import type { AmbiguiteSaisie, TypeSaisie } from '@cadre/domaine'

/**
 * Libellés métier **pour le modèle** (UX-E13-L1, RG-MOD-02, RG-MOD-04) : types, champs, valeurs, ambiguïtés et synonymes admis. Du texte
 * écrit par le code (comme les descriptions d'outils), jamais une donnée de l'utilisateur. Ce que le modèle voit du modèle de données
 * passe uniquement par ces libellés et par les codes du catalogue : jamais un nom de fichier, une clé YAML ou un schéma brut.
 */

export const TYPES_LIBELLES: Readonly<Record<TypeSaisie, { readonly libelle: string; readonly identifiant: string }>> = {
  initiative: { libelle: 'Initiative', identifiant: 'INI-nnn' },
  lot: { libelle: "Lot d'une initiative", identifiant: 'INI-nnn-Ln' },
  application: { libelle: 'Application', identifiant: 'APP-nnn' },
  decision: { libelle: 'Décision (dont ADR)', identifiant: 'DEC-nnn' },
  nc: { libelle: 'Non-conformité', identifiant: 'NC-nnn' },
  capacite: { libelle: 'Capacité métier', identifiant: 'CAP-nn' },
  regle: { libelle: "Règle d'architecture", identifiant: 'REG-FAMILLE-nn' },
  enjeu: { libelle: 'Enjeu', identifiant: 'ENJ-nn' },
  gap: { libelle: 'Gap', identifiant: 'G-nn' },
  instance: { libelle: 'Instance (revue, comité)', identifiant: 'INS-nn' },
}

/** Libellé d'un champ du catalogue (le même nom a le même sens d'un type à l'autre). */
const CHAMPS: Readonly<Record<string, string>> = {
  titre: 'Titre', tags: 'Étiquettes', corps: 'Description (texte libre)', categorie: 'Catégorie', sponsor: 'Sponsor', porteur: 'Porteur', echeance: 'Échéance',
  portefeuille: 'Portefeuille', origine: 'Origine', dateSouhaitee: 'Date souhaitée (trimestre)', dureeTrimestres: 'Durée (en trimestres)', chargeJh: 'Charge (jours-homme)',
  confiance: 'Confiance', accompagnementPct: "Accompagnement (en %)", priorite: 'Priorité', valeurMetier: 'Valeur métier (note de 1 à 5)', urgence: 'Urgence (note de 1 à 5)',
  reductionRisque: 'Réduction du risque (note de 1 à 5)', effetLevier: 'Effet de levier (note de 1 à 5)', taille: 'Taille (note du WSJF)', natureValeur: 'Nature de la valeur',
  valeurAttendue: 'Valeur attendue (texte libre)', sousEnveloppes: 'Sous-enveloppes du chiffrage', run: 'Run annuel après livraison', demarrage: 'Démarrage (trimestre)',
  statutBudget: 'Statut budget', statut: 'Statut', livrables: 'Livrables', equipe: 'Équipe', domaine: 'Domaine', responsableMetier: 'Responsable métier',
  responsableIt: 'Responsable IT', nature: 'Nature', editeur: 'Éditeur', version: 'Version', stack: 'Technologies (liste)', hebergement: 'Hébergement', finSupport: 'Fin de support (année)',
  time: 'Position TIME', timeJustification: 'Justification de la position TIME', criticite: 'Criticité', decideur: 'Décideur', typeInstance: "Type d'instance", gravite: 'Gravité',
  source: 'Source', responsable: 'Responsable', maturiteActuelle: 'Maturité actuelle', maturiteCible: 'Maturité cible', niveau: 'Niveau', force: 'Force', verification: 'Vérification',
  critere: 'Critère', applicabilite: 'Applicabilité (liste)', indicateur: 'Indicateur', horizon: 'Horizon', etatActuel: 'État actuel', etatCible: 'État cible', organe: 'Organe',
  date: 'Date', dureeMin: 'Durée (en minutes)', heure: 'Heure', membres: 'Membres (liste)',
}

export const libelleChamp = (champ: string): string => CHAMPS[champ] ?? champ

/** Libellés de codes connus ; à défaut, le code lui-même sans ses soulignés. */
const VALEURS: Readonly<Record<string, string>> = {
  p1: 'P1 (priorité haute)', p2: 'P2 (priorité moyenne)', p3: 'P3 (priorité basse)',
  basse: 'basse', moyenne: 'moyenne', haute: 'haute', faible: 'faible', mineure: 'mineure', majeure: 'majeure',
  nouveau_produit: 'nouveau produit', evolution: 'évolution', remplacement: 'remplacement', tactique: 'tactique',
  entrant_roadmap: 'entrant en roadmap', qualifiee: 'qualifiée', engagee: 'engagée', non_retenue: 'non retenue',
  gain_financier: 'gain financier', cout_evite: 'coût évité', risque_reduit: 'risque réduit', reglementaire: 'réglementaire', productivite: 'productivité', croissance: 'croissance', qualitatif: 'qualitatif',
  a_planifier: 'à planifier', planifie: 'planifié', en_cours: 'en cours', livre: 'livré', abandonne: 'abandonné',
  brouillon: 'brouillon', en_qualification: 'en qualification', en_instruction: 'en instruction', en_arbitrage: 'en arbitrage', decidee: 'décidée', en_realisation: 'en réalisation', cloturee: 'clôturée', abandonnee: 'abandonnée',
  on_premise: 'sur site', cloud: 'cloud', saas: 'SaaS', hds: 'hébergeur de santé (HDS)', developpement: 'développement', progiciel: 'progiciel',
  comite_portefeuille: 'comité de portefeuille', comite_dsi: 'comité DSI', revue_architecture: "revue d'architecture", comite_mep: 'comité de mise en production', comite_investissement: "comité d'investissement",
  principe: 'principe', urbanisme: 'urbanisme', standard_technique: 'standard technique', obligatoire: 'obligatoire', recommandee: 'recommandée',
  design_authority: 'design authority', comite_architecture: "comité d'architecture", revue_technique: 'revue technique',
  capex: 'capex (investissement)', opex: 'opex (fonctionnement)', interne: 'interne (régie)', externe: 'externe (forfait, centre de services)',
  licences: 'licences', tma: 'TMA', hebergement: 'hébergement', autre: 'autre', livraison: 'à la livraison', demarrage: 'au démarrage',
}

export const libelleValeur = (code: string): string => VALEURS[code] ?? code.replaceAll('_', ' ')

/**
 * Synonymes admis (RG-MOD-04), par champ puis par code : ce que l'utilisateur dit pour un code. Une valeur qui n'est ni un code, ni un
 * libellé, ni un synonyme est refusée (`valeur_inconnue`) : le code ne devine jamais.
 */
const SYNONYMES: Readonly<Record<string, Readonly<Record<string, readonly string[]>>>> = {
  priorite: {
    p1: ['1', 'p1', 'priorite 1', 'haute', 'prioritaire', 'critique', 'urgente'],
    p2: ['2', 'p2', 'priorite 2', 'moyenne', 'normale'],
    p3: ['3', 'p3', 'priorite 3', 'basse', 'faible'],
  },
  statutBudget: {
    entrant_roadmap: ['entrant', 'entrante', 'entrant roadmap'],
    qualifiee: ['qualifie', 'qualifiee'],
    engagee: ['engage', 'engagee'],
    non_retenue: ['non retenu', 'non retenue', 'ecartee', 'ecarte'],
  },
  nature: { saas: ['saas', 'logiciel en ligne'], progiciel: ['progiciel', 'package'], developpement: ['developpement', 'specifique', 'sur mesure'] },
  hebergement: { on_premise: ['on premise', 'sur site', 'interne'], cloud: ['cloud'], saas: ['saas'], hds: ['hds', 'hébergeur de santé', 'hebergeur de sante'] },
  natureValeur: {
    gain_financier: ['gain', 'gain financier', 'financier'], cout_evite: ['cout evite', 'economie'], risque_reduit: ['risque', 'risque reduit'],
    reglementaire: ['reglementaire', 'conformite', 'obligation'], productivite: ['productivite'], croissance: ['croissance'], qualitatif: ['qualitatif'],
  },
  natureSousEnveloppe: { capex: ['capex', 'investissement'], opex: ['opex', 'fonctionnement', 'exploitation'] },
  sourceSousEnveloppe: { interne: ['interne', 'regie', 'regie interne', 'en regie'], externe: ['externe', 'forfait', 'centre de services', 'sous traitance', 'prestataire'] },
  fonctionTransverse: {
    architecture: ['architecture', 'archi', 'architectes'], securite: ['securite', 'secu', 'cybersecurite', 'ssi'], devops: ['devops', 'integration', 'ci cd'],
    production: ['production', 'prod', 'exploitation', 'run'], data: ['data', 'donnees', 'donnee'], pmo: ['pmo', 'pilotage', 'gestion de projet'],
  },
  natureRun: { licences: ['licences', 'licence'], tma: ['tma', 'maintenance'], hebergement: ['hebergement', 'hosting'], autre: ['autre'] },
  debutRun: { livraison: ['livraison', 'a la livraison', 'apres livraison'], demarrage: ['demarrage', 'au demarrage'] },
  statut: {
    en_qualification: ['qualification'], en_instruction: ['instruction'], en_arbitrage: ['arbitrage'], en_realisation: ['realisation', 'en cours de realisation'],
    cloturee: ['cloturee', 'cloturer', 'close'], abandonnee: ['abandonnee', 'abandonner', 'abandon'],
    planifie: ['planifie', 'planifiee'], en_cours: ['en cours', 'demarre'], livre: ['livre', 'livree', 'termine'], abandonne: ['abandonne', 'abandonnee'],
  },
}

export const synonymesDe = (champ: string, code: string): readonly string[] => SYNONYMES[champ]?.[code] ?? []

/** Unité d'un champ, pour que le modèle sache dire « 500 k€ » ou « T3 2027 ». */
export const UNITES: Readonly<Record<string, 'euros' | 'euros_par_an' | 'trimestre' | 'trimestres' | 'note_1_5' | 'note_fibonacci'>> = {
  sousEnveloppes: 'euros', run: 'euros_par_an', modulation: 'euros', demarrage: 'trimestre', dateSouhaitee: 'trimestre', dureeTrimestres: 'trimestres',
  valeurMetier: 'note_1_5', urgence: 'note_1_5', reductionRisque: 'note_1_5', effetLevier: 'note_1_5', taille: 'note_fibonacci',
}

/** Question et choix rendus pour lever chaque ambiguïté connue (RG-MOD-05) : le modèle pose la question, une à la fois. */
export const AMBIGUITES: Readonly<Record<AmbiguiteSaisie, { readonly question: string; readonly choix: readonly { readonly code: string; readonly libelle: string }[] }>> = {
  source_sous_enveloppe: {
    question: 'Ce montant est-il interne (régie) ou externe (forfait, centre de services) ?',
    choix: [{ code: 'interne', libelle: libelleValeur('interne') }, { code: 'externe', libelle: libelleValeur('externe') }],
  },
  nature_sous_enveloppe: {
    question: 'Ce montant est-il du capex (investissement) ou de l\'opex de projet ?',
    choix: [{ code: 'capex', libelle: libelleValeur('capex') }, { code: 'opex', libelle: libelleValeur('opex') }],
  },
  ajout_ou_remplacement: {
    question: 'L\'initiative a déjà un chiffrage : ajouter cette ligne ou remplacer le chiffrage ?',
    choix: [{ code: 'ajouter', libelle: 'ajouter cette ligne' }, { code: 'remplacer', libelle: 'remplacer le chiffrage' }],
  },
  opex_projet_ou_run: {
    question: 'Parle-t-on d\'une sous-enveloppe opex du projet (champ « sousEnveloppes ») ou du run annuel après livraison (champ « run ») ?',
    choix: [{ code: 'sousEnveloppes', libelle: 'opex du projet' }, { code: 'run', libelle: 'run annuel après livraison' }],
  },
  note_faible: {
    question: 'Une note faible : 1 ou 2 ?',
    choix: [{ code: '1', libelle: '1' }, { code: '2', libelle: '2' }],
  },
  note_forte: {
    question: 'Une note forte : 4 ou 5 ?',
    choix: [{ code: '4', libelle: '4' }, { code: '5', libelle: '5' }],
  },
  // Masse (UX-E13-L4, RG-SEG-09) : « les budgets ». Le choix `toutes` est celui de la maquette (scénario 19) ; le LLD n'en nomme que trois.
  perimetre_budget: {
    question: 'Quel budget : sous-enveloppes capex, sous-enveloppes opex, ou run annuel ?',
    choix: [{ code: 'capex', libelle: 'sous-enveloppes capex' }, { code: 'opex', libelle: 'sous-enveloppes opex' }, { code: 'run', libelle: 'run annuel' }, { code: 'toutes', libelle: 'tous les budgets' }],
  },
}
