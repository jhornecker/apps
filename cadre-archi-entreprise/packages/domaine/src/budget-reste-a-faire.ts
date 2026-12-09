import { z } from 'zod'
import { ExerciceId, IniId, type CampagneId } from './id.ts'
import { Pourcentage, trimestresDeExercice, type PasseTrimestre, type ResteAFaire } from './budget.ts'
import { repartirAuPlusFortReste } from './budget-arrondi.ts'
import { lireCampagneId, trimestresPeriode } from './budget-campagnes.ts'
import { debutDuReste, montantsInitiative, TRIMESTRES_HORIZON, type ContexteMontants, type InitiativeMontants, type MontantsInitiative } from './budget-montants.ts'
import { indexDe, trimestreDe, Trimestre } from './consolidation.ts'
import type { Exercice } from './objets/exercice.ts'
import type { PeriodeCampagne } from './budget.ts'
import { err, ok, type Result } from './result.ts'

// Reste à faire des initiatives retenues (UX-E04-F14, RG-RAF-01 à 10 ; LLD `docs/lld/UX-E04-F14.md`). Fonctions pures et déterministes.
// Saisie manuelle (Q5) : aucun calcul ne propose le reste à faire ; le passé (le plan jusqu'à l'arrêt, C5) est figé, le reste se répartit à parts égales.

/** Durée restante proposée à la saisie (Q3) : 1 à 8 trimestres ; un plan actuel plus long reste saisissable jusqu'à sa durée. */
export const DUREE_RESTANTE_MAX = 8

export const RefusResteAFaire = z.enum(['sans_trimestre', 'montant_invalide', 'duree_invalide'])
export type RefusResteAFaire = z.infer<typeof RefusResteAFaire>

export const SaisieResteAFaire = z.strictObject({
  /** Euros, ≥ 0 (arrondi à l'euro). */
  resteAFaire: z.number(),
  /** Trimestres, 1 à 8 (ou la durée du plan actuel si elle est plus longue). */
  dureeRestante: z.number().int(),
  featuresLivreesPct: Pourcentage.nullable(),
})
export type SaisieResteAFaire = z.infer<typeof SaisieResteAFaire>

const EtatResteAFaire = z.strictObject({ coutTotal: z.number(), partAnterieure: z.number(), buildExercice: z.number(), report: z.number(), fin: Trimestre.nullable() })

export const ApercuResteAFaire = z.strictObject({
  initiative: IniId,
  exercice: ExerciceId,
  arrete: Trimestre,
  passe: z.number(),
  /** Part du passé antérieure à l'exercice (« dont avant 2027 », Q2). */
  dontAnterieur: z.number(),
  coutTotal: z.number(),
  resteAuBudget: z.number(),
  resteAFaire: z.number(),
  dureeRestante: z.number().int(),
  dureeParDefaut: z.number().int(),
  dureeMax: z.number().int(),
  debutReste: Trimestre,
  parTrimestre: z.number(),
  featuresLivreesPct: Pourcentage.nullable(),
  coutTotalRevu: z.number(),
  ecart: z.number(),
  /** Coût revu égal au coût alloué à l'euro près (F20 : « inchangé »). */
  inchange: z.boolean(),
  /** Hausse d'au moins un euro : tracée comme un ajustement (F20, message de hausse). */
  hausse: z.boolean(),
  /** Durées restantes proposées (1 à `dureeMax`) et leur écart à la durée par défaut (« +1 », « −1 », 0 pour le plan). */
  durees: z.array(z.strictObject({ duree: z.number().int(), ecart: z.number().int() })),
  /** Revue courante (même arrêt) : ses valeurs servent de saisie par défaut (RG-RAF-08). */
  dejaRevue: z.boolean(),
  avant: EtatResteAFaire,
  apres: EtatResteAFaire,
  /** Huit trimestres de l'horizon (l'exercice et les quatre suivants), build avant et après. */
  trimestres: z.array(z.strictObject({ trimestre: Trimestre, avant: z.number(), apres: z.number() })).length(TRIMESTRES_HORIZON),
  refus: RefusResteAFaire.nullable(),
})
export type ApercuResteAFaire = z.infer<typeof ApercuResteAFaire>

const somme = (valeurs: readonly number[]): number => valeurs.reduce((a, b) => a + b, 0)

// --- Arrêt du passé (RG-RAF-02) ---

/** Le trimestre qui précède l'exercice : sans trimestre clos, seule la part antérieure est passée (« aujourd'hui », `k` = début de l'exercice). */
export const trimestreAvantExercice = (exercice: Pick<Exercice, 'annee' | 'debutMois'>): Trimestre => trimestreDe(indexDe(trimestresDeExercice(exercice.annee, exercice.debutMois)[0]) - 1)

/** RG-RAF-02 (clôture) : le dernier trimestre de la campagne de période. */
export const arreteDeCampagne = (exercice: Pick<Exercice, 'annee' | 'debutMois'>, periode: PeriodeCampagne): Trimestre =>
  trimestresPeriode(exercice, periode).at(-1) ?? trimestreAvantExercice(exercice)

