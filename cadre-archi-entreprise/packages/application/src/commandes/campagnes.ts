import {
  ajouterPortefeuilles, annuler, CampagneId, estRetenueSurExercice, CodeParametre, campagneDeRetenue, contexteMontants, controlerRetenue, err, ExerciceId, idCampagne, IniId, lireCampagneId, montantsInitiative,
  modifierReglagesCampagne, NatureCampagne, ok, ouvrir, periodeDepuis, retenir, rouvrir, type Exercice, type Initiative, type PeriodeCampagne, type Result,
} from '@cadre/domaine'
import { z } from 'zod'
import { exigerBudget } from '../extensions.ts'
import type { LecteurParametragePortefeuilles } from '../ports/parametrage-portefeuilles.ts'
import { exerciceDeCampagne, repriseProposee, type InitiativeCitee } from '../requetes/campagnes.ts'
import { lireExerciceIndex } from '../requetes/budget-initiative.ts'
import { exerciceCalcul } from '../requetes/tjm-exercice.ts'
import { tousVisibles } from '../requetes/commun.ts'
import { autoriser } from '../securite/autoriser.ts'
import type { Action } from '../securite/permissions.ts'
import { invalide, modifierInitiative } from './budget-initiative.ts'
import { charger, ecrireObjet, enEcriture, noteAction, preparer, validation, type DepsEcriture, type ErreurCommande } from './commun.ts'
import { empreinteObjet } from './empreinte.ts'

// Campagnes de l'exercice (UX-E04-F11) et retenue par campagne (UX-E04-F12). LLD `docs/lld/UX-E04-F11.md`, `UX-E04-F12.md`.
// Le mode Édition est un masque d'affichage (F03) : le serveur contrôle rôle, extension, exercice ouvert et empreinte.

export type DepsCampagnes = DepsEcriture & { portefeuilles?: LecteurParametragePortefeuilles | undefined }

const Empreinte = z.string().min(1).max(64).optional()
const Portefeuilles = z.array(CodeParametre).max(100)
const Motif = z.string().trim().min(1).max(500)

const EntreeOuvrir = z
  .strictObject({
    exercice: ExerciceId,
    empreinte: Empreinte,
    nature: NatureCampagne,
    /** Rang (1 à 4) du premier trimestre : obligatoire pour une campagne de période ; l'annuelle commence au premier. */
    debut: z.number().int().min(1).max(4).optional(),
    dureeTrimestres: z.number().int().min(1).max(4).optional(),
    portefeuilles: Portefeuilles.optional(),
  })
  .refine((e) => e.nature === 'annuelle' || e.debut !== undefined, { path: ['debut'], message: 'debut_requis' })
export type EntreeOuvrirCampagne = z.input<typeof EntreeOuvrir>
const EntreeModifier = z
  .strictObject({
    campagne: CampagneId,
    empreinte: Empreinte,
    nature: NatureCampagne,
    debut: z.number().int().min(1).max(4).optional(),
    dureeTrimestres: z.number().int().min(1).max(4).optional(),
    portefeuilles: Portefeuilles.optional(),
  })
  .refine((e) => e.nature === 'annuelle' || e.debut !== undefined, { path: ['debut'], message: 'debut_requis' })
export type EntreeModifierCampagne = z.input<typeof EntreeModifier>
const EntreeAjouter = z.strictObject({ campagne: CampagneId, empreinte: Empreinte, portefeuilles: Portefeuilles.min(1) })
export type EntreeAjouterPortefeuilleACampagne = z.input<typeof EntreeAjouter>
const EntreeAnnuler = z.strictObject({ campagne: CampagneId, empreinte: Empreinte })
export type EntreeAnnulerOuvertureCampagne = z.input<typeof EntreeAnnuler>
/** Un motif vide ou blanc vaut absent (V11-10 : motif facultatif). */
const EntreeRouvrir = z.strictObject({ campagne: CampagneId, empreinte: Empreinte, motif: z.preprocess((v) => (typeof v === 'string' && v.trim() === '' ? undefined : v), Motif.optional()) })
export type EntreeRouvrirCampagne = z.input<typeof EntreeRouvrir>
const EntreeRetenir = z.strictObject({ id: IniId, campagne: CampagneId, empreinte: Empreinte })
export type EntreeRetenirDansCampagne = Omit<z.input<typeof EntreeRetenir>, 'id'> & { id: IniId }
const EntreeRetirer = z.strictObject({ id: IniId, empreinte: Empreinte })
export type EntreeRetirerDeCampagne = Omit<z.input<typeof EntreeRetirer>, 'id'> & { id: IniId }
const EntreeReprendre = z
  .strictObject({ exercice: ExerciceId, initiatives: z.array(IniId).min(1).max(200) })
  .refine((e) => new Set(e.initiatives).size === e.initiatives.length, { path: ['initiatives'], message: 'doublon' })
