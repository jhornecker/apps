import { ok, type Result } from '@cadre/domaine'
import type { ErreurCommande } from '../commandes/commun.ts'
import type { DonneesSlideObjet, RenduDocuments } from '../ports/rendu-documents.ts'
import { autoriser } from '../securite/autoriser.ts'
import { bulleTime } from './carte-time-geometrie.ts'
import type { DepsRequete } from './commun.ts'
import type { CarteTime } from './notation-ecrans-sorties.ts'
import { lireCarteTime } from './notation-parc.ts'
import type { DepsSeuilsNotation } from './notation.ts'

export type DepsExportSlideTime = DepsRequete & DepsSeuilsNotation & { rendu: RenduDocuments }

/** Nom du fichier : `carte-time-<date>.pptx` (photographie du jour ; rien n'est stocké, le fichier part dans la réponse). */
export const nomExportSlideTime = (date: string): string => `carte-time-${date}.pptx`

const NOM_TIME = { invest: 'Invest', migrate: 'Migrate', tolerate: 'Tolerate', eliminate: 'Eliminate' } as const
const TON_CRITICITE = { haute: 'rouge', moyenne: 'orange', basse: 'gris' } as const
const MOTIF = {
  revue_planifiee: 'revue planifiée dépassée', livraison: 'livraison', fin_support: 'fin de support qui approche',
  referentiel_techno: 'référentiel des technologies', revue_architecture: 'revue d\'architecture',
} as const
const COURT = (v: string): string => (v.length > 120 ? `${v.slice(0, 119)}…` : v)
const MAX_POINTS = 80
/** Vue de la carte (780 × 560) : le service de rendu refuse (422, soit un 502 à l'écran) une bulle dont le centre sort de la vue, ce que les bulles de mêmes notes en cercle font en bord de grille. */
const LARGEUR_VUE = 780
const HAUTEUR_VUE = 560
const dans = (v: number, max: number): number => Math.min(max, Math.max(0, v))
const dans2 = (v: number, min: number, max: number): number => Math.min(max, Math.max(min, v))
const MAX_PANNEAU = 8
/** Bornes que le service de rendu impose à une bulle (`PointTime`) : au-delà il répond 422, que l'écran voit comme un 502. Le rayon de l'écran n'est pas plafonné (un gros parc dépasse 60). */
const R_MIN = 2
const R_MAX = 60
const COORD_MIN = -100
const COORD_MAX = 1000

/**
 * Faits de la slide TIME : **ceux de la carte TIME** (mêmes points, mêmes notes, mêmes écarts proposé / décidé), bulles déjà placées avec la
 * géométrie de l'écran, couleur par criticité, panneaux « Non placées », « À revoir » et « Écart proposé / décidé ». Fonction pure.
 */
export const donneesSlideTime = (c: CarteTime, date: string): DonneesSlideObjet => {
  const points = c.points.slice(0, MAX_POINTS)
  const voisins = points.map((p) => ({ sante: p.sante, adequation: p.adequation, rayon: p.rayon, rang: p.rang, ecart: p.ecart }))
  const panneau = (titre: string, lignes: readonly string[]) => ({ titre, badge: lignes.length, lignes: lignes.slice(0, MAX_PANNEAU).map(COURT) })
  const panneaux = [
    panneau('Non placées', c.nonPlacees.map((n) => {
      const manques = n.manques.map((m) => (m.axe === 'sante' ? 'santé' : 'adéquation'))
      return `${n.application} ${n.titre} : ${manques.length === 0 ? 'à noter' : `pas de ${manques.join(' ni d\'')}`}`
    })),
    panneau('À revoir', c.aRevoir.map((r) => `${r.application} ${r.titre} : ${MOTIF[r.motif.motif]}`)),
    panneau('Écart proposé / décidé', c.ecarts.map((e) => `${e.application} ${e.titre} : ${NOM_TIME[e.propose]} → ${NOM_TIME[e.decide]}`)),
  ].filter((p) => p.lignes.length > 0)
  const k = c.compteurs
  return {
    type: 'time',
    date,
    contenu: {
      titre: 'Carte TIME du parc',
      sous_titre: `${k.applications} applications · ${k.placees} placées · ${k.nonPlacees} non placées · ${k.ecarts} écart${k.ecarts > 1 ? 's' : ''} TIME`,
      points: points.map((p, i) => {
        const b = bulleTime(voisins[i] as (typeof voisins)[number], voisins)
        return {
          titre: COURT(p.titre), sous_titre: p.application, cx: dans(b.cx, LARGEUR_VUE), cy: dans(b.cy, HAUTEUR_VUE), r: dans2(b.r, R_MIN, R_MAX), ton: TON_CRITICITE[p.criticite], inconnu: b.inconnu,
          a_revoir: p.aRevoir, decide: p.ecart && p.decide !== null ? NOM_TIME[p.decide] : null,
          etiquette: { ...b.etiquette, x: dans2(b.etiquette.x, COORD_MIN, COORD_MAX), y: dans2(b.etiquette.y, COORD_MIN, COORD_MAX) },
        }
      }),
      panneaux,
      legende: [{ texte: 'Haute', ton: 'rouge' }, { texte: 'Moyenne', ton: 'orange' }, { texte: 'Basse', ton: 'gris' }],
    },
  }
}

/**
 * Export pptx de la carte TIME : la **même lecture** que l'écran (`lireCarteTime`, mêmes droits, mêmes filtres domaine et criticité), rendue par
 * le service Python. Faits calculés par le code, aucune IA. Rien n'est écrit : le fichier part dans la réponse.
 */
export const exporterSlideTime =
  (deps: DepsExportSlideTime) =>
  async (entree: { domaine?: string | undefined; criticite?: string | undefined } = {}): Promise<Result<{ nom: string; contenu: Uint8Array }, ErreurCommande>> => {
    const acces = autoriser(deps, 'exporterSlideTime')
    if (!acces.ok) return acces
    const lecture = await lireCarteTime(deps)(entree)
    if (!lecture.ok) return lecture
    const date = deps.horloge.aujourdhui()
    const rendu = await deps.rendu.slideObjet(donneesSlideTime(lecture.valeur, date))
    if (!rendu.ok) return rendu
    return ok({ nom: nomExportSlideTime(date), contenu: rendu.valeur })
  }
