import { z } from 'zod'
import type { DonneeAssistant } from '../ports/assistant.ts'
import type { DonneesDossier } from '../ports/rendu-documents.ts'

export const SECTIONS_NARRATION = ['synthese', 'contexte', 'solution', 'risques', 'recommandation'] as const
const texte = z.string().trim().min(1).max(4000)

/** Les cinq textes que l'assistant rédige ; titres, listes, chiffres et ID sont posés par le code. */
export const SortieDossier = z.strictObject({ synthese: texte, contexte: texte, solution: texte, risques: texte, recommandation: texte })
export type SortieDossier = z.infer<typeof SortieDossier>
export type Narration = DonneesDossier['narration']
export type FaitsDossier = Omit<DonneesDossier, 'narration' | 'narrationParIa'>

const AFAIRE = '_À compléter._'
/** Fragment « <préfixe> <valeur> » quand la valeur est renseignée, vide sinon. */
const facultatif = (prefixe: string, valeur: string | number | null): string => (valeur === null ? '' : `${prefixe} ${String(valeur)}`)

const liste = (l: readonly string[]): string => l.map((x) => `- ${x}`).join('\n')

/** Faits en texte, un par ligne, pour le modèle (données délimitées) et pour la narration du mode dégradé. */
export const lignesDeFaits = (f: FaitsDossier): string[] => {
  const i = f.initiative
  return [
    `Initiative ${i.id} : ${i.titre} (catégorie ${i.categorie}, statut ${i.statut}${facultatif(', classement', i.classement)}, complétude ${String(i.completude)}/10${facultatif(', échéance', i.echeance)})`,
    ...(i.sponsor === null ? [] : [`Sponsor : ${i.sponsor}`]),
    ...f.qualification.map((q) => `Qualification — ${q.question} : ${q.reponse}`),
    ...f.enjeux.map((e) => `Enjeu ${e.id} : ${e.titre}`),
    ...f.gaps.map((g) => `Gap visé ${g.id} : ${g.titre} (priorité ${g.priorite}${facultatif(',', g.niveau)})`),
    ...f.applications.map((a) => `Application ${a.effet} ${a.id} : ${a.titre} (${a.nature}, ${a.hebergement}${facultatif(', TIME', a.time)})`),
    ...f.regles.map((r) => `Règle ${r.id} : ${r.titre} (${r.force}) évaluée ${r.evaluation}`),
    ...f.nonConformites.map((n) => `Non-conformité ${n.id} : ${n.titre} (${n.gravite}, ${n.statut})`),
    ...f.adrs.map((a) => `ADR ${a.id} : ${a.titre} (${a.statut}, décideur ${a.decideur})`),
    ...(f.valeur.cout === null ? [] : [`Coût estimé : ${String(f.valeur.cout.build)} ${f.valeur.cout.devise} en build, ${String(f.valeur.cout.runAnnuel)} ${f.valeur.cout.devise} par an en run`]),
    ...(f.valeur.valeurAttendue === null ? [] : [`Valeur attendue : ${f.valeur.valeurAttendue}`]),
    ...f.schemas.map((s) => `Schéma ${s.niveau.toUpperCase()} disponible : ${s.disposition.noeuds.map((n) => n.nom).join(', ')}`),
  ]
}

export const donneesNarration = (f: FaitsDossier): readonly DonneeAssistant[] => [
  {
    nom: 'consigne',
    contenu: 'Rédige cinq textes de dossier d\'architecture : synthese (l\'essentiel en quelques lignes), contexte (enjeux et gaps visés), solution (applications touchées, schémas), risques (règles en écart, non-conformités, points ouverts), recommandation (décisions attendues). Markdown simple, 1 200 caractères au plus par texte.',
  },
  { nom: 'faits', contenu: lignesDeFaits(f).join('\n') },
]

/** Narration sans assistant : les faits mis en forme, « À compléter » quand il n'y en a pas. */
export const narrationDegradee = (f: FaitsDossier): Narration => {
  const i = f.initiative
  const ecarts = f.regles.filter((r) => r.evaluation === 'ecart')
  const contexte = [...f.enjeux.map((e) => `Enjeu ${e.id} · ${e.titre}`), ...f.gaps.map((g) => `Gap ${g.id} · ${g.titre}`)]
  return {
    synthese: `${i.id} · ${i.titre} : catégorie ${i.categorie}, statut ${i.statut}, complétude ${String(i.completude)}/10.\n${f.adrs.length} ADR lié(s), ${String(f.nonConformites.length)} non-conformité(s).`,
    contexte: contexte.length === 0 ? AFAIRE : liste(contexte),
    solution: f.applications.length === 0 ? AFAIRE : liste(f.applications.map((a) => `${a.id} · ${a.titre} (${a.effet})`)),
    risques: ecarts.length + f.nonConformites.length === 0 ? AFAIRE : liste([...ecarts.map((r) => `Règle en écart ${r.id} · ${r.titre}`), ...f.nonConformites.map((n) => `${n.id} · ${n.titre} (${n.gravite})`)]),
    recommandation: f.adrs.length === 0 ? AFAIRE : liste(f.adrs.map((a) => `${a.id} · ${a.titre} (${a.statut})`)),
  }
}
