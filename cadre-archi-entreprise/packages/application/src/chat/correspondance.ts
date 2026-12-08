import { ChoixCorrespondance, err, IdCorrespondance, type Conversation, type CorrespondanceValeur, type Instant, type PrealableSaisie, type Result } from '@cadre/domaine'
import { z } from 'zod'
import { validation, type ErreurCommande } from '../commandes/commun.ts'
import type { Utilisateur } from '../ports/identite.ts'
import type { DepsChat } from './deps.ts'

/**
 * Valeurs sans correspondance (UX-E13-L2, F04). **Commit de contrat** : les schémas et les signatures sont figés, les corps sont des bouchons
 * que le back remplit (RG-COR-01 à 08, LLD § 4). Aucun comportement de L1 n'en dépend.
 */

/** Réponse cliquée à une question de correspondance, envoyée avec le message (le texte du message est le libellé du choix, pour le fil). */
export const ReponseCorrespondance = z.strictObject({ correspondance: IdCorrespondance, choix: ChoixCorrespondance })
export type ReponseCorrespondance = z.infer<typeof ReponseCorrespondance>

/** Ce que le code sait d'une valeur inconnue au moment de poser la question (le reste est posé par `nouvelleCorrespondance`). */
export type EntreeCorrespondance = Omit<CorrespondanceValeur, 'id' | 'statut' | 'choix' | 'creeLe' | 'occurrences'>

/** Un candidat d'une liste : son code et les noms sous lesquels on le dit (code, libellé, synonymes). */
export type CandidatValeur = { readonly code: string; readonly noms: readonly string[] }

/**
 * RG-COR-07 : écriture voisine rapprochée **sans question** (casse, accents, ponctuation, espaces, `s` ou `x` final) ; un seul candidat, sinon
 * `undefined` (deux candidats possibles : question).
 */
export const rapprocher: (brut: string, candidats: readonly CandidatValeur[]) => string | undefined = () => undefined

/**
 * RG-COR-03, 04 : la valeur la plus proche d'une liste fixe (nom entier contenu dans la valeur, sinon distance d'édition, à égalité l'ordre
 * de l'énumération). Jamais retenue seule : elle est proposée.
 */
export const plusProche: (brut: string, candidats: readonly CandidatValeur[]) => string | null = () => null

/**
 * RG-COR-02, 03 : ouvre une correspondance `en_attente` (`occurrences: 1`) ; toute autre `en_attente` de la conversation passe `remplacee`
 * (une question à la fois). Le bouchon rend la correspondance telle quelle, sans toucher à la conversation.
 */
export const nouvelleCorrespondance = (
  entree: EntreeCorrespondance, conversation: Conversation, maintenant: Instant,
): CorrespondanceValeur => ({
  ...entree, id: `COR-${String(conversation.correspondances.length + 1)}`, statut: 'en_attente', choix: null, creeLe: maintenant, occurrences: 1,
})

/**
 * RG-COR-02, 05 : la création de la valeur est-elle offerte ? `sans_commande` (origines), `non_autorise` (rôle absent de la matrice, sans
 * journaliser un refus), `parametrage_non_modifiable`, `libelle_invalide`, sinon `{ possible: true, code, libelle }`. Le bouchon ne l'offre jamais.
 */
export const creationOfferte: (
  deps: DepsChat, utilisateur: Utilisateur, parametre: 'portefeuilles' | 'origines', brut: string, pris: ReadonlySet<string>,
) => NonNullable<CorrespondanceValeur['creation']> = () => ({ possible: false, raison: 'sans_commande', code: null, libelle: null })

/**
 * RG-COR-04 : la réponse est un choix de l'utilisateur ; refusée (`correspondance_invalide`) si la correspondance n'est pas `en_attente`, si un
 * code `existante` n'est pas dans `existantes` ou si `creer` n'est pas possible. Bouchon : `non_implemente`.
 */
export const retenirReponse: (c: CorrespondanceValeur, choix: ChoixCorrespondance) => Result<CorrespondanceValeur, ErreurCommande> =
  () => err(validation('', 'non_implemente'))

/**
 * Réponse tapée reconnue par le **code** (liste fermée, message entier, seulement si le dernier message de l'assistant porte la question) ;
 * `undefined` sinon : le message part au modèle.
 */
export const reponseTapee: (texte: string, conversation: Conversation, libelles: (champ: string, code: string) => string) => ReponseCorrespondance | undefined = () => undefined

/**
 * Applique une correspondance retenue (clé : type, champ, forme comparable du brut ; la plus récente l'emporte) : `{ code, prealable }` (retenue),
 * `'refusee'`, ou `undefined` (aucune correspondance retenue).
 */
export const resoudreValeur: (
  conversation: Conversation, cle: { readonly type: string; readonly champ: string; readonly brut: string },
) => { code: string; prealable: PrealableSaisie | null } | 'refusee' | undefined = () => undefined

/** Résumé des correspondances de la conversation pour le bloc `contexte` du modèle (10 plus récentes, brut tronqué à 60 caractères) ; `null` si aucune. */
export const resumeCorrespondances: (conversation: Conversation) => string | null = () => null
