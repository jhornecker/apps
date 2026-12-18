import {
  alignerBuildSurLots, buildDeInitiative, chargeDesEquipes, coherenceCharge, DureeTrimestres, err, indexDe, IniId, niveauDeCharge, ok, PARAMETRAGE_PORTEFEUILLES_PAR_DEFAUT, tauxDeCharge,
  Trimestre, trimestreDe, type BuildServi, type Initiative, type NiveauCharge, type Result, type SignalCoherenceCharge,
} from '@cadre/domaine'
import { z } from 'zod'
import { validation, type ErreurCommande } from '../commandes/commun.ts'
import { budgetActif, capaciteActive } from '../extensions.ts'
import { autoriser } from '../securite/autoriser.ts'
import { tousVisibles } from './commun.ts'
import { exerciceParDefaut } from './exercice.ts'
import { exerciceCalculDepuis } from './tjm-exercice.ts'
import { initiativeACharger, joursTrimestreDe } from './charge-initiative.ts'
import type { DepsPortefeuilles } from './portefeuilles.ts'

// Aperçu de la charge des équipes d'un projet en cours de saisie (UX-E40, LLD wizards § 4.4, RG-PB-06) : rejoue `chargeDesEquipes`, le calcul de la Roadmap
// capacitaire, sur toutes les initiatives visibles, l'initiative étant remplacée par la version proposée (lots pas encore enregistrés compris). N'écrit rien.

const LotPropose = z.strictObject({
  id: z.string().max(40).optional(),
  titre: z.string().trim().min(1).max(200),
  debut: z.union([Trimestre, z.literal('a_la_suite')]),
  dureeTrimestres: DureeTrimestres,
  equipe: z.string().trim().min(1).max(60).nullable().default(null),
  budget: z.number().int().min(0).max(1_000_000_000_000).nullable().default(null),
})

const Entree = z.strictObject({
  id: IniId,
  avecLots: z.boolean(),
  demarrage: Trimestre.nullable().default(null),
  dureeTrimestres: DureeTrimestres.max(8).nullable().default(null),
  equipe: z.string().trim().min(1).max(60).nullable().default(null),
  /** Sans lot : le build (C2, aucune saisie en jours). */
  budget: z.number().int().min(0).max(1_000_000_000_000).nullable().default(null),
  lots: z.array(LotPropose).max(20).default([]),
})
export type EntreeApercuCharge = z.input<typeof Entree>

export type CelluleChargeApercu = {
  readonly trimestre: Trimestre
  /** Jours du projet en cours de saisie, et ceux de toutes les autres initiatives (agrégés : aucun titre n'en sort). */
  readonly joursProjet: number
  readonly joursAutres: number
  readonly capaciteJours: number
  readonly taux: number | null
  readonly niveau: NiveauCharge | null
}
export type LigneEquipeApercu = { readonly equipe: string; readonly libelle: string; readonly personnes: number; readonly trimestres: readonly CelluleChargeApercu[]; readonly surcharge: boolean }
export type ApercuChargeEquipes = {
  readonly joursProductifsTrimestre: number
  readonly equipes: readonly LigneEquipeApercu[]
  readonly surcharge: boolean
  readonly build: BuildServi
  readonly coherence: readonly SignalCoherenceCharge[]
}

/** Jours entiers à l'écran (la charge est arrondie au centième d'ETP par `chargeDesEquipes`, comme la Roadmap). */
const arrondir = (n: number): number => Math.round(n)

