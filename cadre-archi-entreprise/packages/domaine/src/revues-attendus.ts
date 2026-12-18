import type { Result } from './result.ts'
import { err, ok } from './result.ts'
import type { ErreurMetier } from './erreur.ts'
import type { Initiative } from './objets/initiative.ts'
import type { TypeRevue } from './parametrage-validation.ts'
import type { AttenduRevue, RevueEngagement } from './revues-engagement.ts'
import { revueTranchee } from './revues-lecture.ts'
import { refusRevue } from './revues-regles.ts'
import { indexDe, trimestreDeDate } from './consolidation.ts'
import type { DateIso } from './temps.ts'
import { statutValeurDeclaree, type StatutAttendu } from './validation.ts'
import { etatQualification } from './wizards-porteur.ts'

// Attendus d'une revue (UX-E21, LLD § 2.5, tableau « la seule référence ») : un attendu que Cadre peut constater se coche tout seul et n'est plus
// déclarable à la main ; seul `cadrage` reste manuel. Un attendu d'architecture partiel à cause d'un avis « avec réserves » peut être forcé (RG-REV-23).

/** Attendus calculés par le code, par type de revue : ils ne se déclarent pas. */
export const ATTENDUS_DERIVES: Readonly<Record<TypeRevue, readonly string[]>> = {
  a: ['valeur', 'valeur_declaree', 'complexite', 'portefeuille_origine', 'lots', 'macro_chiffrage', 'archi_simple'],
  b: ['valeur', 'valeur_declaree', 'complexite', 'portefeuille_origine', 'lots', 'macro_chiffrage', 'charge_transverse', 'hld', 'analyse_secu', 'conformite', 'avis_da', 'cadrage', 'qualification', 'objectifs'],
  intermediaire: ['budget_propose', 'avancement_lots', 'raf_reestime'],
}

/**
 * RG-PB-02 : sans porte A franchie, les attendus de la demande d'opportunité et de la porte A s'ajoutent, en tête, à ceux de la porte B (« le trou est accepté
 * sur le passage, jamais sur le contenu »). Sans doublon ; la porte A seule et la porte B après une porte A franchie ne changent pas.
 */
export const ATTENDUS_DE_A_SUR_B = ['qualification', 'valeur', 'objectifs', 'complexite', 'macro_chiffrage'] as const
export const attendusDeLaPreparation = (type: TypeRevue, attendusParametres: readonly string[], porteANonFranchie: boolean): readonly string[] =>
  type === 'b' && porteANonFranchie ? [...ATTENDUS_DE_A_SUR_B, ...attendusParametres.filter((c) => !(ATTENDUS_DE_A_SUR_B as readonly string[]).includes(c))] : attendusParametres

/** Attendus d'architecture, les seuls forçables. */
export const ATTENDUS_FORCABLES = ['archi_simple'] as const

type InitiativeAttendus = Pick<Initiative, 'qualification' | 'sponsor' | 'categorie' | 'dureeTrimestres' | 'valeur' | 'wsjf' | 'complexite' | 'complexiteProposee' | 'portefeuille' | 'origine' | 'lots' | 'sousEnveloppes' | 'documentsGouvernance' | 'resteAFaire' | 'noteCadrage' | 'liens'>

export type ContexteAttendus = {
  readonly aujourdhui: DateIso
  /** Exercice de la revue du reste à faire attendue ; absent : n'importe lequel. */
  readonly exercice?: string | null
  /** Extension Budget active : sans elle, seule la durée de la demande compte. */
  readonly budgetActif: boolean
  /** Trimestre de début des lots (`AAAA-Tn`) d'après les dates de l'initiative et de ses lots ; absent : l'avancement des lots n'est pas évalué (fourni). */
  readonly debutsLots?: Readonly<Record<string, string>>
  /** Enjeux servis par l'initiative, en direct ou par un gap (calculés à la lecture) : attendu `objectifs`. Absent : 0. */
  readonly enjeuxServis?: number
}

/** Cadrage : un document lié, ou une note avec périmètre et au moins un enjeu servi en direct (C4) ; partiel si l'un des deux manque. */
const cadrageAttendu = (i: Pick<Initiative, 'documentsGouvernance' | 'noteCadrage' | 'liens'>): StatutAttendu => {
  if (i.documentsGouvernance.cadrage !== null) return 'fourni'
  const note = i.noteCadrage !== undefined
  const enjeu = i.liens.some((l) => l.type === 'sert' && String(l.cible).startsWith('ENJ-'))
  return statut(note && enjeu, note || enjeu)
}
const statut = (fournie: boolean, partielle: boolean): StatutAttendu => (fournie ? 'fourni' : partielle ? 'partiel' : 'non_demarre')