/** RG-RAF-02 (fiche) : fin de la dernière campagne de période **clôturée** du portefeuille ; aucune : le trimestre qui précède l'exercice. */
export const arreteParDefaut = (exercice: Pick<Exercice, 'annee' | 'debutMois' | 'campagnes'>, portefeuille: string | null): Trimestre => {
  const fins = exercice.campagnes
    .filter((c) => c.periode !== 'annuelle' && c.etat === 'cloturee' && portefeuille !== null && c.portefeuilles.includes(portefeuille))
    .map((c) => indexDe(arreteDeCampagne(exercice, c.periode)))
  return fins.length === 0 ? trimestreAvantExercice(exercice) : trimestreDe(Math.max(...fins))
}

/** V14-4 : la campagne de clôture désignée doit être une campagne de période de cet exercice qui porte le portefeuille de l'initiative. */
export const campagneDArretValide = (exercice: Pick<Exercice, 'id' | 'campagnes'>, campagne: CampagneId, portefeuille: string | null): PeriodeCampagne | null => {
  const lu = lireCampagneId(campagne)
  if (lu.exercice !== exercice.id || lu.periode === 'annuelle') return null
  const c = exercice.campagnes.find((x) => x.periode === lu.periode)
  return c !== undefined && portefeuille !== null && c.portefeuilles.includes(portefeuille) ? lu.periode : null
}

// --- Passé, durée par défaut ---

/** RG-RAF-03, Q2 : la consommation courante jusqu'à `arrete` inclus, part antérieure comprise, en euros entiers (somme = arrondi du passé) ; trimestres à 0 omis. */
export const passeJusqua = (m: Pick<MontantsInitiative, 'phasage'>, arrete: Trimestre): PasseTrimestre[] => {
  const lignes = m.phasage.filter((l) => indexDe(l.trimestre) <= indexDe(arrete))
  const montants = repartirAuPlusFortReste(lignes.map((l) => Math.max(0, l.build)), 1)
  return lignes.flatMap((l, k) => ((montants[k] ?? 0) > 0 ? [{ trimestre: l.trimestre, montant: montants[k] ?? 0 }] : []))
}

/** Q3 : durée restante du plan actuel, étalement compris : du début du reste au dernier trimestre du phasage courant (au moins 1). */
export const dureeRestanteParDefaut = (m: Pick<MontantsInitiative, 'phasage' | 'debutEffectif'>, arrete: Trimestre): number => {
  if (m.debutEffectif === null) return 1
  const dernier = m.phasage.filter((l) => l.build > 1e-9).at(-1)
  const debutReste = debutDuReste(arrete, m.debutEffectif)
  return dernier === undefined ? 1 : Math.max(1, indexDe(dernier.trimestre) - debutReste + 1)
}

/** Durée restante saisissable au plus : 8, ou la durée du plan actuel si elle est plus longue. */
export const dureeRestanteMax = (dureeParDefaut: number): number => Math.max(DUREE_RESTANTE_MAX, dureeParDefaut)

// --- Revue ---

/** Ce qu'une revue écrit sur l'initiative (V14-2, V14-6, V14-7). */
export type EcritureResteAFaire = Pick<InitiativeMontants, 'coutTotalAlloue' | 'etalement' | 'dureeTrimestres'> & { readonly resteAFaire: ResteAFaire }

/**
 * RG-RAF-04 à 06 : l'écriture d'une revue arrêtée à `arrete`. Passé = consommation courante jusqu'à l'arrêt (revue précédente comprise, RG-RAF-08) ; coût revu
 * = passé + RAF ; `coutTotalAlloue` n'est écrit que si l'écart est d'au moins un euro (hausse ou baisse) ; `dureeTrimestres` = trimestres du début au début du
 * reste + durée restante ; l'étalement est annulé. Refus : `sans_trimestre` (non chiffrée ou sans début effectif), `montant_invalide`, `duree_invalide`.
 */
export const revoirResteAFaire = (i: InitiativeMontants, ctx: ContexteMontants, arrete: Trimestre, saisie: SaisieResteAFaire): Result<EcritureResteAFaire, RefusResteAFaire> => {
  const m = montantsInitiative(i, ctx)
  if (!m.chiffree || m.debutEffectif === null) return err('sans_trimestre')
  if (!Number.isFinite(saisie.resteAFaire) || saisie.resteAFaire < 0) return err('montant_invalide')
  const defaut = dureeRestanteParDefaut(m, arrete)
  const debutReste = debutDuReste(arrete, m.debutEffectif)
  const dureeTrimestres = debutReste - indexDe(m.debutEffectif) + saisie.dureeRestante
  if (saisie.dureeRestante < 1 || saisie.dureeRestante > dureeRestanteMax(defaut) || dureeTrimestres > 40) return err('duree_invalide')
  const passe = passeJusqua(m, arrete)
  const revu = somme(passe.map((l) => l.montant)) + Math.round(saisie.resteAFaire)
  const change = Math.abs(revu - m.coutTotalAlloue) >= 1
  return ok({
    resteAFaire: { exercice: ctx.exercice, arrete, passe, featuresLivreesPct: saisie.featuresLivreesPct },
    coutTotalAlloue: change ? revu : i.coutTotalAlloue,
    dureeTrimestres,
    etalement: null,
  })
}

