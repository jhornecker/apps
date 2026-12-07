import { JournalSynchronisation, type Objet } from '@cadre/domaine'
import { JournalSynchronisationMemoire, ParametrageNotationMemoire, SourceCycleDeVieMemoire } from '../src/index.ts'
import { mondeParc } from './parc-fictif.ts'
import { objets } from './outils.ts'

// Monde fictif des maquettes 03, 04, 07 et 08 (UX-E10-L5), posé sur le parc fictif de L4 : catalogue positionné, règles, deux évaluations
// d'APP-002 (graphe à trancher ; graphe validé avec verdicts), une séance planifiée, un passage de synchronisation, des seuils tracés.
// Aujourd'hui : 2026-12-06. Les sorties des requêtes sur ce monde alimentent les tests front (`l5-fixtures.test.ts`).

const v = (cycle: string, finSecurite: string | null, position: string | null, autre: object = {}) => ({ cycle, finSecurite, position, source: 'endoflife', ...autre })

/** Catalogue positionné : les technologies du parc (positions ajoutées, versions sans application) et quelques autres. */
export const catalogueFictif = (): Objet[] => [
  objets.technologie({ id: 'TEC-001', titre: 'Node.js', versions: [v('22', '2027-04-30', 'strategic', { sortie: '2024-04-24', lts: true, supportActifTermine: true }), v('24', '2028-04-30', 'invest'), v('20', '2026-04-30', 'decommission')] }),
  objets.technologie({ id: 'TEC-002', titre: 'PostgreSQL', produitEndoflife: 'postgresql', categorie: 'base_de_donnees', versions: [v('15', '2027-11-11', 'strategic'), v('17', '2029-11-08', 'invest')] }),
  objets.technologie({ id: 'TEC-003', titre: 'Progiciel ERP', produitEndoflife: null, categorie: 'progiciel', versions: [{ cycle: '6', finSecurite: '2028-06-30', source: 'manuelle', motif: 'Contrat éditeur', position: 'tolerate' }] }),
  objets.technologie({ id: 'TEC-004', titre: 'Oracle Database', produitEndoflife: 'oracle-database', categorie: 'base_de_donnees', versions: [v('23', '2030-12-31', 'tolerate')] }),
  objets.technologie({ id: 'TEC-005', titre: 'Vue', produitEndoflife: 'vue', categorie: 'framework', versions: [{ cycle: '3', sansCalendrier: true, source: 'endoflife' }] }),
  objets.technologie({ id: 'TEC-006', titre: 'GED documentaire', produitEndoflife: null, categorie: 'progiciel', versions: [{ cycle: '7', finSecurite: '2029-06-30', source: 'manuelle', motif: 'Calendrier de l\'éditeur', position: 'tolerate' }] }),
  objets.technologie({ id: 'TEC-007', titre: 'Ancien socle', statut: 'retiree', produitEndoflife: null, categorie: 'autre', versions: [{ cycle: '1', finSecurite: '2025-01-31', source: 'manuelle', motif: 'Fin annoncée' }] }),
  objets.technologie({
    id: 'TEC-008', titre: 'Java', produitEndoflife: 'java', categorie: 'socle_execution',
    versions: [v('8', '2026-11-30', 'decommission'), v('11', '2027-04-30', 'tolerate'), v('21', '2031-09-30', 'invest')],
  }),
  objets.technologie({ id: 'TEC-009', titre: 'Windows Server', produitEndoflife: 'windows-server', categorie: 'systeme', versions: [v('2016', '2027-01-12', 'decommission')] }),
  objets.technologie({ id: 'TEC-010', titre: 'Kafka', produitEndoflife: null, categorie: 'integration_plateforme', versions: [{ cycle: '3', sansCalendrier: true, source: 'manuelle', motif: 'Pas de calendrier publié', position: 'strategic' }] }),
  objets.technologie({ id: 'TEC-011', titre: 'Kubernetes managé', produitEndoflife: null, categorie: 'integration_plateforme', versions: [] }),
  objets.technologie({ id: 'TEC-012', titre: 'Redis', produitEndoflife: 'redis', categorie: 'integration_plateforme', versions: [v('7', null, null, { sansCalendrier: false })] }),
]

const R = (id: string, famille: string, titre: string, critere: string, verification: string, niveau = 'standard_technique') =>
  objets.regle({ id, famille, titre, critere, verification, niveau })

