import { ok, PARAMETRAGE_PORTEFEUILLES_PAR_DEFAUT, type Result } from '@cadre/domaine'
import type { ErreurCommande } from '../commandes/commun.ts'
import type { DonneesSlideObjet, RenduDocuments } from '../ports/rendu-documents.ts'
import { autoriser } from '../securite/autoriser.ts'
import type { DepsPortefeuilles } from './portefeuilles.ts'
import { calculerVuesRoadmap, type EntreeRoadmapVues, type LectureRoadmap } from './roadmap-vues.ts'

export type DepsExportSlideGantt = DepsPortefeuilles & { rendu: RenduDocuments }

/** Bornes du service : huit groupes de dix barres au plus ; au-delà de 18 barres la slide devient illisible, les premières (ordre de l'écran) sont gardées et la note le dit. */
const MAX_BARRES = 18
const MAX_PAR_GROUPE = 10
const MAX_GROUPES = 8
const TONS = ['vert', 'orange', 'bleu', 'noir', 'turquoise', 'rouge', 'gris'] as const
const COURT = (v: string): string => (v.length > 120 ? `${v.slice(0, 119)}…` : v)

/** Nom du fichier : `roadmap-mensuelle-<date>.pptx` (photographie du jour ; rien n'est stocké, le fichier part dans la réponse). */
export const nomExportSlideGantt = (date: string): string => `roadmap-mensuelle-${date}.pptx`

/** Mois « AAAA-MM » du premier mois (début) ou du dernier mois (fin) d'un trimestre « AAAA-Tn ». */
export const moisDuTrimestre = (trimestre: string, bord: 'debut' | 'fin'): string => {
  const annee = trimestre.slice(0, 4)
  const t = Number(trimestre.slice(6, 7))
  const mois = bord === 'debut' ? (t - 1) * 3 + 1 : t * 3
  return `${annee}-${String(mois).padStart(2, '0')}`
}

/**
 * Faits de la slide Roadmap (frise mensuelle) : **les mêmes bandes et lignes que l'écran Roadmap** (une barre par initiative, groupée par portefeuille ou
 * par priorité, teinte du portefeuille), sur les huit trimestres de la fenêtre. Une initiative hors de la fenêtre n'est pas tracée ; les « à dater »
 * ne sont pas des barres. Fonction pure.
 */
export const donneesSlideGantt = (v: LectureRoadmap, libelles: ReadonlyMap<string, string>, date: string): DonneesSlideObjet => {
  const fenetre = v.fenetre.trimestres
  const premier = fenetre[0] ?? ''
  const dernier = fenetre[fenetre.length - 1] ?? ''
  const nomBande = (b: LectureRoadmap['bandes'][number]): string =>
    b.genre === 'portefeuille' ? (b.code === null ? 'Sans portefeuille' : (libelles.get(b.code) ?? b.code)) : (b.code === null ? 'Sans priorité' : b.code.toUpperCase())
  const toutes = v.bandes.map((b) => ({ b, lignes: b.lignes.filter((l) => !l.horsFenetre) })).filter((x) => x.lignes.length > 0)
  const total = toutes.reduce((s, x) => s + x.lignes.length, 0)
  let restant = MAX_BARRES
  const groupes = toutes.slice(0, MAX_GROUPES).flatMap(({ b, lignes }) => {
    const gardees = lignes.slice(0, Math.min(MAX_PAR_GROUPE, restant))
    restant -= gardees.length
    return gardees.length === 0 ? [] : [{
      nom: COURT(nomBande(b)),
      barres: gardees.map((l) => ({
        libelle: COURT(`${l.initiative} ${l.titre}`),
        debut: moisDuTrimestre(l.debut < premier ? premier : l.debut, 'debut'),
        fin: moisDuTrimestre(l.fin > dernier ? dernier : l.fin, 'fin'),
        ton: TONS[l.teinte % TONS.length],
      })),
    }]
  })
  const affichees = groupes.reduce((s, g) => s + g.barres.length, 0)
  return {
    type: 'gantt',
    date,
    contenu: {
      titre: v.budget === null ? 'Roadmap' : `Roadmap ${String(v.budget.annee)}`,
      debut: moisDuTrimestre(premier, 'debut'),
      nb_mois: 24,
      groupes,
      jalons: [],
      ...(affichees < total ? { note: `${String(affichees)} initiatives sur ${String(total)} affichées, dans l'ordre de l'écran.` } : {}),
    },
  }
}

/**
 * Export pptx de la Roadmap en frise mensuelle : la **même lecture** que l'écran Roadmap (`calculerVuesRoadmap`, mêmes droits que `exporterRoadmap`, mêmes
 * paramètres exercice, année et non retenues), rendue par le service Python. Faits calculés par le code, aucune IA. Rien n'est écrit.
 */
export const exporterSlideGantt =
  (deps: DepsExportSlideGantt) =>
  async (entree: EntreeRoadmapVues = {}): Promise<Result<{ nom: string; contenu: Uint8Array }, ErreurCommande>> => {
    const acces = autoriser(deps, 'exporterSlideGantt')
    if (!acces.ok) return acces
    const calcul = await calculerVuesRoadmap(deps, entree)
    if (!calcul.ok) return calcul
    const etat = await (deps.portefeuilles?.lire() ?? Promise.resolve({ parametrage: PARAMETRAGE_PORTEFEUILLES_PAR_DEFAUT }))
    const libelles = new Map(etat.parametrage.portefeuilles.map((p) => [p.code as string, p.libelle]))
    const date = deps.horloge.aujourdhui()
    const rendu = await deps.rendu.slideObjet(donneesSlideGantt(calcul.valeur, libelles, date))
    if (!rendu.ok) return rendu
    return ok({ nom: nomExportSlideGantt(date), contenu: rendu.valeur })
  }
