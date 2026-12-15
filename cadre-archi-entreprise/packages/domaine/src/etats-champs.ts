import type { Application } from './objets/application.ts'
import type { OrigineSaisie } from './objets/commun.ts'
import type { Initiative, QuestionQualification } from './objets/initiative.ts'
import { QUESTIONS_QUALIFICATION } from './objets/initiative.ts'
import { reponsesDeduites } from './completude.ts'
import type { Instance } from './objets/instance.ts'

// UX-E32 : l'état d'un champ (calculé, proposé, saisi) est servi par le serveur ; le front ne le déduit plus. Fonctions pures.

export type EtatChamp = {
  etat: 'calcule' | 'propose' | 'saisi' | 'vide'
  par: string | null
  le: string | null
  origine: OrigineSaisie | null
  /** Source citée d'une valeur proposée, composée par le code. */
  source: { nom: string; extrait: string } | null
}
const VIDE: EtatChamp = { etat: 'vide', par: null, le: null, origine: null, source: null }
const calcule: EtatChamp = { etat: 'calcule', par: null, le: null, origine: null, source: null }

/** Qualification : `calcule` pour une réponse déduite non remplacée (sponsor, nature), `propose` pour une réponse non validée venue d'un document ou de Cadre, `saisi` sinon. */
export const etatsInitiative = (i: Pick<Initiative, 'qualification' | 'sponsor' | 'categorie'>): Record<QuestionQualification, EtatChamp> => {
  const deduites = reponsesDeduites(i)
  return Object.fromEntries(QUESTIONS_QUALIFICATION.map((q): [QuestionQualification, EtatChamp] => {
    const r = i.qualification[q]
    if (deduites[q as 'sponsor' | 'nature'] !== undefined) return [q, calcule]
    if (r.reponse === null) return [q, VIDE]
    const source = r.citation === null ? null : { nom: r.citation.source, extrait: r.citation.extrait }
    if (!r.valide) return [q, r.citation !== null ? { ...VIDE, etat: 'propose', origine: 'assistant', source } : { ...VIDE, etat: 'saisi', origine: 'personne' }]
    return [q, { etat: 'saisi', par: r.trace?.par ?? null, le: r.trace?.le ?? null, origine: r.trace?.origine ?? 'personne', source }]
  })) as Record<QuestionQualification, EtatChamp>
}

/** Application : avis général de chaque onglet (trace posée à l'enregistrement) et critères (provenance → origine). */
export const etatsApplication = (a: Pick<Application, 'avisFonctionnel' | 'avisTechnique' | 'criteres' | 'propositionsNotation'>): { avisFonctionnel: EtatChamp; avisTechnique: EtatChamp; criteres: Record<string, EtatChamp> } => {
  const avis = (v: Application['avisFonctionnel'], propose: string | null | undefined): EtatChamp =>
    v !== null ? { etat: 'saisi', par: v.par, le: v.le, origine: v.origine, source: null }
      : propose != null ? { ...VIDE, etat: 'propose', origine: 'assistant' } : VIDE
  const criteres: Record<string, EtatChamp> = {}
  for (const [nom, c] of Object.entries(a.criteres as Record<string, { provenance: string; par?: string | null; le?: string | null } | null | undefined>)) {
    if (c === null || c === undefined) continue
    criteres[nom] = c.provenance === 'calcul' ? calcule
      : { etat: 'saisi', par: c.par ?? null, le: c.le ?? null, origine: c.provenance === 'assistant' ? 'assistant' : c.provenance === 'importe' ? 'import' : 'personne', source: null }
  }
  return { avisFonctionnel: avis(a.avisFonctionnel, a.propositionsNotation?.avis?.fonctionnel), avisTechnique: avis(a.avisTechnique, a.propositionsNotation?.avis?.technique), criteres }
}

/** Séance : compte rendu `saisi` s'il est rédigé, `propose` s'il n'existe que dans les propositions de l'assistant. */
export const etatsSeance = (s: Pick<Instance, 'corps'>, compteRenduPropose: string | null): { compteRendu: EtatChamp } => ({
  compteRendu: (s.corps ?? '').trim() !== '' ? { ...VIDE, etat: 'saisi', origine: 'personne' } : compteRenduPropose !== null ? { ...VIDE, etat: 'propose', origine: 'assistant' } : VIDE,
})