/** Règles actives (familles du référentiel : intégration, données, sécurité, code, build, SaaS). */
export const reglesFictives = (): Objet[] => [
  R('REG-INT-01', 'integration', 'Pas d\'intégration point à point', 'Tout échange passe par la plateforme d\'échanges.', 'flux', 'principe'),
  R('REG-INT-02', 'integration', 'Toute API est décrite en OpenAPI', 'Une spécification OpenAPI versionnée accompagne chaque API.', 'code'),
  R('REG-INT-03', 'integration', 'Pas de request / reply sur un bus d\'événements', 'Un échange qui attend une réponse passe par une API, pas par le bus.', 'flux'),
  R('REG-DON-01', 'donnees', 'Un référentiel maître par donnée', 'Chaque donnée a un seul système maître identifié.', 'entretien'),
  R('REG-DON-02', 'donnees', 'Données personnelles hébergées dans l\'UE', 'Hébergement et sous-traitants situés dans l\'Union européenne.', 'entretien'),
  R('REG-SEC-01', 'securite', 'Chiffrement des données en transit', 'TLS 1.2 minimum sur tous les flux.', 'flux'),
  R('REG-SEC-02', 'securite', 'Journalisation centralisée des accès', 'Les accès sont journalisés dans le collecteur central.', 'code'),
  R('REG-COD-01', 'code', 'Revue de code et tests automatisés', 'Aucune livraison sans revue de code ni tests automatisés.', 'code'),
  R('REG-BLD-01', 'build', 'Chaîne CI/CD standard', 'Les builds passent par la chaîne d\'intégration continue commune.', 'code'),
  R('REG-SAAS-01', 'saas', 'SSO obligatoire pour tout SaaS', 'Tout SaaS s\'authentifie par le SSO de l\'entreprise.', 'entretien'),
  R('REG-SAAS-02', 'saas', 'Clause de réversibilité', 'Tout contrat SaaS prévoit la réversibilité des données.', 'entretien'),
]

const preuve = (source: string, repere: string | null = null, extrait: string | null = null) => ({ source, repere, extrait })
const DIAPO = 'Portail-distributeurs-architecture.pptx'
const REVUE = 'Transcription · design authority du 03/12/2026'

