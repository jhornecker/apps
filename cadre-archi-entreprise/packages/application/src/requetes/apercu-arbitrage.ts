import { apercuArbitrage, contexteMontants, err, etatArbitrageArrondi, ExerciceId, HypotheseArbitrage, IniId, ok, type ApercuArbitrage, type Result } from '@cadre/domaine'
import { z } from 'zod'
import { validation, type ErreurCommande } from '../commandes/commun.ts'
import { exigerBudget } from '../extensions.ts'
import { autoriser } from '../securite/autoriser.ts'
import { lireExerciceIndex } from './budget-initiative.ts'
import { exerciceCalcul } from './tjm-exercice.ts'
import type { DepsRequete } from './commun.ts'

// Aperçu d'un geste d'arbitrage avant d'écrire (UX-E04-F06, V6-6) : les mêmes fonctions du domaine que les commandes, rendues en « avant / après ».

const Entree = z.strictObject({ id: IniId, exercice: ExerciceId, ...HypotheseArbitrage.shape })
export type EntreePrevisualiserArbitrage = z.input<typeof Entree>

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
    const a = apercuArbitrage(initiative, contexteMontants(await exerciceCalcul(deps, exercice.valeur), initiative.portefeuille, initiative.equipe), hypothese)
    return ok({ avant: etatArbitrageArrondi(a.avant), apres: etatArbitrageArrondi(a.apres), refus: a.refus })
  }