/** `POST /initiatives/:id/work-packages/load-preview` : lecture seule. L'initiative doit être visible de l'appelant. */
export const previsualiserChargeEquipes =
  (deps: DepsPortefeuilles) =>
  async (entree: EntreeApercuCharge): Promise<Result<ApercuChargeEquipes, ErreurCommande>> => {
    const acces = autoriser(deps, 'previsualiserChargeEquipes', typeof entree.id === 'string' ? entree.id : undefined)
    if (!acces.ok) return acces
    const lu = Entree.safeParse(entree)
    if (!lu.success) return err(validation(lu.error.issues[0]?.path.join('.') ?? '', 'valeur_invalide'))
    const e = lu.data
    const visibles = await tousVisibles(deps, 'initiative')
    const courante = visibles.find((i) => i.id === e.id)
    if (courante === undefined) return err({ code: 'objet_introuvable', id: e.id })
    const parametrage = (await (deps.portefeuilles?.lire() ?? Promise.resolve({ parametrage: PARAMETRAGE_PORTEFEUILLES_PAR_DEFAUT }))).parametrage
    const exercices = budgetActif(deps) ? await tousVisibles(deps, 'exercice') : []
    const choisi = exerciceParDefaut(exercices)
    const exercice = choisi === undefined ? undefined : exerciceCalculDepuis(choisi, parametrage)
    const jt = joursTrimestreDe(exercice)
    const jh = capaciteActive(deps)

    // Version proposée : calendrier, équipe et lots remplacés ; `statut` du lot `planifie` (il compte dans la charge), identifiants existants gardés.
    const lots = e.avecLots ? e.lots.map((l, k) => ({
      ...(courante.lots.find((x) => x.id === l.id) ?? { livrables: null, liens: [], taille: null, chargeJh: null, confiance: null, livreLe: null }),
      id: (courante.lots.find((x) => x.id === l.id)?.id ?? `${e.id}-L${String(k + 1)}`) as Initiative['lots'][number]['id'],
      titre: l.titre, statut: 'planifie' as const, dureeTrimestres: l.dureeTrimestres, demarrage: l.debut === 'a_la_suite' ? null : l.debut, equipe: l.equipe, budget: l.budget,
    })) : []
    const sousEnveloppes = e.avecLots || e.budget === null ? courante.sousEnveloppes : [{ libelle: null, montant: e.budget, nature: 'capex' as const, source: 'interne' as const }]
    const proposee: Initiative = { ...courante, demarrage: e.demarrage, dureeTrimestres: e.dureeTrimestres, equipe: e.equipe, lots, sousEnveloppes }
    const alignee: Initiative = { ...proposee, sousEnveloppes: [...alignerBuildSurLots(proposee)] }

    // Fenêtre : de la première période du projet à la dernière, au moins un trimestre.
    const debut = e.demarrage ?? lots.flatMap((l) => (l.demarrage === null ? [] : [l.demarrage]))[0] ?? null
    if (debut === null) return ok({ joursProductifsTrimestre: jt, equipes: [], surcharge: false, build: buildDeInitiative(alignee), coherence: coherenceCharge(alignee) })
    const duree = Math.max(e.dureeTrimestres ?? 1, lots.reduce((s, l) => s + (l.dureeTrimestres ?? 1), 0), 1)
    const trimestres: Trimestre[] = Array.from({ length: Math.min(duree + 4, 16) }, (_, k) => trimestreDe(indexDe(debut) + k))

    const autres = visibles.filter((i) => i.id !== e.id && i.statut !== 'abandonnee')
    const charge = (liste: readonly Initiative[]) => chargeDesEquipes(liste.map((i) => initiativeACharger(i, jh, exercice)), parametrage.equipes, trimestres, jt)
    const avec = charge([...autres, alignee]), sans = charge(autres)
    const codes = new Set<string>(Object.entries(avec.parEquipe).filter(([code, l]) => l.some((c, k) => c !== (sans.parEquipe[code]?.[k] ?? 0))).map(([code]) => code))
    const equipes: LigneEquipeApercu[] = parametrage.equipes.filter((q) => codes.has(q.code)).map((q) => {
      const capaciteEtp = q.active ? q.personnes : 0
      const trimestresEquipe = trimestres.map((t, k): CelluleChargeApercu => {
        const total = avec.parEquipe[q.code]?.[k] ?? 0
        const hors = sans.parEquipe[q.code]?.[k] ?? 0
        return { trimestre: t, joursProjet: arrondir((total - hors) * jt), joursAutres: arrondir(hors * jt), capaciteJours: arrondir(capaciteEtp * jt), taux: tauxDeCharge(total, capaciteEtp), niveau: niveauDeCharge(total, capaciteEtp) }
      })
      return { equipe: q.code, libelle: q.libelle, personnes: q.personnes, trimestres: trimestresEquipe, surcharge: trimestresEquipe.some((c) => c.niveau === 'rouge') }
    })
    return ok({ joursProductifsTrimestre: jt, equipes, surcharge: equipes.some((q) => q.surcharge), build: buildDeInitiative(alignee), coherence: coherenceCharge(alignee) })
  }
