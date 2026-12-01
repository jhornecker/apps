import {
  err,
  ok,
  QUESTIONS_QUALIFICATION,
  type Decision,
  type Initiative,
  type IniId,
  type QuestionQualification,
  type RequisAvant,
  type Result,
} from '@cadre/domaine'
import { z } from 'zod'
import { autoriser } from '../securite/autoriser.ts'
import { typeDecisionPermis } from '../extensions.ts'
import { appeler, actif, enErreurCommande, ouvreDegrade, type DepsAssistant } from './appel-assistant.ts'
import { charger, creer, modifier, validation, type ErreurCommande } from './commun.ts'

export type { DepsAssistant } from './appel-assistant.ts'

/** Plafonds des documents fournis à l'assistant (taille de la demande, donc coût et surface d'injection). */
export const MAX_DOCUMENTS = 5
export const MAX_CARACTERES = 200_000

// --- F02 · Qualification depuis l'EDB -------------------------------------------------------------------------

export const NATURES_DOCUMENT = ['edb', 'etude_opportunite'] as const
export type DocumentFourni = { nom: string; nature: (typeof NATURES_DOCUMENT)[number]; texte: string }
export type EntreeQualifierDepuisEdb = { id: IniId; documents: readonly DocumentFourni[] }

const SortieQualification = z.object({
  reponses: z.array(z.object({
    question: z.enum(QUESTIONS_QUALIFICATION),
    reponse: z.string().trim().min(1),
    source: z.enum(NATURES_DOCUMENT),
    extrait: z.string(),
  })),
  contradictions: z.array(z.object({ question: z.enum(QUESTIONS_QUALIFICATION), detail: z.string() })),
})

export type ResultatQualification = {
  /** `true` : pas d'assistant utilisable, rien n'a été fait. */
  degrade: boolean
  appliquees: readonly { question: QuestionQualification; source: 'edb' | 'etude_opportunite'; extrait: string }[]
  /** Questions déjà validées par un humain : la proposition n'a pas été écrite. */
  ignorees: readonly QuestionQualification[]
  contradictions: readonly { question: QuestionQualification; detail: string }[]
}

/**
 * Propose les réponses de qualification lues dans les documents fournis. Écrites non validées, avec leur source ;
 * une réponse déjà validée n'est jamais écrasée. Sans assistant actif ou en cas d'indisponibilité : mode dégradé.
 */
export const qualifierDepuisEdb =
  (deps: DepsAssistant) =>
  async (entree: EntreeQualifierDepuisEdb): Promise<Result<ResultatQualification, ErreurCommande>> => {
    const acces = autoriser(deps, 'qualifierDepuisEdb', entree.id)
    if (!acces.ok) return acces
    if (entree.documents.length === 0 || entree.documents.length > MAX_DOCUMENTS) return err(validation('documents', 'nombre_documents_invalide'))
    if (entree.documents.reduce((n, d) => n + d.texte.length, 0) > MAX_CARACTERES) return err(validation('documents', 'documents_trop_longs'))
    if (entree.documents.some((d) => d.texte.trim() === '')) return err(validation('documents', 'document_vide'))
    const initiative = await charger(deps.depot, entree.id, 'initiative')
    if (!initiative.ok) return initiative
    const degrade: ResultatQualification = { degrade: true, appliquees: [], ignorees: [], contradictions: [] }
    if (!actif(deps)) return ok(degrade)

    const donnees = [
      { nom: 'initiative', contenu: `Titre : ${initiative.valeur.titre}\nCatégorie : ${initiative.valeur.categorie}\nSponsor : ${initiative.valeur.sponsor ?? 'non renseigné'}` },
      ...entree.documents.map((d, i) => ({ nom: `document_${String(i + 1)}_${d.nature}`, contenu: d.texte })),
    ]
    const r = await appeler(deps, acces.valeur.id, { usage: 'qualification', objet: entree.id, donnees }, SortieQualification)
    if (!r.ok) return ouvreDegrade(r.erreur) ? ok(degrade) : err(enErreurCommande(r.erreur))
    const { sortie } = r.valeur

    // `modifier` prend lui-même le verrou d'écriture : ne pas l'imbriquer.
    const appliquees: ResultatQualification['appliquees'][number][] = []
    const ignorees: QuestionQualification[] = []
    const ecrit = await modifier(deps, 'initiative', entree.id, acces.valeur.id, (i: Initiative) => {
      let qualification = i.qualification
      for (const p of sortie.reponses) {
        if (appliquees.some((a) => a.question === p.question) || ignorees.includes(p.question)) continue
        if (qualification[p.question].valide) {
          ignorees.push(p.question)
          continue
        }
        qualification = { ...qualification, [p.question]: { reponse: p.reponse, source: p.source, valide: false } }
        appliquees.push({ question: p.question, source: p.source, extrait: p.extrait })
      }
      return ok({ ...i, qualification })
    })
    if (!ecrit.ok) return ecrit
    return ok({ degrade: false, appliquees, ignorees, contradictions: sortie.contradictions })
  }

