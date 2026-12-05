import { apercuArbitrage, contexteMontants, err, ExerciceId, HypotheseArbitrage, IniId, ok, type ApercuArbitrage, type EtatArbitrage, type Result } from '@cadre/domaine'
import { z } from 'zod'
import { validation, type ErreurCommande } from '../commandes/commun.ts'
import { exigerBudget } from '../extensions.ts'
import { autoriser } from '../securite/autoriser.ts'
import { lireExerciceIndex } from './budget-initiative.ts'
import type { DepsRequete } from './commun.ts'

// Aperçu d'un geste d'arbitrage avant d'écrire (UX-E04-F06, V6-6) : les mêmes fonctions du domaine que les commandes, rendues en « avant / après ».

const Entree = z.strictObject({ id: IniId, exercice: ExerciceId, ...HypotheseArbitrage.shape })
export type EntreePrevisualiserArbitrage = z.input<typeof Entree>

const r = Math.round
const etatArrondi = (e: EtatArbitrage): EtatArbitrage => ({
  ...e,
  coutTotalDemande: r(e.coutTotalDemande), coutTotalAlloue: r(e.coutTotalAlloue), partAnterieure: r(e.partAnterieure), buildExercice: r(e.buildExercice),
  buildNominalExercice: r(e.buildNominalExercice), plafondBuildExercice: r(e.plafondBuildExercice), report: r(e.report), runExercice: r(e.runExercice),
  totalExercice: r(e.totalExercice), sousEnveloppesAllouees: e.sousEnveloppesAllouees.map((s) => ({ ...s, montant: r(s.montant) })),
})

/** Sortie de `previsualiserArbitrage` : le schéma de l'API s'y lie par `satisfies` (un champ qui change ici casse la route à la compilation). */
export type { ApercuArbitrage }

/** Impact d'une hypothèse (build, coût total, démarrage, durée) sur une initiative et un exercice : l'état avant, l'état après, le refus éventuel. Tout rôle reconnu. */
export const previsualiserArbitrage =
  (deps: DepsRequete) =>
  async (entree: EntreePrevisualiserArbitrage): Promise<Result<ApercuArbitrage, ErreurCommande>> => {
    const acces = autoriser(deps, 'previsualiserArbitrage', entree.id)
    if (!acces.ok) return acces
    const active = exigerBudget(deps)
    if (!active.ok) return active
    const lu = Entree.safeParse(entree)
    if (!lu.success) return err(validation(lu.error.issues[0]?.path.join('.') ?? '', 'valeur_invalide'))
    const exercice = await lireExerciceIndex(deps, lu.data.exercice)
    if (!exercice.ok) return exercice
    const initiative = await deps.index.lire(lu.data.id)
    if (initiative?.type !== 'initiative') return err({ code: 'objet_introuvable', id: lu.data.id })
    const hypothese = HypotheseArbitrage.parse({ build: lu.data.build, coutTotal: lu.data.coutTotal, demarrage: lu.data.demarrage, dureeTrimestres: lu.data.dureeTrimestres })
    const a = apercuArbitrage(initiative, contexteMontants(exercice.valeur, initiative.portefeuille), hypothese)
    return ok({ avant: etatArrondi(a.avant), apres: etatArrondi(a.apres), refus: a.refus })
  }
