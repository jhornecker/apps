import type { EvenementObservabilite, LotImport } from '@cadre/domaine'

/**
 * EXCEPTION MAQUETTE : données préparées à la main, jamais produites par le vrai serveur. Le navigateur n'a ni lecteur de classeur ni lecteur de documents ni
 * collecteur de mesures ; sans ces données, les écrans Import et Santé n'afficheraient que des états vides. Les lots ci-dessous sont déposés directement dans la zone
 * de préparation, les mesures directement dans l'observatoire. Tout est fictif.
 */

const objet = (o: Partial<LotImport['objets'][number]> & Pick<LotImport['objets'][number], 'cle' | 'type' | 'feuille' | 'ligne' | 'id' | 'statut' | 'brut'>): LotImport['objets'][number] => ({
  erreurs: [], doublons: [], avertissements: [], integreAvec: null, origine: 'gabarit', source: null, signaux: [], adr: null, ...o,
})

/** Un classeur de gabarit (plan projets) et un document analysé par l'assistant (compte rendu de comité). */
export const LOTS_IMPORT_MAQUETTE: readonly LotImport[] = [
  {
    id: 'IMP-2026-001' as LotImport['id'], fichier: 'plan-projets-2027.xlsx', auteur: 'a.durand', deposeLe: '2026-11-27',
    modele: null, versionPrompt: null, documents: [],
    objets: [
      objet({ cle: 'initiatives:2', type: 'initiative', feuille: 'initiatives', ligne: 2, id: 'INI-011', statut: 'valide', integreAvec: 'INI-011' as never, brut: { id: 'INI-011', titre: 'Plateforme de pilotage des données', portefeuille: 'data', priorite: 'p2' } }),
      objet({ cle: 'initiatives:3', type: 'initiative', feuille: 'initiatives', ligne: 3, id: 'INI-016', statut: 'a_revoir', brut: { id: 'INI-016', titre: 'Portail fournisseurs v2', portefeuille: 'digital', priorite: 'p5' }, erreurs: [{ colonne: 'priorite', code: 'code_inconnu' }] }),
      objet({ cle: 'initiatives:4', type: 'initiative', feuille: 'initiatives', ligne: 4, id: 'INI-017', statut: 'a_revoir', brut: { id: 'INI-017', titre: 'Portail fournisseurs', portefeuille: 'digital', priorite: 'p3' }, doublons: [{ nature: 'titre_proche', avec: 'INI-015' }] }),
      objet({ cle: 'initiatives:5', type: 'initiative', feuille: 'initiatives', ligne: 5, id: 'INI-018', statut: 'a_revoir', brut: { id: 'INI-018', titre: 'Archivage légal des factures', portefeuille: 'finance', priorite: 'p2', cout: '120000' }, avertissements: [{ colonne: 'cout', code: 'extension_inactive' }] }),
      objet({ cle: 'applications:2', type: 'application', feuille: 'applications', ligne: 2, id: 'APP-020', statut: 'rejete', brut: { id: 'APP-020', titre: 'Ancien extranet', statut: 'retire' } }),
    ],
  },
  {
    id: 'IMP-2026-002' as LotImport['id'], fichier: 'Compte-rendu-comite-DSI-novembre.pptx', auteur: 'c.bernard', deposeLe: '2026-11-28',
    modele: 'modèle de la maquette', versionPrompt: 'v3',
    documents: [{ nom: 'Compte-rendu-comite-DSI-novembre.pptx', format: 'pptx', caracteres: 8420 }, { nom: 'Note-trajectoire-2027.docx', format: 'docx', caracteres: 5130 }],
    objets: [
      objet({
        cle: 'gaps:1', type: 'gap', feuille: 'assistant', ligne: 1, id: '', statut: 'a_revoir', origine: 'assistant', brut: { titre: 'Pas de catalogue d\'événements partagé', capacite: 'Échanges inter-applications' },
        source: { document: 'Compte-rendu-comite-DSI-novembre.pptx', repere: 'diapositive 4', extrait: 'Chaque équipe publie ses événements sans catalogue commun.' },
      }),
      objet({
        cle: 'initiatives:2', type: 'initiative', feuille: 'assistant', ligne: 2, id: '', statut: 'a_revoir', origine: 'assistant', brut: { titre: 'Catalogue d\'événements d\'entreprise', portefeuille: 'socle' },
        source: { document: 'Note-trajectoire-2027.docx', repere: 'section 2', extrait: 'Un catalogue partagé est un préalable au remplacement de l\'ERP.' },
        signaux: [{ nature: 'doublon', avec: ['INI-003'], detail: 'Proche du bus d\'événements d\'entreprise.' }],
      }),
      objet({
        cle: 'regles:3', type: 'regle', feuille: 'assistant', ligne: 3, id: '', statut: 'a_revoir', origine: 'assistant', brut: { titre: 'Les API publiques sont versionnées' },
        source: { document: 'Compte-rendu-comite-DSI-novembre.pptx', repere: 'diapositive 7', extrait: 'Toute API exposée aux partenaires porte un numéro de version.' },
        signaux: [{ nature: 'lien_suppose', avec: ['REG-003'], detail: 'Complète la règle sur les contrats d\'API.' }],
      }),
    ],
  },
]

const t = (minutes: number): string => new Date(Date.parse('2026-11-29T10:00:00.000Z') - minutes * 60_000).toISOString().replace('.000Z', 'Z')
const requete = (min: number, methode: 'GET' | 'POST', route: string, statut: number, dureeMs: number): EvenementObservabilite => ({ type: 'requete', instant: t(min), methode, route, statut, dureeMs })

/** Mesures du processus fictives : trafic courant, quelques refus et une erreur serveur, des rendus dont un refus, la reconstruction de l'index. L'assistant reste inactif. */
export const MESURES_SANTE_MAQUETTE: readonly EvenementObservabilite[] = [
  ...Array.from({ length: 36 }, (_, i) => requete(2 + i, 'GET', '/roadmap/vues', 200, 140 + (i % 7) * 25)),
  ...Array.from({ length: 24 }, (_, i) => requete(3 + i * 2, 'GET', '/budget/campagnes/:id/grille', 200, 260 + (i % 5) * 60)),
  ...Array.from({ length: 18 }, (_, i) => requete(4 + i * 2, 'GET', '/objets/:id', 200, 35 + (i % 4) * 10)),
  ...Array.from({ length: 9 }, (_, i) => requete(6 + i * 5, 'POST', '/commandes/definirSousEnveloppes', 200, 90 + i * 8)),
  requete(12, 'POST', '/commandes/creerInitiative', 400, 22),
  requete(31, 'POST', '/commandes/retenirDansCampagne', 409, 41),
  requete(47, 'GET', '/budget/exercices/:id/historique', 500, 1850),
  { type: 'erreur', instant: t(47), source: 'requete', code: 'erreur_interne', route: '/budget/exercices/:id/historique' },
  { type: 'rendu', instant: t(20), document: 'roadmap', issue: 'ok', dureeMs: 2300 },
  { type: 'rendu', instant: t(33), document: 'dossier_pptx', issue: 'ok', dureeMs: 4100 },
  { type: 'rendu', instant: t(52), document: 'pack_revue', issue: 'refuse', dureeMs: 380 },
  { type: 'index', instant: '2026-11-29T08:00:12Z', objets: 187, dureeMs: 940, issue: 'ok' },
]
