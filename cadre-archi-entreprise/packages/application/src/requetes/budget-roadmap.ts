import {
  agregerBudgetRoadmap, anneeDeDepart, chargeJhDe, chiffrerInitiative, CmpId, coutInitiative, coutMoyenJourSquad, effectifNominal, err, exerciceDeTrimestre, fenetreDe, ok, PARAMETRAGE_PORTEFEUILLES_PAR_DEFAUT, parametresDuGabarit,
  periodeDePlacements, SelectionPortefeuille,
  type BudgetRoadmap, type Initiative, type InitiativeBudgetee, type ParametragePortefeuilles, type Placement, type PortefeuilleBudgetable, type Result,
} from '@cadre/domaine'
import { z } from 'zod'
import { validation, type ErreurCommande } from '../commandes/commun.ts'
import { capaciteActive, exigerBudget } from '../extensions.ts'
import { autoriser } from '../securite/autoriser.ts'
import { tous } from './commun.ts'
import { calculerRoadmap, type DepsCompositions } from './compositions.ts'

// Budget de la roadmap (UX-E03-F03) : capex, opex et revex d'un exercice, par initiative, par portefeuille et pour toute la roadmap, comparés
// aux enveloppes (globale ou par portefeuille), avec les dépassements ligne par ligne. Calcul pur dans le domaine (`agregerBudgetRoadmap`) ;
// ce fichier charge les initiatives et le paramétrage. Extension Budget requise ; la charge (j·h) et les squads ne sont lues que si l'extension
// Capacité est active. Rien n'est écrit.
//
// ── Signature pour F05 (budget sur le brouillon) ─────────────────────────────────────────────────────────────────────────────────────────
//   calculerBudgetRoadmap(deps: DepsPortefeuilles & { horloge }, entree: {
//     portefeuilles: readonly { portefeuille: string; placements: readonly { lot: string; debut: Trimestre; duree: number }[] }[]
//     annee?: number      // année de la fenêtre de 8 trimestres ; défaut : année du premier placement, sinon du jour
//     exercice?: number   // exercice fiscal ; défaut : celui du premier trimestre de la fenêtre
//   }): Promise<Result<BudgetRoadmap, ErreurCommande>>
// `lot` est l'ID du lot (INI-001-L1) ou de l'initiative (lot implicite). Aucune lecture de scénario ni de composition : le jeu de placements
// fourni est rejoué tel quel (ceux du brouillon, d'une simulation). Aucun contrôle d'accès ni d'extension : l'appelant (F05) les fait.
// `lireBudgetRoadmap` est la même chose sur la roadmap composée (défaut, sélection simulée ou composition enregistrée).
// ─────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────

export type BudgetRoadmapVue = BudgetRoadmap & {
  /** Devise du référentiel (celle des coûts saisis ; euro à défaut). */
  readonly devise: string
}

export type EntreeCalculBudgetRoadmap = {
  readonly portefeuilles: readonly { readonly portefeuille: string; readonly placements: readonly { readonly lot: string; readonly debut: Placement['debut']; readonly duree: number }[] }[]
  readonly annee?: number | undefined
  readonly exercice?: number | undefined
}

/** Initiative placée : son ID quand le placement porte sur elle ou sur l'un de ses lots, sinon rien. */
const initiativeDuPlacement = (initiatives: readonly Initiative[], lot: string): Initiative | undefined =>
  initiatives.find((i) => i.id === lot || i.lots.some((l) => l.id === lot))

const squadsDe = (parametrage: ParametragePortefeuilles, code: string): PortefeuilleBudgetable['squads'] => {
  const p = parametrage.portefeuilles.find((x) => x.code === code)
  if (p?.enveloppeSquads === null || p?.enveloppeSquads === undefined) return null
  const gabarit = p.gabarits[0] ?? null
  const pp = parametresDuGabarit(parametrage.parametresCaf, gabarit)
  return { nombre: p.enveloppeSquads, dev: p.enveloppeSquads * effectifNominal(gabarit, pp) }
}

/**
 * Calcule le budget d'un jeu de placements (voir la signature en tête de fichier). Aucun contrôle d'accès : l'appelant l'a fait.
 */
