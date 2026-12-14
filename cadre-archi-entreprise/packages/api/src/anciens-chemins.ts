/**
* Anciens chemins français des lectures et des routes écrites à la main → chemins anglais (UX-E18-F11, 14 décembre 2026).
* Les routes n'existent plus qu'au nouveau chemin ; cette table ne sert qu'à traduire un appel écrit avec l'ancien nom (clients du front, scénarios de la maquette, tests)
* et à documenter la migration (`docs/api/chemins.md`).
*/
export const ANCIENS_CHEMINS: Readonly<Record<string, string>> = {
  '/adherences/matrice': '/adherences/matrix',
  '/adherences/ordre': '/adherences/order',
  '/adherences/parametrage': '/adherences/settings',
  '/agenda/echeances': '/agenda/deadlines',
  '/applications/:id/adequation/fonctionnelle': '/applications/:id/adequacy/functional',
  '/applications/:id/adequation/synthese': '/applications/:id/adequacy/summary',
  '/applications/:id/adequation/technique': '/applications/:id/adequacy/technical',
  '/applications/:id/correspondances-stack': '/applications/:id/stack-matches',
  '/applications/:id/notation': '/applications/:id/rating',
  '/applications/:id/notation/apercu': '/applications/:id/rating/preview',
  '/applications/:id/notation/onglet': '/applications/:id/rating/tab',
  '/applications/:id/notation/synthese': '/applications/:id/rating/summary',
  '/budget/campagnes/:id/cloture': '/budget/campaigns/:id/closure',
  '/budget/campagnes/:id/cout-valeur': '/budget/campaigns/:id/cost-value',
  '/budget/campagnes/:id/grille': '/budget/campaigns/:id/grid',
  '/budget/campagnes/:id/synthese': '/budget/campaigns/:id/summary',
  '/budget/exercices': '/budget/fiscal-years',
  '/budget/exercices/:id': '/budget/fiscal-years/:id',
  '/budget/exercices/:id/apercu-ouverture': '/budget/fiscal-years/:id/opening-preview',
  '/budget/exercices/:id/arbitrages': '/budget/fiscal-years/:id/arbitrations',
  '/budget/exercices/:id/campagnes': '/budget/fiscal-years/:id/campaigns',
  '/budget/exercices/:id/historique': '/budget/fiscal-years/:id/history',
  '/budget/exercices/:id/montants': '/budget/fiscal-years/:id/amounts',
  '/budget/exercices/:id/passage': '/budget/fiscal-years/:id/rollover',
  '/budget/exercices/:id/reprise-engagees': '/budget/fiscal-years/:id/committed-carryover',
  '/budget/exercices/:id/roadmap': '/budget/fiscal-years/:id/roadmap',
  '/budget/exercices/:id/roadmap-budget': '/budget/fiscal-years/:id/budget-roadmap',
  '/budget/exercices/:id/roadmap-capacitaire': '/budget/fiscal-years/:id/capacity-roadmap',
  '/budget/exercices/:id/snapshots': '/budget/fiscal-years/:id/snapshots',
  '/budget/exercices/:id/syntheses-campagnes': '/budget/fiscal-years/:id/campaign-summaries',
  '/budget/initiatives/:id/apercu-arbitrage': '/budget/initiatives/:id/arbitration-preview',
  '/budget/initiatives/:id/fiche-arbitrage': '/budget/initiatives/:id/arbitration-sheet',
  '/budget/initiatives/:id/montants': '/budget/initiatives/:id/amounts',
  '/budget/initiatives/:id/reste-a-faire': '/budget/initiatives/:id/remaining-work',
  '/budget/snapshots/:id/acte': '/budget/snapshots/:id/record',
  '/budget/snapshots/:id/comparaison': '/budget/snapshots/:id/comparison',
  '/carte-capacites': '/capability-map',
  '/chat/conversations/:id/propositions/:proposition/arbitrage.xlsx': '/chat/conversations/:id/proposals/:proposition/arbitrage.xlsx',
  '/chat/conversations/:id/propositions/:proposition/lignes': '/chat/conversations/:id/proposals/:proposition/lines',
  '/chat/etat': '/chat/state',
  '/decisions-en-attente': '/pending-decisions',
  '/decisions/:id/alertes': '/decisions/:id/alerts',
  '/dependances/non-tenues': '/dependencies/unmet',
  '/enjeux-servis': '/served-stakes',
  '/enjeux/arbre': '/stakes/tree',
  '/equipes': '/teams',
  '/equipes/apercu-cout': '/teams/cost-preview',
  '/equipes/ecart': '/teams/gap',
  '/equipes/ecart/apercu': '/teams/gap/preview',
  '/exports/liste': '/exports/list',
  '/flash-profil': '/flash-profile',
  '/flash-profil/visite': '/flash-profile/visit',
  '/gabarits/:gabarit': '/templates/:gabarit',
  '/idees': '/ideas',
  '/idees/:id': '/ideas/:id',
  '/idees/:id/documents': '/ideas/:id/documents',
  '/idees/enjeux': '/ideas/stakes',
  '/idees/matcher': '/ideas/matcher',
  '/idees/mes-matchs': '/ideas/my-matches',
  '/import/lots': '/import/work-packages',
  '/import/lots/:lot': '/import/work-packages/:lot',
  '/initiatives/:id/calendrier/apercu': '/initiatives/:id/calendar/preview',
  '/instances/:revue/propositions': '/instances/:revue/proposals',
  '/instances/:seance/mises-en-production': '/instances/:seance/production-releases',
  '/jurisprudence/:id': '/case-law/:id',
  '/licence': '/license',
  '/lots': '/work-packages',
  '/lots-ecriture': '/write-batches',
  '/lots-ecriture/:id': '/write-batches/:id',
  '/matrice-gaps': '/gaps-matrix',
  '/matrice-time': '/time-matrix',
  '/moi': '/me',
  '/notation/carte-time': '/rating/time-map',
  '/notation/parc': '/rating/estate',
  '/notifications/reglages': '/notifications/settings',
  '/objets': '/objects',
  '/objets/:id': '/objects/:id',
  '/objets/:id/alertes': '/objects/:id/alerts',
  '/objets/:id/decision/gestes': '/objects/:id/decision/actions',
  '/objets/:id/dependances': '/objects/:id/dependencies',
  '/objets/:id/documents': '/objects/:id/documents',
  '/objets/:id/historique': '/objects/:id/history',
  '/objets/:id/lots': '/objects/:id/work-packages',
  '/objets/:id/valeur/apercu': '/objects/:id/value/preview',
  '/objets/:id/validation': '/objects/:id/validation',
  '/objets/:id/versions': '/objects/:id/versions',
  '/objets/:initiative/mises-en-production': '/objects/:initiative/production-releases',
  '/observabilite/sante': '/observability/health',
  '/parametrage/idees': '/settings/ideas',
  '/parametrage/notation': '/settings/rating',
  '/parametrage/notation/apercu': '/settings/rating/preview',
  '/parametrage/notation/ecran': '/settings/rating/screen',
  '/parametrage/perimetres': '/settings/scopes',
  '/parametrage/perimetres/:utilisateur': '/settings/scopes/:utilisateur',
  '/parametrage/personnes': '/settings/people',
  '/parametrage/personnes/:id': '/settings/people/:id',
  '/parametrage/personnes/acces': '/settings/people/access',
  '/personnes/recherche': '/people/search',
  '/portefeuilles': '/portfolios',
  '/recherche': '/search',
  '/roadmap/vues': '/roadmap/views',
  '/tags/parc': '/tags/estate',
  '/technologies/ecran': '/technologies/screen',
  '/technologies/produits': '/technologies/products',
  '/technologies/synchronisation': '/technologies/synchronization',
  '/transcriptions/fournisseurs': '/transcriptions/providers',
}

