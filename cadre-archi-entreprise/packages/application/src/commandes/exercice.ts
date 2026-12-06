import {
  AnneeExercice, Cadence, CodeParametre, photographierBudget, DebutExercice, err, Etp, ExerciceId, idExercice, MontantEuros, ok, Pourcentage, Tj, FONCTIONS_TRANSVERSES_PAR_DEFAUT,
  type Exercice, type Result,
} from '@cadre/domaine'
import { z } from 'zod'
import type { Journal } from '../ports/journal.ts'
import { calculerLignes } from '../requetes/budget-initiative.ts'
import type { DepsCliches } from './cliches.ts'
import { figer } from './cliches.ts'
import { exigerBudget } from '../extensions.ts'
import type { LecteurParametragePortefeuilles } from '../ports/parametrage-portefeuilles.ts'
import { autoriser } from '../securite/autoriser.ts'
import type { Action } from '../securite/permissions.ts'
import { charger, creerAvecId, ecrireObjet, enEcriture, noteAction, preparer, validation, type DepsEcriture, type ErreurCommande } from './commun.ts'
import { empreinteObjet } from './empreinte.ts'

// Extension Budget (UX-E04-F01) : création de l'exercice et saisie de ses paramètres. Une saisie = un appel, tracée par l'historique
// de l'objet (transferts d'enveloppe compris : saisie directe, aucun écran ni commande dédiés, décision du porteur V1-15). Rien ne
// bloque une saisie sur le fond : les écarts (enveloppes > disponible…) sont des alertes de lecture.

/** `cliches` (et `compositions`) : sans eux, l'exercice est créé sans snapshot d'ouverture. `journalTechnique` : trace l'échec de ce snapshot. */
export type DepsExercice = DepsEcriture & { portefeuilles?: LecteurParametragePortefeuilles | undefined; cliches?: DepsCliches['cliches']; compositions?: DepsCliches['compositions']; journalTechnique?: Journal | undefined }

const Empreinte = z.string().min(1).max(64).optional()
const Jours = z.number().int().min(1).max(366)
const JoursIntegration = z.number().int().min(0).max(365)
const Libelle = z.string().trim().min(1).max(120)

const EntreeCreer = z.strictObject({ annee: AnneeExercice, debutMois: DebutExercice.optional(), titre: Libelle })
export type EntreeCreerExercice = z.input<typeof EntreeCreer>

const EntreeParametres = z.strictObject({
  id: ExerciceId,
  empreinte: Empreinte,
  enveloppe: MontantEuros.nullable().optional(),
  fraisStructure: MontantEuros.nullable().optional(),
  runExistant: MontantEuros.nullable().optional(),
  tjInterne: Tj.optional(),
  joursProductifsEtpAn: Jours.optional(),
  accompagnementExternePct: Pourcentage.optional(),
  plafondMonteeChargePct: Pourcentage.optional(),
  coutIntegrationEtpJours: JoursIntegration.optional(),
  debutMois: DebutExercice.optional(),
})
export type EntreeParametresExercice = Omit<z.input<typeof EntreeParametres>, 'id'> & { id: ExerciceId }

const EntreePortefeuille = z.strictObject({
  id: ExerciceId,
  portefeuille: CodeParametre,
  empreinte: Empreinte,
  enveloppe: MontantEuros.nullable().optional(),
  tj: Tj.nullable().optional(),
  capaciteEtp: Etp.nullable().optional(),
  /** UX-E04-F11 : repère facultatif, `null` l'efface. */
  cadence: Cadence.nullable().optional(),
})
export type EntreeParametresPortefeuilleExercice = Omit<z.input<typeof EntreePortefeuille>, 'id'> & { id: ExerciceId }

const EntreeTransverse = z.strictObject({
  id: ExerciceId,
  code: CodeParametre,
  empreinte: Empreinte,
  libelle: Libelle.nullable().optional(),
  pourcentage: Pourcentage.optional(),
  capaciteEtp: Etp.nullable().optional(),
  active: z.boolean().optional(),
})
export type EntreeFonctionTransverse = Omit<z.input<typeof EntreeTransverse>, 'id'> & { id: ExerciceId }

