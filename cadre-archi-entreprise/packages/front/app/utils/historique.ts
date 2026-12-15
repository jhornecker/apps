/**
 * Historique par objet et de la campagne (UX-E04-F03) : types des réponses de l'API et mise en forme des valeurs. Le front ne calcule
 * aucun changement : « champ, avant → après » vient du serveur (différence de versions successives), ce fichier ne fait que le présenter
 * (libellés, unités, source d'une modification).
 */
import { datesIsoEnTexte } from '~/utils/dates'
import { nomAffiche, type NomsApi } from '~/utils/personnes'
import { formaterK, formaterMontantK, formaterNombre, type Formateur } from '~/utils/budget'

export type ValeurHistoriqueApi = number | string | boolean | null
/**
 * Note d'une écriture : use case (code neutre), motif saisi, snapshot restauré. Jamais fournie par le client.
 * `canal` (`assistant`) et `saisie` (repère `CNV-….PRO-n`) : écriture faite par l'assistant au nom de l'utilisateur (UX-E13-L1) ; nuls à la main.
 */
export type NoteApi = { action: string; motif: string | null; snapshot: string | null; canal: 'assistant' | null; saisie: string | null; source: NoteSourceApi | null }
/** Source d'une saisie de l'assistant (UX-E13-L3) : le genre et le **nom** du fichier, jamais le texte ; libellé `historique.source.<genre>`. */
export type NoteSourceApi = { genre: 'texte_colle' | 'document' | 'qualification'; nom: string | null }
/** Une valeur modifiée ; `cle` : ligne d'un tableau à code (portefeuille, fonction transverse), nulle pour un champ simple. */
export type ChangementChampApi = { champ: string; cle: string | null; avant: ValeurHistoriqueApi; apres: ValeurHistoriqueApi }
/** Une écriture d'un objet (`GET /objets/:id/historique`), de la plus récente à la plus ancienne. */
export type EntreeHistoriqueApi = { instant: string; auteur: string; horsApplication: boolean; note: NoteApi | null; changements: readonly ChangementChampApi[]; corpsModifie: boolean }

/** Réponse de `GET /objets/:id/historique` : les écritures et les noms de leurs auteurs. */
export type HistoriqueObjetApi = { entrees: readonly EntreeHistoriqueApi[]; noms: NomsApi }

/** Une ligne de l'historique de la campagne (`GET /budget/exercices/:id/historique`). */
export type LigneHistoriqueApi = ChangementChampApi & {
  instant: string
  auteur: string
  horsApplication: boolean
  objet: string
  typeObjet: 'initiative' | 'exercice'
  note: NoteApi | null
}
export type RepereSnapshotApi = { snapshot: string; motif: string; instant: string }
export type HistoriqueExerciceApi = {
  lignes: readonly LigneHistoriqueApi[]
  /** Nombre de lignes avant la limite, dans la période demandée. */
  total: number
  depuisDernierSnapshot: number
  reperes: readonly RepereSnapshotApi[]
  titres: Readonly<Record<string, string>>
  noms?: NomsApi
}

/** Ce qu'il faut de vue-i18n pour formater une valeur : `n`, `t` et `te` (existence d'une clé de traduction). */
export type FormateurHistorique = Formateur & { readonly te: (cle: string) => boolean }

/** Champs dont la valeur est un montant en euros : affichés en k€ (présentation seule, la valeur vient du serveur). */
export const CHAMPS_MONTANT: readonly string[] = ['enveloppe', 'fraisStructure', 'runExistant', 'sousEnveloppes', 'coutTotalAlloue', 'run', 'etalement']
/** Champs dont la valeur est une personne (identifiant d'annuaire ou de session, ou liste séparée par des virgules) : l'écran en montre le nom. Même liste que le serveur. */
export const CHAMPS_PERSONNE: readonly string[] = ['porteur', 'responsable', 'responsableMetier', 'responsableIt', 'decideur', 'proprietaire', 'membres', 'creePar', 'validePar', 'complexiteValidePar', 'cloturePar']

/** Champs dont la valeur est un pourcentage. */
export const CHAMPS_POURCENT: readonly string[] = ['accompagnementExternePct', 'plafondMonteeChargePct', 'pourcentage', 'transversesPct']

export const estMontant = (champ: string): boolean => CHAMPS_MONTANT.includes(champ)

