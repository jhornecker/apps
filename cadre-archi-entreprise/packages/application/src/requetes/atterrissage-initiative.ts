import { contexteMontants, err, IniId, ok, Trimestre, type ContexteMontants, type Result } from '@cadre/domaine'
import { z } from 'zod'
import type { ErreurCommande } from '../commandes/commun.ts'
import { exigerBudget } from '../extensions.ts'
import { autoriser } from '../securite/autoriser.ts'
import { tousVisibles, type DepsRequete } from './commun.ts'
import { lireAtterrissage, type LectureAtterrissage, type RallongeLue } from './atterrissage.ts'
import type { ParametragePerimetres } from '../ports/parametrage-perimetres.ts'
import { nomsDes, type DepsNoms } from './noms.ts'
import { perimetreBudgetDe } from './perimetre-budget.ts'
import { exerciceCalcul } from './tjm-exercice.ts'

// Lecture de l'atterrissage d'une initiative **sans exercice** (UX-E36, porteur le 15 décembre : le module marche sans exercice budgétaire). Avec un exercice
// ouvert, le contexte est celui de l'exercice par défaut (plus récent ouvert) ; sans, le budget est le coût de l'initiative et le phasage linéaire.

export const EntreeLireAtterrissage = z.strictObject({ id: IniId, etalerJusqua: Trimestre.optional() })
export type EntreeLireAtterrissage = z.input<typeof EntreeLireAtterrissage>

export const lireAtterrissageInitiative =
  (deps: DepsRequete & DepsNoms & { perimetres?: ParametragePerimetres | undefined }) =>
  async (entree: EntreeLireAtterrissage): Promise<Result<LectureAtterrissage, ErreurCommande>> => {
    const lu = EntreeLireAtterrissage.safeParse(entree)
    if (!lu.success) return err({ code: 'validation', chemin: lu.error.issues[0]?.path.join('.') ?? '', detail: 'valeur_invalide' })
    const acces = autoriser(deps, 'lireAtterrissageInitiative', lu.data.id)
    if (!acces.ok) return acces
    const active = exigerBudget(deps)
    if (!active.ok) return active
    const initiative = await deps.index.lire(lu.data.id)
    if (initiative?.type !== 'initiative') return err({ code: 'objet_introuvable', id: lu.data.id })
    // Hors périmètre : introuvable, comme si l'initiative n'existait pas (rien ne fuit).
    if (!(await perimetreBudgetDe(deps, acces.valeur))(initiative)) return err({ code: 'objet_introuvable', id: lu.data.id })
    const ouverts = (await tousVisibles(deps, 'exercice')).filter((x) => x.statut !== 'clos').toSorted((a, b) => (a.id < b.id ? 1 : -1))
    const exercice = ouverts[0]
    const ctx: ContexteMontants | null = exercice === undefined ? null : contexteMontants(await exerciceCalcul(deps, exercice), initiative.portefeuille, initiative.equipe)
    const decisions = await tousVisibles(deps, 'decision')
    const derniere = decisions.filter((d) => d.demandeBudgetaire?.motif === 'rallonge' && d.demandeBudgetaire.initiative === initiative.id).toSorted((a, b) => (a.id < b.id ? 1 : -1))[0]
    const rallonge: RallongeLue | null = derniere?.demandeBudgetaire == null ? null : { id: derniere.id, statut: derniere.statut, demande: derniere.demandeBudgetaire }
    const lecture = lireAtterrissage(initiative, ctx, acces.valeur, deps.horloge.aujourdhui(), rallonge, lu.data.etalerJusqua)
    const noms = await nomsDes(deps, [lecture.dernierReleve?.par, lecture.rallonge?.demandePar])
    return ok(Object.keys(noms).length === 0 ? lecture : { ...lecture, noms })
  }
