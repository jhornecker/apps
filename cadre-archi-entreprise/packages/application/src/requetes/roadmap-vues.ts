import {
  anneeDeDepart, barreInitiative, comparerIds, campagneDe, CampagneId, contexteMontants, CRITICITES_DEPENDANCE, DateSouhaitee, err, ETATS_DEPENDANCE, ExerciceId, fenetreDe, idCampagne,
  initiativesADater, IniId, LotIniId, lotsDeLaRoadmap, lotsParEquipe, montantsInitiative, NATURES_DEPENDANCE, NIVEAUX_ALERTE, noeudDeSource, noeudsMetro, ok,
  PARAMETRAGE_PORTEFEUILLES_PAR_DEFAUT, pireNiveauDependances, placementsDeInitiative, Priorite, rangerParPortefeuille, rangerParPriorite, rangsDansLeTrimestre,
  SituationRoadmap, situationDansExercice, StatutLot, teinteDeRang, trimestresDeLHorizon, Trimestre, indexDe,
  type Initiative, type LotLu, type NoeudMetro, type Placement, type Result,
} from '@cadre/domaine'
import { z } from 'zod'
import { validation, type ErreurCommande } from '../commandes/commun.ts'
import { budgetActif, capaciteActive } from '../extensions.ts'
import { autoriser } from '../securite/autoriser.ts'
import { chargerAdherences } from './adherences.ts'
import { dependancesSurPlacements } from './dependances.ts'
import { tousVisibles } from './commun.ts'
import type { DepsPortefeuilles } from './portefeuilles.ts'
import { exerciceParDefaut } from './exercice.ts'

// Roadmap en lecture seule (UX-E12-F03, LLD UX-E12-L2 § 3.1) : une photo des dates posées en amont (campagne et fiches). Schémas zod, types dérivés.

const Niveau = z.enum(NIVEAUX_ALERTE)

export const LotRoadmap = z.object({
  lot: LotIniId, titre: z.string(), statut: StatutLot, equipe: z.string().nullable(),
  debut: Trimestre, duree: z.number().int().min(1), fin: Trimestre, horsFenetre: z.boolean(),
  aLaSuite: z.boolean(), suiteDe: LotIniId.nullable(), avantDemarrage: z.boolean(),
})
export type LotRoadmap = z.infer<typeof LotRoadmap>

export const LigneRoadmap = z.object({
  initiative: IniId, titre: z.string(), portefeuille: z.string().nullable(), priorite: Priorite,
  /** Rang du portefeuille (teinte), `teinteDeRang` : ordre de l'exercice avec Budget, du paramétrage sans. */
  teinte: z.number().int().min(0),
  debut: Trimestre, duree: z.number().int().min(1), fin: Trimestre, horsFenetre: z.boolean(),
  situation: SituationRoadmap.nullable(),
  dependances: z.object({ nombre: z.number().int().min(1), niveau: Niveau }).nullable(),
  lots: z.array(LotRoadmap),
})
export type LigneRoadmap = z.infer<typeof LigneRoadmap>

export const BandeRoadmap = z.object({ genre: z.enum(['portefeuille', 'priorite']), code: z.string().nullable(), lignes: z.array(LigneRoadmap) })
export type BandeRoadmap = z.infer<typeof BandeRoadmap>

export const ADaterRoadmap = z.object({
  initiative: IniId, titre: z.string(), portefeuille: z.string().nullable(), priorite: Priorite, dateSouhaitee: DateSouhaitee.nullable(),
  situation: SituationRoadmap.nullable(),
})
export type ADaterRoadmap = z.infer<typeof ADaterRoadmap>

/** Point du métro (vue Dépendances, un point par lot) : date effective, rang dans le trimestre (décalage vertical), pire alerte où il attend. */
export const NoeudMetroVue = z.object({
  noeud: z.string(), initiative: IniId, lot: LotIniId.nullable(), titre: z.string(), equipe: z.string().nullable(),
  debut: Trimestre, duree: z.number().int().min(1), fin: Trimestre, horsFenetre: z.boolean(), avantDemarrage: z.boolean(),
  rang: z.number().int().min(0), nonTenu: Niveau.nullable(),
})
export type NoeudMetroVue = z.infer<typeof NoeudMetroVue>

