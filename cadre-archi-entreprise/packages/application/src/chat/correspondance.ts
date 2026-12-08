import { ChoixCorrespondance, codeDepuisLibelle, distanceEdition, err, IdCorrespondance, ok, type Conversation, type CorrespondanceValeur, type Instant, type PrealableSaisie, type Result, type SignalSaisie } from '@cadre/domaine'
import { z } from 'zod'
import { validation, type ErreurCommande } from '../commandes/commun.ts'
import type { Utilisateur } from '../ports/identite.ts'
import { PERMISSIONS } from '../securite/permissions.ts'
import type { DepsChat } from './deps.ts'
import { comparable } from './modification/comparable.ts'

/**
 * Valeurs sans correspondance (UX-E13-L2, F04) : une valeur d'une liste que Cadre ne connaît pas n'est ni devinée ni ignorée. Une écriture voisine
 * est rapprochée sans question ; sinon **le code** pose la question, retient le choix de l'utilisateur (clic ou réponse tapée reconnue par une
 * liste fermée) et l'applique aux propositions suivantes de la conversation. Rien n'est écrit dans le référentiel par une correspondance
 * (RG-COR-01 à 08, LLD § 4).
 */

/** Réponse cliquée à une question de correspondance, envoyée avec le message (le texte du message est le libellé du choix, pour le fil). */
export const ReponseCorrespondance = z.strictObject({ correspondance: IdCorrespondance, choix: ChoixCorrespondance })
export type ReponseCorrespondance = z.infer<typeof ReponseCorrespondance>

/** Ce que le code sait d'une valeur inconnue au moment de poser la question (le reste est posé par `nouvelleCorrespondance`). */
export type EntreeCorrespondance = Omit<CorrespondanceValeur, 'id' | 'statut' | 'choix' | 'creeLe' | 'occurrences'>

/** Un candidat d'une liste : son code et les noms sous lesquels on le dit (code, libellé, synonymes). */
export type CandidatValeur = { readonly code: string; readonly noms: readonly string[] }

/** Numéro de la prochaine question : à la suite du plus grand de la conversation. */
const numeroSuivant = (conversation: Conversation): number =>
  conversation.correspondances.reduce((m, c) => Math.max(m, Number(/(\d+)$/.exec(c.id)?.[1] ?? 0)), 0) + 1

// --- Rapprochement et valeur la plus proche ---------------------------------------------------------------------------

/** Forme réduite d'un texte : comparable, avec le `s` ou `x` final de chaque mot de plus de trois lettres retiré (« finances » → `finance`). */
const reduit = (texte: string): string => comparable(texte).split(' ').map((m) => (m.length > 3 && /[sx]$/.test(m) ? m.slice(0, -1) : m)).join(' ')

/**
 * RG-COR-07 : écriture voisine rapprochée **sans question** : égalité après `comparable` (casse, accents, ponctuation, espaces), puis après retrait
 * du `s` ou `x` final des mots ; sur les noms du candidat (code, libellé, synonymes). Un seul candidat, sinon `undefined` (deux candidats possibles
 * ou aucun : le code pose la question). La distance d'édition ne sert jamais ici.
 */
export const rapprocher = (brut: string, candidats: readonly CandidatValeur[]): string | undefined => {
  if (comparable(brut) === '') return undefined
  for (const forme of [comparable, reduit]) {
    const voulu = forme(brut)
    const trouves = candidats.filter((c) => c.noms.some((n) => forme(n) === voulu))
    if (trouves.length > 1) return undefined
    if (trouves[0] !== undefined) return trouves[0].code
  }
  return undefined
}

/**
 * RG-COR-03, 04 : la valeur la plus proche d'une liste fixe. D'abord le candidat dont un nom (code, libellé, synonyme) apparaît **comme mot entier**
 * dans la valeur (« très haute » → `haute`), sinon la plus petite distance d'édition, à égalité l'ordre de l'énumération. Jamais retenue seule :
 * elle est proposée à l'utilisateur. `null` sans candidat.
 */