const motif = (gabarit: string): RegExp => new RegExp(`^${gabarit.split('/').map((s) => (s.startsWith(':') ? '([^/]+)' : s.replaceAll(/[.*+?^${}()|[\]\\]/g, '\\$&'))).join('/')}$`)
const COMPILES = Object.entries(ANCIENS_CHEMINS)
  .map(([ancien, nouveau]) => ({ ancien, nouveau, motif: motif(ancien), parametres: ancien.split('/').filter((s) => s.startsWith(':')).length }))
  // Une route statique l'emporte sur une route paramétrée (`/idees/enjeux` avant `/idees/:id`).
  .sort((a, b) => a.parametres - b.parametres || b.ancien.length - a.ancien.length)

/** Traduit un chemin concret (avec ou sans requête) écrit à l'ancien nom ; un chemin déjà nouveau ou inconnu est rendu tel quel. */
export const traduireAncienChemin = (url: string): string => {
  const [chemin = '', ...reste] = url.split('?')
  const requete = reste.length === 0 ? '' : `?${reste.join('?')}`
  for (const c of COMPILES) {
    const m = c.motif.exec(chemin)
    if (m === null) continue
    let i = 0
    return c.nouveau.split('/').map((s) => (s.startsWith(':') ? (m[++i] ?? s) : s)).join('/') + requete
  }
  return url
}
