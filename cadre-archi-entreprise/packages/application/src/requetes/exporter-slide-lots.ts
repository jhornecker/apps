import { ok, PARAMETRAGE_PORTEFEUILLES_PAR_DEFAUT, type Result } from '@cadre/domaine'
import { actif, appeler, enErreurCommande, ouvreDegrade, type DepsAssistant } from '../commandes/appel-assistant.ts'
import type { ErreurCommande } from '../commandes/commun.ts'
import { donneesLectureOrdre, lectureOrdreDegradee, SortieLectureOrdre } from '../dossier/lecture-ordre.ts'
import type { DonneesSlideObjet, RenduDocuments } from '../ports/rendu-documents.ts'
import { autoriser } from '../securite/autoriser.ts'
import { tous } from './commun.ts'
import { lireOrdreConstruction } from './lire-ordre-construction.ts'
import type { InitiativeOrdonnee, OrdreConstruction } from './ordre-construction.ts'
import type { DepsPortefeuilles } from './portefeuilles.ts'

export type DepsExportSlideLots = DepsPortefeuilles & { rendu: RenduDocuments } & Pick<DepsAssistant, 'assistant' | 'traces' | 'diagnostic'>

const MAX_VAGUES = 4
const MAX_PAR_VAGUE = 8
const TONS = ['noir', 'bleu', 'gris', 'gris'] as const
const COURT = (v: string): string => (v.length > 120 ? `${v.slice(0, 119)}…` : v)

/** Le plus grand retard d'un prérequis de cette initiative, en une phrase courte ; `null` sans conflit de date. */
const conflitDe = (ordre: OrdreConstruction, id: string): string | null => {
  const pire = ordre.conflits.filter((c) => c.aval === id).sort((a, b) => b.ecart - a.ecart)[0]
  return pire === undefined ? null : `${pire.amont} démarre ${String(pire.ecart)} trim. trop tard`
}

/** Nom du fichier : `lots-par-vague-<date>.pptx` (photographie du jour ; rien n'est stocké, le fichier part dans la réponse). */
export const nomExportSlideLots = (date: string): string => `lots-par-vague-${date}.pptx`

/**
 * Faits de la slide « Initiatives et lots par vague » : **ceux de l'ordre de construction** (mêmes niveaux, même tri par priorité, démarrage puis
 * identifiant). Une vague = un niveau : on y construit ensemble ce qui n'attend rien du niveau suivant. Chaque carte porte le portefeuille, le premier
 * démarrage placé, le nombre de prérequis bloquants et si l'initiative est construite avec d'autres (adhérence). L'avancement n'existe pas dans Cadre :
 * la barre est omise. Les quatre premières vagues et huit cartes par vague au plus (bornes du service).
 */
export const donneesSlideLots = (
  ordre: OrdreConstruction, portefeuilles: ReadonlyMap<string, string | null>, libelles: ReadonlyMap<string, string>, date: string,
  lecture: { lignes: readonly string[]; parIa: boolean } = { lignes: [], parIa: false },
): DonneesSlideObjet => ({
  type: 'lots',
  date,
  contenu: {
    titre: 'Initiatives et lots par vague',
    ...(lecture.lignes.length === 0 ? {} : { lecture: lecture.lignes, lecture_par_ia: lecture.parIa }),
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
            ...(conflitDe(ordre, ini.id) === null ? {} : { conflit: conflitDe(ordre, ini.id) }),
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
    // Zone de droite : l'assistant commente les faits de l'ordre (relu par l'humain, jamais bloquant) ; sans assistant, les faits eux-mêmes.
    const ordre = lecture.valeur
    const rienADire = ordre.niveaux.length === 0 && ordre.bloques.length === 0
    let lignes: readonly string[] = rienADire ? [] : lectureOrdreDegradee(ordre)
    let parIa = false
    if (!rienADire && actif(deps)) {
      const r = await appeler(deps, acces.valeur.id, { usage: 'lecture_ordre', objet: 'ordre-construction', donnees: donneesLectureOrdre(ordre) }, SortieLectureOrdre)
      if (r.ok) { lignes = r.valeur.sortie.lecture; parIa = true } else if (!ouvreDegrade(r.erreur)) return { ok: false, erreur: enErreurCommande(r.erreur) }
    }
    const rendu = await deps.rendu.slideObjet(donneesSlideLots(
      ordre,
      new Map(initiatives.map((i) => [i.id as string, i.portefeuille])),
      new Map(etat.parametrage.portefeuilles.map((p) => [p.code as string, p.libelle])),
      date,
      { lignes, parIa },
    ))
    if (!rendu.ok) return rendu
    return ok({ nom: nomExportSlideLots(date), contenu: rendu.valeur })
  }