/** `qualification` : fourni à 10 sur 10, partiel dès une réponse (`etatQualification`, la seule source du « n sur 10 »). */
const qualificationAttendue = (i: Pick<Initiative, 'qualification' | 'sponsor' | 'categorie'>): StatutAttendu => {
  const { repondues, total } = etatQualification(i)
  return repondues >= total ? 'fourni' : repondues > 0 ? 'partiel' : 'non_demarre'
}

const coutSaisi = (i: Pick<Initiative, 'sousEnveloppes'>): boolean => i.sousEnveloppes.some((s) => s.montant > 0)

/** Un attendu dérivé de la revue est-il déclarable à la main ? Non : le serveur refuse `renseignerAttendu` (`attendu_derive`). */
export const attenduDerive = (type: TypeRevue, code: string): boolean => ATTENDUS_DERIVES[type].includes(code)

export const refusDeclaration = (revue: Pick<RevueEngagement, 'id' | 'type'>, code: string): ErreurMetier | null => (attenduDerive(revue.type, code) ? refusRevue('attendu_derive', revue.id, code) : null)

/** Faits d'architecture lus sur la revue : l'avis de la Design Authority et les documents de gouvernance liés. */
const faitsArchi = (i: InitiativeAttendus, revue: Pick<RevueEngagement, 'avis'>) => ({
  favorable: revue.avis === 'favorable',
  reserves: revue.avis === 'avec_reserves',
  hld: i.documentsGouvernance.hld !== null,
  secu: i.documentsGouvernance.securite !== null,
})

const avancementLotsAJour = (i: Pick<Initiative, 'lots'>, c: ContexteAttendus): boolean => {
  const courant = indexDe(trimestreDeDate(c.aujourdhui))
  return i.lots.every((l) => l.statut !== 'planifie' || (c.debutsLots?.[l.id] ?? null) === null || indexDe(c.debutsLots?.[l.id] ?? '') >= courant)
}

/**
 * Statut calculé des attendus de la revue (§ 2.5), **sans** les forçages. Rend uniquement les codes que le code sait constater pour le type :
 * `valeur`, `valeur_declaree`, `complexite`, `portefeuille_origine`, `lots` (inchangés) ; A : `macro_chiffrage` (coût saisi), `archi_simple` (avis favorable, partiel
 * avec réserves) ; B : `chiffrage_ferme` (budget proposé : durée, et montant avec Budget ; partiel si un seul), `charge_transverse` (coût saisi), `hld` et `analyse_secu` (document
 * lié **et** avis favorable ; partiel si un seul, ou avis avec réserves) ; intermédiaire : `budget_propose` (écart demandé, ou motif « arbitrage » sans argent, fourni d'office, T9),
 * `avancement_lots` (aucun lot « planifié » dont le début est passé), `raf_reestime` (reste à faire revu).
 */
export const attendusDeriveRevue = (i: InitiativeAttendus, revue: Pick<RevueEngagement, 'type' | 'budgetPropose' | 'motif' | 'avis'>, c: ContexteAttendus): Readonly<Record<string, StatutAttendu>> => {
  const faits = faitsArchi(i, revue)
  const ecart = revue.budgetPropose?.ecart
  const commun: Record<string, StatutAttendu> = {
    valeur: statut(i.valeur.valeurAttendue !== null, i.valeur.cout !== null || coutSaisi(i)),
    valeur_declaree: statutValeurDeclaree(i),
    complexite: statut(i.complexite !== null, i.complexiteProposee !== null),
    portefeuille_origine: statut(i.portefeuille !== null && i.origine !== null, i.portefeuille !== null || i.origine !== null),
    lots: i.lots.length > 0 ? 'fourni' : 'non_demarre',
  }
  if (revue.type === 'a') return { ...commun, macro_chiffrage: statut(coutSaisi(i), false), archi_simple: statut(faits.favorable, faits.reserves) }
  if (revue.type === 'b') {
    // Porte B explicite (15 déc.) : le macro chiffrage est coché dès qu'un montant et une durée sont saisis dans Planning et budget ; le HLD, le formulaire sécurité et la note
    // de cadrage dès que leur lien existe (plus d'attente de l'avis) ; l'avis de la Design Authority est sa propre ligne, cochée une fois l'avis rendu.
    const duree = i.dureeTrimestres !== null
    return {
      ...commun,
      macro_chiffrage: statut(coutSaisi(i) && duree, coutSaisi(i) || duree),
      charge_transverse: statut(coutSaisi(i), false),
      hld: statut(faits.hld, false),
      analyse_secu: statut(faits.secu, false),
      conformite: statut(i.documentsGouvernance.conformite !== null, false),
      cadrage: cadrageAttendu(i),
      qualification: qualificationAttendue(i),
      objectifs: statut((c.enjeuxServis ?? 0) > 0, false),
      avis_da: statut(revue.avis !== null, false),
    }
  }
  const montant = ecart?.montant != null
  const reste = i.resteAFaire !== null && (c.exercice == null || i.resteAFaire.exercice === c.exercice)
  return {
    budget_propose: statut(montant || revue.motif === 'arbitrage', ecart?.dureeTrimestres != null),
    avancement_lots: avancementLotsAJour(i, c) ? 'fourni' : 'partiel',
    raf_reestime: reste ? 'fourni' : 'non_demarre',
  }
}