const etatDe = (m: MontantsInitiative): z.infer<typeof EtatResteAFaire> => ({
  coutTotal: m.coutTotalAlloue, partAnterieure: m.partAnterieure, buildExercice: m.buildExercice, report: m.report, fin: m.finEffective,
})

/**
 * L'aperçu « avant / après » d'une revue, partagé par la fiche, la clôture et la commande. Sans saisie : la revue courante de même arrêt si elle existe
 * (RAF = reste au budget, durée = celle du plan), sinon RAF = reste au budget et durée du plan actuel (Q3). Refus : `apres` = `avant`.
 */
export const apercuResteAFaire = (i: InitiativeMontants, ctx: ContexteMontants, arrete: Trimestre, saisie: Partial<SaisieResteAFaire> = {}): ApercuResteAFaire => {
  const m = montantsInitiative(i, ctx)
  const debut = m.debutEffectif ?? ctx.trimestres[0]
  const passeLignes = passeJusqua(m, arrete)
  const passe = somme(passeLignes.map((l) => l.montant))
  const dontAnterieur = somme(passeLignes.filter((l) => indexDe(l.trimestre) < indexDe(ctx.trimestres[0])).map((l) => l.montant))
  const resteAuBudget = m.coutTotalAlloue - passe
  const dureeParDefaut = dureeRestanteParDefaut(m, arrete)
  const revueCourante = i.resteAFaire ?? null
  const dejaRevue = revueCourante !== null && revueCourante.arrete === arrete && revueCourante.exercice === ctx.exercice
  const choisie: SaisieResteAFaire = {
    resteAFaire: saisie.resteAFaire ?? Math.max(0, Math.round(resteAuBudget)),
    dureeRestante: saisie.dureeRestante ?? dureeParDefaut,
    featuresLivreesPct: saisie.featuresLivreesPct !== undefined ? saisie.featuresLivreesPct : dejaRevue ? revueCourante.featuresLivreesPct : null,
  }
  const ecriture = revoirResteAFaire(i, ctx, arrete, choisie)
  const apres = ecriture.ok ? montantsInitiative({ ...i, ...ecriture.valeur }, ctx) : m
  const premier = indexDe(ctx.trimestres[0])
  const horizon = Array.from({ length: TRIMESTRES_HORIZON }, (_, k) => trimestreDe(premier + k))
  const buildDe = (x: MontantsInitiative, t: Trimestre): number => x.phasage.find((l) => l.trimestre === t)?.build ?? 0
  const revu = passe + Math.round(choisie.resteAFaire)
  return {
    initiative: i.id, exercice: ctx.exercice, arrete, passe, dontAnterieur, coutTotal: m.coutTotalAlloue, resteAuBudget, resteAFaire: Math.round(choisie.resteAFaire),
    dureeRestante: choisie.dureeRestante, dureeParDefaut, dureeMax: dureeRestanteMax(dureeParDefaut), debutReste: trimestreDe(debutDuReste(arrete, debut)),
    parTrimestre: choisie.dureeRestante > 0 ? Math.round(choisie.resteAFaire) / choisie.dureeRestante : 0, featuresLivreesPct: choisie.featuresLivreesPct,
    coutTotalRevu: revu, ecart: revu - m.coutTotalAlloue, inchange: Math.abs(revu - m.coutTotalAlloue) < 1, hausse: revu - m.coutTotalAlloue >= 1,
    durees: Array.from({ length: dureeRestanteMax(dureeParDefaut) }, (_, k) => ({ duree: k + 1, ecart: k + 1 - dureeParDefaut })), dejaRevue, avant: etatDe(m), apres: etatDe(apres),
    trimestres: horizon.map((t) => ({ trimestre: t, avant: buildDe(m, t), apres: buildDe(apres, t) })),
    refus: ecriture.ok ? null : ecriture.erreur,
  }
}

// --- Initiatives à revoir à la clôture (RG-RAF-09) ---

export type LigneARevoir = {
  readonly initiative: IniId
  readonly campagneRetenue: CampagneId | null
  readonly demarrage: Trimestre | null
  readonly resteAFaire: ResteAFaire | null
  readonly montants: Pick<MontantsInitiative, 'finEffective'>
}

/**
 * RG-RAF-09 : retenues dans une campagne de l'exercice, datées, démarrées au plus tard à l'arrêt et finies après, ou déjà revues sur l'exercice.
 * Une initiative non datée n'a rien à revoir.
 */
export const aRevoir = <L extends LigneARevoir>(lignes: readonly L[], exercice: ExerciceId, arrete: Trimestre): L[] =>
  lignes.filter((l) => {
    if (l.campagneRetenue === null || lireCampagneId(l.campagneRetenue).exercice !== exercice || l.demarrage === null) return false
    if (l.resteAFaire !== null && l.resteAFaire.exercice === exercice) return true
    return indexDe(l.demarrage) <= indexDe(arrete) && l.montants.finEffective !== null && indexDe(l.montants.finEffective) > indexDe(arrete)
  })
