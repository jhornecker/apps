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
    liens: [{ type: 'sert', cible: 'ENJ-02' }],
  })
