import { Conversation, normaliserExtrait, Objet, type Initiative } from '@cadre/domaine'
import type { CasCalibrageSource } from '../../memoire/calibrage-source.ts'
import type { Utilisateur } from '../../ports/identite.ts'
import type { DepsChat } from '../deps.ts'
import { analyserSource } from './analyser.ts'
import { champsCibles } from './champs-cibles.ts'
import { lireSource } from './lire-source.ts'

/**
 * Rejoue un cas du jeu de calibrage sur le **vrai chemin** de lecture (champs cibles, lecture de la source, appel du modèle d'analyse, vérification
 * des extraits) et dit les écarts avec la lecture attendue. Sert au test en CI (assistant factice) et au script `calibrer:source` (modèle configuré).
 */

const T = '2026-12-08T10:00:00.000Z'
const COMMUNS = { tags: [], creeLe: '2026-11-20', creePar: 'a.durand', modifieLe: '2026-11-20', modifiePar: 'a.durand' }

export type ResultatCalibrageSource = {
  readonly cas: string
  readonly retenues: readonly { readonly champ: string; readonly valeur: string }[]
  readonly ecartees: readonly { readonly champ: string; readonly raison: string }[]
  readonly contradictions: readonly string[]
  /** Écarts avec la lecture attendue, une phrase chacun ; vide : conforme. */
  readonly ecarts: readonly string[]
}

const comparable = (v: unknown): string => normaliserExtrait(typeof v === 'string' ? v : JSON.stringify(v))

/** Le cas sous forme d'objets du référentiel et de conversation, prêts pour la lecture. */
export const monterCas = (cas: CasCalibrageSource): { initiative: Initiative; conversation: Conversation; genre: CasCalibrageSource['source']['genre'] } => {
  const s = cas.source
  const qualification = s.genre === 'qualification'
    ? Object.fromEntries(Object.entries(s.reponses).map(([q, r]) => [q, { reponse: r.reponse, valide: r.valide }]))
    : {}
  const initiative = Objet.parse({ ...COMMUNS, ...cas.initiative, type: 'initiative', statut: 'en_instruction', categorie: 'evolution', qualification }) as Initiative
  const messages = s.genre === 'texte_colle' ? [{ role: 'utilisateur', date: T, texte: s.texte, fichiers: [], contexte: null, tableau: null }] : []
  const fichiers = s.genre === 'document'
    ? [{ id: 'F1', nom: s.nom, format: s.nom.endsWith('.txt') ? 'txt' : 'pptx', taille: 1000, caracteres: s.passages.reduce((n, p) => n + p.texte.length, 0), deposeLe: T, passages: s.passages }]
    : []
  const conversation = Conversation.parse({ id: 'CNV-0123456789ab', proprietaire: 'a.durand', titre: 'calibrage', creeLe: T, modifieLe: T, enCours: null, messages, fichiers })
  return { initiative, conversation, genre: s.genre }
}

type Retenue = { champ: string; valeur: string }
type Ecartee = { champ: string; raison: string }

const ecartsAttendus = (cas: CasCalibrageSource, retenues: readonly Retenue[]): string[] => {
  const ecarts: string[] = []
  for (const [champ, attendu] of Object.entries(cas.attendus)) {
    const r = retenues.find((x) => x.champ === champ)
    if (r === undefined) ecarts.push(`${champ} : attendu ${String(attendu)}, manquant`)
    else if (comparable(r.valeur) !== comparable(attendu)) ecarts.push(`${champ} : attendu ${String(attendu)}, reçu ${r.valeur}`)
  }
  return ecarts
}

const ecartsEcartes = (cas: CasCalibrageSource, retenues: readonly Retenue[], ecartees: readonly Ecartee[]): string[] => {
  const ecarts: string[] = []
  for (const [champ, raison] of Object.entries(cas.ecartes)) {
    if (retenues.some((r) => r.champ === champ)) ecarts.push(`${champ} : devait être écarté (${raison}), retenu`)
    else if (!ecartees.some((e) => e.champ === champ && e.raison === raison)) ecarts.push(`${champ} : écart attendu (${raison}), absent`)
  }
  return ecarts
}

const ecartsContradictions = (cas: CasCalibrageSource, retenues: readonly Retenue[], contradictions: readonly string[]): string[] => {
  const ecarts: string[] = []
  for (const champ of cas.contradictions) {
    if (!contradictions.includes(champ)) ecarts.push(`${champ} : contradiction attendue, non déclarée`)
    if (retenues.some((r) => r.champ === champ)) ecarts.push(`${champ} : retenu malgré la contradiction`)
  }
  return ecarts
}

/** Écarts entre ce que la lecture a rendu et ce que le cas attendait. */
const ecartsDuCas = (cas: CasCalibrageSource, retenues: readonly Retenue[], ecartees: readonly Ecartee[], contradictions: readonly string[]): string[] => [
  ...ecartsAttendus(cas, retenues),
  ...ecartsEcartes(cas, retenues, ecartees),
  ...ecartsContradictions(cas, retenues, contradictions),
  ...retenues.filter((r) => !(r.champ in cas.attendus)).map((r) => `${r.champ} : retenu sans être attendu`),
]

export const calibrerCasSource = async (deps: DepsChat, utilisateur: Utilisateur, cas: CasCalibrageSource): Promise<ResultatCalibrageSource> => {
  const { initiative, conversation, genre } = monterCas(cas)
  const echec = (code: string): ResultatCalibrageSource => ({ cas: cas.id, retenues: [], ecartees: [], contradictions: [], ecarts: [`lecture impossible : ${code}`] })
  const cible = { type: 'initiative' as const, objet: initiative, lot: null }
  const cibles = await champsCibles(deps, utilisateur, cible, genre)
  if (!cibles.ok) return echec(cibles.erreur.code)
  const source = lireSource(conversation, initiative, genre === 'texte_colle' ? { genre, message: 0 } : genre === 'document' ? { genre, fichier: 'F1' } : { genre })
  if (!source.ok) return echec(source.erreur.code)
  const analyse = await analyserSource(deps, utilisateur, { objet: cas.initiative.id, cible, champs: cibles.valeur, demandes: [], source: source.valeur })
  if (!analyse.ok) return echec(analyse.erreur.code)
  const retenues = analyse.valeur.retenues.map((r) => ({ champ: r.champ, valeur: typeof r.valeur === 'string' ? r.valeur : JSON.stringify(r.valeur) }))
  const ecartees = analyse.valeur.ecartees.map((e) => ({ champ: e.champ, raison: e.raison }))
  const contradictions = analyse.valeur.contradictions.map((c) => c.champ)
  const ecarts = ecartsDuCas(cas, retenues, ecartees, contradictions)
  return { cas: cas.id, retenues, ecartees, contradictions, ecarts }
}