export type EntreeReprendreEngagees = z.input<typeof EntreeReprendre>

/** Premier problème de l'entrée ; une règle propre (`refine`) donne son détail (`debut_requis`, `doublon`), sinon `valeur_invalide`. */
const premierProbleme = (erreur: z.ZodError): ErreurCommande => {
  const probleme = erreur.issues[0]
  return validation(probleme?.path.join('.') ?? '', probleme?.code === 'custom' ? probleme.message : 'valeur_invalide')
}

/** Les codes inconnus du paramétrage des portefeuilles (contrôle fait seulement quand le paramétrage est fourni, comme `definirParametresPortefeuilleExercice`). */
const portefeuilleInconnu = async (deps: DepsCampagnes, codes: readonly string[]): Promise<Result<null, ErreurCommande>> => {
  if (deps.portefeuilles === undefined || codes.length === 0) return ok(null)
  const connus = new Set((await deps.portefeuilles.lire()).parametrage.portefeuilles.map((p) => p.code))
  return codes.every((c) => connus.has(c)) ? ok(null) : err(validation('portefeuilles', 'portefeuille_inconnu'))
}

/**
 * Garde commune des commandes de campagne sur l'exercice : rôle, extension, entrée valide (avant tout chargement), puis sous le verrou : exercice lu dans le
 * dépôt, refus s'il est clos, empreinte, règle du domaine, écriture historisée avec la note de l'action.
 */
const modifierCampagnes = async (
  deps: DepsCampagnes, action: Action, objet: string, entree: Result<{ readonly exercice: ExerciceId; readonly empreinte?: string | undefined }, ErreurCommande>,
  transformer: (e: Exercice) => Promise<Result<Exercice, ErreurCommande>> | Result<Exercice, ErreurCommande>, motif?: string,
): Promise<Result<Exercice, ErreurCommande>> => {
  const acces = autoriser(deps, action, objet)
  if (!acces.ok) return acces
  const active = exigerBudget(deps)
  if (!active.ok) return active
  if (!entree.ok) return entree
  const { exercice: id, empreinte } = entree.valeur
  return enEcriture(async () => {
    const charge = await charger(deps.depot, id, 'exercice')
    if (!charge.ok) return charge
    if (charge.valeur.statut === 'clos') return err({ code: 'etat_incompatible', id: charge.valeur.id, statut: charge.valeur.statut })
    if (empreinte !== undefined && empreinte !== empreinteObjet(charge.valeur)) return err({ code: 'conflit_modification', id: charge.valeur.id })
    const modifie = await transformer(charge.valeur)
    if (!modifie.ok) return modifie
    if (modifie.valeur === charge.valeur) return ok(charge.valeur)
    const prepare = await preparer(deps, modifie.valeur, acces.valeur.id)
    if (!prepare.ok) return prepare
    const ecrit = await ecrireObjet(deps, prepare.valeur, acces.valeur.id, noteAction(action, motif === undefined ? {} : { motif }))
    return ecrit.ok ? ok(ecrit.valeur as Exercice) : ecrit
  })
}

const lire = <T extends z.ZodType>(schema: T, entree: unknown): Result<z.output<T>, ErreurCommande> => {
  const lu = schema.safeParse(entree)
  return lu.success ? ok(lu.data) : err(premierProbleme(lu.error))
}

export type SortieOuvertureCampagne = {
  readonly exercice: Exercice
  readonly campagne: CampagneId
  /** F12 Q2 : à l'ouverture de l'annuelle, les engagées que Cadre propose de retenir (liste décochable) ; vide pour une campagne de période. */
  readonly repriseProposee: readonly (InitiativeCitee & { readonly portefeuille: string | null })[]
}

