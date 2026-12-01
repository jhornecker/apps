import {
  detecterAdherences, err, ok, pairesRelieesParDependance, PARAMETRAGE_PORTEFEUILLES_PAR_DEFAUT, SelectionPortefeuille, IniId,
  type AdherenceDetectee, type ContexteAdherences, type Initiative, type ParametrageAdherences, type QualificationPosee, type Result, type SignalDetecte,
} from '@cadre/domaine'
import { z } from 'zod'
import { validation, type ErreurCommande } from '../commandes/commun.ts'
import { extensionsActives } from '../extensions.ts'
import { autoriser } from '../securite/autoriser.ts'
import { tous } from './commun.ts'
import { calculerRoadmap, type DepsCompositions } from './compositions.ts'
import { chargerDependances, type DonneesDependances } from './dependances.ts'

/** Paramétrage des adhérences : le fichier, le dernier valide, ou le défaut (jamais d'échec). */
export const parametrageAdherences = async (deps: { portefeuilles?: DepsCompositions['portefeuilles'] }): Promise<ParametrageAdherences> =>
  (deps.portefeuilles === undefined ? PARAMETRAGE_PORTEFEUILLES_PAR_DEFAUT : (await deps.portefeuilles.lire()).parametrage).adherences

export type DonneesAdherences = {
  readonly initiatives: readonly Initiative[]
  readonly adherences: readonly AdherenceDetectee[]
  readonly parametrage: ParametrageAdherences
  /** Contexte de la détection (composition affichée, extensions, paires reliées et qualifiées) : sert aussi à évaluer une paire isolée. */
  readonly contexte: ContexteAdherences
  /** Dépendances déjà calculées (la matrice les montre) ; absentes quand l'appelant n'en a pas besoin. */
  readonly dependances: DonneesDependances
}

/** Qualifications posées : les liens `adherence` de chaque initiative (fichier de la plus petite). */
export const qualificationsPosees = (initiatives: readonly Initiative[]): readonly QualificationPosee[] =>
  initiatives.flatMap((i) => i.liens.flatMap((l) => (l.type === 'adherence' ? [{ a: i.id, b: l.cible, qualification: l.qualification, signaux: l.signaux }] : [])))

/**
 * Calcul commun des lectures d'adhérences et des commandes qui qualifient : initiatives, composition affichée (périodes), dépendances
 * (paires déjà reliées), gaps et applications (capacités), extensions actives, paramétrage. Aucun contrôle d'accès : l'appelant l'a fait.
 * `parmi` limite le calcul aux paires d'une initiative (recalcul après modification) ; `selection` simule une autre composition.
 */
export const chargerAdherences = async (deps: DepsCompositions, options: { parmi?: IniId | undefined; selection?: readonly SelectionPortefeuille[] | undefined } = {}): Promise<Result<DonneesAdherences, ErreurCommande>> => {
  const dependances = await chargerDependances(deps, options.selection)
  if (!dependances.ok) return dependances
  const roadmap = await calculerRoadmap(deps, options.selection === undefined ? {} : { selection: options.selection })
  if (!roadmap.ok) return roadmap
  const placements: ContexteAdherences['placements'] = Object.fromEntries(roadmap.valeur.vue.portefeuilles.flatMap((v) => v.placements.map((p) => [p.lot, { debut: p.debut, duree: p.duree }] as const)))
  const extensions = extensionsActives(deps)
  const architecture = extensions.includes('architecture')
  // Les capacités ne servent qu'au signal `meme_capacite` de l'extension : inutile de lire gaps et applications sans elle (aucune trace).
  const capacitesDeGap = new Map<string, readonly string[]>()
  const capacitesDApplication = new Map<string, readonly string[]>()
  if (architecture) {
    for (const g of await tous(deps.index, 'gap')) capacitesDeGap.set(g.id, g.liens.flatMap((l) => (l.type === 'porte_sur' && l.cible.startsWith('CAP-') ? [l.cible] : [])))
    for (const a of await tous(deps.index, 'application')) capacitesDApplication.set(a.id, a.liens.flatMap((l) => (l.type === 'sert' ? [l.cible] : [])))
  }
  const parametrage = await parametrageAdherences(deps)
  const initiatives = roadmap.valeur.initiatives
  const contexte: ContexteAdherences = {
    placements, parametrage, extensions, capacitesDeGap, capacitesDApplication,
    reliees: pairesRelieesParDependance(dependances.valeur.resultat.dependances), qualifiees: qualificationsPosees(initiatives), parmi: options.parmi,
  }
  return ok({ initiatives, adherences: detecterAdherences(initiatives, contexte), parametrage, contexte, dependances: dependances.valeur })
}

