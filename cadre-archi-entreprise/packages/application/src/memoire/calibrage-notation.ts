// Jeu de calibrage de l'usage `noter_application` (UX-E10-F12, LLD N12-14 ; conventions/ia.md « Prompts ») : trois applications
// fictives, l'initiative inventée qui décrit chacune, et les propositions attendues. `AssistantFactice.calibrage()` rejoue ces sorties
// (test en CI) ; `packages/api/scripts/calibrer-notation.ts` les confronte au modèle configuré, hors CI. Aucune donnée client.

export type CasCalibrageNotation = {
  readonly application: { readonly id: string; readonly titre: string; readonly nature: 'developpement' | 'progiciel' | 'saas'; readonly hebergement: 'on_premise' | 'cloud' | 'saas' }
  readonly initiative: { readonly id: string; readonly titre: string; readonly corps: string }
  /** Critères attendus et leur valeur : un modèle calibré propose au moins ceux-ci, avec ces valeurs. */
  readonly attendus: Readonly<Record<string, string | number>>
  /** Sortie de référence (rejouée par `AssistantFactice.calibrage()`). */
  readonly sortie: { readonly propositions: readonly { critere: string; valeur: string | number; motif: string; citations: { source: string; repere: string | null; extrait: string }[] }[] }
}

const cas = (
  application: CasCalibrageNotation['application'], initiative: CasCalibrageNotation['initiative'], propositions: readonly [string, string | number, string, string][],
): CasCalibrageNotation => ({
  application,
  initiative,
  attendus: Object.fromEntries(propositions.map(([c, v]) => [c, v])),
  sortie: {
    propositions: propositions.map(([critere, valeur, motif, extrait]) => ({
      critere, valeur, motif, citations: [{ source: `initiative_${initiative.id.replaceAll('-', '_')}`, repere: null, extrait }],
    })),
  },
})

export const CALIBRAGE_NOTATION: readonly CasCalibrageNotation[] = [
  cas(
    { id: 'APP-901', titre: 'Portail des agences fictives', nature: 'developpement', hebergement: 'cloud' },
    { id: 'INI-901', titre: 'Fiabiliser le portail des agences', corps: 'Le portail n’a aucun test automatisé. Trois incidents bloquants ont été relevés ce semestre. Les agences tiennent un tableur à part pour suivre les dossiers.' },
    [
      ['dette', 'forte', 'Aucun test automatisé.', 'aucun test automatisé'],
      ['stabilite', 'mauvaise', 'Trois incidents bloquants ce semestre.', 'Trois incidents bloquants'],
      ['contournements', 'quelques_uns', 'Un tableur tenu à part.', 'tableur à part'],
    ],
  ),
  cas(
    { id: 'APP-902', titre: 'Paie fictive', nature: 'progiciel', hebergement: 'on_premise' },
    { id: 'INI-902', titre: 'Montée de version de la paie', corps: 'Les gestionnaires se disent satisfaits de l’outil. Il couvre tous les besoins de la paie, sans incident depuis deux ans.' },
    [
      ['satisfaction', 'bonne', 'Gestionnaires satisfaits.', 'se disent satisfaits'],
      ['completude', 'complete', 'Couvre tous les besoins.', 'couvre tous les besoins'],
      ['stabilite', 'bonne', 'Aucun incident depuis deux ans.', 'sans incident depuis deux ans'],
    ],
  ),
  cas(
    { id: 'APP-903', titre: 'Extranet des partenaires fictifs', nature: 'saas', hebergement: 'saas' },
    { id: 'INI-903', titre: 'Remplacer l’extranet', corps: 'L’extranet échange avec le CRM par fichiers plats déposés la nuit, sans API. La moitié des besoins des partenaires ne sont pas couverts.' },
    [
      ['contournements', 'nombreux', 'Échanges par fichiers plats, sans API.', 'fichiers plats déposés la nuit, sans API'],
      ['completude', 'insuffisante', 'La moitié des besoins non couverts.', 'La moitié des besoins des partenaires ne sont pas couverts'],
    ],
  ),
]