/** RG-CPG-02 à 05, 11 : ouvre l'annuelle ou une campagne de trimestre ou de semestre, à la main (Q1, Q2), dans un ordre libre (Q3). */
export const ouvrirCampagne =
  (deps: DepsCampagnes) =>
  async (entree: EntreeOuvrirCampagne): Promise<Result<SortieOuvertureCampagne, ErreurCommande>> => {
    const lu = lire(EntreeOuvrir, entree)
    let periode: PeriodeCampagne | null = null
    if (lu.ok) {
      const { nature, debut, dureeTrimestres } = lu.valeur
      periode = periodeDepuis(nature, debut ?? 1, dureeTrimestres ?? (nature === 'annuelle' ? 4 : 1))
    }
    const choisie = periode
    const verifiee: Result<{ exercice: ExerciceId; empreinte?: string | undefined; portefeuilles: readonly string[] }, ErreurCommande> = !lu.ok
      ? lu
      : choisie === null
        ? err(validation('debut', 'periode_invalide'))
        : ok({ exercice: lu.valeur.exercice, empreinte: lu.valeur.empreinte, portefeuilles: lu.valeur.portefeuilles ?? [] })
    const ecrit = await modifierCampagnes(deps, 'ouvrirCampagne', String(entree.exercice), verifiee, async (e) => {
      if (!verifiee.ok || choisie === null) return err(validation('debut', 'periode_invalide')) // déjà écarté ; resserre le type
      const inconnu = await portefeuilleInconnu(deps, verifiee.valeur.portefeuilles)
      return inconnu.ok ? ouvrir(e, choisie, verifiee.valeur.portefeuilles) : inconnu
    })
    if (!ecrit.ok || choisie === null) return ecrit.ok ? err(validation('debut', 'periode_invalide')) : ecrit
    return ok({
      exercice: ecrit.valeur,
      campagne: idCampagne(ecrit.valeur.id, choisie),
      repriseProposee: choisie === 'annuelle' ? await repriseProposee(deps, ecrit.valeur) : [],
    })
  }

const avecExercice = <T extends { readonly campagne: CampagneId }>(lu: Result<T, ErreurCommande>): Result<T & { readonly exercice: ExerciceId }, ErreurCommande> =>
  lu.ok ? ok({ ...lu.valeur, exercice: exerciceDeCampagne(lu.valeur.campagne) }) : lu

/** V11-9 (Q4) : ajoute un ou des portefeuilles à une campagne de période en cours ; les codes déjà présents sont ignorés. */
export const ajouterPortefeuilleACampagne =
  (deps: DepsCampagnes) =>
  async (entree: EntreeAjouterPortefeuilleACampagne): Promise<Result<Exercice, ErreurCommande>> => {
    const lu = avecExercice(lire(EntreeAjouter, entree))
    return modifierCampagnes(deps, 'ajouterPortefeuilleACampagne', String(entree.campagne), lu, async (e) => {
      if (!lu.ok) return lu
      const inconnu = await portefeuilleInconnu(deps, lu.valeur.portefeuilles)
      return inconnu.ok ? ajouterPortefeuilles(e, lireCampagneId(lu.valeur.campagne).periode, lu.valeur.portefeuilles) : inconnu
    })
  }

/** Retenues de la campagne par portefeuille (clé `''` : sans portefeuille), relues dans l'index. */
const retenuesParPortefeuille = async (deps: DepsCampagnes, campagne: CampagneId): Promise<Record<string, number>> => {
  const compte: Record<string, number> = {}
  for (const i of await tousVisibles(deps, 'initiative')) if (i.campagneRetenue === campagne) compte[i.portefeuille ?? ''] = (compte[i.portefeuille ?? ''] ?? 0) + 1
  return compte
}

export type SortieModificationCampagne = { readonly exercice: Exercice; readonly campagne: CampagneId }

/**
 * LLD `exercice-budgetaire.md` § 2.1 : modifie la nature, la période et les portefeuilles d'une campagne en cours (stylo). Mêmes droits et même garde que
 * l'ouverture ; refus tant qu'une initiative retenue en dépend. Rend le nouvel identifiant de la campagne.
 */
