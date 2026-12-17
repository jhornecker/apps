/**
 * Affichage d'une saisie proposée par l'assistant (UX-E13-L1) : une `ValeurAfficheeApi` typée par le serveur devient un texte (Intl, i18n),
 * jamais un libellé du serveur. Aucune règle : droits, gestes, alertes et valeurs viennent du serveur.
 */
import type { CorrespondanceVueApi, ModificationVueApi, SignalSaisieApi, ValeurAfficheeApi } from '~/utils/chat'
import { messageErreur } from '~/utils/erreurs'
import { lireTrimestre } from '~/utils/trimestres'

export type FormateurSaisie = {
  readonly t: (cle: string, parametres?: Record<string, unknown>) => string
  readonly te: (cle: string) => boolean
  readonly n: (valeur: number, format: string) => string
  readonly d: (valeur: Date, format: string) => string
  /** Libellé d'un portefeuille (paramétrage) à partir de son code. */
  readonly portefeuille: (code: string) => string
}

/** Libellé d'un champ de saisie : `chat.champ` (propre à la saisie), sinon `fiche.champ`, sinon la clé. */
export const libelleChampSaisie = (champ: string, f: Pick<FormateurSaisie, 't' | 'te'>): string => {
  for (const cle of [`chat.champ.${champ}`, `fiche.champ.${champ}`]) if (f.te(cle)) return f.t(cle)
  return champ
}

/** Espaces de traduction des codes neutres d'un champ ; un code sans traduction reste tel quel. */
const ESPACES: Readonly<Record<string, (type: string) => readonly string[]>> = {
  // La priorité d'un gap (basse, moyenne, haute) a sa liste propre ; celle d'une initiative est P1 à P3.
  priorite: (type) => [type === 'gap' ? 'code.priorite' : 'code.priorite_initiative'],
  statutBudget: () => ['budget.statut'],
  statut: (type) => [`statut.${type}`],
  origine: () => ['code.origine'],
  criticite: () => ['code.criticite'],
  gravite: () => ['code.gravite'],
  source: () => ['code.source'],
  categorie: () => ['choix.categorie', 'code.categorie'],
  confiance: () => ['code.confiance'],
  taille: () => ['code.taille'],
  nature: () => ['code.nature'],
  hebergement: () => ['code.hebergement'],
  famille: () => ['code.famille'],
  niveau: () => ['code.niveau'],
  force: () => ['code.force'],
  verification: () => ['code.verification'],
  typeDecision: () => ['code.type_decision'],
  typeInstance: () => ['code.type_instance'],
  organe: () => ['code.instance'],
  fonctionTransverse: () => ['budget.transverse'],
}

export const texteCode = (champ: string, type: string, code: string, f: FormateurSaisie): string => {
  if (champ === 'portefeuille') return f.portefeuille(code)
  for (const espace of ESPACES[champ]?.(type) ?? []) if (f.te(`${espace}.${code}`)) return f.t(`${espace}.${code}`)
  return code
}

const traduit = (espace: string, code: string, f: FormateurSaisie): string => (f.te(`${espace}.${code}`) ? f.t(`${espace}.${code}`) : code)
const montant = (euros: number, f: FormateurSaisie): string => f.n(euros, 'montant')

export const texteTrimestre = (trimestre: string, f: FormateurSaisie): string => {
  const lu = lireTrimestre(trimestre)
  return lu === undefined ? trimestre : f.t('budget.trimestre', { rang: lu.rang, annee: lu.annee })
}