/** Les clés présentes (non `undefined`) d'une saisie : une clé absente ne change rien, `null` efface. */
const posees = <T extends Record<string, unknown>>(entree: T): { [K in keyof T]?: Exclude<T[K], undefined> } =>
  Object.fromEntries(Object.entries(entree).filter(([, v]) => v !== undefined)) as { [K in keyof T]?: Exclude<T[K], undefined> }

/** La saisie sans ses clés d'identification (`id`, `empreinte`, et les clés données). */
const champsSaisis = <T extends Record<string, unknown>>(entree: T, ...cles: string[]): Record<string, unknown> =>
  posees(Object.fromEntries(Object.entries(entree).filter(([k]) => k !== 'id' && k !== 'empreinte' && !cles.includes(k))))

const invalide = (erreur: z.ZodError): ErreurCommande => validation(erreur.issues[0]?.path.join('.') ?? '', 'valeur_invalide')

/** Garde commune : rôle, extension active, exercice ouvert, concurrence optimiste, écriture sous verrou. */
const modifierExercice = (
  deps: DepsExercice, action: Action, id: string, lu: z.ZodSafeParseResult<{ readonly empreinte?: string | undefined }>, transformer: (e: Exercice) => Promise<Result<Exercice, ErreurCommande>> | Result<Exercice, ErreurCommande>,
): Promise<Result<Exercice, ErreurCommande>> | Result<never, ErreurCommande> => {
  const acces = autoriser(deps, action, id)
  if (!acces.ok) return acces
  const active = exigerBudget(deps)
  if (!active.ok) return active
  // Entrée invalide : `validation`, avant tout chargement (jamais `objet_introuvable` pour une entrée mal formée).
  if (!lu.success) return err(invalide(lu.error))
  const empreinte = lu.data.empreinte
  return enEcriture(async () => {
    const charge = await charger(deps.depot, id, 'exercice')
    if (!charge.ok) return charge
    if (charge.valeur.statut === 'clos') return err({ code: 'etat_incompatible', id: charge.valeur.id, statut: charge.valeur.statut })
    if (empreinte !== undefined && empreinte !== empreinteObjet(charge.valeur)) return err({ code: 'conflit_modification', id: charge.valeur.id })
    const modifie = await transformer(charge.valeur)
    if (!modifie.ok) return modifie
    const prepare = await preparer(deps, modifie.valeur, acces.valeur.id)
    if (!prepare.ok) return prepare
    const ecrit = await ecrireObjet(deps, prepare.valeur, acces.valeur.id, noteAction(action))
    return ecrit.ok ? ok(ecrit.valeur as Exercice) : ecrit
  })
}

/** Crée l'exercice `EXE-AAAA` (ouvert, défauts de la spec) ; refuse s'il existe déjà. */
export const creerExercice =
  (deps: DepsExercice) =>
  async (entree: EntreeCreerExercice): Promise<Result<Exercice, ErreurCommande>> => {
    const id = AnneeExercice.safeParse(entree.annee)
    const acces = autoriser(deps, 'creerExercice', id.success ? idExercice(id.data) : undefined)
    if (!acces.ok) return acces
    const active = exigerBudget(deps)
    if (!active.ok) return active
    const lu = EntreeCreer.safeParse(entree)
    if (!lu.success) return err(invalide(lu.error))
    const { annee, debutMois, titre } = lu.data
    const exerciceId = idExercice(annee)
    const ecrit = await enEcriture(() =>
      creerAvecId(
        deps, exerciceId,
        {
          id: exerciceId, type: 'exercice', statut: 'ouvert', annee, debutMois: debutMois ?? 1, titre,
          transverses: FONCTIONS_TRANSVERSES_PAR_DEFAUT.map((f) => ({ code: f.code, pourcentage: f.pourcentage })),
          creeLe: deps.horloge.aujourdhui(), creePar: acces.valeur.id,
        },
        acces.valeur.id,
      ),
    )
    if (!ecrit.ok) return ecrit
    const exercice = ecrit.valeur as Exercice
    // Snapshot d'ouverture, officiel (A4-1) : un échec est journalisé, l'exercice reste créé.
    if (deps.cliches !== undefined) {
      const depotCliches = deps.cliches
      const ouverture = await enEcriture(async () =>
        figer(deps, depotCliches, {
          motif: exercice.titre, auteur: acces.valeur.id,
          budget: { nature: 'ouverture_exercice', officiel: true, restaure: null, budget: photographierBudget(exercice, await calculerLignes(deps, exercice)) },
        }),
      )
      if (!ouverture.ok) deps.journalTechnique?.ecrire('avertissement', 'snapshot_ouverture_echec', { exercice: exercice.id, code: ouverture.erreur.code })
    }
    return ok(exercice)
  }

