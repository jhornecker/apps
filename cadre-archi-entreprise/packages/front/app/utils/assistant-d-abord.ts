import type { Volet } from '~/composables/useAdequationBrouillon'

/**
 * SIMULÉ (UX-E32, maquette A1) : ce que l'assistant et le chiffrage proposeraient. Le serveur n'écrit encore aucune de ces propositions
 * (LLD `docs/lld/assistant-d-abord.md` : A2 à A5). Aucune règle métier ici : seulement des valeurs d'exemple, fictives, et leur forme.
 * Tout ce que la personne enregistre ensuite passe, lui, par les vraies commandes.
 */
export type CritereProposeSimule = { valeur: string; source: string; extrait: string }
export type PropositionAdequationSimulee = {
  criteres: Readonly<Record<string, CritereProposeSimule>>
  avis: { texte: string; source: string; extrait: string }
}

const SOURCES = { guide: 'Guide utilisateur v3, page 4', tickets: 'Export des tickets du support, T3', exploitation: 'Dossier d\'exploitation, page 7' } as const

const FONCTIONNELLE: PropositionAdequationSimulee = {
  criteres: {
    completude: { valeur: 'partielle', source: SOURCES.guide, extrait: 'Le rapprochement des avoirs se fait encore hors de l\'application.' },
    satisfaction: { valeur: 'moyenne', source: SOURCES.tickets, extrait: '42 demandes d\'amélioration ouvertes, dont 9 sur la recherche.' },
    contournements: { valeur: 'quelques_uns', source: SOURCES.guide, extrait: 'Deux tableurs servent à compléter les extractions mensuelles.' },
  },
  avis: {
    texte: 'L\'application couvre l\'essentiel du besoin, mais le rapprochement des avoirs et les extractions mensuelles passent encore par des tableurs. La satisfaction est correcte, avec des demandes d\'amélioration concentrées sur la recherche.',
    source: SOURCES.tickets, extrait: '42 demandes d\'amélioration ouvertes, dont 9 sur la recherche.',
  },
}
const TECHNIQUE: PropositionAdequationSimulee = {
  criteres: {
    dette: { valeur: 'moyenne', source: SOURCES.exploitation, extrait: 'Deux composants sont sortis du support éditeur depuis 2025.' },
    stabilite: { valeur: 'bonne', source: SOURCES.exploitation, extrait: 'Aucun incident majeur sur les douze derniers mois.' },
  },
  avis: {
    texte: 'La stabilité est bonne, sans incident majeur sur douze mois. La dette est moyenne : deux composants ne sont plus supportés par l\'éditeur, à remplacer avant la prochaine montée de version.',
    source: SOURCES.exploitation, extrait: 'Deux composants sont sortis du support éditeur depuis 2025.',
  },
}

/** Proposition d'exemple pour un onglet (une seule demande propose critères et avis). */
export const proposerAdequationSimulee = (volet: Volet): PropositionAdequationSimulee => (volet === 'technique' ? TECHNIQUE : FONCTIONNELLE)

/** Le bouton est le premier geste tant que l'onglet n'a ni critère ni avis (le serveur le dira : `premierGeste`). */
export const estPremierGeste = (criteres: Readonly<Record<string, unknown>>, avis: string | null | undefined): boolean =>
  Object.values(criteres).every((c) => c === null || c === undefined) && (avis ?? '').trim() === ''

/** Demande de la porte B reprise du chiffrage (simulée) : coût demandé et durée de l'initiative, jamais saisis. */
export type DemandeProposeeSimulee = { montant: number; dureeTrimestres: number; mention: 'chiffrage_initiative' | 'chiffrage_lots' | null }
export const demandeDepuisChiffrageSimulee = (coutDemande: number | null, dureeTrimestres: number | null, parLots: boolean): DemandeProposeeSimulee | null =>
  coutDemande === null || dureeTrimestres === null ? null : { montant: coutDemande, dureeTrimestres, mention: parLots ? 'chiffrage_lots' : null }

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
