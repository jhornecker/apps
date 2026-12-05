import {
  CodeParametre, DureeTrimestres, err, IniId, ok, Pourcentage, RunInitiative, SousEnveloppe, StatutBudget, statutBudgetCoherent, Trimestre,
  type Initiative, type Result,
} from '@cadre/domaine'
import { z } from 'zod'
import { exigerBudget } from '../extensions.ts'
import { autoriser } from '../securite/autoriser.ts'
import type { Action } from '../securite/permissions.ts'
import { charger, ecrireObjet, enEcriture, noteAction, preparer, refuserSiFinal, validation, type DepsEcriture, type ErreurCommande } from './commun.ts'
import { empreinteObjet } from './empreinte.ts'
import { roleSurObjet } from './modifier-objet.ts'
import { synchroniserInitiative } from './scenarios-sync.ts'

// Extension Budget (UX-E04-F02) : saisie du chiffrage d'une initiative (sous-enveloppes, run, démarrage, statut budget, % transverses).
// Rien ne bloque une saisie sur le fond : seuls le format et le rôle sont contrôlés ; les écarts sont des alertes de lecture.

const FINALS = ['cloturee', 'abandonnee']
const Empreinte = z.string().min(1).max(64).optional()

const EntreeSousEnveloppes = z.strictObject({ id: IniId, empreinte: Empreinte, sousEnveloppes: z.array(SousEnveloppe).max(20) })
const EntreeRun = z.strictObject({ id: IniId, empreinte: Empreinte, run: RunInitiative.nullable() })
const EntreeDemarrage = z.strictObject({ id: IniId, empreinte: Empreinte, demarrage: Trimestre.nullable(), dureeTrimestres: DureeTrimestres.optional() })
const EntreeStatut = z.strictObject({ id: IniId, empreinte: Empreinte, statut: StatutBudget.nullable() })
const EntreeTransverses = z.strictObject({ id: IniId, empreinte: Empreinte, transversesPct: z.record(CodeParametre, Pourcentage) })

export type EntreeDefinirSousEnveloppes = Omit<z.input<typeof EntreeSousEnveloppes>, 'id'> & { id: IniId }
export type EntreeDefinirRunInitiative = Omit<z.input<typeof EntreeRun>, 'id'> & { id: IniId }
export type EntreeDefinirDemarrage = Omit<z.input<typeof EntreeDemarrage>, 'id'> & { id: IniId }
export type EntreeDefinirStatutBudget = Omit<z.input<typeof EntreeStatut>, 'id'> & { id: IniId }
export type EntreeDefinirTransversesInitiative = Omit<z.input<typeof EntreeTransverses>, 'id'> & { id: IniId }

type Garde = { readonly porteurSeulementSurLesSiennes: boolean }

/**
 * Garde commune : rôle de la matrice, extension active, initiative chargée, rôle sur l'objet (architecte, ou porteur de la sienne),
 * initiative non finale, empreinte, puis écriture sous verrou. `apres` : effet de bord sous le même verrou (placements de scénarios).
 */
const modifierInitiative = (
  deps: DepsEcriture, action: Action, id: IniId, empreinte: string | undefined, garde: Garde,
  transformer: (i: Initiative) => Result<Initiative, ErreurCommande>,
  apres?: (avant: Initiative, ecrite: Initiative, auteur: string) => Promise<void>,
): Promise<Result<Initiative, ErreurCommande>> | Result<never, ErreurCommande> => {
  const acces = autoriser(deps, action, id)
  if (!acces.ok) return acces
  const active = exigerBudget(deps)
  if (!active.ok) return active
  const utilisateur = acces.valeur
  return enEcriture(async () => {
    const lue = await charger(deps.depot, id, 'initiative')
    if (!lue.ok) return lue
    if (garde.porteurSeulementSurLesSiennes && !roleSurObjet(lue.valeur, utilisateur)) {
      deps.journal.refus({ utilisateur: utilisateur.id, usecase: action, raison: 'role_insuffisant', objet: id })
      return err({ code: 'non_autorise', usecase: action })
    }
    const final = refuserSiFinal(lue.valeur, FINALS)
    if (!final.ok) return final
    if (empreinte !== undefined && empreinte !== empreinteObjet(lue.valeur)) return err({ code: 'conflit_modification', id })
    const modifiee = transformer(lue.valeur)
    if (!modifiee.ok) return modifiee
    const prepare = await preparer(deps, modifiee.valeur, utilisateur.id)
    if (!prepare.ok) return prepare
    const ecrit = await ecrireObjet(deps, prepare.valeur, utilisateur.id, noteAction(action))
    if (!ecrit.ok) return ecrit
    const ecrite = ecrit.valeur as Initiative
    if (apres !== undefined) await apres(lue.valeur, ecrite, utilisateur.id)
    return ok(ecrite)
  })
}

