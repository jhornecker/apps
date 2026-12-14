/**
 * Chat assistant (L3-E01) : types du contrat d'API (le front n'importe pas le domaine), analyse du flux SSE, mémorisation de
 * l'état du panneau. Logique pure : testée sans navigateur.
 */

/* Les types de réponse sont dans `~/api/chat.types` (LLD clients d'API, étape 9) ; réexportés ici pour les imports existants. */
import type { EvenementFlux, ExtraitAppuiApi, GroupeChoixApi } from '~/api/chat.types'
export type {
  GroupeChoixApi,
  BlocQuestion,
  BlocAction,
  BlocProposition,
  BlocResultat,
  BlocCorrespondance,
  BlocQuestionTableau,
  BlocChat,
  ContextePageApi,
  ValeurAfficheeApi,
  GenreSourceApi,
  QuestionQualificationApi,
  RepereSourceApi,
  ExtraitAppuiApi,
  AppuiSaisieApi,
  RaisonEcartSourceApi,
  SourceSaisieApi,
  LigneSaisieApi,
  SignalSaisieApi,
  BilanEtapeApi,
  ModificationVueApi,
  ChoixCorrespondanceApi,
  CorrespondanceVueApi,
  PrealableApi,
  ObjetCreeApi,
  CreationVueApi,
  MessageVueApi,
  FichierVueApi,
  ChampSynthese,
  ObjetSynthese,
  RegleMasseApi,
  ValeurNormaliseeApi,
  ConsigneChampApi,
  SegmentMasseApi,
  RoleColonneApi,
  EtatColonneApi,
  RaisonColonneApi,
  ColonneSourceApi,
  ComptesSourceApi,
  SourceMasseApi,
  TypeTableauApi,
  CelluleRefApi,
  RaisonEcartCelluleApi,
  RaisonNonRepriseApi,
  ValeurEcarteeApi,
  PlageNonRepriseApi,
  ChoixQuestionApi,
  QuestionTableauApi,
  ReponseQuestionApi,
  OrigineMasseApi,
  RaisonLigneMasseApi,
  MotifInchangeApi,
  BilanLigneMasseApi,
  LigneMasseApi,
  ComptesMasseApi,
  BilanMasseApi,
  ClasseLigneMasseApi,
  EffectifsMasseApi,
  MasseVueApi,
  PageLignesMasseApi,
  LigneCreationApi,
  ExtremiteLienApi,
  LigneLienApi,
  PropositionVueApi,
  ConversationVueApi,
  ResumeConversationApi,
  EtatChatApi,
  EvenementFlux,
} from '~/api/chat.types'


const estChaine = (v: unknown): v is string => typeof v === 'string'

/** Extrait de source d'une question (UX-E13-L3) : une forme inattendue est ignorée (la question reste posée, sans extrait). */
const lireExtrait = (brut: unknown): ExtraitAppuiApi | undefined => {
  if (typeof brut !== 'object' || brut === null) return undefined
  const { extrait, repere } = brut as Record<string, unknown>
  if (!estChaine(extrait) || typeof repere !== 'object' || repere === null) return undefined
  const r = repere as Record<string, unknown>
  if (r['genre'] === 'message') return { extrait, repere: { genre: 'message' } }
  if (r['genre'] === 'passage' && estChaine(r['repere'])) return { extrait, repere: { genre: 'passage', repere: r['repere'] } }
  if (r['genre'] === 'question' && estChaine(r['question']) && typeof r['validee'] === 'boolean') return { extrait, repere: { genre: 'question', question: r['question'] as QuestionQualificationApi, validee: r['validee'] } }
  return undefined
}

const lireGroupes = (brut: unknown): GroupeChoixApi[] =>
  (Array.isArray(brut) ? brut : []).flatMap((g: unknown) => {
    if (typeof g !== 'object' || g === null) return []
    const { libelle, choix } = g as Record<string, unknown>
    return estChaine(libelle) && Array.isArray(choix) ? [{ libelle, choix: choix.filter(estChaine) }] : []
  })

/** Paramètres d'une erreur du flux : seuls les textes et les nombres finis sont gardés ; une autre forme est ignorée. */
const lireParametres = (brut: unknown): Record<string, string | number> | undefined => {
  if (typeof brut !== 'object' || brut === null || Array.isArray(brut)) return undefined
  const gardes = Object.entries(brut).filter((e): e is [string, string | number] => estChaine(e[1]) || (typeof e[1] === 'number' && Number.isFinite(e[1])))
  return gardes.length === 0 ? undefined : Object.fromEntries(gardes)
}

type Brut = Record<string, unknown>
type LecteurEvenement = (e: Brut) => EvenementFlux | undefined

const lireQuestionEvenement: LecteurEvenement = (e) => {
  if (!estChaine(e['question']) || !Array.isArray(e['choix'])) return undefined
  const extrait = lireExtrait(e['extrait'])
  const groupes = lireGroupes(e['groupes'])
  return { type: 'question', question: e['question'], choix: e['choix'].filter(estChaine), ...(extrait === undefined ? {} : { extrait }), ...(groupes.length === 0 ? {} : { groupes }) }
}

const lireErreurEvenement: LecteurEvenement = (e) => {
  if (!estChaine(e['code'])) return undefined
  const parametres = lireParametres(e['parametres'])
  return { type: 'erreur', code: e['code'], ...(parametres === undefined ? {} : { parametres }) }
}

