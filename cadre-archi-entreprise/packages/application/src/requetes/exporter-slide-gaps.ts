import { ok, type GapId, type Result } from '@cadre/domaine'
import type { ErreurCommande } from '../commandes/commun.ts'
import type { DonneesSlideObjet, RenduDocuments } from '../ports/rendu-documents.ts'
import { autoriser } from '../securite/autoriser.ts'
import { tous, type DepsRequete } from './commun.ts'
import { matriceGaps, type MatriceGaps } from './matrice-gaps.ts'

export type DepsExportSlideGaps = DepsRequete & { rendu: RenduDocuments }

/** Nom du fichier : `gaps-<date>.pptx` (photographie du jour ; rien n'est stocké, le fichier part dans la réponse). */
export const nomExportSlideGaps = (date: string): string => `gaps-${date}.pptx`

const TITRE_MAX = 120
const COURT = (v: string): string => (v.length > TITRE_MAX ? `${v.slice(0, TITRE_MAX - 1)}…` : v)

/**
 * Faits de la slide Gaps : **ceux de la matrice des gaps** (mêmes groupes par enjeu, mêmes priorités, même couverture), un gap par ligne ; un gap
 * résorbé garde sa ligne (couverture « résorbé »). L'échéance (facultative) vient du gap. Codes neutres, le service traduit. Fonction pure.
 */
export const donneesSlideGaps = (m: MatriceGaps, echeances: ReadonlyMap<string, string | null>, date: string): DonneesSlideObjet => ({
  type: 'gap',
  date,
  contenu: {
    titre: 'Gaps par enjeu',
    lignes: m.groupes.flatMap((g) =>
      g.gaps.map((x) => ({
        fondation: COURT(g.enjeu?.titre ?? 'Sans enjeu'),
        gap: COURT(x.titre),
        priorite: x.priorite === 'haute' || x.priorite === 'moyenne' || x.priorite === 'basse' ? x.priorite : null,
        couverture: x.statut === 'resorbe' ? 'resorbe' : x.couverture,
        echeance: echeances.get(x.id) ?? null,
      })),
    ),
  },
})

/**
 * Export pptx de la slide Gaps : la **même lecture** que la matrice des gaps (`matriceGaps`, mêmes droits), rendue par le service Python.
 * Faits calculés par le code, aucune IA. Rien n'est écrit : le fichier part dans la réponse. Un seul fichier de 30 gaps au plus (borne du service).
 */
export const exporterSlideGaps =
  (deps: DepsExportSlideGaps) =>
  async (): Promise<Result<{ nom: string; contenu: Uint8Array }, ErreurCommande>> => {
    const acces = autoriser(deps, 'exporterSlideGaps')
    if (!acces.ok) return acces
    const lecture = await matriceGaps(deps)({})
    if (!lecture.ok) return lecture
    const gaps = await tous(deps.index, 'gap')
    const echeances = new Map<string, string | null>(gaps.map((g) => [g.id as GapId, g.echeance]))
    const date = deps.horloge.aujourdhui()
    const f = donneesSlideGaps(lecture.valeur, echeances, date)
    const lignes = (f.contenu['lignes'] ?? []) as readonly unknown[]
    const rendu = await deps.rendu.slideObjet({ ...f, contenu: { ...f.contenu, lignes: lignes.slice(0, 30) } })
    if (!rendu.ok) return rendu
    return ok({ nom: nomExportSlideGaps(date), contenu: rendu.valeur })
  }