/** Transformation de `definirDemarrage` : trimestre de démarrage (`null` : « à placer ») et, facultativement, durée de référence. Partagée avec `arbitrerInitiatives`. */
export const appliquerDemarrage = (i: Initiative, demarrage: Trimestre | null, dureeTrimestres?: DureeTrimestres): Initiative => ({
  ...i, demarrage, ...(dureeTrimestres === undefined ? {} : { dureeTrimestres }),
})

const invalide = (erreur: z.ZodError): ErreurCommande => validation(erreur.issues[0]?.path.join('.') ?? '', 'valeur_invalide')
const SIENNES: Garde = { porteurSeulementSurLesSiennes: true }

/** Remplace les sous-enveloppes (0 à 20) ; `[]` efface le chiffrage. Une seule ligne sans libellé = « sans découpage ». */
export const definirSousEnveloppes =
  (deps: DepsEcriture) =>
  async (entree: EntreeDefinirSousEnveloppes): Promise<Result<Initiative, ErreurCommande>> => {
    const lu = EntreeSousEnveloppes.safeParse(entree)
    return modifierInitiative(deps, 'definirSousEnveloppes', entree.id, lu.success ? lu.data.empreinte : undefined, SIENNES, (i) =>
      lu.success ? ok({ ...i, sousEnveloppes: lu.data.sousEnveloppes }) : err(invalide(lu.error)),
    )
  }

/** Run nouveau de l'initiative (annuel, début, nature) ; `null` l'efface. Peut être négatif (décommissionnement). */
export const definirRunInitiative =
  (deps: DepsEcriture) =>
  async (entree: EntreeDefinirRunInitiative): Promise<Result<Initiative, ErreurCommande>> => {
    const lu = EntreeRun.safeParse(entree)
    return modifierInitiative(deps, 'definirRunInitiative', entree.id, lu.success ? lu.data.empreinte : undefined, SIENNES, (i) =>
      lu.success ? ok({ ...i, run: lu.data.run }) : err(invalide(lu.error)),
    )
  }

/** Trimestre de démarrage (`null` : « à placer ») et, facultativement, durée : le rythme change, sans report (spec § 4.3). */
export const definirDemarrage =
  (deps: DepsEcriture) =>
  async (entree: EntreeDefinirDemarrage): Promise<Result<Initiative, ErreurCommande>> => {
    const lu = EntreeDemarrage.safeParse(entree)
    return modifierInitiative(
      deps, 'definirDemarrage', entree.id, lu.success ? lu.data.empreinte : undefined, SIENNES,
      (i) => {
        if (!lu.success) return err(invalide(lu.error))
        return ok(appliquerDemarrage(i, lu.data.demarrage, lu.data.dureeTrimestres))
      },
      // La taille d'une initiative sans lot : son placement dans les scénarios modifiables suit (comme `modifierObjet`).
      async (avant, ecrite, auteur) => synchroniserInitiative(deps, auteur, avant, ecrite),
    )
  }

export type SortieStatutBudget = { readonly initiative: Initiative; readonly alertes: readonly { readonly code: 'statut_budget_incoherent'; readonly statut: StatutBudget }[] }

/** Statut budget (entrant, qualifiée, engagée, non retenue) : architecte et décideur ; rend l'alerte de cohérence avec les portes (jamais bloquante). */
export const definirStatutBudget =
  (deps: DepsEcriture) =>
  async (entree: EntreeDefinirStatutBudget): Promise<Result<SortieStatutBudget, ErreurCommande>> => {
    const lu = EntreeStatut.safeParse(entree)
    const ecrit = await modifierInitiative(deps, 'definirStatutBudget', entree.id, lu.success ? lu.data.empreinte : undefined, { porteurSeulementSurLesSiennes: false }, (i) =>
      lu.success ? ok({ ...i, statutBudget: lu.data.statut }) : err(invalide(lu.error)),
    )
    if (!ecrit.ok) return ecrit
    const i = ecrit.valeur
    return ok({ initiative: i, alertes: i.statutBudget !== null && !statutBudgetCoherent(i) ? [{ code: 'statut_budget_incoherent', statut: i.statutBudget }] : [] })
  }

/** Surcharge du % des fonctions transverses (code → %) ; `{}` : pourcentages de l'exercice. Remplace la table. */
export const definirTransversesInitiative =
  (deps: DepsEcriture) =>
  async (entree: EntreeDefinirTransversesInitiative): Promise<Result<Initiative, ErreurCommande>> => {
    const lu = EntreeTransverses.safeParse(entree)
    return modifierInitiative(deps, 'definirTransversesInitiative', entree.id, lu.success ? lu.data.empreinte : undefined, SIENNES, (i) =>
      lu.success ? ok({ ...i, transversesPct: lu.data.transversesPct }) : err(invalide(lu.error)),
    )
  }