/** Enveloppe, frais, run existant (global), TJ, jours productifs, accompagnement, lissage, début de l'exercice. Absent : inchangé ; `null` : effacé. */
export const definirParametresExercice =
  (deps: DepsExercice) =>
  async (entree: EntreeParametresExercice): Promise<Result<Exercice, ErreurCommande>> => {
    const lu = EntreeParametres.safeParse(entree)
    return modifierExercice(deps, 'definirParametresExercice', String(entree.id), lu, (e) => {
      if (!lu.success) return err(invalide(lu.error)) // déjà écarté avant le chargement ; resserre le type
      return ok({ ...e, ...champsSaisis(lu.data) })
    })
  }

/** Ligne d'un portefeuille (enveloppe, TJ, capacité en ETP, cadence) : créée si absente, le code doit exister dans le paramétrage des portefeuilles. */
export const definirParametresPortefeuilleExercice =
  (deps: DepsExercice) =>
  async (entree: EntreeParametresPortefeuilleExercice): Promise<Result<Exercice, ErreurCommande>> => {
    const lu = EntreePortefeuille.safeParse(entree)
    return modifierExercice(deps, 'definirParametresPortefeuilleExercice', String(entree.id), lu, async (e) => {
      if (!lu.success) return err(invalide(lu.error)) // idem
      const portefeuille = lu.data.portefeuille
      const champs = champsSaisis(lu.data, 'portefeuille')
      if (deps.portefeuilles !== undefined) {
        const etat = await deps.portefeuilles.lire()
        if (!etat.parametrage.portefeuilles.some((p) => p.code === portefeuille)) return err(validation('portefeuille', 'portefeuille_inconnu'))
      }
      const existante = e.portefeuilles.find((p) => p.portefeuille === portefeuille)
      const ligne = { portefeuille, enveloppe: null, tj: null, capaciteEtp: null, cadence: null, ...existante, ...champs }
      return ok({ ...e, portefeuilles: existante === undefined ? [...e.portefeuilles, ligne] : e.portefeuilles.map((p) => (p.portefeuille === portefeuille ? ligne : p)) })
    })
  }

/** Fonction transverse (pool) : créée si absente (`pourcentage` alors requis), désactivée par `active: false`, jamais supprimée. */
export const definirFonctionTransverse =
  (deps: DepsExercice) =>
  async (entree: EntreeFonctionTransverse): Promise<Result<Exercice, ErreurCommande>> => {
    const lu = EntreeTransverse.safeParse(entree)
    return modifierExercice(deps, 'definirFonctionTransverse', String(entree.id), lu, (e) => {
      if (!lu.success) return err(invalide(lu.error)) // idem
      const code = lu.data.code
      const champs = lu.data
      const existante = e.transverses.find((t) => t.code === code)
      if (existante === undefined && champs.pourcentage === undefined) return err(validation('pourcentage', 'pourcentage_requis'))
      const base = existante ?? { code, libelle: null, pourcentage: champs.pourcentage ?? 0, capaciteEtp: null, active: true }
      const fonction = { ...base, ...champsSaisis(lu.data, 'code') }
      return ok({ ...e, transverses: existante === undefined ? [...e.transverses, fonction] : e.transverses.map((t) => (t.code === code ? fonction : t)) })
    })
  }
