import { err, ok, type Result } from './result.ts'
import { verifierTransition } from './cycles-de-vie.ts'
import type { ErreurMetier } from './erreur.ts'
import type { DecisionId } from './id.ts'
import { erreursLiens } from './couples.ts'
import { erreursLots } from './lots.ts'
import { erreursReleases } from './mises-en-production.ts'
import { erreurGapSurStrategique, erreursEnjeu, type NiveauxEnjeux } from './enjeux-okr.ts'
import type { Decision } from './objets/decision.ts'
import type { Objet } from './objets/index.ts'
import type { Initiative, StatutInitiative } from './objets/initiative.ts'
import type { Nc } from './objets/nc.ts'
import type { z } from 'zod'

/** RG-IEJ-02 : au plus 10 enjeux directs par initiative (à ajuster sans question). */
export const MAX_ENJEUX_DIRECTS = 10

type StatutIni = z.infer<typeof StatutInitiative>

/** ADR connus du domaine au moment du contrôle (fournis par l'index). */
export type ContexteCoherence = { readonly adrs: readonly Decision[]; readonly niveauxEnjeux?: NiveauxEnjeux }

/** Une décision bloquante est « tranchée » dès qu'elle n'est plus ni brouillon ni soumise. */
const NON_TRANCHES = ['brouillon', 'soumise'] as const

/** ADR bloquants liés à une initiative et pas encore tranchés. */
export const adrBloquantsNonTranches = (initiative: Pick<Initiative, 'id'>, adrs: readonly Decision[]): readonly DecisionId[] =>
  adrs
    .filter((adr) => (NON_TRANCHES as readonly string[]).includes(adr.statut))
    .filter((adr) => adr.liens.some((l) => l.type === 'decide_pour' && l.cible === initiative.id && l.bloquant))
    .map((adr) => adr.id)

/** ADR accepté qui accepte cet écart (la NC). */
const adrAcceptantNc = (nc: Pick<Nc, 'id'>, adrs: readonly Decision[]): Decision | undefined =>
  adrs.find((adr) => adr.statut === 'acceptee' && adr.liens.some((l) => l.type === 'accepte' && l.cible === nc.id))

const erreursInitiative = (initiative: Initiative, contexte: ContexteCoherence): ErreurMetier[] => {
  const erreurs: ErreurMetier[] = [...erreursLots(initiative), ...erreursReleases(initiative)]
  // RG-IEJ-02 : garde-fou sur le nombre d'enjeux directs (le doublon est déjà refusé pour tout lien).
  if (initiative.liens.filter((l) => l.type === 'sert').length > MAX_ENJEUX_DIRECTS) erreurs.push({ code: 'validation', chemin: 'liens', detail: 'trop_d_enjeux' })
  if (initiative.classement === 'transitoire' && initiative.classementEcheance === null) {
    erreurs.push({ code: 'initiative_transitoire_sans_echeance', initiative: initiative.id })
  }
  // UX-E24 : seule une initiative abandonnée porte le renvoi d'une fusion.
  if (initiative.fusion !== null && initiative.statut !== 'abandonnee') erreurs.push({ code: 'validation', chemin: 'fusion', detail: 'fusion_incoherente' })
  if (initiative.statut === 'decidee') {
    const bloquants = adrBloquantsNonTranches(initiative, contexte.adrs)
    if (bloquants.length > 0) erreurs.push({ code: 'adr_bloquant_non_tranche', initiative: initiative.id, adrs: bloquants })
  }
  return erreurs
}

const erreursNc = (nc: Nc, contexte: ContexteCoherence): ErreurMetier[] => {
  const erreurs: ErreurMetier[] = []
  if (nc.statut === 'acceptee' && adrAcceptantNc(nc, contexte.adrs) === undefined) {
    erreurs.push({ code: 'nc_acceptee_sans_adr', nc: nc.id })
  }
  if (nc.statut === 'en_remediation' && !nc.liens.some((l) => l.type === 'remediee_par')) {
    erreurs.push({ code: 'nc_remediation_sans_gap', nc: nc.id })
  }
  return erreurs
}

/** Seul un ADR accepte un écart : tout autre type de décision qui porte `accepte` est incohérent. */
const erreursDecision = (decision: Decision): ErreurMetier[] =>
  decision.typeDecision !== 'adr' && decision.liens.some((l) => l.type === 'accepte') ? [{ code: 'accepte_hors_adr', decision: decision.id }] : []

/**
 * Toutes les violations de cohérence d'un objet à l'enregistrement : liens (couples, doublons, soi-même),
 * initiative transitoire, initiative décidée avec ADR bloquant, NC acceptée ou en remédiation.
 * Le score de complétude n'intervient jamais ici : il est indicatif.
 */
export const erreursCoherence = (objet: Objet, contexte: ContexteCoherence): readonly ErreurMetier[] => {
  const erreurs: ErreurMetier[] = [...erreursLiens(objet)]
  if (objet.type === 'initiative') erreurs.push(...erreursInitiative(objet, contexte))
  if (objet.type === 'nc') erreurs.push(...erreursNc(objet, contexte))
  if (objet.type === 'decision') erreurs.push(...erreursDecision(objet))
  if (objet.type === 'enjeu') erreurs.push(...erreursEnjeu(objet, contexte.niveauxEnjeux))
  if (objet.type === 'gap' && contexte.niveauxEnjeux !== undefined) erreurs.push(...erreurGapSurStrategique(objet.liens, contexte.niveauxEnjeux))
  return erreurs
}

/** Variante `Result` : la première violation, ou l'objet intact. */
export const verifierCoherence = (objet: Objet, contexte: ContexteCoherence): Result<Objet, ErreurMetier> => {
  const [premiere] = erreursCoherence(objet, contexte)
  return premiere === undefined ? ok(objet) : err(premiere)
}

/**
 * Changement d'étape d'une initiative : transition autorisée, et `decidee` refusé tant qu'un ADR bloquant
 * lié n'est pas tranché. La complétude n'est jamais un critère (décision de l'architecte).
 */
export const verifierPassageInitiative = (
  initiative: Initiative,
  vers: StatutIni,
  contexte: ContexteCoherence,
): Result<StatutIni, ErreurMetier> => {
  const transition = verifierTransition('initiative', initiative.statut, vers)
  if (!transition.ok) return err(transition.erreur)
  if (vers === 'decidee') {
    const bloquants = adrBloquantsNonTranches(initiative, contexte.adrs)
    if (bloquants.length > 0) return err({ code: 'adr_bloquant_non_tranche', initiative: initiative.id, adrs: bloquants })
  }
  return ok(vers)
}