/** Un lecteur par type d'événement du flux. */
const LECTEURS_EVENEMENT: ReadonlyMap<string, LecteurEvenement> = new Map<string, LecteurEvenement>([
  ['debut', (e) => (estChaine(e['conversation']) ? { type: 'debut', conversation: e['conversation'] } : undefined)],
  ['outil', (e) => (estChaine(e['nom']) && ['en_cours', 'ok', 'erreur', 'refuse'].includes(String(e['statut'])) ? { type: 'outil', nom: e['nom'], statut: e['statut'] as 'ok' } : undefined)],
  ['texte', (e) => (estChaine(e['fragment']) ? { type: 'texte', fragment: e['fragment'] } : undefined)],
  ['question', lireQuestionEvenement],
  ['action', (e) => (e['code'] === 'ouvrir_qualification' && estChaine(e['objet']) ? { type: 'action', code: 'ouvrir_qualification', objet: e['objet'] } : undefined)],
  ['proposition', (e) => (estChaine(e['proposition']) ? { type: 'proposition', proposition: e['proposition'] } : undefined)],
  ['resultat', (e) => (estChaine(e['proposition']) ? { type: 'resultat', proposition: e['proposition'] } : undefined)],
  ['correspondance', (e) => (estChaine(e['correspondance']) ? { type: 'correspondance', correspondance: e['correspondance'] } : undefined)],
  ['question_tableau', (e) => (estChaine(e['lecture']) && estChaine(e['question']) ? { type: 'question_tableau', lecture: e['lecture'], question: e['question'] } : undefined)],
  ['progression', (e) => (estChaine(e['lecture']) && typeof e['lues'] === 'number' && typeof e['total'] === 'number' ? { type: 'progression', lecture: e['lecture'], lues: e['lues'], total: e['total'] } : undefined)],
  ['fichier_retire', (e) => (estChaine(e['fichier']) ? { type: 'fichier_retire', fichier: e['fichier'] } : undefined)],
  ['fin', (e) => ({ type: 'fin', degrade: e['degrade'] === true })],
  ['erreur', lireErreurEvenement],
])

/** Valide un événement lu dans le flux : une forme inattendue est ignorée, jamais interprétée. */
export const lireEvenement = (brut: unknown): EvenementFlux | undefined => {
  if (typeof brut !== 'object' || brut === null) return undefined
  const e = brut as Brut
  const type = e['type']
  return typeof type === 'string' ? LECTEURS_EVENEMENT.get(type)?.(e) : undefined
}

/**
 * Analyseur incrémental de Server-Sent Events : on lui donne les morceaux décodés au fil de l'eau, il rend les événements complets.
 * Les commentaires (`: ping`) et les blocs mal formés sont ignorés.
 */
export const creerAnalyseurSse = (): ((morceau: string) => EvenementFlux[]) => {
  let tampon = ''
  return (morceau) => {
    tampon += morceau.replaceAll('\r\n', '\n')
    const evenements: EvenementFlux[] = []
    for (let i = tampon.indexOf('\n\n'); i >= 0; i = tampon.indexOf('\n\n')) {
      const bloc = tampon.slice(0, i)
      tampon = tampon.slice(i + 2)
      const donnees = bloc.split('\n').filter((l) => l.startsWith('data:')).map((l) => l.slice(5).replace(/^ /, '')).join('\n')
      if (donnees === '') continue
      try {
        const e = lireEvenement(JSON.parse(donnees))
        if (e !== undefined) evenements.push(e)
      } catch {
        // Bloc illisible : ignoré.
      }
    }
    return evenements
  }
}

// --- État du panneau mémorisé -------------------------------------------------------------------------------------

export const CLE_STOCKAGE_CHAT = 'cadre_chat'
/** `sujet` : la clé de sujet de la conversation mémorisée (`sujetDeContexte`) ; absent dans un ancien état. */
export type EtatPanneau = { ouvert: boolean; conversation: string | null; sujet?: string }

/** Lecture tolérante : le stockage peut manquer ou lever (navigation privée, stockage bloqué) ; valeur par défaut alors. */
export const lireEtatPanneau = (stockage: Pick<Storage, 'getItem'> | undefined): EtatPanneau => {
  try {
    const brut = stockage?.getItem(CLE_STOCKAGE_CHAT)
    if (brut === null || brut === undefined) return { ouvert: false, conversation: null }
    const v = JSON.parse(brut) as { ouvert?: unknown; conversation?: unknown; sujet?: unknown }
    const sujet = typeof v.sujet === 'string' && /^[A-Za-z0-9:_.-]{1,80}$/.test(v.sujet) ? v.sujet : undefined
    return { ouvert: v.ouvert === true, conversation: typeof v.conversation === 'string' && /^CNV-[0-9a-f]{12}$/.test(v.conversation) ? v.conversation : null, ...(sujet === undefined ? {} : { sujet }) }
  } catch {
    return { ouvert: false, conversation: null }
  }
}

export const ecrireEtatPanneau = (stockage: Pick<Storage, 'setItem'> | undefined, etat: EtatPanneau): void => {
  try {
    stockage?.setItem(CLE_STOCKAGE_CHAT, JSON.stringify(etat))
  } catch {
    // Stockage indisponible : l'état n'est simplement pas mémorisé.
  }
}

/** Entrée de saisie : Entrée envoie, Maj+Entrée saute une ligne (et pendant une composition IME, Entrée valide la composition). */
export const touchePourEnvoyer = (e: { key: string; shiftKey: boolean; isComposing?: boolean; ctrlKey?: boolean; metaKey?: boolean; altKey?: boolean }): boolean =>
  e.key === 'Enter' && !e.shiftKey && e.isComposing !== true && e.altKey !== true

export const estRaccourciOuverture = (e: { key: string; ctrlKey: boolean; metaKey: boolean }): boolean => (e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'j'