export const modifierCampagne =
  (deps: DepsCampagnes) =>
  async (entree: EntreeModifierCampagne): Promise<Result<SortieModificationCampagne, ErreurCommande>> => {
    const lu = avecExercice(lire(EntreeModifier, entree))
    let nouvelle: PeriodeCampagne | null = null
    if (lu.ok) {
      const { nature, debut, dureeTrimestres } = lu.valeur
      nouvelle = periodeDepuis(nature, debut ?? 1, dureeTrimestres ?? (nature === 'annuelle' ? 4 : 1))
    }
    const cible = nouvelle
    const verifiee = !lu.ok ? lu : cible === null ? err(validation('debut', 'periode_invalide')) : lu
    const ecrit = await modifierCampagnes(deps, 'modifierCampagne', String(entree.campagne), verifiee, async (e) => {
      if (!lu.ok || cible === null) return err(validation('debut', 'periode_invalide')) // déjà écarté ; resserre le type
      const portefeuilles = lu.valeur.portefeuilles ?? []
      const inconnu = await portefeuilleInconnu(deps, portefeuilles)
      if (!inconnu.ok) return inconnu
      return modifierReglagesCampagne(e, lireCampagneId(lu.valeur.campagne).periode, cible, portefeuilles, await retenuesParPortefeuille(deps, lu.valeur.campagne))
    })
    if (!ecrit.ok) return ecrit
    if (cible === null) return err(validation('debut', 'periode_invalide'))
    return ok({ exercice: ecrit.valeur, campagne: idCampagne(ecrit.valeur.id, cible) })
  }

/** Initiatives retenues dans la campagne, relues dans l'index. */
const retenuesDansLIndex = async (deps: DepsCampagnes, campagne: CampagneId): Promise<number> =>
  (await tousVisibles(deps, 'initiative')).filter((i) => i.campagneRetenue === campagne).length

/** V11-10 (Q3) : annule l'ouverture d'une campagne en cours tant qu'aucune initiative n'y est retenue. */
export const annulerOuvertureCampagne =
  (deps: DepsCampagnes) =>
  async (entree: EntreeAnnulerOuvertureCampagne): Promise<Result<Exercice, ErreurCommande>> => {
    const lu = avecExercice(lire(EntreeAnnuler, entree))
    return modifierCampagnes(deps, 'annulerOuvertureCampagne', String(entree.campagne), lu, async (e) => {
      if (!lu.ok) return lu
      return annuler(e, lireCampagneId(lu.valeur.campagne).periode, await retenuesDansLIndex(deps, lu.valeur.campagne))
    })
  }

/** V11-10 (Q3) : rouvre une campagne clôturée ; le motif (facultatif, fortement conseillé) va dans la note d'écriture. */
export const rouvrirCampagne =
  (deps: DepsCampagnes) =>
  async (entree: EntreeRouvrirCampagne): Promise<Result<Exercice, ErreurCommande>> => {
    const lu = avecExercice(lire(EntreeRouvrir, entree))
    return modifierCampagnes(deps, 'rouvrirCampagne', String(entree.campagne), lu, (e) => (lu.ok ? rouvrir(e, lireCampagneId(lu.valeur.campagne).periode) : lu), lu.ok ? lu.valeur.motif : undefined)
  }

// --- Retenue par campagne (UX-E04-F12) ---

const GARDE = { porteurSeulementSurLesSiennes: false } as const

/** L'exercice de la campagne, lu dans l'index, refusé s'il est clos. */
const exerciceOuvert = async (deps: DepsCampagnes, campagne: CampagneId): Promise<Result<Exercice, ErreurCommande>> => {
  const lu = await lireExerciceIndex(deps, exerciceDeCampagne(campagne))
  if (!lu.ok) return lu
  return lu.valeur.statut === 'clos' ? err({ code: 'etat_incompatible', id: lu.valeur.id, statut: lu.valeur.statut }) : lu
}

/**
 * RG-RET-02, 03, 05, 07 et Q6 : la transformation commune de `retenirDansCampagne` et `reprendreEngagees`. Déjà retenue dans une campagne de cet
 * exercice, l'initiative est rendue telle quelle, sans écriture (RG-RET-05 : changer de campagne, c'est retirer puis retenir).
 */
const retenirTransformation = async (deps: DepsCampagnes, i: Initiative, campagne: CampagneId): Promise<Result<Initiative, ErreurCommande>> => {
  const exercice = await exerciceOuvert(deps, campagne)
  if (!exercice.ok) return exercice
  if (estRetenueSurExercice(i, exercice.valeur.id)) return ok(i)
  const demandee = lireCampagneId(campagne).periode
  const m = montantsInitiative(i, contexteMontants(await exerciceCalcul(deps, exercice.valeur), i.portefeuille, i.equipe))
  const controle = controlerRetenue(exercice.valeur, demandee, i, m)
  if (!controle.ok) return controle
  return ok(retenir(i, campagneDeRetenue(exercice.valeur, i.portefeuille, m, demandee)))
}