/** Une adhérence prête à afficher : le calcul du domaine, plus les libellés (jamais une requête par cellule). */
export type AdherenceVue = AdherenceDetectee & {
  readonly aTitre: string
  readonly bTitre: string
  readonly aPortefeuille: string | null
  readonly bPortefeuille: string | null
  readonly entrePortefeuilles: boolean
  /** Détail du lien posé quand la paire est qualifiée. */
  readonly qualifiee: { readonly qualifiePar: string; readonly date: string; readonly decision: string | null; readonly score: number; readonly signaux: readonly SignalDetecte['code'][] } | null
}

export const vueAdherence = (r: AdherenceDetectee, initiatives: readonly Initiative[]): AdherenceVue => {
  const a = initiatives.find((i) => i.id === r.a)
  const b = initiatives.find((i) => i.id === r.b)
  const lien = a?.liens.find((l) => l.type === 'adherence' && l.cible === r.b)
  return {
    ...r,
    aTitre: a?.titre ?? r.a, bTitre: b?.titre ?? r.b, aPortefeuille: a?.portefeuille ?? null, bPortefeuille: b?.portefeuille ?? null,
    entrePortefeuilles: a?.portefeuille != null && b?.portefeuille != null && a.portefeuille !== b.portefeuille,
    qualifiee: lien?.type === 'adherence' ? { qualifiePar: lien.qualifiePar, date: lien.date, decision: lien.decision, score: lien.score, signaux: lien.signaux } : null,
  }
}

export type AdherencesLues = {
  readonly seuil: number
  readonly adherences: readonly AdherenceVue[]
}

const Entree = z.strictObject({ parmi: IniId.optional(), selection: z.array(SelectionPortefeuille).max(100).optional() })

/**
 * Les paires d'initiatives proposées (`proposee`), à requalifier (`a_requalifier`) et déjà qualifiées (`qualifiee`), triées par ID,
 * avec leur score et leurs signaux (RG-ADH-01 à RG-ADH-03). Calculé à chaque lecture : rien n'est stocké pour une adhérence non qualifiée.
 */
export const lireAdherences =
  (deps: DepsCompositions) =>
  async (entree: { parmi?: IniId | undefined; selection?: readonly SelectionPortefeuille[] | undefined } = {}): Promise<Result<AdherencesLues, ErreurCommande>> => {
    const acces = autoriser(deps, 'lireAdherences')
    if (!acces.ok) return acces
    const lu = Entree.safeParse(entree)
    if (!lu.success) return err(validation(lu.error.issues[0]?.path.join('.') ?? '', 'valeur_invalide'))
    const donnees = await chargerAdherences(deps, { parmi: lu.data.parmi, selection: lu.data.selection })
    if (!donnees.ok) return donnees
    return ok({ seuil: donnees.valeur.parametrage.seuil, adherences: donnees.valeur.adherences.map((r) => vueAdherence(r, donnees.valeur.initiatives)) })
  }

/** Seuil et poids appliqués (le fichier de paramétrage, ou les défauts de la spec) : affichés à l'écran, jamais saisis par le front. */
export const lireParametrageAdherences =
  (deps: DepsCompositions) =>
  async (): Promise<Result<{ parametrage: ParametrageAdherences }, ErreurCommande>> => {
    const acces = autoriser(deps, 'lireParametrageAdherences')
    if (!acces.ok) return acces
    return ok({ parametrage: await parametrageAdherences(deps) })
  }