/** Espace de traduction des codes neutres d'un champ : une priorité est `p1`, un statut budget `qualifiee`, un statut d'exercice `ouvert`. */
const ESPACE_PAR_CHAMP: Readonly<Record<string, string>> = {
  priorite: 'code.priorite_initiative.', statutBudget: 'budget.statut.', statut: 'statut.exercice.', etat: 'budget.etat_campagne.', tjmFige: 'historique.raison_figee.',
}

/** Sous-champs d'une campagne de l'exercice (UX-E04-F11) : leur clé est une période (`t1`), pas un portefeuille. */
const CHAMPS_CAMPAGNE: readonly string[] = ['etat', 'portefeuilles']
export const estChampCampagne = (champ: string): boolean => CHAMPS_CAMPAGNE.includes(champ)
/** Nom court d'une campagne à partir de sa période : « Annuelle », « T1 », « S2 » ; un code inconnu reste tel quel. */
export const nomCampagneCourt = (periode: string, f: FormateurHistorique): string =>
  f.te(`budget.periode_campagne.${periode}`) ? f.t(`budget.periode_campagne.${periode}`) : periode

/**
 * Valeur affichable : « — » si vide, oui/non, nombre ; un montant en k€ (`tableau` : le nombre seul, l'unité est dans l'en-tête ;
 * `phrase` : unité comprise, une seule fois) ; un code neutre est traduit quand une traduction existe.
 */
export const valeurHistorique = (champ: string, valeur: ValeurHistoriqueApi, f: FormateurHistorique, forme: 'tableau' | 'phrase', noms?: NomsApi): string => {
  if (valeur === null) return f.t('socle.cellule.vide')
  // Personne : le nom de l'annuaire (repli sur la valeur tel quel, texte libre compris).
  if (typeof valeur === 'string' && CHAMPS_PERSONNE.includes(champ)) return valeur.split(',').map((v) => nomAffiche(noms, v)).join(', ')
  if (typeof valeur === 'boolean') return f.t(valeur ? 'historique.valeur.oui' : 'historique.valeur.non')
  if (typeof valeur === 'number') {
    if (estMontant(champ)) return forme === 'tableau' ? formaterK(valeur, f) : formaterMontantK(valeur, f)
    if (CHAMPS_POURCENT.includes(champ)) return f.t('historique.valeur.pourcent', { valeur: formaterNombre(valeur, f, 2) })
    return formaterNombre(valeur, f, 2)
  }
  // UX-E04-F21 : « capex:6000000,opex:4000000 » (montant de chaque nature, rendu par le serveur) se lit « CAPEX 6 000 · OPEX 4 000 ».
  if (champ === 'enveloppeLignes') {
    return valeur.split(',').map((part) => {
      const [nature = '', montant = '0'] = part.split(':')
      return `${f.t(`budget_ventile.nature.${nature}`)} ${formaterK(Number(montant), f)}`
    }).join(` ${f.t('budget.symbole.point')} `)
  }
  const cle = `${ESPACE_PAR_CHAMP[champ] ?? ''}${valeur}`
  return ESPACE_PAR_CHAMP[champ] !== undefined && f.te(cle) ? f.t(cle) : datesIsoEnTexte(valeur)
}

/** Libellé d'un champ : propre à l'historique, sinon celui de la fiche, sinon la clé. */
export const libelleChamp = (champ: string, f: FormateurHistorique): string => {
  for (const cle of [`historique.champ.${champ}`, `fiche.champ.${champ}`]) if (f.te(cle)) return f.t(cle)
  return champ
}

/** Libellé de l'action (use case) ; un code inconnu reste tel quel (jamais d'erreur d'affichage). */
export const libelleAction = (action: string, f: FormateurHistorique): string => (f.te(`historique.action.${action}`) ? f.t(`historique.action.${action}`) : action)

/**
 * « Motif / source » d'une modification (A3-3) : la source est le use case, le motif saisi vient en tête entre guillemets
 * (« Lot 3 décalé en 2028 » · réduction) ; une restauration de snapshot en cite le nom quand l'écran le connaît.
 */
export const sourceModification = (note: NoteApi | null, f: FormateurHistorique, nomSnapshot?: (id: string) => string | undefined): string => {
  if (note === null) return f.t('socle.cellule.vide')
  const source = note.snapshot === null ? libelleAction(note.action, f) : f.t('historique.source.restauration', { snapshot: nomSnapshot?.(note.snapshot) ?? note.snapshot })
  return note.motif === null ? source : f.t('historique.source.avec_motif', { motif: note.motif, source })
}
