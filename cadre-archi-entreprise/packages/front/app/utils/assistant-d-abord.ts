/** Proposition d'un critère telle que l'écran la montre : valeur, source citée et extrait vérifié par le serveur. */
export type CritereProposeSimule = { valeur: string; source: string; extrait: string }

/** Le bouton est le premier geste tant que l'onglet n'a ni critère ni avis (le serveur le dira : `premierGeste`). */
export const estPremierGeste = (criteres: Readonly<Record<string, unknown>>, avis: string | null | undefined): boolean =>
  Object.values(criteres).every((c) => c === null || c === undefined) && (avis ?? '').trim() === ''

/** Compte rendu proposé depuis la transcription (simulé) : le code composerait le markdown, le modèle n'écrit que les phrases. */
export type CompteRenduSimule = {
  markdown: string
  issues: readonly { sujet: string; issue: string; segment: number }[]
  actions: readonly { libelle: string; responsable: string; segment: number }[]
}
export const compteRenduSimule = (titre: string, sujets: readonly { id: string; titre: string }[]): CompteRenduSimule => {
  /** Sans sujet inscrit (séances de démonstration), deux sujets d'exemple. */
  const points = (sujets.length > 0 ? sujets : [{ id: 'DEC-014', titre: 'Cadrage du portail distributeurs' }, { id: 'INI-003', titre: 'Plateforme d\'intégration' }]).slice(0, 3)
  const corps = points.map((s, i) => `### ${s.id} · ${s.titre}\n\nLe point est présenté, discuté (passage ${3 + i * 4}) puis rapproché de l'avis de l'architecture.`).join('\n\n')
  return {
    markdown: `## Synthèse\n\nLa séance « ${titre} » a passé en revue ${points.length === 0 ? 'l\'ordre du jour' : `${points.length} sujet${points.length > 1 ? 's' : ''}`}. Les échanges ont permis de fixer la suite pour chacun.\n\n${corps}`.trim(),
    issues: points.map((s, i) => ({ sujet: `${s.id} · ${s.titre}`, issue: i === 0 ? 'Accordée' : 'Accordée en partie', segment: 5 + i * 4 })),
    actions: [
      { libelle: 'Envoyer le compte rendu aux participants', responsable: 'a.durand', segment: 22 },
      { libelle: 'Préciser le périmètre du premier lot', responsable: 'c.bernard', segment: 14 },
    ],
  }
}