/** Lien du métro : `attend` dépend de `fournit` (flèche de `fournit` vers `attend`). `fournit` nul : cible sans point (orpheline, décision, non datée, hors périmètre). */
export const LienMetro = z.object({
  id: z.string(), attend: z.string(), attendTitre: z.string(), fournit: z.string().nullable(), cible: z.string(), cibleTitre: z.string().nullable(),
  nature: z.enum(NATURES_DEPENDANCE), criticite: z.enum(CRITICITES_DEPENDANCE), etat: z.enum(ETATS_DEPENDANCE),
  niveau: Niveau.nullable(), classee: z.boolean(), ecartTrimestres: z.number().int().nullable(), dateTenable: Trimestre.nullable(),
})
export type LienMetro = z.infer<typeof LienMetro>

export const LectureRoadmap = z.object({
  fenetre: z.object({ annee: z.number().int(), trimestres: z.array(Trimestre).length(8), annees: z.array(z.number().int()) }), // `annees` vide avec Budget
  budget: z.object({
    exercice: ExerciceId, annee: z.number().int(),
    exercices: z.array(z.object({ id: ExerciceId, annee: z.number().int(), statut: z.string() })),
    nonRetenues: z.boolean(),
    nonRetenuesMasquees: z.number().int().min(0),
  }).nullable(),
  bandes: z.array(BandeRoadmap),
  aDater: z.array(ADaterRoadmap),
  metro: z.object({
    bandes: z.array(z.object({ portefeuille: z.string().nullable(), noeuds: z.array(NoeudMetroVue) })),
    liens: z.array(LienMetro),
  }),
  capacitaire: z.object({
    etp: z.object({ exercice: ExerciceId, campagne: CampagneId.nullable() }).nullable(),
    equipes: z.array(z.object({ equipe: z.string().nullable(), trimestres: z.array(z.number().int().min(0)).length(8) })),
  }),
}) satisfies z.ZodType
export type LectureRoadmap = z.infer<typeof LectureRoadmap>

const Entree = z.strictObject({
  exercice: ExerciceId.optional(),
  annee: z.number().int().min(2000).max(2100).optional(),
  nonRetenues: z.boolean().optional(),
})
export type EntreeRoadmapVues = z.input<typeof Entree>

type Perimetre = { readonly i: Initiative; readonly situation: SituationRoadmap | null }

const horsDe = (debut: Trimestre, fin: Trimestre, trimestres: readonly Trimestre[]): boolean =>
  indexDe(fin) < indexDe(trimestres[0] ?? '0-T1') || indexDe(debut) > indexDe(trimestres[trimestres.length - 1] ?? '0-T1')

/**
 * Lecture de la Roadmap (UX-E12-F03) sur les **dates des initiatives** seules : sans composition, sans sélection, sans scénario. Sans Budget :
 * par priorité, fenêtre de deux ans ; avec Budget : par portefeuille, horizon de huit trimestres de l'exercice, situation de chaque initiative
 * (retenue, projetée, non retenue). Tout est calculé par du code ; rien n'est écrit ni bloqué.
 * `calculerVuesRoadmap` : le calcul seul, **sans contrôle d'accès** (l'appelant l'a fait : `lireRoadmapVues`, `exporterRoadmap`).
 */