export const plusProche = (brut: string, candidats: readonly CandidatValeur[]): string | null => {
  const voulu = comparable(brut)
  if (candidats.length === 0 || voulu === '') return candidats[0]?.code ?? null
  const entoure = ` ${voulu} `
  for (const c of candidats) {
    if (c.noms.some((n) => { const cn = comparable(n); return cn !== '' && entoure.includes(` ${cn} `) })) return c.code
  }
  let meilleur: { code: string; d: number } | undefined
  for (const c of candidats) {
    const d = Math.min(...c.noms.map((n) => distanceEdition(voulu, comparable(n))))
    if (meilleur === undefined || d < meilleur.d) meilleur = { code: c.code, d }
  }
  return meilleur?.code ?? null
}

/** Mots d'un texte, comparable. */
const mots = (texte: string): string[] => comparable(texte).split(' ').filter((m) => m !== '')

/** Proximité lexicale d'une valeur dite et d'un nom : 0 si tous les mots du plus court (dont un de trois lettres) sont des mots entiers de l'autre ; sinon la distance d'édition si elle tient dans le quart de la longueur ; sinon rien. */
const proximiteLexicale = (voulu: string, nom: string): number => {
  const cn = comparable(nom)
  if (cn === '') return Number.POSITIVE_INFINITY
  const mv = mots(voulu)
  const mn = mots(nom)
  const [court, long] = mv.length <= mn.length ? [mv, mn] : [mn, mv]
  if (court.some((m) => m.length >= 3) && court.every((m) => long.includes(m))) return 0
  const d = distanceEdition(comparable(voulu), cn)
  return d <= Math.floor(Math.min(comparable(voulu).length, cn.length) / 4) ? d : Number.POSITIVE_INFINITY
}

/**
 * D1 : la valeur la plus proche d'une liste **paramétrable** : rapprochement lexical seulement (mots entiers communs, ou petite distance d'édition),
 * rien si rien n'est proche et rien si deux valeurs sont à égalité. Jamais un sens deviné (« Infra » ne donne pas « Socle technique ») : jamais un
 * choix du modèle (RG-ASS-11).
 */
export const procheLexical = (brut: string, candidats: readonly CandidatValeur[]): string | null => {
  if (comparable(brut) === '') return null
  const notes = candidats.map((c) => ({ code: c.code, score: Math.min(...c.noms.map((n) => proximiteLexicale(brut, n))) })).filter((x) => Number.isFinite(x.score))
  const meilleur = Math.min(...notes.map((x) => x.score))
  const retenus = notes.filter((x) => x.score === meilleur)
  return retenus.length === 1 ? (retenus[0]?.code ?? null) : null
}

// --- Notes de ligne ----------------------------------------------------------------------------------------------------

/** Note de la ligne (UX-E13-L2) : l'écriture voisine rapprochée (`valeur_rapprochee`) devient « lu comme », dite sur la ligne et non plus en information. */
export const noteDeNormalisation = (infos: readonly SignalSaisie[]): { readonly note: SignalSaisie | null; readonly infos: SignalSaisie[] } => {
  const lu = infos.find((i) => i.code === 'valeur_rapprochee')
  return {
    note: lu === undefined ? null : { code: 'lu_comme', parametres: { brut: lu.parametres['brut'] ?? '', code: lu.parametres['code'] ?? '' } },
    infos: infos.filter((i) => i.code !== 'valeur_rapprochee'),
  }
}

/** Note d'une valeur retenue par l'utilisateur : `lu_comme_choix` (une valeur existante, « à votre choix ») ou `nouveau_portefeuille` (créée avec la saisie). */
export const noteDeChoix = (brut: string, resolu: { code: string; prealable: PrealableSaisie | null }): SignalSaisie =>
  resolu.prealable === null
    ? { code: 'lu_comme_choix', parametres: { brut: brut.trim().slice(0, 200), code: resolu.code } }
    : { code: 'nouveau_portefeuille', parametres: { code: resolu.prealable.code, libelle: resolu.prealable.libelle } }

