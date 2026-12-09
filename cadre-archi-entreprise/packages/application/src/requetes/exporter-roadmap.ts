import { ok, PARAMETRAGE_PORTEFEUILLES_PAR_DEFAUT, type Result } from '@cadre/domaine'
import type { ErreurCommande } from '../commandes/commun.ts'
import type { DonneesRoadmap, RenduDocuments } from '../ports/rendu-documents.ts'
import { autoriser } from '../securite/autoriser.ts'
import type { DepsPortefeuilles } from './portefeuilles.ts'
import { calculerVuesRoadmap, type EntreeRoadmapVues, type LectureRoadmap } from './roadmap-vues.ts'

export type DepsExportRoadmap = DepsPortefeuilles & { rendu: RenduDocuments }

/** Nom du fichier : `roadmap-<date>.pptx` (photographie du jour ; rien n'est stocké, le fichier part dans la réponse). */
export const nomExportRoadmap = (date: string): string => `roadmap-${date}.pptx`

/**
 * Faits de l'export (UX-E12-F03, R4) : les **mêmes bandes et lignes que l'écran** (vision simple), lots exclus, « à dater » repris, libellé du
 * portefeuille depuis le paramétrage (le code tel quel s'il est inconnu). Codes neutres, le service traduit. Fonction pure, testée.
 */
export const donneesRoadmap = (v: LectureRoadmap, date: string, libelles: ReadonlyMap<string, string>): DonneesRoadmap => ({
  photographie: { date },
  exercice: v.budget?.annee ?? null,
  fenetre: { trimestres: v.fenetre.trimestres },
  bandes: v.bandes.map((b) => ({
    genre: b.genre, code: b.code, libelle: b.genre === 'portefeuille' && b.code !== null ? (libelles.get(b.code) ?? b.code) : null,
    lignes: b.lignes.map((l) => ({
      initiative: l.initiative, titre: l.titre, teinte: l.teinte, debut: l.debut, duree: l.duree, situation: l.situation, dependancesNonTenues: l.dependances?.nombre ?? 0,
    })),
  })),
  aDater: v.aDater.map((a) => ({ initiative: a.initiative, titre: a.titre, portefeuille: a.portefeuille === null ? null : (libelles.get(a.portefeuille) ?? a.portefeuille), dateSouhaitee: a.dateSouhaitee })),
})

/**
 * Export pptx de la Roadmap en vision simple (UX-E12-F03) : la **même lecture** que l'écran (`calculerVuesRoadmap`), rendue par le service
 * Python via le port `RenduDocuments`. Faits calculés par le code, aucune IA. Rien n'est écrit : le fichier part dans la réponse.
 * Rien ne bloque : une roadmap vide s'exporte telle quelle.
 */
export const exporterRoadmap =
  (deps: DepsExportRoadmap) =>
  async (entree: EntreeRoadmapVues = {}): Promise<Result<{ nom: string; contenu: Uint8Array }, ErreurCommande>> => {
    const acces = autoriser(deps, 'exporterRoadmap')
    if (!acces.ok) return acces
    const calcul = await calculerVuesRoadmap(deps, entree)
    if (!calcul.ok) return calcul
    const etat = await (deps.portefeuilles?.lire() ?? Promise.resolve({ parametrage: PARAMETRAGE_PORTEFEUILLES_PAR_DEFAUT }))
    const libelles = new Map(etat.parametrage.portefeuilles.map((p) => [p.code, p.libelle]))
    const date = deps.horloge.aujourdhui()
    const rendu = await deps.rendu.roadmap(donneesRoadmap(calcul.valeur, date, libelles))
    if (!rendu.ok) return rendu
    return ok({ nom: nomExportRoadmap(date), contenu: rendu.valeur })
  }
