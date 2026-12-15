import { z } from 'zod'
import type { DonneeAssistant } from '../ports/assistant.ts'
import type { DonneesDossierPorte } from '../ports/rendu-documents.ts'

const texte = z.string().trim().min(1).max(4000)

/** Les quatre textes que l'assistant rédige pour un dossier de porte ; scores, dates, ID et listes d'attendus sont posés par le code. */
export const SortieDossierPorte = z.strictObject({ synthese: texte, attendus: texte, risques: texte, recommandation: texte })
export type SortieDossierPorte = z.infer<typeof SortieDossierPorte>
export type NarrationPorte = DonneesDossierPorte['narration']
export type FaitsDossierPorte = Omit<DonneesDossierPorte, 'narration' | 'narrationParIa'>

/** « Porte B » ou « revue intermédiaire » (le dossier d'une revue intermédiaire n'a pas de lettre). */
const nomPorte = (f: FaitsDossierPorte): string => (f.porte === 'intermediaire' ? 'revue intermédiaire' : `porte ${f.porte.toUpperCase()}`)

const AFAIRE = '_À compléter._'
const liste = (l: readonly string[]): string => l.map((x) => `- ${x}`).join('\n')

const ligneAvis = (avis: NonNullable<FaitsDossierPorte['avis']>): string => {
  const decision = avis.decision === null ? '' : ` (${avis.decision})`
  return `Avis de la design authority : ${avis.avis ?? (avis.requis ? 'non rendu' : 'non requis')}${decision}`
}

/** Faits en texte, un par ligne, pour le modèle (données délimitées) et pour la narration du mode dégradé. */
export const lignesDeFaitsPorte = (f: FaitsDossierPorte): string[] => {
  const complexite = f.initiative.complexite === null ? '' : `, complexité ${f.initiative.complexite}`
  const issue = f.issue === null ? '' : `, issue ${f.issue}`
  const prevue = f.prevue === null ? '' : `, séance prévue ${f.prevue}`
  return [
    `Initiative ${f.initiative.id} : ${f.initiative.titre} (cycle ${f.initiative.validation}${complexite})`,
    `${nomPorte(f).replace(/^./, (c) => c.toUpperCase())} · ${f.libelle} : état ${f.etat}${issue}, instance ${f.instance}${prevue}`,
    `Score indicatif des attendus : ${String(f.score.fournis)} / ${String(f.score.total)} (${String(f.score.pourcent)} %)`,
    ...f.attendus.map((a) => {
      const note = a.note === null ? '' : ` (${a.note})`
      return `Attendu ${a.code} : ${a.statut}${note}`
    }),
    ...(f.avis === null ? [] : [ligneAvis(f.avis)]),
    ...f.alertes.map((a) => `Alerte ${a.niveau} : ${a.code}`),
  ]
}

export const donneesNarrationPorte = (f: FaitsDossierPorte): readonly DonneeAssistant[] => [
  {
    nom: 'consigne',
    contenu: 'Rédige quatre textes de dossier de porte : synthese (où en est l\'initiative et ce que la porte doit trancher), attendus (état des attendus, ce qui manque), risques (alertes et points ouverts), recommandation (proposition à l\'instance). Markdown simple, 1 200 caractères au plus par texte.',
  },
  { nom: 'faits', contenu: lignesDeFaitsPorte(f).join('\n') },
]

/** Narration sans assistant : les faits mis en forme, « À compléter » quand il n'y en a pas. */
export const narrationPorteDegradee = (f: FaitsDossierPorte): NarrationPorte => {
  const manquants = f.attendus.filter((a) => a.statut !== 'fourni')
  return {
    synthese: `${f.initiative.id} · ${f.initiative.titre} : ${nomPorte(f)} (${f.libelle}), état ${f.etat}.\nAttendus fournis : ${String(f.score.fournis)} / ${String(f.score.total)} (${String(f.score.pourcent)} %).`,
    attendus: manquants.length === 0 ? AFAIRE : liste(manquants.map((a) => `${a.code} : ${a.statut}`)),
    risques: f.alertes.length === 0 ? AFAIRE : liste(f.alertes.map((a) => `${a.niveau} · ${a.code}`)),
    recommandation: AFAIRE,
  }
}
