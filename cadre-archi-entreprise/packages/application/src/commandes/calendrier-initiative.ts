import {
  calendrierDe, coutFacialTrimestriel, coutsInitiative, dureeDesLots, DureeTrimestres, err, IniId, ok, resoudreCalendrier, resoudreEquipe, Trimestre,
  type CalendrierInitiative, type Initiative, type Result, type SaisieCalendrier,
} from '@cadre/domaine'
import { z } from 'zod'
import { budgetActif } from '../extensions.ts'
import { autoriser } from '../securite/autoriser.ts'
import { PERMISSIONS } from '../securite/permissions.ts'
import type { Utilisateur } from '../ports/identite.ts'
import { tousVisibles } from '../requetes/commun.ts'
import { calendrierApres, invalide, modifierInitiative, SIENNES } from './budget-initiative.ts'
import { validation, type DepsEcriture, type ErreurCommande } from './commun.ts'

// Calendrier de l'initiative (UX-E20-F06, LLD fiche-initiative-serveur § 2.1, 2.2, 2.6) : une seule commande pour le formulaire et la barre « Calendrier »
// de Planning et budget ; le serveur calcule, le front n'a plus rien à calculer. L'aperçu (`apercuCalendrier`) fait le même calcul sans rien écrire.

/** Ce que l'utilisateur sait : le début et la durée, la fin et la durée, ou la fin seule (la durée vient alors du budget, avec une équipe). */
export const SaisieCalendrierEntree = z.discriminatedUnion('mode', [
  z.strictObject({ mode: z.literal('debut'), debut: Trimestre, duree: DureeTrimestres }),
  z.strictObject({ mode: z.literal('fin'), fin: Trimestre, duree: DureeTrimestres.nullable() }),
])

const Empreinte = z.string().min(1).max(64).optional()
const EntreeDefinirCalendrierSchema = z.strictObject({ id: IniId, empreinte: Empreinte, saisie: SaisieCalendrierEntree })
export type EntreeDefinirCalendrier = { id: IniId; empreinte?: string | undefined; saisie: SaisieCalendrier }

/** Calendrier rendu : début, durée, fin calculée, provisoire (pas encore daté), et fin des lots quand elle dépasse. */
export const CalendrierSortie = z.strictObject({
  debut: Trimestre.nullable(),
  duree: z.number().int().min(1).max(40),
  fin: Trimestre.nullable(),
  provisoire: z.boolean(),
  lotsFinissentLe: Trimestre.nullable(),
})

/** Sortie de `definirCalendrier` et de `apercuCalendrier` : `origineDuree: 'budget'` quand la durée vient du coût de build (RG-CAL-06) ; `coutTrimestriel` seulement à qui voit le budget. */
export const SortieCalendrier = z.strictObject({
  calendrier: CalendrierSortie,
  origineDuree: z.enum(['saisie', 'budget']),
  coutTrimestriel: z.number().int().min(0).optional(),
})
export type SortieCalendrier = z.infer<typeof SortieCalendrier>

type DepsCalendrier = DepsEcriture

/** Taux d'accompagnement de l'exercice que la fiche lit par défaut (le plus récent ouvert, à défaut le plus récent) ; 0 sans Budget ni exercice. */
export const tauxAccompagnementParDefaut = async (deps: DepsCalendrier): Promise<number> => {
  if (!budgetActif(deps)) return 0
  const exercices = [...(await tousVisibles(deps, 'exercice'))].sort((a, b) => b.annee - a.annee)
  return (exercices.find((e) => e.statut !== 'clos') ?? exercices[0])?.accompagnementExternePct ?? 0
}

/** Équipe active de l'initiative et son coût trimestriel (Q3 : sans équipe, la durée ne se déduit pas du budget). */
const equipeDe = async (deps: DepsCalendrier, i: Initiative): Promise<{ avecEquipe: boolean; coutTrimestriel: number | null }> => {
  const etat = await deps.portefeuilles?.lire()
  const resolue = resoudreEquipe(i.equipe, etat?.parametrage.equipes ?? [])
  if (resolue?.genre !== 'declaree' || !resolue.equipe.active) return { avecEquipe: false, coutTrimestriel: null }
  return { avecEquipe: true, coutTrimestriel: coutFacialTrimestriel(resolue.equipe) }
}