/** Une valeur en une ou plusieurs lignes de texte (les références, qui portent un lien d'ID, sont rendues par le composant). */
export const lignesValeur = (v: ValeurAfficheeApi, champ: string, type: string, f: FormateurSaisie): readonly string[] => {
  switch (v.genre) {
    case 'vide': return [f.t('chat.modification.vide')]
    case 'texte': return [v.texte]
    case 'texte_long': return [f.t('chat.modification.texte_long', { extrait: v.extrait, longueur: v.longueur })]
    case 'code': return [texteCode(champ, type, v.code, f)]
    case 'codes': return [v.codes.map((c) => texteCode(champ, type, c, f)).join(', ')]
    case 'nombre': return [f.n(v.nombre, 'decimal')]
    case 'montant': return [montant(v.euros, f)]
    case 'trimestre': return [texteTrimestre(v.trimestre, f)]
    case 'date': return [f.d(new Date(v.date), 'court')]
    case 'liste': return v.elements.length === 0 ? [f.t('chat.modification.vide')] : [...v.elements]
    case 'sous_enveloppes': return v.lignes.map((l) => f.t('chat.modification.sous_enveloppe', { nature: traduit('budget.nature', l.nature, f), source: traduit('budget.source', l.source, f), montant: montant(l.montant, f) }))
    case 'run': return [f.t('chat.modification.run', { montant: montant(v.annuel, f), nature: traduit('budget.run_nature', v.nature, f), debut: traduit('budget.run_debut', v.debut, f) })]
    case 'reference': return [v.titre === null ? v.id : `${v.id} · ${v.titre}`]
    case 'pourcentages': return v.lignes.length === 0 ? [f.t('chat.modification.vide')] : v.lignes.map((l) => f.t('chat.modification.pourcentage', { fonction: texteCode('fonctionTransverse', type, l.code, f), pourcentage: l.pourcentage === null ? f.t('chat.modification.retire') : `${f.n(l.pourcentage, 'decimal')} %` }))
    case 'repartition': return v.lignes.length === 0 ? [f.t('chat.modification.vide')] : [...v.lignes.map((l) => f.t('chat.modification.trimestre_montant', { trimestre: texteTrimestre(l.trimestre, f), montant: l.montant === null ? f.t('chat.modification.prevu_origine') : montant(l.montant, f) })), f.t('chat.modification.total', { montant: montant(v.total, f) })]
  }
}

/**
 * Une alerte qui dit un vrai problème (5e passe Haiku, C10) : « relisez-la » (`fondee_sur_donnees`) n'est qu'un rappel de prudence, il reste affiché
 * mais ne fait pas dire « quand même » au bouton.
 */
const RAPPELS: ReadonlySet<string> = new Set(['fondee_sur_donnees'])
export const avecAlerteReelle = (alertes: readonly Pick<SignalSaisieApi, 'code'>[]): boolean => alertes.some((a) => !RAPPELS.has(a.code))

/** Libellé du « oui » : « enregistrer quand même » dès qu'une alerte réelle accompagne la proposition (le serveur ne bloque pas, il prévient). */
export const cleOui = (m: ModificationVueApi): string => (avecAlerteReelle(m.alertes) ? 'chat.modification.oui_quand_meme' : 'chat.modification.oui')

/**
 * Paramètres d'un signal ou d'une note (le code neutre est traduit, jamais montré) : `portefeuille` par le paramétrage, `champ` par son libellé,
 * `statut` par l'espace de statut du type, `code` par l'espace du champ (celui du signal, sinon `champCourant`, le champ de la ligne).
 */
export const parametresSignal = (parametres: Readonly<Record<string, string | number>>, f: FormateurSaisie, type: string, champCourant = ''): Record<string, string | number> => {
  const champ = typeof parametres['champ'] === 'string' ? parametres['champ'] : champCourant
  const traduire = (k: string, v: string | number): string | number => {
    if (typeof v !== 'string') return v
    if (k === 'portefeuille') return f.portefeuille(v)
    // Plusieurs portefeuilles (masse, UX-E13-L4) : codes séparés par une virgule, chacun traduit par le paramétrage.
    if (k === 'portefeuilles') return v.split(',').map((x) => f.portefeuille(x.trim())).join(f.t('chat.resultat.separateur'))
    if (k === 'champ') return libelleChampSaisie(v, f)
    if (k === 'statut') return texteCode('statut', type, v, f)
    if (k === 'code') return texteCode(champ, type, v, f)
    return v
  }
  return Object.fromEntries(Object.entries(parametres).map(([k, v]) => [k, traduire(k, v)]))
}

/** Texte d'un signal (alerte, information) ou d'une note de ligne : `chat.modification.signal.<code>` avec ses paramètres traduits. */
export const texteSignal = (s: SignalSaisieApi, type: string, f: FormateurSaisie, champCourant = ''): string =>
  f.t(`chat.modification.signal.${s.code}`, parametresSignal(s.parametres, f, type, champCourant))

/** Raison d'un refus (étape du bilan, échec d'une proposition) : le détail ou le code connu, sinon le message générique ; jamais le texte brut du serveur. */
export const raisonEchec = (erreur: { code: string; chemin?: string | undefined; detail?: string | undefined } | null, f: Pick<FormateurSaisie, 't' | 'te'>): string =>
  messageErreur({ data: { erreur: erreur ?? {} } }, f.t, f.te)

/** Libellé d'une valeur existante offerte par une question de correspondance : le même texte que sur la carte (`texteCode`), jamais un libellé du serveur. */
export const libelleExistante = (c: Pick<CorrespondanceVueApi, 'champ' | 'type'>, code: string, f: FormateurSaisie): string => texteCode(c.champ, c.type, code, f)