/**
 * Retient l'initiative dans une campagne en cours (RG-RET-02) ; la projette si elle était non retenue (RG-RET-03). Depuis l'annuelle, elle est rattachée à la
 * campagne de période où tombe son build (Q6). Déjà retenue sur l'exercice : rendue telle quelle (RG-RET-05). Architecte et décideur.
 */
export const retenirDansCampagne =
  (deps: DepsCampagnes) =>
  async (entree: EntreeRetenirDansCampagne): Promise<Result<Initiative, ErreurCommande>> => {
    const lu = EntreeRetenir.safeParse(entree)
    return modifierInitiative(deps, 'retenirDansCampagne', entree.id, lu.success ? lu.data.empreinte : undefined, GARDE, (i) =>
      lu.success ? retenirTransformation(deps, i, lu.data.campagne) : err(invalide(lu.error)))
  }

/**
 * Retire la retenue (RG-RET-06, Q1) : l'initiative reste projetée. Permis pour une campagne clôturée (« rien n'est figé ») ; refusé si l'exercice est clos.
 * Une initiative non retenue est rendue telle quelle, sans écriture.
 */
export const retirerDeCampagne =
  (deps: DepsCampagnes) =>
  async (entree: EntreeRetirerDeCampagne): Promise<Result<Initiative, ErreurCommande>> => {
    const lu = EntreeRetirer.safeParse(entree)
    const acces = autoriser(deps, 'retirerDeCampagne', entree.id)
    if (!acces.ok) return acces
    const active = exigerBudget(deps)
    if (!active.ok) return active
    if (!lu.success) return err(invalide(lu.error))
    const actuelle = await charger(deps.depot, lu.data.id, 'initiative')
    if (!actuelle.ok) return actuelle
    if (actuelle.valeur.campagneRetenue === null) return ok(actuelle.valeur)
    return modifierInitiative(deps, 'retirerDeCampagne', lu.data.id, lu.data.empreinte, GARDE, async (i) => {
      if (i.campagneRetenue === null) return ok(i)
      const exercice = await lireExerciceIndex(deps, exerciceDeCampagne(i.campagneRetenue))
      if (exercice.ok && exercice.valeur.statut === 'clos') return err({ code: 'etat_incompatible', id: exercice.valeur.id, statut: exercice.valeur.statut })
      return ok({ ...i, campagneRetenue: null })
    })
  }

export type RefusReprise = { readonly initiative: IniId; readonly code: string }
export type ResultatReprise = { readonly appliquees: readonly IniId[]; readonly refusees: readonly RefusReprise[] }

/**
 * F12 Q2 (V12-7) : le geste unique de la reprise proposée. Chaque initiative choisie est retenue comme par `retenirDansCampagne` depuis l'annuelle (Q6) ;
 * une refusée n'arrête pas les autres. L'annuelle doit être ouverte. Chaque écriture est tracée (note `reprendreEngagees`).
 */
export const reprendreEngagees =
  (deps: DepsCampagnes) =>
  async (entree: EntreeReprendreEngagees): Promise<Result<ResultatReprise, ErreurCommande>> => {
    const acces = autoriser(deps, 'reprendreEngagees', entree.exercice)
    if (!acces.ok) return acces
    const active = exigerBudget(deps)
    if (!active.ok) return active
    const lu = EntreeReprendre.safeParse(entree)
    if (!lu.success) return err(premierProbleme(lu.error))
    const annuelle = idCampagne(lu.data.exercice, 'annuelle')
    const exercice = await exerciceOuvert(deps, annuelle)
    if (!exercice.ok) return exercice
    if (!exercice.valeur.campagnes.some((c) => c.periode === 'annuelle' && c.etat === 'en_cours')) return err({ code: 'objet_introuvable', id: annuelle })
    const appliquees: IniId[] = []
    const refusees: RefusReprise[] = []
    for (const id of lu.data.initiatives) {
      const r = await modifierInitiative(deps, 'reprendreEngagees', id, undefined, GARDE, (i) => retenirTransformation(deps, i, annuelle))
      if (r.ok) appliquees.push(id)
      else refusees.push({ initiative: id, code: r.erreur.code })
    }
    return ok({ appliquees, refusees })
  }
