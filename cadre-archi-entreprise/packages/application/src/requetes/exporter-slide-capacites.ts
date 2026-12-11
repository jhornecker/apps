import { ok, type Result } from '@cadre/domaine'
import type { ErreurCommande } from '../commandes/commun.ts'
import type { DonneesSlideObjet, RenduDocuments } from '../ports/rendu-documents.ts'
import { autoriser } from '../securite/autoriser.ts'
import { carteCapacites, type CarteCapacites } from './carte-capacites.ts'
import type { DepsRequete } from './commun.ts'

export type DepsExportSlideCapacites = DepsRequete & { rendu: RenduDocuments }

const MAX_ZONES = 8
const MAX_CAPACITES = 20
const COURT = (v: string): string => (v.length > 120 ? `${v.slice(0, 119)}…` : v)

/** Nom du fichier : `capacites-<date>.pptx` (photographie du jour ; rien n'est stocké, le fichier part dans la réponse). */
export const nomExportSlideCapacites = (date: string): string => `capacites-${date}.pptx`

/**
 * Faits de la slide Capacités métier : **ceux de la carte des capacités** (mêmes zones actives, même couverture applicative calculée par le domaine).
 * Une tuile par capacité métier de la zone, ou par îlot quand il n'en a aucune ; la couleur est la couverture (couverte, partielle, sans application,
 * redondante). Fonction pure.
 */
export const donneesSlideCapacites = (c: CarteCapacites, date: string): DonneesSlideObjet => ({
  type: 'capacites',
  date,
  contenu: {
    titre: 'Capacités métier',
    zones: c.zones.slice(0, MAX_ZONES).map((z) => ({
      nom: COURT(z.titre),
      capacites: z.quartiers
        .flatMap((q) => q.ilots)
        .flatMap((i) => (i.capacitesMetier.length === 0 ? [i] : i.capacitesMetier))
        .slice(0, MAX_CAPACITES)
        .map((n) => ({ nom: COURT(n.titre), couverture: n.couverture })),
    })),
  },
})

/**
 * Export pptx de la slide Capacités métier : la **même lecture** que la carte des capacités (`carteCapacites`, mêmes droits), rendue par le service
 * Python. Faits calculés par le code, aucune IA. Rien n'est écrit : le fichier part dans la réponse.
 */
export const exporterSlideCapacites =
  (deps: DepsExportSlideCapacites) =>
  async (): Promise<Result<{ nom: string; contenu: Uint8Array }, ErreurCommande>> => {
    const acces = autoriser(deps, 'exporterSlideCapacites')
    if (!acces.ok) return acces
    const lecture = await carteCapacites(deps)()
    if (!lecture.ok) return lecture
    const date = deps.horloge.aujourdhui()
    const rendu = await deps.rendu.slideObjet(donneesSlideCapacites(lecture.valeur, date))
    if (!rendu.ok) return rendu
    return ok({ nom: nomExportSlideCapacites(date), contenu: rendu.valeur })
  }
