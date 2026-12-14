import type { RevueApi, RevuesApi } from '~/api/revues.types'

/**
 * Carte « À compléter » (UX-E23) : ce qui manque sur une initiative, lu aux MÊMES endroits que la tuile Qualification et que la frise
 * (réponses validées = `completude` du serveur ; attendus = score de la prochaine revue). Rien n'est recompté ailleurs.
 */
export const QUESTIONS_QUALIFICATION = ['enjeu', 'sponsor', 'nature', 'perimetre', 'donnees', 'utilisateurs', 'realisation', 'integrations', 'contraintes', 'dureeDeVie'] as const
export type QuestionQualification = (typeof QUESTIONS_QUALIFICATION)[number]
type Reponse = { reponse: string | null; valide: boolean }

/** Réponses de qualification validées par une personne : valeur de la tuile Qualification, calculée par le serveur. */
export const reponsesValidees = (brut: Readonly<Record<string, unknown>>): number => Number(brut['completude'] ?? 0)

/** Questions sans réponse validée ; leur nombre égale `total − reponsesValidees` tant que la fiche est à jour. */
export const questionsManquantes = (qualification: Readonly<Record<string, Reponse | undefined>>): readonly QuestionQualification[] =>
  QUESTIONS_QUALIFICATION.filter((q) => {
    const r = qualification[q]
    return !(r?.valide === true && (r.reponse ?? '').trim() !== '')
  })

/** Prochaine revue annoncée par le serveur (celle dont la frise affiche l'avancement). */
export const prochaineRevue = (revues: RevuesApi | undefined): RevueApi | undefined => {
  const a = revues?.prochaineAction
  return a === null || a === undefined ? undefined : revues?.revues.find((r) => r.id === a.revue)
}

/** Attendus pas encore fournis de cette revue (le compte vient de `score`, la liste ne sert qu'à les nommer). */
export const attendusManquants = (revue: RevueApi | undefined): readonly string[] => (revue?.attendus ?? []).filter((a) => a.statut !== 'fourni').map((a) => a.code)

export type PropositionSimulee = { question: QuestionQualification; reponse: string | null; source: string; page: number }
const TEXTES: Readonly<Record<string, string>> = {
  enjeu: 'Moderniser le dossier patient et réduire les ressaisies entre services.',
  sponsor: 'Direction générale',
  nature: 'Remplacement d’un existant',
  perimetre: 'Tous les services de soins du groupe.',
  donnees: 'Données de santé, hébergées en France.',
  utilisateurs: 'Soignants, secrétariats médicaux, direction des soins.',
  realisation: 'Achat d’un progiciel, paramétré par l’éditeur.',
  integrations: 'Gestion administrative des patients, imagerie, pharmacie.',
  contraintes: 'Bascule impossible pendant la certification, de mars à mai.',
  dureeDeVie: '10 ans, durée du marché.',
}
/** SIMULÉ : aucune IA n'est appelée. Une question sur trois n'a « rien trouvé » ; les autres reçoivent un texte type et une page de la source. */
export const proposerSimule = (manquantes: readonly QuestionQualification[], source: string): readonly PropositionSimulee[] =>
  manquantes.map((q, i) => ({ question: q, reponse: i % 3 === 2 ? null : (TEXTES[q] ?? null), source: `${source} · page ${(i * 2 + 1) % 12 + 1}`, page: (i * 2 + 1) % 12 + 1 }))
