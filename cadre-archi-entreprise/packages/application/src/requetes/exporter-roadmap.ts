import { err, ok, teinteDeRang, PARAMETRAGE_PORTEFEUILLES_PAR_DEFAUT, type Result } from '@cadre/domaine'
import { z } from 'zod'
import { validation, type ErreurCommande } from '../commandes/commun.ts'
import type { DonneesRoadmap, InsightRendu, InsightsRendu, RenduDocuments } from '../ports/rendu-documents.ts'
import { autoriser } from '../securite/autoriser.ts'
import type { DepsCompositions } from './compositions.ts'
import { calculerVuesRoadmap, type EntreeRoadmapVues, type VueRoadmapAgregee } from './roadmap-vues.ts'

export type DepsExportRoadmap = DepsCompositions & { rendu: RenduDocuments }

export const VUES_EXPORTABLES = ['simplifiee', 'dependances'] as const
const Vues = z.array(z.enum(VUES_EXPORTABLES)).min(1).max(2)

export type EntreeExportRoadmap = EntreeRoadmapVues & { vues?: readonly (typeof VUES_EXPORTABLES)[number][] | undefined }

/** Nom du fichier : `roadmap-<date>.pptx` (photographie du jour ; rien n'est stocké, le fichier part dans la réponse). */
export const nomExportRoadmap = (date: string): string => `roadmap-${date}.pptx`

/** Paramètres d'insight qui portent un code de portefeuille : remplacés par son libellé avant l'envoi (le service ne connaît pas le paramétrage). */
const PARAMS_PORTEFEUILLE: Readonly<Record<string, readonly string[]>> = {
  roadmap_non_arbitres: ['portefeuilles'],
  roadmap_attend: ['attendPortefeuille', 'fournitPortefeuille'],
  roadmap_portefeuille_coherent: ['portefeuille'],
  flux_tenu: ['fournit', 'attend'],
  flux_centre: ['portefeuille', 'attend', 'attendu'],
}

const insightRendu = (i: { code: string; ton: string; params: Readonly<Record<string, string | number | readonly string[]>> }, libelle: (code: string) => string): InsightRendu => {
  const cles = PARAMS_PORTEFEUILLE[i.code] ?? []
  const params = Object.fromEntries(Object.entries(i.params).map(([cle, v]) => [cle, cles.includes(cle) ? (typeof v === 'string' ? libelle(v) : Array.isArray(v) ? v.map(libelle) : v) : v]))
  return { code: i.code, ton: i.ton, params }
}
const insightsRendus = (i: VueRoadmapAgregee['insights']['simplifiee'], libelle: (code: string) => string): InsightsRendu => ({
  bandeau: i.bandeau.map((x) => insightRendu(x, libelle)), lecture: i.lecture.map((x) => insightRendu(x, libelle)),
})

/** Faits de l'export : ceux de la lecture de l'écran (mêmes fonctions), traduits en neutre pour le service. Fonction pure, testée. */
export const donneesRoadmap = (v: VueRoadmapAgregee, vues: DonneesRoadmap['vues'], date: string, parametrage: { origines: readonly string[]; libelles: ReadonlyMap<string, string> }): DonneesRoadmap => {
  const libelle = (code: string): string => parametrage.libelles.get(code) ?? code
  return {
    photographie: { date }, etat: v.etat,
    composition: v.bandes.map((b) => ({ code: b.portefeuille, libelle: libelle(b.portefeuille), source: b.source.type, scenario: b.source.type === 'scenario' ? b.source.titre : null, statut: b.source.type === 'scenario' ? b.source.statut : null })),
    fenetre: { annee: v.fenetre.annee, trimestres: v.fenetre.trimestres }, filtres: { origine: v.filtres.origine, maturite: v.filtres.maturite }, origines: parametrage.origines, vues,
    bandes: v.bandes.map((b) => ({
      code: b.portefeuille, libelle: libelle(b.portefeuille), source: b.source.type, scenario: b.source.type === 'scenario' ? b.source.titre : null, statut: b.source.type === 'scenario' ? b.source.statut : null,
      lignes: b.lignes, lignesMetro: b.lignesMetro,
      barres: b.barres.filter((x) => !x.horsFenetre).map((x) => ({
        initiative: x.initiative, titre: x.titre, origine: x.origine, rangOrigine: teinteDeRang(parametrage.origines, x.origine), maturite: x.maturite, debut: x.debut, duree: x.duree, ligne: x.ligne, ligneMetro: x.ligneMetro,
        pointille: x.pointille, nonTenu: x.nonTenu, adherences: x.adherences, enRelation: x.enRelation, losanges: x.losanges.map((l) => ({ porte: l.porte, etat: l.etat, mois: l.mois })),
      })),
    })),
    correspondances: v.correspondances.map((c) => ({
      fournit: c.fournit, fournitTitre: c.fournitTitre, fournitPortefeuille: c.fournitPortefeuille, attend: c.attend, attendTitre: c.attendTitre, attendPortefeuille: c.attendPortefeuille,
      nature: c.nature, criticite: c.criticite, etat: c.etat, ecartMois: c.ecartMois, margeMois: c.margeMois, dateTenable: c.dateTenable, finFournit: c.finFournit, debutAttend: c.debutAttend,
    })),
    flux: v.flux.cellules,
    insights: { simplifiee: insightsRendus(v.insights.simplifiee, libelle), dependances: insightsRendus(v.insights.dependances, libelle) },
  }
}

/**
 * Export pptx de la roadmap (L4-E09-F04) : la **même lecture** que l'écran (composition par défaut, sélection simulée ou composition enregistrée,
 * filtres), rendue par le service Python via le port `RenduDocuments` : une diapositive paysage par vue, avec la légende et l'**état de la
 * roadmap** (RG-SCN-03). Faits calculés par le code, aucune IA. Rien n'est écrit : le fichier part dans la réponse (aucune version à gérer).
 * Rien ne bloque : une roadmap vide ou en alerte s'exporte telle quelle. La vue capacitaire (extension Capacité) n'existe pas : aucune
 * diapositive de capacité.
 */
export const exporterRoadmap =
  (deps: DepsExportRoadmap) =>
  async (entree: EntreeExportRoadmap = {}): Promise<Result<{ nom: string; contenu: Uint8Array }, ErreurCommande>> => {
    const acces = autoriser(deps, 'exporterRoadmap')
    if (!acces.ok) return acces
    const { vues, ...lecture } = entree
    const choisies = Vues.safeParse(vues ?? [...VUES_EXPORTABLES])
    if (!choisies.success) return err(validation('vues', 'valeur_invalide'))
    const calcul = await calculerVuesRoadmap(deps, lecture)
    if (!calcul.ok) return calcul
    const etat = await (deps.portefeuilles?.lire() ?? Promise.resolve({ parametrage: PARAMETRAGE_PORTEFEUILLES_PAR_DEFAUT }))
    const libelles = new Map(etat.parametrage.portefeuilles.map((p) => [p.code as string, p.libelle]))
    const date = deps.horloge.aujourdhui()
    const faits = donneesRoadmap(calcul.valeur, [...new Set(choisies.data)], date, { origines: etat.parametrage.origines, libelles })
    const rendu = await deps.rendu.roadmap(faits)
    if (!rendu.ok) return rendu
    return ok({ nom: nomExportRoadmap(date), contenu: rendu.valeur })
  }
