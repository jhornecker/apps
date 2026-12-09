import { OrdreConstruction } from '@cadre/application'

/**
 * STATIQUE, À REMPLACER PAR LE CALCUL SERVEUR. Exemple de `GET /adherences/ordre` pour valider le visuel de la vue « ordre de construction » ; rien n'est
 * calculé : le serveur ne porte pas encore cette route (le schéma `OrdreConstruction` de `@cadre/application` en est le futur contrat, vérifié ici).
 * Initiatives, priorités, démarrages, dépendances (INI-001 et INI-007 attendent INI-006 ; INI-002 attend INI-003) et adhérences (INI-003 / INI-004,
 * INI-001 / INI-007) sont celles du jeu fictif. Seul le cycle du groupe bloqué est fictif : INI-006 dépendrait de INI-002 (aucun cycle dans le jeu), pour
 * montrer ce cas ; INI-001 et INI-007, qui attendent INI-006, passent donc après ce groupe.
 */
const i = (id: string, titre: string, priorite: 'p1' | 'p2' | 'p3', demarrage: string | null, attend: string[] = []) => ({ id, titre, priorite, demarrage, attend })

export const ORDRE_CONSTRUCTION_STATIQUE = OrdreConstruction.parse({
  niveaux: [
    {
      rang: 1,
      elements: [
        { type: 'ensemble', motif: 'adherence', initiatives: [i('INI-004', 'Facturation électronique', 'p1', '2026-T3'), i('INI-003', 'Bus d\'événements d\'entreprise', 'p1', '2026-T4')] },
      ],
    },
    {
      rang: 2,
      elements: [
        { type: 'ensemble', motif: 'adherence', initiatives: [i('INI-001', 'Portail self-service distributeurs', 'p1', '2027-T2', ['INI-006']), i('INI-007', 'Entrepôt de données cloud', 'p2', '2027-T3', ['INI-006'])] },
      ],
    },
  ],
  bloques: [
    { motif: 'cycle_dependances', initiatives: [i('INI-002', 'Remplacement de l\'ERP commercial', 'p1', '2028-T1', ['INI-003', 'INI-006']), i('INI-006', 'Référentiel client unique', 'p2', '2028-T1', ['INI-002'])] },
  ],
})