// --- Ouvrir la question ------------------------------------------------------------------------------------------------

/**
 * RG-COR-02, 03 : une correspondance `en_attente` (`occurrences` : 1 pour une saisie, le nombre de lignes pour une masse, UX-E13-L4), numérotée à la suite de la conversation. Pure : elle ne touche pas à la
 * conversation ; `avecCorrespondance` la range et passe les autres questions en attente à `remplacee` (une seule question à la fois).
 */
export const nouvelleCorrespondance = (
  entree: EntreeCorrespondance, conversation: Conversation, maintenant: Instant, occurrences = 1,
): CorrespondanceValeur => ({
  ...entree, id: `COR-${String(numeroSuivant(conversation))}`, statut: 'en_attente', choix: null, creeLe: maintenant, occurrences,
})

/** La conversation avec la nouvelle question rangée ; toute autre question en attente passe `remplacee`. */
export const avecCorrespondance = (conversation: Conversation, c: CorrespondanceValeur): Conversation => ({
  ...conversation,
  correspondances: [...conversation.correspondances.map((x) => (x.statut === 'en_attente' ? { ...x, statut: 'remplacee' as const } : x)), c],
})

const LIBELLE_MAX = 120

/**
 * RG-COR-02, 05 : la création de la valeur est-elle offerte ? `sans_commande` (origines : aucune commande), `non_autorise` (le rôle n'est pas dans la
 * matrice des droits de `creerPortefeuille` ; lue sans journaliser un refus : rien n'est tenté), `parametrage_non_modifiable` (pas d'écrivain),
 * `libelle_invalide` (aucun code valide ou libellé trop long), sinon `{ possible: true, code, libelle }`. `pris` : les codes déjà au paramétrage.
 */
export const creationOfferte = (
  deps: DepsChat, utilisateur: Utilisateur, parametre: 'portefeuilles' | 'origines', brut: string, pris: ReadonlySet<string>,
): NonNullable<CorrespondanceValeur['creation']> => {
  const non = (raison: NonNullable<NonNullable<CorrespondanceValeur['creation']>['raison']>) => ({ possible: false, raison, code: null, libelle: null })
  if (parametre !== 'portefeuilles') return non('sans_commande')
  if (!(PERMISSIONS.creerPortefeuille as readonly string[]).some((r) => utilisateur.roles.some((x) => x === r))) return non('non_autorise')
  if (deps.ecrivainPortefeuilles === undefined) return non('parametrage_non_modifiable')
  const libelle = brut.trim().replaceAll(/\s+/g, ' ')
  const code = codeDepuisLibelle(libelle, pris)
  if (libelle === '' || libelle.length > LIBELLE_MAX || code === null) return non('libelle_invalide')
  return { possible: true, raison: null, code, libelle }
}

// --- Retenir la réponse -------------------------------------------------------------------------------------------------

const invalide = (): ErreurCommande => validation('reponse', 'correspondance_invalide')

/**
 * RG-COR-04 : la réponse est un choix de l'utilisateur. Refusée (`correspondance_invalide`) si la question n'est pas `en_attente`, si un code
 * `existante` n'est pas dans `existantes`, si `creer` n'est pas offert (même forgé). `aucune` : la valeur est `refusee`.
 */
export const retenirReponse = (c: CorrespondanceValeur, choix: ChoixCorrespondance): Result<CorrespondanceValeur, ErreurCommande> => {
  if (c.statut !== 'en_attente') return err(invalide())
  switch (choix.genre) {
    case 'existante': return c.existantes.some((e) => e.code === choix.code) ? ok({ ...c, statut: 'retenue', choix }) : err(invalide())
    case 'creer': return c.creation?.possible === true ? ok({ ...c, statut: 'retenue', choix }) : err(invalide())
    case 'aucune': return ok({ ...c, statut: 'refusee', choix })
  }
}

