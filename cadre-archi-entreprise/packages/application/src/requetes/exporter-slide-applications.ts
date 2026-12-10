import { ok, type Result } from '@cadre/domaine'
import type { ErreurCommande } from '../commandes/commun.ts'
import type { DonneesSlideObjet, RenduDocuments } from '../ports/rendu-documents.ts'
import { autoriser } from '../securite/autoriser.ts'
import { tous, type DepsRequete } from './commun.ts'
import type { LigneParc, NotationParc } from './notation-ecrans-sorties.ts'
import { lireNotationParc } from './notation-parc.ts'
import type { DepsSeuilsNotation } from './notation.ts'

export type DepsExportSlideApplications = DepsRequete & DepsSeuilsNotation & { rendu: RenduDocuments }

/** Borne du service de rendu : 20 applications par slide. */
const MAX_LIGNES = 20

/** Nom du fichier : `applications-<date>.pptx` (photographie du jour ; rien n'est stocké, le fichier part dans la réponse). */
export const nomExportSlideApplications = (date: string): string => `applications-${date}.pptx`

const COURT = (v: string): string => (v.length > 120 ? `${v.slice(0, 119)}…` : v)

/** Moyenne des notes **retenues** (santé, adéquation) sur 5 ; `null` tant qu'aucune n'est retenue. Arrondie au dixième. */
const noteMoyenne = (l: LigneParc): number | null => {
  const notes = [l.sante.retenue, l.adequation.retenue].filter((n): n is number => n !== null)
  return notes.length === 0 ? null : Math.round((notes.reduce((t, n) => t + n, 0) / notes.length) * 10) / 10
}

/**
 * Faits de la slide Applications : **ceux de la notation du parc** (mêmes applications, même ordre, même TIME proposé, mêmes notes retenues).
 * Codes neutres (criticité, cycle de vie, position TIME), le service les traduit. Fonction pure.
 */
export const donneesSlideApplications = (
  parc: NotationParc,
  details: ReadonlyMap<string, { domaine: string | null; statut: string }>,
  date: string,
): DonneesSlideObjet => ({
  type: 'application',
  date,
  contenu: {
    titre: 'Parc applicatif',
    lignes: parc.lignes.slice(0, MAX_LIGNES).map((l) => ({
      nom: COURT(l.titre),
      domaine: details.get(l.application)?.domaine ?? null,
      criticite: l.criticite,
      cycle_de_vie: details.get(l.application)?.statut ?? 'actuelle',
      position_time: l.time.propose ?? l.time.decide,
      note: noteMoyenne(l),
    })),
  },
})

/**
 * Export pptx de la slide Applications : la **même lecture** que la notation du parc (`lireNotationParc`, mêmes droits), rendue par le service
 * Python. Faits calculés par le code, aucune IA. Rien n'est écrit. Les 20 premières applications dans l'ordre de l'écran (borne du service).
 */
export const exporterSlideApplications =
  (deps: DepsExportSlideApplications) =>
  async (): Promise<Result<{ nom: string; contenu: Uint8Array }, ErreurCommande>> => {
    const acces = autoriser(deps, 'exporterSlideApplications')
    if (!acces.ok) return acces
    const lecture = await lireNotationParc(deps)({})
    if (!lecture.ok) return lecture
    const applications = await tous(deps.index, 'application')
    const details = new Map(applications.map((a) => [a.id as string, { domaine: a.domaine, statut: a.statut }]))
    const date = deps.horloge.aujourdhui()
    const rendu = await deps.rendu.slideObjet(donneesSlideApplications(lecture.valeur, details, date))
    if (!rendu.ok) return rendu
    return ok({ nom: nomExportSlideApplications(date), contenu: rendu.valeur })
  }