export const calculerVuesRoadmap = async (deps: DepsPortefeuilles, entree: EntreeRoadmapVues = {}): Promise<Result<LectureRoadmap, ErreurCommande>> => {
  const lu = Entree.safeParse(entree)
  if (!lu.success) return err(validation(lu.error.issues[0]?.path.join('.') ?? '', 'valeur_invalide'))
  const nonRetenues = lu.data.nonRetenues ?? false
  const parametrage = (await (deps.portefeuilles?.lire() ?? Promise.resolve({ parametrage: PARAMETRAGE_PORTEFEUILLES_PAR_DEFAUT }))).parametrage

  const donnees = await chargerAdherences(deps)
  if (!donnees.ok) return donnees
  const initiatives = (await tousVisibles(deps, 'initiative')).filter((i) => i.statut !== 'abandonnee')

  // Budget actif et un exercice : fenêtre et situations de l'exercice ; sans exercice, la page se lit comme sans Budget (V5).
  const exercices = budgetActif(deps) ? await tousVisibles(deps, 'exercice') : []
  const demande = lu.data.exercice === undefined ? undefined : exercices.find((e) => e.id === lu.data.exercice)
  if (budgetActif(deps) && lu.data.exercice !== undefined && demande === undefined) return err({ code: 'objet_introuvable', id: lu.data.exercice })
  const exercice = demande ?? exerciceParDefaut(exercices)

  const tous: readonly Perimetre[] = initiatives.map((i) => ({
    i, situation: exercice === undefined ? null : situationDansExercice(i, montantsInitiative(i, contexteMontants(exercice, i.portefeuille)), exercice.id),
  }))
  const dansLePerimetre = tous.filter((p) => p.situation === null || p.situation !== 'non_retenue' || nonRetenues)
  const nonRetenuesMasquees = exercice === undefined || nonRetenues ? 0 : tous.length - dansLePerimetre.length

  const ordre = exercice === undefined ? parametrage.portefeuilles.map((p) => p.code) : exercice.portefeuilles.map((p) => p.portefeuille)
  const debuts = dansLePerimetre.flatMap((p) => { const b = barreInitiative(p.i); return b === null ? [] : [b.debut] })
  const annee = exercice === undefined ? lu.data.annee ?? anneeDeDepart(debuts, deps.horloge.aujourdhui()) : exercice.annee
  const trimestres = exercice === undefined ? fenetreDe(annee).trimestres : trimestresDeLHorizon(contexteMontants(exercice, null).trimestres[0])
  const annees = exercice !== undefined ? [] : [...new Set([annee - 1, annee, annee + 1, annee + 2, ...debuts.map((d) => Number(d.slice(0, 4)))])].toSorted((a, b) => a - b)

  // Dépendances sur les dates des initiatives et des lots (mêmes placements que les barres) : un seul calcul pour les pastilles et le métro.
  const placements: Record<string, Placement> = {}
  for (const i of donnees.valeur.initiatives) Object.assign(placements, placementsDeInitiative(i))
  const { dependances } = await dependancesSurPlacements(deps, donnees.valeur.initiatives, placements)
  const badge = (id: string): LigneRoadmap['dependances'] => {
    const siennes = dependances.filter((d) => d.sourceInitiative === id && d.alerte !== null && d.classeePar === null)
    const niveau = pireNiveauDependances(siennes)
    return niveau === null ? null : { nombre: siennes.length, niveau }
  }

  const lignesBrutes = dansLePerimetre.flatMap(({ i, situation }): LigneRoadmap[] => {
    const barre = barreInitiative(i)
    if (barre === null) return []
    return [{
      initiative: i.id, titre: i.titre, portefeuille: i.portefeuille, priorite: i.priorite, teinte: teinteDeRang(ordre, i.portefeuille),
      debut: barre.debut, duree: barre.duree, fin: barre.fin, horsFenetre: horsDe(barre.debut, barre.fin, trimestres), situation, dependances: badge(i.id),
      lots: lotsDeLaRoadmap(i).map((l) => ({ ...l, horsFenetre: horsDe(l.debut, l.fin, trimestres) })),
    }]
  })
  const bandes: BandeRoadmap[] = exercice === undefined
    ? rangerParPriorite(lignesBrutes).map((b) => ({ genre: 'priorite', code: b.code, lignes: [...b.lignes] }))
    : rangerParPortefeuille(lignesBrutes, ordre).map((b) => ({ genre: 'portefeuille', code: b.code, lignes: [...b.lignes] }))
  const aDater: ADaterRoadmap[] = initiativesADater(dansLePerimetre.map((p) => p.i)).map((i) => ({
    initiative: i.id, titre: i.titre, portefeuille: i.portefeuille, priorite: i.priorite, dateSouhaitee: i.dateSouhaitee,
    situation: dansLePerimetre.find((p) => p.i.id === i.id)?.situation ?? null,
  }))

  // Métro (vue Dépendances, V4) : un point par lot (l'initiative sans lot est son propre point), les liens lus sur les dépendances déclarées.
  // Comme les barres : une initiative « à dater » n'a aucun point, même si l'un de ses lots est daté.
  const brutsMetro: readonly (NoeudMetro & { readonly portefeuille: string | null })[] = dansLePerimetre
    .filter(({ i }) => barreInitiative(i) !== null)
    .toSorted((a, b) => comparerIds(a.i.id, b.i.id))
    .flatMap(({ i }) => noeudsMetro(i).map((n) => ({ ...n, portefeuille: i.portefeuille })))
  const rangs = rangsDansLeTrimestre(brutsMetro)
  const titresDep = donnees.valeur.dependances.titres
  const liensBruts = dependances.flatMap((d) => {
    const attend = noeudDeSource(brutsMetro, d.source, d.sourceGenre)
    return attend === null ? [] : [{ d, attend }]
  })
  const present = new Set(brutsMetro.map((n) => n.noeud))
  const nonTenuDe = (noeud: string): z.infer<typeof Niveau> | null =>
    pireNiveauDependances(liensBruts.filter((l) => l.attend === noeud && l.d.alerte !== null && l.d.classeePar === null).map((l) => l.d))
  const noeudsMetroVue: readonly (NoeudMetroVue & { readonly portefeuille: string | null })[] = brutsMetro.map((n) => ({
    noeud: n.noeud, initiative: n.initiative, lot: n.lot, titre: n.titre, equipe: n.equipe, debut: n.debut, duree: n.duree, fin: n.fin, avantDemarrage: n.avantDemarrage,
    horsFenetre: horsDe(n.debut, n.fin, trimestres), rang: rangs.get(n.noeud) ?? 0, nonTenu: nonTenuDe(n.noeud), portefeuille: n.portefeuille,
  }))
  const codesMetro = [...new Set(noeudsMetroVue.flatMap((n) => (n.portefeuille === null ? [] : [n.portefeuille])))]
    .toSorted((a, b) => (ordre.includes(a) ? ordre.indexOf(a) : ordre.length) - (ordre.includes(b) ? ordre.indexOf(b) : ordre.length) || a.localeCompare(b))
  const bandesMetro = [...codesMetro, ...(noeudsMetroVue.some((n) => n.portefeuille === null) ? [null] : [])].map((code) => ({
    portefeuille: code, noeuds: noeudsMetroVue.filter((n) => n.portefeuille === code).map((n) => NoeudMetroVue.parse(n)),
  }))
  const liens: LienMetro[] = liensBruts.map(({ d, attend }) => ({
    id: d.id, attend, attendTitre: titresDep.get(d.source) ?? '', fournit: d.cibleResolue !== null && present.has(d.cibleResolue) ? d.cibleResolue : null,
    cible: d.cible, cibleTitre: titresDep.get(d.cible) ?? null, nature: d.nature, criticite: d.criticite, etat: d.etat,
    niveau: d.alerte?.niveau ?? null, classee: d.classeePar !== null, ecartTrimestres: d.ecartTrimestres, dateTenable: d.dateTenable,
  }))

  const lots: readonly LotLu[] = lignesBrutes.flatMap((l) => l.lots)
  const etp = exercice !== undefined && capaciteActive(deps)
    ? { exercice: exercice.id, campagne: campagneDe(exercice, 'annuelle') === undefined ? null : idCampagne(exercice.id, 'annuelle') }
    : null

  return ok({
    fenetre: { annee, trimestres: [...trimestres], annees },
    budget: exercice === undefined ? null : {
      exercice: exercice.id, annee: exercice.annee, nonRetenues, nonRetenuesMasquees,
      exercices: exercices.toSorted((a, b) => b.annee - a.annee).map((e) => ({ id: e.id, annee: e.annee, statut: e.statut })),
    },
    bandes, aDater,
    metro: { bandes: bandesMetro, liens },
    capacitaire: { etp, equipes: lotsParEquipe(lots, trimestres).map((e) => ({ equipe: e.equipe, trimestres: [...e.trimestres] })) },
  })
}

export const lireRoadmapVues =
  (deps: DepsPortefeuilles) =>
  async (entree: EntreeRoadmapVues = {}): Promise<Result<LectureRoadmap, ErreurCommande>> => {
    const acces = autoriser(deps, 'lireRoadmapVues')
    if (!acces.ok) return acces
    return calculerVuesRoadmap(deps, entree)
  }