/** Le coût trimestriel retenu n'est rendu qu'aux rôles qui voient le budget (LLD § 2.7). */
const voitLeBudget = (utilisateur: Utilisateur): boolean => PERMISSIONS.lireMontantsInitiative.some((r) => utilisateur.roles.includes(r))

export type ResolutionCalendrier = { readonly apres: Initiative; readonly origineDuree: 'saisie' | 'budget'; readonly coutTrimestriel: number | null }

/**
 * Le calcul commun à la commande et à l'aperçu (RG-CAL-01 à 06) : résout la saisie, refuse une durée sous la somme des lots, puis range début et durée :
 * `demarrage` si l'initiative est datée (les lots suivent, étalement et exercices clos contrôlés comme `definirDemarrage`), sinon `dateSouhaitee`. Rien n'est écrit.
 */
export const resoudreSurInitiative = async (deps: DepsCalendrier, i: Initiative, saisie: SaisieCalendrier): Promise<Result<ResolutionCalendrier, ErreurCommande>> => {
  const { avecEquipe, coutTrimestriel } = await equipeDe(deps, i)
  const build = coutsInitiative(i, await tauxAccompagnementParDefaut(deps)).build
  const resolu = resoudreCalendrier(saisie, { build, coutTrimestriel, avecEquipe })
  if (!resolu.ok) return resolu
  const minimum = dureeDesLots(i.lots)
  if (minimum !== null && resolu.valeur.duree < minimum) return err(validation('duree', 'inferieure_aux_lots'))
  const { debut, duree } = resolu.valeur
  const origineDuree = saisie.mode === 'fin' && saisie.duree === null ? 'budget' : 'saisie'
  const rendu = { origineDuree, coutTrimestriel: origineDuree === 'budget' ? coutTrimestriel : null } as const
  if (i.demarrage === null) return ok({ apres: { ...i, dateSouhaitee: debut, dureeTrimestres: duree }, ...rendu })
  const apres = await calendrierApres(deps, i, debut, duree, undefined)
  return apres.ok ? ok({ apres: apres.valeur, ...rendu }) : apres
}

/** La sortie rendue à l'écran pour une initiative après calcul. */
export const sortieCalendrier = (r: ResolutionCalendrier, utilisateur: Utilisateur): SortieCalendrier => {
  const c: CalendrierInitiative = calendrierDe(r.apres)
  return {
    calendrier: { debut: c.debut, duree: c.duree, fin: c.fin, provisoire: c.provisoire, lotsFinissentLe: c.lotsFinissentLe },
    origineDuree: r.origineDuree,
    ...(r.origineDuree === 'budget' && r.coutTrimestriel !== null && voitLeBudget(utilisateur) ? { coutTrimestriel: r.coutTrimestriel } : {}),
  }
}

/**
 * Définit le calendrier d'une initiative : début + durée, fin + durée, ou fin seule (durée tirée du coût de build de l'équipe). Droits de `definirDemarrage`
 * (architecte, porteur de la sienne) ; une initiative déjà datée exige en plus ceux de `definirDemarrage`. Écrit `demarrage` (datée) ou `dateSouhaitee`, et `dureeTrimestres`.
 */
export const definirCalendrier =
  (deps: DepsCalendrier) =>
  async (entree: EntreeDefinirCalendrier): Promise<Result<SortieCalendrier, ErreurCommande>> => {
    const acces = autoriser(deps, 'definirCalendrier', entree.id)
    if (!acces.ok) return acces
    const lu = EntreeDefinirCalendrierSchema.safeParse(entree)
    let resolution: ResolutionCalendrier | undefined
    const ecrit = await modifierInitiative(deps, 'definirCalendrier', entree.id, lu.success ? lu.data.empreinte : undefined, { ...SIENNES, sansBudget: true }, async (i) => {
      if (!lu.success) return err(invalide(lu.error))
      if (i.demarrage !== null) {
        const datee = autoriser(deps, 'definirDemarrage', i.id)
        if (!datee.ok) return datee
      }
      const r = await resoudreSurInitiative(deps, i, lu.data.saisie)
      if (!r.ok) return r
      resolution = r.valeur
      return ok(r.valeur.apres)
    })
    if (!ecrit.ok) return ecrit
    return resolution === undefined ? err(validation('', 'calendrier_introuvable')) : ok(sortieCalendrier({ ...resolution, apres: ecrit.valeur }, acces.valeur))
  }
