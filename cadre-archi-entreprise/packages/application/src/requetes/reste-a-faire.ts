import {
  apercuResteAFaire, arreteDeCampagne, arreteParDefaut, campagneDArretValide, CampagneId, contexteMontants, err, estRetenueSurExercice, ExerciceId, IniId, lireCampagneId,
  montantsInitiative, ok, Pourcentage, type ApercuResteAFaire, type ContexteMontants, type ExerciceCalcul, type Initiative, type Result, type Trimestre,
  estPersonneDesignee,
} from '@cadre/domaine'
import { z } from 'zod'
import { validation, type ErreurCommande } from '../commandes/commun.ts'
import type { Utilisateur } from '../ports/identite.ts'
import { exigerBudget } from '../extensions.ts'
import { autoriser } from '../securite/autoriser.ts'
import { lireExerciceIndex } from './budget-initiative.ts'
import { exerciceCalcul } from './tjm-exercice.ts'
import type { DepsRequete } from './commun.ts'

// Reste à faire (UX-E04-F14 ; LLD `docs/lld/UX-E04-F14.md` §5) : l'aperçu « avant / après » d'une revue, et le contexte partagé avec la commande
// `reviserResteAFaire` (éligibilité V14-9, arrêt du passé V14-4).

const Entree = z.strictObject({
  id: IniId,
  exercice: ExerciceId,
  campagne: CampagneId.optional(),
  resteAFaire: z.number().finite().optional(),
  dureeRestante: z.number().int().optional(),
  featuresLivreesPct: Pourcentage.nullable().optional(),
})
export type EntreePrevisualiserResteAFaire = z.input<typeof Entree>

/** Sortie de `previsualiserResteAFaire` : le schéma de l'API s'y lie par `satisfies`. */
export type { ApercuResteAFaire }

const FINALS: readonly string[] = ['cloturee', 'abandonnee']

/** Contexte d'une revue : contexte de calcul et trimestre d'arrêt. */
export type ContexteResteAFaire = { readonly ctx: ContexteMontants; readonly arrete: Trimestre }

/**
 * V14-9 et V14-4 : l'initiative est retenue dans une campagne de l'exercice, dans la campagne, pas `non_retenue`, non finale et datée ; l'arrêt est la fin de la
 * campagne désignée (de période, de l'exercice, portant le portefeuille) ou, à défaut, la fin de la dernière campagne de période clôturée du portefeuille.
 */
export const contexteResteAFaire = (exercice: ExerciceCalcul, i: Initiative, campagne: CampagneId | undefined): Result<ContexteResteAFaire, ErreurCommande> => {
  const ctx = contexteMontants(exercice, i.portefeuille, i.equipe)
  if (FINALS.includes(i.statut)) return err({ code: 'etat_incompatible', id: i.id, statut: i.statut })
  const m = montantsInitiative(i, ctx)
  if (!estRetenueSurExercice(i, exercice.id) || !m.dansLaCampagne || m.statutBudget === 'non_retenue') {
    return err({ code: 'etat_incompatible', id: i.id, statut: 'non_retenue_dans_une_campagne' })
  }
  if (!m.chiffree || m.debutEffectif === null) return err({ code: 'etat_incompatible', id: i.id, statut: 'sans_trimestre' })
  if (campagne === undefined) return ok({ ctx, arrete: arreteParDefaut(exercice, i.portefeuille) })
  const periode = campagneDArretValide(exercice, campagne, i.portefeuille)
  if (periode === null) return err(validation('campagne', lireCampagneId(campagne).exercice === exercice.id ? 'campagne_hors_portefeuille' : 'campagne_hors_exercice'))
  return ok({ ctx, arrete: arreteDeCampagne(exercice, periode) })
}

/**
 * Droit sur l'initiative de la revue du reste à faire, tel que l'annoncent la fiche (F20) et la page Clôturer (F19) : architecte ou décideur, sinon le chef de projet
 * de la sienne (porteur ou créateur). C'est la garde de `reviserResteAFaire` (porteur sur les siennes, décideur dispensé) ; le rôle se contrôle à part (`PERMISSIONS`).
 */
export const proprietaireResteAFaire = (i: Pick<Initiative, 'porteur' | 'creePar'>, utilisateur: Utilisateur): boolean =>
  utilisateur.roles.some((x) => x === 'architecte' || x === 'decideur') || estPersonneDesignee(i.porteur, utilisateur.id, utilisateur.idAnnuaire) || i.creePar === utilisateur.id

export const arrondirApercuResteAFaire = (a: ApercuResteAFaire): ApercuResteAFaire => {
  const e = (x: ApercuResteAFaire['avant']): ApercuResteAFaire['avant'] => ({ ...x, coutTotal: Math.round(x.coutTotal), partAnterieure: Math.round(x.partAnterieure), buildExercice: Math.round(x.buildExercice), report: Math.round(x.report) })
  return {
    ...a, passe: Math.round(a.passe), dontAnterieur: Math.round(a.dontAnterieur), coutTotal: Math.round(a.coutTotal), resteAuBudget: Math.round(a.resteAuBudget),
    resteAFaire: Math.round(a.resteAFaire), parTrimestre: Math.round(a.parTrimestre), coutTotalRevu: Math.round(a.coutTotalRevu), ecart: Math.round(a.ecart),
    avant: e(a.avant), apres: e(a.apres), trimestres: a.trimestres.map((t) => ({ trimestre: t.trimestre, avant: Math.round(t.avant), apres: Math.round(t.apres) })),
  }
}

/** Aperçu d'une revue du reste à faire (euros arrondis) : sans saisie, le plan actuel ; refus du domaine dans `refus`. Tout rôle reconnu. */
export const previsualiserResteAFaire =
  (deps: DepsRequete) =>
  async (entree: EntreePrevisualiserResteAFaire): Promise<Result<ApercuResteAFaire, ErreurCommande>> => {
    const acces = autoriser(deps, 'previsualiserResteAFaire', entree.id)
    if (!acces.ok) return acces
    const active = exigerBudget(deps)
    if (!active.ok) return active
    const lu = Entree.safeParse(entree)
    if (!lu.success) return err(validation(lu.error.issues[0]?.path.join('.') ?? '', 'valeur_invalide'))
    const exercice = await lireExerciceIndex(deps, lu.data.exercice)
    if (!exercice.ok) return exercice
    const initiative = await deps.index.lire(lu.data.id)
    if (initiative?.type !== 'initiative') return err({ code: 'objet_introuvable', id: lu.data.id })
    const c = contexteResteAFaire(await exerciceCalcul(deps, exercice.valeur), initiative, lu.data.campagne)
    if (!c.ok) return c
    const saisie = {
      ...(lu.data.resteAFaire === undefined ? {} : { resteAFaire: lu.data.resteAFaire }),
      ...(lu.data.dureeRestante === undefined ? {} : { dureeRestante: lu.data.dureeRestante }),
      ...(lu.data.featuresLivreesPct === undefined ? {} : { featuresLivreesPct: lu.data.featuresLivreesPct }),
    }
    return ok(arrondirApercuResteAFaire(apercuResteAFaire(initiative, c.valeur.ctx, c.valeur.arrete, saisie)))
  }