/** Graphe de la maquette 03 (portail distributeurs), saisi à la main ou rechargé d'un `.md`. */
export const grapheFictif = (contradictionsTranchees: boolean) => ({
  elements: [
    { cle: 'distributeur', type: 'acteur', nom: 'Distributeur', preuve: preuve(DIAPO, 'diapositive 2', 'Forme « Distributeur (Internet) »'), confiance: 'haute' },
    { cle: 'adv', type: 'acteur', nom: 'Assistant ADV', preuve: preuve(REVUE, '00:12:10', 'L\'ADV valide les nouveaux comptes distributeurs dans le portail.'), confiance: 'moyenne' },
    { cle: 'web', type: 'conteneur', nom: 'Application web', description: 'SPA', preuve: preuve(DIAPO, 'diapositive 3', 'Forme « Front SPA »'), confiance: 'haute' },
    { cle: 'api', type: 'conteneur', nom: 'API commandes', description: 'API REST v2', preuve: preuve(DIAPO, 'diapositive 3', 'Forme « API Commandes v2 »'), confiance: 'haute' },
    { cle: 'base', type: 'conteneur', nom: 'Base commandes', description: 'PostgreSQL', preuve: preuve(DIAPO, 'diapositive 5'), confiance: 'moyenne' },
    { cle: 'erp', type: 'systeme_externe', nom: 'ERP gestion commerciale', application: 'APP-001', preuve: preuve(DIAPO, 'diapositive 2', 'Forme « ERP »'), confiance: 'haute' },
    { cle: 'bus', type: 'systeme_externe', nom: 'Plateforme d\'échanges', application: 'APP-004', preuve: preuve(DIAPO, 'diapositive 2', 'Forme « Bus »'), confiance: 'haute' },
    { cle: 'factu', type: 'systeme_externe', nom: 'Facturation clients', application: 'APP-006', preuve: preuve(REVUE, '00:15:02', 'La facturation s\'abonne à CommandeValidée.'), confiance: 'moyenne' },
    { cle: 'crm', type: 'systeme_externe', nom: 'CRM ventes', application: 'APP-003', preuve: preuve(DIAPO, 'diapositive 2', 'Forme « CRM »'), confiance: 'haute' },
    { cle: 'sso', type: 'systeme_externe', nom: 'Annuaire et SSO', application: 'APP-008', preuve: preuve(DIAPO, 'diapositive 3', 'Forme « SSO entreprise »'), confiance: 'haute' },
  ],
  echanges: [
    { cle: 'e1', de: 'distributeur', vers: 'web', mode: 'utilisation', libelle: 'Passe et suit ses commandes', preuve: preuve(DIAPO, 'diapositive 2'), confiance: 'haute' },
    { cle: 'e2', de: 'adv', vers: 'web', mode: 'utilisation', libelle: 'Valide les comptes', confiance: 'moyenne' },
    { cle: 'e3', de: 'web', vers: 'api', mode: 'api_synchrone', libelle: 'REST /v2/commandes', preuve: preuve(DIAPO, 'diapositive 3', 'Connecteur « REST v2 »'), confiance: 'haute' },
    { cle: 'e4', de: 'web', vers: 'sso', mode: 'api_synchrone', libelle: 'Authentification OIDC', preuve: preuve(DIAPO, 'diapositive 3'), confiance: 'haute' },
    { cle: 'e5', de: 'api', vers: 'erp', mode: 'api_synchrone', libelle: 'Créer la commande', preuve: preuve(DIAPO, 'diapositive 3'), confiance: 'basse' },
    { cle: 'e6', de: 'api', vers: 'erp', mode: 'api_synchrone', libelle: 'Lire les tarifs du distributeur', preuve: preuve(REVUE, '00:16:20', 'Les prix, on les lit encore en direct dans l\'ERP.'), confiance: 'haute' },
    { cle: 'e7', de: 'api', vers: 'bus', mode: 'evenement', libelle: 'CommandeValidée', preuve: preuve(DIAPO, 'diapositive 4'), confiance: 'haute' },
    { cle: 'e8', de: 'api', vers: 'bus', mode: 'commande', libelle: 'DemandeStock, attend StockRéservé', preuve: preuve(REVUE, '00:26:50', 'On publie DemandeStock sur le bus et on attend la réponse StockRéservé.'), confiance: 'moyenne' },
    { cle: 'e9', de: 'bus', vers: 'factu', mode: 'evenement', libelle: 'Abonnement à CommandeValidée', confiance: 'moyenne' },
    { cle: 'e10', de: 'api', vers: 'crm', mode: 'batch', libelle: 'Export nocturne des contacts', preuve: preuve(DIAPO, 'diapositive 4'), confiance: 'haute' },
    { cle: 'e11', de: 'api', vers: 'base', mode: 'api_synchrone', libelle: 'SQL', confiance: 'moyenne' },
  ],
  contradictions: [
    {
      cle: 'k1', sujet: 'Échange API commandes → ERP gestion commerciale (« Créer la commande »)', porteSur: 'e5',
      versions: [preuve(DIAPO, 'diapositive 3', 'Appel direct de l\'API de l\'ERP, synchrone.'), preuve(REVUE, '00:14:32', 'Depuis octobre, la commande part sur le bus et l\'ERP la consomme.')],
      ...(contradictionsTranchees ? { issue: 'question', question: 'La création de commande passe-t-elle encore en direct par l\'ERP ?' } : {}),
    },
    {
      cle: 'k2', sujet: 'Application mobile terrain (APP-009) : absente du diagramme',
      versions: [preuve(DIAPO, null, 'Aucune forme ni connecteur ne la mentionne.'), preuve(REVUE, '00:40:12', 'L\'appli des commerciaux lit aussi l\'API commandes.')],
      ...(contradictionsTranchees ? { issue: 'ignoree' } : {}),
    },
  ],
})

const verdict = (regle: string, statut: string, autre: object = {}) => ({ regle, statut, par: 'a.durand', le: '2026-12-05', ...autre })