export const calculerBudgetRoadmap = async (
  deps: DepsCompositions & { horloge: { aujourdhui(): string } }, entree: EntreeCalculBudgetRoadmap,
): Promise<Result<BudgetRoadmapVue, ErreurCommande>> => {
  const etat = await (deps.portefeuilles?.lire() ?? Promise.resolve({ parametrage: PARAMETRAGE_PORTEFEUILLES_PAR_DEFAUT }))
  const parametrage = etat.parametrage
  const budget = parametrage.budget
  const avecCharge = capaciteActive(deps)
  const initiatives = await tous(deps.index, 'initiative')
  const annee = entree.annee ?? anneeDeDepart(entree.portefeuilles.flatMap((g) => g.placements.map((p) => p.debut)), deps.horloge.aujourdhui())
  const trimestres = fenetreDe(annee).trimestres
  const exercice = entree.exercice ?? exerciceDeTrimestre(trimestres[0] ?? `${String(annee)}-T1`, budget.debutExerciceMois) ?? annee

  const placees: InitiativeBudgetee[] = []
  let devise = 'EUR'
  for (const g of entree.portefeuilles) {
    const parIni = new Map<string, { ini: Initiative; placements: Placement[] }>()
    for (const p of g.placements) {
      const ini = initiativeDuPlacement(initiatives, p.lot)
      if (ini === undefined) continue
      const courant = parIni.get(ini.id) ?? { ini, placements: [] }
      courant.placements.push({ debut: p.debut, duree: p.duree })
      parIni.set(ini.id, courant)
    }
    const pf = parametrage.portefeuilles.find((x) => x.code === g.portefeuille)
    const coutJourSquad = coutMoyenJourSquad(pf?.coutJourSquad, budget.coutJourSquad)
    const caf = parametresDuGabarit(parametrage.parametresCaf, pf?.gabarits[0] ?? null)
    const params = { coefficientProjet: budget.coefficientProjet, joursProductifsTrimestre: caf.joursProductifsTrimestre, coutJourSquad }
    for (const { ini, placements } of parIni.values()) {
      const periode = periodeDePlacements(placements)
      if (periode === null) continue
      // Chaque lot coûte selon la durée de son propre placement ; les développeurs ne se lisent qu'avec l'extension Capacité (comme la taille).
      const dureeDe = (id: string, repli: number | null): number => g.placements.find((p) => p.lot === id)?.duree ?? repli ?? ini.dureeTrimestres ?? periode.duree
      const unite = (e: { taille: Parameters<typeof chargeJhDe>[0]['taille']; chargeJh: number | null; devParTrimestre: number | null }, trimestres: number) =>
        ({ devParTrimestre: avecCharge ? e.devParTrimestre : null, chargeJh: avecCharge ? chargeJhDe(e, parametrage.parametresCaf) : null, trimestres })
      const chiffrage = chiffrerInitiative({ propre: unite(ini, dureeDe(ini.id, periode.duree)), lots: ini.lots.map((l) => unite(l, dureeDe(l.id, l.dureeTrimestres))) }, params)
      const chargeJh = chiffrage.chargeJh
      const cout = coutInitiative(ini.valeur.cout, chiffrage.cout)
      if (cout !== null && !cout.estime) devise = cout.devise
      placees.push({ id: ini.id, titre: ini.titre, portefeuille: g.portefeuille, priorite: ini.priorite, build: cout?.build ?? null, runAnnuel: cout?.runAnnuel ?? null, estime: cout?.estime ?? false, chargeJh, periode })
    }
  }

  const portefeuilles: PortefeuilleBudgetable[] = [...new Set([...entree.portefeuilles.map((g) => g.portefeuille), ...parametrage.portefeuilles.map((p) => p.code)])].map((code) => ({
    code,
    enveloppes: parametrage.portefeuilles.find((p) => p.code === code)?.enveloppes ?? [],
    squads: avecCharge ? squadsDe(parametrage, code) : null,
  }))
  const resultat = agregerBudgetRoadmap({ initiatives: placees, portefeuilles, enveloppesGlobales: budget.enveloppesGlobales, debutMois: budget.debutExerciceMois, exercice, trimestres, coutJourSquad: budget.coutJourSquad })
  return ok({ ...resultat, devise })
}

const Entree = z.strictObject({
  selection: z.array(SelectionPortefeuille).max(100).optional(),
  composition: CmpId.optional(),
  annee: z.number().int().min(2000).max(2100).optional(),
  exercice: z.number().int().min(2000).max(2200).optional(),
})
export type EntreeLireBudgetRoadmap = z.input<typeof Entree>

/**
 * Budget de la roadmap composée (défaut, sélection simulée ou composition enregistrée) pour un exercice fiscal. Permission propre
 * `lireBudgetRoadmap` (famille `lireBudget`) ; extension Budget requise (`extension_inactive` sinon).
 */
export const lireBudgetRoadmap =
  (deps: DepsCompositions & { horloge: { aujourdhui(): string } }) =>
  async (entree: EntreeLireBudgetRoadmap = {}): Promise<Result<BudgetRoadmapVue, ErreurCommande>> => {
    const acces = autoriser(deps, 'lireBudgetRoadmap')
    if (!acces.ok) return acces
    const active = exigerBudget(deps)
    if (!active.ok) return active
    const lu = Entree.safeParse(entree)
    if (!lu.success) return err(validation(lu.error.issues[0]?.path.join('.') ?? '', 'valeur_invalide'))
    const roadmap = await calculerRoadmap(deps, { selection: lu.data.selection, composition: lu.data.composition })
    if (!roadmap.ok) return roadmap
    return calculerBudgetRoadmap(deps, { portefeuilles: roadmap.valeur.vue.portefeuilles.map((p) => ({ portefeuille: p.portefeuille, placements: p.placements })), annee: lu.data.annee, exercice: lu.data.exercice })
  }