/** Un forçage est-il possible *maintenant* ? Seulement un attendu d'architecture partiel à cause d'un avis « avec réserves » (pas un document manquant). */
export const forcageApplicable = (_i: InitiativeAttendus, revue: Pick<RevueEngagement, 'type' | 'avis'>, code: string): boolean => {
  if (revue.avis !== 'avec_reserves') return false
  // Porte B explicite : HLD et formulaire sécurité se cochent sur le lien seul, plus d'attente de l'avis : plus rien à forcer côté B.
  return code === 'archi_simple' && revue.type === 'a'
}

export type AttenduEvalue = { readonly code: string; readonly statut: StatutAttendu; readonly auto: boolean; readonly force: boolean; readonly note: string | null }

/**
 * Statut effectif d'un attendu : calculé quand il est dérivé ; **forcé** (`fourni`) si un forçage rangé dans la revue est encore applicable : il tombe de lui-même
 * quand l'avis devient défavorable ou favorable (RG-REV-23) ; sinon le statut déclaré à la main (`cadrage`), « non démarré » par défaut.
 */
export const statutEffectifAttendu = (i: InitiativeAttendus, revue: RevueEngagement, code: string, derives: Readonly<Record<string, StatutAttendu>>): AttenduEvalue => {
  const declare = revue.attendus.find((a) => a.code === code)
  const calcule = derives[code]
  if (calcule === undefined) return { code, statut: declare?.statut ?? 'non_demarre', auto: false, force: false, note: declare?.note ?? null }
  const force = declare?.force === true && calcule === 'partiel' && forcageApplicable(i, revue, code)
  return { code, statut: force ? 'fourni' : calcule, auto: true, force, note: declare?.note ?? null }
}

/** Statut effectif de chaque attendu demandé (paramétrage du type), dérivés, forçages et déclarés ensemble. */
export const attendusEvalues = (i: InitiativeAttendus, revue: RevueEngagement, attendus: readonly string[], c: ContexteAttendus): readonly AttenduEvalue[] => {
  const derives = attendusDeriveRevue(i, revue, c)
  return attendus.map((code) => statutEffectifAttendu(i, revue, code, derives))
}

export type ScoreRevue = { readonly fournis: number; readonly total: number; readonly pourcent: number }

/** Score de complétude (indicatif, RG-GAT-04) : fournis sur total ; une revue tranchée se lit dans son instantané (D20). */
export const scoreRevue = (i: InitiativeAttendus, revue: RevueEngagement, attendus: readonly string[], c: ContexteAttendus): ScoreRevue => {
  const lus = revueTranchee(revue) && revue.instantane !== null ? attendus.map((code) => revue.instantane?.attendus.find((a) => a.code === code)?.statut ?? 'non_demarre') : attendusEvalues(i, revue, attendus, c).map((a) => a.statut)
  const fournis = lus.filter((s) => s === 'fourni').length
  return { fournis, total: attendus.length, pourcent: attendus.length === 0 ? 100 : Math.round((fournis * 100) / attendus.length) }
}

/**
 * Forcer un attendu (RG-REV-23, commande `forcerAttendu`, architecte) : seulement `archi_simple`, `hld` ou `analyse_secu`, seulement tant que la revue n'est pas tranchée,
 * seulement si le « partiel » vient d'un avis avec réserves, avec un motif obligatoire. Le forçage est rangé dans la revue (`force`, motif, auteur, date).
 */
export const forcerAttendu = (
  i: InitiativeAttendus,
  revue: RevueEngagement,
  code: string,
  motif: string,
  par: string,
  le: DateIso,
  c: ContexteAttendus,
): Result<RevueEngagement, ErreurMetier> => {
  if (!(ATTENDUS_FORCABLES as readonly string[]).includes(code)) return err(refusRevue('forcage_interdit', revue.id, code))
  if (revueTranchee(revue)) return err(refusRevue('revue_tranchee', revue.id))
  const texte = motif.trim()
  if (texte === '' || texte.length > 500) return err(refusRevue('forcage_sans_motif', revue.id, code))
  if (attendusDeriveRevue(i, revue, c)[code] !== 'partiel' || !forcageApplicable(i, revue, code)) return err(refusRevue('forcage_sans_cause', revue.id, code))
  const force: AttenduRevue = { code, statut: 'fourni', note: null, force: true, motif: texte, par, le }
  return ok({ ...revue, attendus: [...revue.attendus.filter((a) => a.code !== code), force] })
}