/** EVA-001 : graphe à trancher (maquette 03). EVA-002 : graphe validé, verdicts saisis (maquette 04). */
export const evaluationsFictives = (): Objet[] => [
  objets.evaluation({ id: 'EVA-001', titre: 'Évaluation d\'architecture du 06/12/2026', creeLe: '2026-12-06', liens: [{ type: 'porte_sur', cible: 'APP-002' }], graphe: grapheFictif(false) }),
  objets.evaluation({
    id: 'EVA-002', titre: 'Évaluation d\'architecture du 04/12/2026', creeLe: '2026-12-04', liens: [{ type: 'porte_sur', cible: 'APP-002' }], graphe: grapheFictif(true),
    grapheValideLe: '2026-12-05', grapheValidePar: 'a.durand',
    verdicts: [
      verdict('REG-INT-01', 'ecart', { gravite: 'moyenne', explication: 'L\'API commandes lit les tarifs directement dans l\'ERP (APP-001), sans passer par la plateforme.', appui: 'e6', preuve: preuve(REVUE, '00:16:20', 'Les prix, on les lit encore en direct dans l\'ERP.') }),
      verdict('REG-INT-02', 'conforme', { preuve: preuve(DIAPO, 'diapositive 4', 'Contrat : openapi-commandes-v2.yaml') }),
      verdict('REG-INT-03', 'ecart', { gravite: 'moyenne', explication: 'L\'API commandes publie DemandeStock et attend StockRéservé sur la plateforme d\'échanges.', appui: 'e8' }),
      verdict('REG-DON-01', 'ecart', { gravite: 'mineure', explication: 'Les contacts sont créés dans le portail et dans le CRM (APP-003).', nc: 'NC-001' }),
      verdict('REG-DON-02', 'conforme'),
      verdict('REG-SEC-01', 'conforme', { appui: 'e5' }),
      verdict('REG-SEC-02', 'conforme'),
      verdict('REG-COD-01', 'a_confirmer', { question: 'Le module de tarification a-t-il des tests automatisés aujourd\'hui ?' }),
      verdict('REG-BLD-01', 'a_confirmer', { question: 'Le portail est-il construit et déployé par la chaîne commune ?' }),
      verdict('REG-SAAS-01', 'non_applicable', { raison: 'APP-002 est un développement, pas un SaaS.' }),
      verdict('REG-SAAS-02', 'non_applicable', { raison: 'APP-002 est un développement, pas un SaaS.' }),
    ],
  }),
  objets.nc({ id: 'NC-001', titre: 'REG-DON-01 · Un référentiel maître par donnée', gravite: 'mineure', source: 'evaluation', liens: [{ type: 'viole', cible: 'REG-DON-01' }, { type: 'concerne', cible: 'APP-002' }] }),
  objets.revue({ id: 'REV-2026-12', titre: 'Design authority du 17/12/2026', date: '2026-12-17' }),
]

const SEUILS_18 = { prioriteRefonte: { adequationMax: 3, utilisateursHaute: 1000, utilisateursMoyenne: 300 }, delaiRevueMois: 18, horizonFinSupportMois: 6, synchronisationAuto: true }

/** Monde des écrans L5 : parc fictif, catalogue, règles, évaluations, journal de synchronisation, seuils tracés. */
export const mondeL5 = async (roles: Parameters<typeof mondeParc>[0] = ['architecte']) => {
  const m = await mondeParc(roles)
  await m.poser(...catalogueFictif(), ...reglesFictives(), ...evaluationsFictives())
  const seuilsNotation = new ParametrageNotationMemoire()
  seuilsNotation.definir({
    ...SEUILS_18, delaiRevueMois: 12,
    modifications: [
      { le: '2026-12-06T09:12:00.000Z', par: 'a.dupont', motif: 'Revue annuelle, comme le comité l\'a décidé', seuils: { ...SEUILS_18, delaiRevueMois: 12 } },
      { le: '2026-09-02T14:30:00.000Z', par: 'a.dupont', motif: null, seuils: SEUILS_18 },
    ],
  })
  const journalSynchronisation = new JournalSynchronisationMemoire()
  await journalSynchronisation.ajouter(JournalSynchronisation.parse({
    le: '2026-12-06T06:00:00.000Z', par: 'cadre',
    produits: [{ produit: 'nodejs', statut: 'lu', code: null }, { produit: 'windows-server', statut: 'lu', code: null }, { produit: 'postgresql', statut: 'lu', code: null }],
    changements: [
      { technologie: 'TEC-001', cycle: '22', champ: 'supportActifTermine', avant: false, apres: true, surValeurSource: false, signal: true, applications: ['APP-002'] },
      { technologie: 'TEC-009', cycle: '2016', champ: 'finSecurite', avant: '2027-01-31', apres: '2027-01-12', surValeurSource: false, signal: true, applications: [] },
      { technologie: 'TEC-002', cycle: '17', champ: 'derniereVersion', avant: '17.1', apres: '17.2', surValeurSource: false, signal: false, applications: [] },
    ],
    nouvellesVersions: [{ technologie: 'TEC-002', produit: 'postgresql', cycle: '18' }],
  }))
  const deps = { ...m.deps, seuilsNotation, journalSynchronisation, sourceCycleDeVie: new SourceCycleDeVieMemoire({}, true), extensions: ['architecture' as const] }
  return { ...m, deps, seuilsNotation, journalSynchronisation }
}