/** La question posée par le **dernier message de l'assistant** (les messages d'outils sont sautés), si elle attend encore une réponse. */
export const correspondancePosee = (conversation: Conversation): CorrespondanceValeur | undefined => {
  for (let i = conversation.messages.length - 1; i >= 0; i--) {
    const m = conversation.messages[i]
    if (m === undefined || m.role === 'outils') continue
    if (m.role !== 'assistant') return undefined
    const bloc = m.blocs.find((b) => b.type === 'correspondance')
    const c = bloc === undefined ? undefined : conversation.correspondances.find((x) => x.id === bloc.correspondance)
    return c !== undefined && c.statut === 'en_attente' ? c : undefined
  }
  return undefined
}

const CREER_TAPE: ReadonlySet<string> = new Set(['creer', 'cree la', 'cree le', 'creez la', 'creez le', 'creer la valeur', 'cree la valeur', 'creer le', 'creer la'])
const AUCUNE_TAPEE: ReadonlySet<string> = new Set(['aucune', 'aucun', 'ni l un ni l autre', 'laisse tel quel', 'ne change rien', 'ne rien changer', 'laisse comme ca'])
const OUI_PROCHE: ReadonlySet<string> = new Set(['oui', 'c est bien ca', 'oui c est ca', 'c est ca'])

/**
 * Réponse tapée reconnue par le **code** : liste fermée, message entier comparé (`comparable`), et seulement si le dernier message de l'assistant
 * porte la question (la conversation reçue ne contient pas encore le message tapé). Un nom ou libellé d'une valeur existante → `existante` (deux
 * valeurs qui le portent : aucune réponse) ; « crée-le » et la phrase du bouton → `creer` (si offert) ; « oui » → la valeur proche d'une liste
 * fixe seulement (jamais pour une liste paramétrable : la valeur doit être nommée) ; « aucune »… → `aucune`. Sinon `undefined` : le message part au modèle et la question reste posée.
 */
export const reponseTapee = (
  texte: string, conversation: Conversation, libelles: (champ: string, code: string) => string,
): ReponseCorrespondance | undefined => {
  const c = correspondancePosee(conversation)
  if (c === undefined) return undefined
  const t = comparable(texte)
  if (t === '') return undefined
  const reponse = (choix: ChoixCorrespondance): ReponseCorrespondance => ({ correspondance: c.id, choix })
  if (AUCUNE_TAPEE.has(t)) return reponse({ genre: 'aucune' })
  if (c.creation?.possible === true && c.creation.libelle !== null && (CREER_TAPE.has(t) || t === comparable(`Créer le portefeuille ${c.creation.libelle}`))) return reponse({ genre: 'creer' })
  if (c.proche !== null && ((c.famille === 'fixe' && OUI_PROCHE.has(t)) || t === comparable(`oui ${libelles(c.champ, c.proche)}`))) return reponse({ genre: 'existante', code: c.proche })
  const trouvees = c.existantes.map((e) => e.code).filter((code) => comparable(code) === t || comparable(libelles(c.champ, code)) === t)
  return trouvees.length === 1 && trouvees[0] !== undefined ? reponse({ genre: 'existante', code: trouvees[0] }) : undefined
}

// --- Appliquer une réponse retenue ---------------------------------------------------------------------------------------

/**
 * Applique une correspondance retenue : clé = type, champ, forme comparable du brut ; la plus récente l'emporte. `{ code, prealable }` (retenue :
 * `prealable` est la création de la valeur, nul pour une valeur existante), `'refusee'` (ne rien changer), ou `undefined` (aucune réponse retenue :
 * la question reste à poser).
 */
