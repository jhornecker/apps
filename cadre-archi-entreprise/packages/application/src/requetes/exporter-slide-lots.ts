import { ok, PARAMETRAGE_PORTEFEUILLES_PAR_DEFAUT, type Result } from '@cadre/domaine'
import type { ErreurCommande } from '../commandes/commun.ts'
import type { DonneesSlideObjet, RenduDocuments } from '../ports/rendu-documents.ts'
import { autoriser } from '../securite/autoriser.ts'
import { tous } from './commun.ts'
import { lireOrdreConstruction } from './lire-ordre-construction.ts'
import type { InitiativeOrdonnee, OrdreConstruction } from './ordre-construction.ts'
import type { DepsPortefeuilles } from './portefeuilles.ts'

export type DepsExportSlideLots = DepsPortefeuilles & { rendu: RenduDocuments }

const MAX_VAGUES = 4
const MAX_PAR_VAGUE = 8
const TONS = ['noir', 'bleu', 'gris', 'gris'] as const
const COURT = (v: string): string => (v.length > 120 ? `${v.slice(0, 119)}…` : v)

/** Nom du fichier : `lots-par-vague-<date>.pptx` (photographie du jour ; rien n'est stocké, le fichier part dans la réponse). */
export const nomExportSlideLots = (date: string): string => `lots-par-vague-${date}.pptx`

/**
 * Faits de la slide « Initiatives et lots par vague » : **ceux de l'ordre de construction** (mêmes niveaux, même tri par priorité, démarrage puis
 * identifiant). Une vague = un niveau : on y construit ensemble ce qui n'attend rien du niveau suivant. Chaque carte porte le portefeuille, le premier
 * démarrage placé, le nombre de prérequis bloquants et si l'initiative est construite avec d'autres (adhérence). L'avancement n'existe pas dans Cadre :
 * la barre est omise. Les quatre premières vagues et huit cartes par vague au plus (bornes du service).
 */
export const donneesSlideLots = (ordre: OrdreConstruction, portefeuilles: ReadonlyMap<string, string | null>, libelles: ReadonlyMap<string, string>, date: string): DonneesSlideObjet => ({
  type: 'lots',
  date,
  contenu: {
    titre: 'Initiatives et lots par vague',
    vagues: ordre.niveaux.slice(0, MAX_VAGUES).map((n, i) => ({
      titre: `Vague ${String(n.rang)}`,
      ton: TONS[i] ?? 'gris',
      lots: n.elements.flatMap((e) => (e.type === 'initiative' ? [{ ini: e.initiative, regroupee: false }] : e.initiatives.map((ini) => ({ ini, regroupee: true }))))
        .slice(0, MAX_PAR_VAGUE)
        .map(({ ini, regroupee }: { ini: InitiativeOrdonnee; regroupee: boolean }) => {
          const code = portefeuilles.get(ini.id) ?? null
          return {
            titre: COURT(`${ini.id} · ${ini.titre}`),
            portefeuille: code === null ? null : COURT(libelles.get(code) ?? code),
            demarrage: ini.demarrage,
            attend: ini.attend.length,
            regroupee,
          }
        }),
    })),
  },
})

/**
 * Export pptx de la slide Lots par vague : la **même lecture** que l'ordre de construction (`lireOrdreConstruction`, mêmes droits), rendue par le service
 * Python. Faits calculés par le code, aucune IA. Rien n'est écrit : le fichier part dans la réponse.
 */
export const exporterSlideLots =
  (deps: DepsExportSlideLots) =>
  async (): Promise<Result<{ nom: string; contenu: Uint8Array }, ErreurCommande>> => {
    const acces = autoriser(deps, 'exporterSlideLots')
    if (!acces.ok) return acces
    const lecture = await lireOrdreConstruction(deps)()
    if (!lecture.ok) return lecture
    const [initiatives, etat] = await Promise.all([
      tous(deps.index, 'initiative'),
      deps.portefeuilles?.lire() ?? Promise.resolve({ parametrage: PARAMETRAGE_PORTEFEUILLES_PAR_DEFAUT }),
    ])
    const date = deps.horloge.aujourdhui()
    const rendu = await deps.rendu.slideObjet(donneesSlideLots(
      lecture.valeur,
      new Map(initiatives.map((i) => [i.id as string, i.portefeuille])),
      new Map(etat.parametrage.portefeuilles.map((p) => [p.code as string, p.libelle])),
      date,
    ))
    if (!rendu.ok) return rendu
    return ok({ nom: nomExportSlideLots(date), contenu: rendu.valeur })
  }
