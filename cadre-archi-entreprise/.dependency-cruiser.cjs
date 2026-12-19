/**
 * Règles de dépendances hexagonales (docs/conventions/architecture.md).
 * Les chemins sont relatifs à la racine du projet (ou au `baseDir` des tests d'outillage).
 */
/** @type {import('dependency-cruiser').IConfiguration} */
module.exports = {
  forbidden: [
    {
      name: 'domaine-pur',
      comment: 'Le domaine ne dépend que de lui-même (et de zod).',
      severity: 'error',
      from: { path: '^packages/domaine/', pathNot: '^packages/domaine/tests/' },
      to: { pathNot: ['^packages/domaine/', 'node_modules/zod/'] },
    },
    {
      name: 'application-sans-infra',
      comment: 'L’application ne dépend que du domaine : ni adaptateurs, ni api, ni front, ni Node.',
      severity: 'error',
      from: { path: '^packages/application/' },
      to: { path: ['^packages/adaptateurs/', '^packages/api/', '^packages/mcp/', '^packages/front/'] },
    },
    {
      name: 'application-sans-node',
      severity: 'error',
      from: { path: '^packages/application/', pathNot: '^packages/application/tests/' },
      to: { dependencyTypes: ['core'] },
    },
    {
      name: 'adaptateurs-isoles',
      comment: 'Un adaptateur ne dépend ni d’un autre adaptateur, ni de l’api, ni du serveur MCP, ni du front.',
      severity: 'error',
      from: { path: '^packages/adaptateurs/([^/]+)/' },
      to: { path: '^packages/(adaptateurs|api|mcp|front)/', pathNot: '^packages/adaptateurs/$1/' },
    },
    {
      name: 'archives-sans-node',
      comment: 'Le lecteur de zip tourne aussi dans le navigateur (maquette) : aucun module `node:` (LLD chargement-jeu-donnees § 7.1).',
      severity: 'error',
      from: { path: '^packages/adaptateurs/archives/src/' },
      to: { dependencyTypes: ['core'] },
    },
    {
      name: 'e2e-boite-noire',
      comment: 'Le filet Playwright (TECH-E03-P01a) joue l’application de l’extérieur, par HTTP et le navigateur : il n’importe aucun paquet de Cadre.',
      severity: 'error',
      from: { path: '^packages/e2e/' },
      to: { path: '^packages/', pathNot: '^packages/e2e/' },
    },
    {
      name: 'api-sans-front',
      severity: 'error',
      from: { path: '^packages/api/' },
      to: { path: '^packages/front/' },
    },
    {
      name: 'mcp-sans-front',
      comment: 'Le serveur MCP est un adaptateur entrant, comme l’api : il ne connaît ni le front ni l’api.',
      severity: 'error',
      from: { path: '^packages/mcp/' },
      to: { path: ['^packages/front/', '^packages/api/'] },
    },
    {
      name: 'api-sans-mcp',
      comment: 'Deux adaptateurs entrants ne se connaissent pas : ils partagent l’application. Seule exception : la composition qui monte le MCP dans le processus de l’API (écriture par lots, UX-E14-F04).',
      severity: 'error',
      from: { path: '^packages/api/', pathNot: '^packages/api/src/mcp-ecriture\\.ts$' },
      to: { path: '^packages/mcp/' },
    },
    {
      name: 'front-sans-domaine',
      comment: 'Le front ne connaît que les contrats d’API, jamais le domaine ni les adaptateurs.',
      severity: 'error',
      from: { path: '^packages/front/' },
      to: { path: ['^packages/(domaine|application|adaptateurs|api|mcp)/', '^@cadre/(domaine|application|adaptateur-|api|mcp)'] },
    },
    {
      name: 'front-api-feuille',
      comment: 'Les clients d’API du front (`app/api/`) sont des feuilles : ils ne dépendent ni des composants, ni des pages, ni des composables (sauf `useApi`).',
      severity: 'error',
      from: { path: '^packages/front/app/api/' },
      to: { path: ['^packages/front/app/(components|pages)/', '^packages/front/app/composables/(?!useApi\\.ts$)'] },
    },
    {
      name: 'maquette-isolee',
      comment: 'Le faux serveur du mode maquette n’est importé par aucun paquet de production : seule la construction maquette du front le référence, par l’alias `#porte` de nuxt.config.ts (une chaîne, jamais un import).',
      severity: 'error',
      from: { path: '^packages/', pathNot: '^packages/maquette/' },
      to: { path: '^packages/maquette/' },
    },
    {
      name: 'module-introuvable',
      comment: 'Un import non résolu échappe aux règles : on le refuse (hors alias Nuxt ~/ et #). Les scripts de contrôle du front (Playwright installé à part) sont exclus.',
      severity: 'error',
      from: { pathNot: '^packages/front/scripts/' },
      to: { couldNotResolve: true, pathNot: ['^~/', '^#'] },
    },
    {
      name: 'pas-de-cycle',
      severity: 'error',
      from: {},
      to: { circular: true },
    },
  ],
  options: {
    doNotFollow: { path: 'node_modules' },
    exclude: { path: ['(^|/)\\.nuxt(-maquette)?/', '(^|/)\\.output(-maquette)?/', '(^|/)dist/', '^outillage/tests/fixtures/'] },
    tsPreCompilationDeps: true,
    enhancedResolveOptions: {
      exportsFields: ['exports'],
      conditionNames: ['import', 'types', 'default'],
      extensions: ['.ts', '.js', '.vue', '.json'],
    },
  },
}
