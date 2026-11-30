import { Objet } from '@cadre/domaine'

const communs = { tags: [], creeLe: '2026-11-20', creePar: 'a.durand', modifieLe: '2026-11-28', modifiePar: 'a.durand' }

/** Objets fictifs valides pour les suites de contrat. */
export const enjeu = (titre = 'Distribution et partenaires') =>
  Objet.parse({
    ...communs, id: 'ENJ-02', type: 'enjeu', titre, statut: 'valide', origine: 'sdsi',
    porteur: 'Direction distribution', indicateur: '70 % en ligne', horizon: 2028,
  })

export const gap = (titre = 'Souscription distributeur manuelle', corps = 'Formulaires PDF ressaisis') =>
  Objet.parse({
    ...communs, id: 'G-03', type: 'gap', titre, statut: 'ouvert', priorite: 'haute',
    etatActuel: 'Formulaires PDF ressaisis en gestion', etatCible: 'Souscription en ligne', corps,
    liens: [{ type: 'sert', cible: 'ENJ-02', couverture: null }],
  })

/** Initiative riche : liens à attributs, commentaires, pièce jointe, corps multiligne (relecture fidèle par l'index). */
export const initiativeRiche = () =>
  Objet.parse({
    ...communs, id: 'INI-009', type: 'initiative', titre: 'Portail distributeur', statut: 'en_instruction', categorie: 'evolution',
    corps: '## Contexte\n\nPremière ligne\nSeconde ligne',
    liens: [{ type: 'vise', cible: 'G-03', niveau: 'reduit' }, { type: 'touche', cible: 'APP-001', nature: 'cree' }],
    commentaires: [{ auteur: 'a.durand', date: '2026-11-28', source: 'manuel', texte: 'À vérifier' }],
    piecesJointes: [{ nom: 'edb.pdf', chemin: 'documents/INI-009/edb.pdf', type: 'application/pdf', ajoutePar: 'a.durand', date: '2026-11-20' }],
    valeur: { cout: { build: 1000, runAnnuel: 100, devise: 'EUR' }, nature: ['gain_financier'], horizonMois: 12 },
  })

/** Initiative portefeuille/origine avec deux lots (un lien `touche`, une dépendance), pour le contrat des lots indexés. */
export const initiativeAvecLots = (surcharge: object = {}) =>
  Objet.parse({
    ...communs, id: 'INI-009', type: 'initiative', titre: 'Portail distributeur', statut: 'en_realisation', categorie: 'evolution',
    portefeuille: 'digital', origine: 'metier', dateSouhaitee: '2027-T3', compteurLots: 2,
    lots: [
      { id: 'INI-009-L1', titre: 'Souscription épargne', statut: 'en_cours', livrables: 'Parcours', liens: [{ type: 'touche', cible: 'APP-003', nature: 'modifie' }] },
      { id: 'INI-009-L2', titre: 'Souscription prévoyance', statut: 'a_planifier', liens: [{ type: 'depend_de', cible: 'INI-009-L1', nature: 'fin_debut', criticite: 'bloquante', justification: 'Socle commun' }] },
    ],
    ...surcharge,
  })
