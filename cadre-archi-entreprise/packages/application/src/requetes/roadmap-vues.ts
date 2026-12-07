import {
  adherencesParInitiative, anneeDeDepart, barreInitiative, barresDeBande, campagneDe, CampagneId, chevauchements, contexteMontants, correspondances, CRITICITES_DEPENDANCE, DateSouhaitee, err,
  ETATS_CORRESPONDANCE, ExerciceId, fenetreDe, idCampagne, initiativesADater, IniId, JOURS_PAR_TRIMESTRE, LotIniId, lotsDeLaRoadmap, lotsParEquipe, montantsInitiative,
  NATURES_DEPENDANCE, niveauxNonTenus, NIVEAUX_ALERTE, noeudsRoadmap, ok, PARAMETRAGE_PORTEFEUILLES_PAR_DEFAUT, pireNiveauDependances, Priorite, rangerParPortefeuille, rangerParPriorite,
  SituationRoadmap, situationDansExercice, StatutLot, teinteDeRang, trimestresDeLHorizon, Trimestre, indexDe,
  type InfoInitiative, type Initiative, type LotLu, type Result,
} from '@cadre/domaine'
import { z } from 'zod'
import { validation, type ErreurCommande } from '../commandes/commun.ts'
import { budgetActif, capaciteActive } from '../extensions.ts'
import { autoriser } from '../securite/autoriser.ts'
import { chargerAdherences } from './adherences.ts'
import { tousVisibles } from './commun.ts'
import type { DepsCompositions } from './compositions.ts'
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

export const BarreMetro = z.object({
  initiative: IniId, titre: z.string(), debut: Trimestre, duree: z.number().int(), fin: Trimestre, ligne: z.number().int(), ligneMetro: z.number().int(), horsFenetre: z.boolean(),
  nonTenu: Niveau.nullable(), adherences: z.number().int(), enRelation: z.boolean(),
})
export type BarreMetro = z.infer<typeof BarreMetro>

export const CorrespondanceVue = z.object({
  cle: z.string(), fournit: IniId, attend: IniId, fournitPortefeuille: z.string(), attendPortefeuille: z.string(), fournitTitre: z.string(), attendTitre: z.string(),
  source: z.string(), cible: z.string(), nature: z.enum(NATURES_DEPENDANCE), criticite: z.enum(CRITICITES_DEPENDANCE), etat: z.enum(ETATS_CORRESPONDANCE), niveau: Niveau.nullable(),
  ecartTrimestres: z.number().int().nullable(), ecartMois: z.number().int().nullable(), ecartJours: z.number().int().nullable(), dateTenable: Trimestre.nullable(),
  margeTrimestres: z.number().int().nullable(), margeMois: z.number().int().nullable(), finFournit: Trimestre.nullable(), debutAttend: Trimestre.nullable(), decision: z.string().nullable(),
})
export type CorrespondanceVue = z.infer<typeof CorrespondanceVue>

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
    bandes: z.array(z.object({ portefeuille: z.string(), lignes: z.number().int(), lignesMetro: z.number().int(), barres: z.array(BarreMetro) })),
    correspondances: z.array(CorrespondanceVue),
    noeuds: z.array(z.object({ initiative: IniId, correspondances: z.number().int(), adherences: z.number().int() })),
    masquees: z.number().int(),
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
export const calculerVuesRoadmap = async (deps: DepsCompositions, entree: EntreeRoadmapVues = {}): Promise<Result<LectureRoadmap, ErreurCommande>> => {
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

  const { dependances } = donnees.valeur.dependances.resultat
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

  // Métro (vue Dépendances) : un placement par initiative du périmètre (C2), même forme que l'ancienne vue.
  const infos = new Map<string, InfoInitiative>(donnees.valeur.initiatives.map((i) => [i.id as string, { titre: i.titre, portefeuille: i.portefeuille, origine: i.origine }]))
  const cs = correspondances(dependances, infos)
  const niveaux = niveauxNonTenus(cs)
  const paires = donnees.valeur.adherences
    .filter((r) => r.etat !== 'qualifiee' || r.qualification === 'conflit' || r.qualification === 'doublon')
    .map((r) => ({ a: r.a, b: r.b, elements: r.signaux[0]?.elements ?? [] }))
  const adh = adherencesParInitiative(chevauchements(paires, lignesBrutes.map((l) => ({ cle: l.initiative, debut: l.debut, duree: l.duree }))))
  const enCorrespondance = new Set(cs.flatMap((c) => [c.attend, c.fournit]))
  const enRelation = (id: string): boolean => enCorrespondance.has(id) || (adh.get(id) ?? 0) > 0
  const titres = new Map(lignesBrutes.map((l) => [l.initiative as string, l.titre]))
  const bandesMetro = [...new Set(lignesBrutes.flatMap((l) => (l.portefeuille === null ? [] : [l.portefeuille])))]
    .toSorted((a, b) => (ordre.includes(a) ? ordre.indexOf(a) : ordre.length) - (ordre.includes(b) ? ordre.indexOf(b) : ordre.length) || a.localeCompare(b))
    .map((code) => {
      const siennes = lignesBrutes.filter((l) => l.portefeuille === code)
      const placements = siennes.map((l) => ({ lot: l.initiative as string, debut: l.debut, duree: l.duree }))
      const { barres, lignes } = barresDeBande(placements, { trimestres })
      const metro = barresDeBande(placements.filter((x) => enRelation(x.lot)), { trimestres })
      const ligneMetro = new Map(metro.barres.map((b) => [b.initiative, b.ligne]))
      return {
        portefeuille: code, lignes, lignesMetro: metro.lignes,
        barres: barres.flatMap((b): BarreMetro[] => {
          const id = IniId.safeParse(b.initiative)
          return id.success ? [{
            initiative: id.data, titre: titres.get(b.initiative) ?? '', debut: b.debut, duree: b.duree, fin: b.fin, ligne: b.ligne, ligneMetro: ligneMetro.get(b.initiative) ?? -1,
            horsFenetre: b.horsFenetre, nonTenu: niveaux.get(b.initiative) ?? null, adherences: adh.get(b.initiative) ?? 0, enRelation: enRelation(b.initiative),
          }] : []
        }),
      }
    })
  const visiblesMetro = bandesMetro.flatMap((b) => b.barres).filter((b) => !b.horsFenetre)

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
    metro: {
      bandes: bandesMetro,
      correspondances: cs.map((c) => ({
        ...c, fournit: IniId.parse(c.fournit), attend: IniId.parse(c.attend), fournitTitre: infos.get(c.fournit)?.titre ?? '', attendTitre: infos.get(c.attend)?.titre ?? '',
        ecartJours: c.ecartTrimestres === null || c.ecartTrimestres === 0 ? null : c.ecartTrimestres * JOURS_PAR_TRIMESTRE,
      })),
      noeuds: noeudsRoadmap(cs, adh).map((n) => ({ ...n, initiative: IniId.parse(n.initiative) })),
      masquees: visiblesMetro.filter((b) => !b.enRelation).length,
    },
    capacitaire: { etp, equipes: lotsParEquipe(lots, trimestres).map((e) => ({ equipe: e.equipe, trimestres: [...e.trimestres] })) },
  })
}

export const lireRoadmapVues =
  (deps: DepsCompositions) =>
  async (entree: EntreeRoadmapVues = {}): Promise<Result<LectureRoadmap, ErreurCommande>> => {
    const acces = autoriser(deps, 'lireRoadmapVues')
    if (!acces.ok) return acces
    return calculerVuesRoadmap(deps, entree)
  }