// --- F03 · Brouillon d'ADR ---------------------------------------------------------------------------------------

export type EntreeGenererBrouillonAdr = {
  initiative: IniId
  decideur: string
  titre?: string | undefined
  bloquant: boolean
  requisAvant?: RequisAvant | undefined
}

const SortieAdr = z.object({
  contexte: z.string().trim().min(1),
  options: z.string().trim().min(1),
  decision: z.string().trim().min(1),
  consequences: z.string().trim().min(1),
})

/** Corps d'un ADR : quatre sections de titres fixes (écrits par le code, jamais par le modèle). */
const corps = (s: { contexte: string; options: string; decision: string; consequences: string }): string =>
  `## Contexte\n${s.contexte}\n\n## Options\n${s.options}\n\n## Décision\n${s.decision}\n\n## Conséquences\n${s.consequences}\n`

export type ResultatBrouillonAdr = { adr: Decision; degrade: boolean }

/**
 * Crée un ADR en brouillon pour une initiative. Faits injectés par le code (initiative, règles en écart, ADR
 * comparables) ; le modèle ne rédige que le texte. Sans assistant utilisable : gabarit pré-rempli des faits.
 */
export const genererBrouillonAdr =
  (deps: DepsAssistant) =>
  async (entree: EntreeGenererBrouillonAdr): Promise<Result<ResultatBrouillonAdr, ErreurCommande>> => {
    const acces = autoriser(deps, 'genererBrouillonAdr', entree.initiative)
    if (!acces.ok) return acces
    const permis = typeDecisionPermis(deps, 'adr')
    if (!permis.ok) return permis
    const initiative = await charger(deps.depot, entree.initiative, 'initiative')
    if (!initiative.ok) return initiative

    // Faits : règles évaluées en écart, et ADR qui agissent sur ces règles (comparables).
    const ecarts = initiative.valeur.liens.filter((l) => l.type === 'evaluee_sur' && l.evaluation === 'ecart')
    const regles = (await deps.depot.lister('regle')).filter((r) => ecarts.some((l) => l.cible === r.id))
    const idsRegles = new Set(regles.map((r) => r.id as string))
    const comparables = (await deps.depot.lister('decision'))
      .filter((a) => a.liens.some((l) => l.type === 'agit_sur' && idsRegles.has(l.cible)))
      .slice(0, 5)
    const faits = [
      `Initiative ${initiative.valeur.id} : ${initiative.valeur.titre} (${initiative.valeur.categorie}, statut ${initiative.valeur.statut})`,
      ...regles.map((r) => `Règle en écart ${r.id} : ${r.titre} — ${r.type === 'regle' ? r.critere : ''}`),
      ...comparables.map((a) => `ADR comparable ${a.id} : ${a.titre} (${a.statut})`),
    ]
    const titre = entree.titre?.trim() || `Décision pour ${initiative.valeur.titre}`

    let degrade = false
    let genere = false
    if (!actif(deps)) degrade = true
    let sections: { contexte: string; options: string; decision: string; consequences: string } | undefined
    if (!degrade) {
      const r = await appeler(deps, acces.valeur.id, { usage: 'brouillon_adr', objet: entree.initiative, donnees: [{ nom: 'faits', contenu: faits.join('\n') }] }, SortieAdr)
      if (r.ok) {
        sections = r.valeur.sortie
        genere = true
      } else if (ouvreDegrade(r.erreur)) degrade = true
      else return err(enErreurCommande(r.erreur))
    }
    // Gabarit : quatre sections, faits dans « Contexte », le reste à écrire.
    const texte = corps(sections ?? { contexte: faits.map((f) => `- ${f}`).join('\n'), options: '_À compléter._', decision: '_À compléter._', consequences: '_À compléter._' })

    const liens = [{ type: 'decide_pour' as const, cible: entree.initiative, bloquant: entree.bloquant, requisAvant: entree.requisAvant ?? null }]
    const ecrit = await creer(
      deps,
      'decision',
      (id) => ({
        id, type: 'decision', typeDecision: 'adr', statut: 'brouillon', titre, decideur: entree.decideur, corps: texte, liens,
        generePar: genere ? 'assistant' : null,
        creeLe: deps.horloge.aujourdhui(), creePar: acces.valeur.id,
      }),
      acces.valeur.id,
    )
    return ecrit.ok ? ok({ adr: ecrit.valeur as Decision, degrade }) : ecrit
  }