export const resoudreValeur = (
  conversation: Conversation, cle: { readonly type: string; readonly champ: string; readonly brut: string },
): { code: string; prealable: PrealableSaisie | null } | 'refusee' | undefined => {
  const voulu = comparable(cle.brut)
  for (const c of conversation.correspondances.toReversed()) {
    if (c.type !== cle.type || c.champ !== cle.champ || comparable(c.brut) !== voulu) continue
    if (c.statut === 'refusee') return 'refusee'
    if (c.statut !== 'retenue' || c.choix === null) continue
    if (c.choix.genre === 'existante') return { code: c.choix.code, prealable: null }
    if (c.choix.genre === 'creer' && c.creation?.possible === true && c.creation.code !== null && c.creation.libelle !== null) {
      return { code: c.creation.code, prealable: { genre: 'creer_portefeuille', code: c.creation.code, libelle: c.creation.libelle, correspondance: c.id } }
    }
  }
  return undefined
}

/**
 * Résumé des correspondances pour le bloc `contexte` du modèle : les dix plus récentes (les remplacées sont omises), brut cité et tronqué à
 * 60 caractères, jamais la liste des valeurs existantes. Le brut et le libellé sont des données de l'utilisateur : citées par `JSON.stringify`
 * (une seule ligne, guillemets échappés). `null` sans correspondance.
 *
 * Une correspondance **née d'un tableau** (A9 : jamais une cellule vers le modèle) ne rend que `COR-n`, le champ et le statut : ni le brut, ni le libellé de création.
 * Elle l'est quand sa valeur est portée par plusieurs lignes, ou, dans une conversation où un tableau a été lu, quand le modèle ne l'a lue dans aucun message de l'utilisateur tel qu'il le voit (tableaux masqués, que `masquer` retire comme pour le modèle).
 */
export const resumeCorrespondances = (conversation: Conversation, masquer: (texte: string) => string | null = () => null): string | null => {
  const retenues = conversation.correspondances.filter((c) => c.statut !== 'remplacee').slice(-10)
  if (retenues.length === 0) return null
  const cite = (t: string): string => JSON.stringify(t.replaceAll(/\s+/g, ' ').trim().slice(0, 60))
  const vu = comparable(conversation.messages.flatMap((m) => (m.role === 'utilisateur' ? [masquer(m.texte) ?? m.texte] : [])).join('\n'))
  const duTableau = (c: CorrespondanceValeur): boolean => c.occurrences > 1 || (conversation.tableaux.length > 0 && !vu.includes(comparable(c.brut)))
  const choix = (c: CorrespondanceValeur): string => {
    if (c.statut === 'en_attente') return 'question posée à l\'utilisateur, sans réponse pour l\'instant (n\'en pose pas une autre)'
    if (c.choix?.genre === 'creer') return `créer la valeur ${cite(c.creation?.libelle ?? c.brut)}${c.creation?.code === null || c.creation === null ? '' : ` (code ${c.creation.code})`}`
    if (c.choix?.genre === 'existante') return `utiliser la valeur existante ${cite(c.choix.code)}`
    return 'ne rien changer'
  }
  const statutSeul = (c: CorrespondanceValeur): string =>
    c.statut === 'en_attente' ? 'question posée à l\'utilisateur, sans réponse pour l\'instant (n\'en pose pas une autre)' : c.statut === 'refusee' ? 'ne rien changer' : 'réponse retenue par le système'
  return [
    'Valeurs que Cadre ne connaissait pas, déjà soumises à l\'utilisateur (rappelle l\'outil avec la valeur telle qu\'il l\'avait dite : le système applique son choix ; pour celles qui viennent d\'un tableau, la valeur n\'est pas montrée et le système gère seul) :',
    ...retenues.map((c) => (duTableau(c) ? `- ${c.id} (${c.champ}) : ${statutSeul(c)}` : `- ${cite(c.brut)} (${c.type}, ${c.champ}) : ${choix(c)}`)),
  ].join('\n')
}
