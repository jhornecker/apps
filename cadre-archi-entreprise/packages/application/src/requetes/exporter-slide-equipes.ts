import { equipeActiveAuTrimestre, ok, type Result } from '@cadre/domaine'
import type { ErreurCommande } from '../commandes/commun.ts'
import type { DonneesSlideObjet, RenduDocuments } from '../ports/rendu-documents.ts'
import { autoriser } from '../securite/autoriser.ts'
import { lireEquipes, type EquipeVue } from './equipes.ts'
import type { DepsPortefeuilles } from './portefeuilles.ts'

export type DepsExportSlideEquipes = DepsPortefeuilles & { rendu: RenduDocuments }

const TRIMESTRES = 8
const MAX_CARTES = 6
const COURT = (v: string): string => (v.length > 120 ? `${v.slice(0, 119)}…` : v)

/** Nom du fichier : `equipes-<date>.pptx` (photographie du jour ; rien n'est stocké, le fichier part dans la réponse). */
export const nomExportSlideEquipes = (date: string): string => `equipes-${date}.pptx`

/** Les `n` trimestres « AAAA-Tn » à partir de celui de la date (AAAA-MM-JJ). */
export const trimestresDepuis = (date: string, n: number): string[] => {
  let annee = Number(date.slice(0, 4))
  let t = Math.floor((Number(date.slice(5, 7)) - 1) / 3) + 1
  const sortie: string[] = []
  for (let i = 0; i < n; i += 1) {
    sortie.push(`${String(annee)}-T${String(t)}`)
    t += 1
    if (t > 4) { t = 1; annee += 1 }
  }
  return sortie
}

/**
 * Faits de la slide Équipes : **ceux du référentiel des équipes** (`lireEquipes`) : capacité des huit trimestres à venir (internes et externes des équipes
 * actives au trimestre, dans leur période) et une carte par équipe active (six au plus) avec son portefeuille, ses effectifs et son coût annuel en k€.
 * Les effectifs sont ceux de l'enveloppe de coût (facultative) : une équipe sans enveloppe compte zéro. Un signal de pilotage, jamais une affectation.
 */
export const donneesSlideEquipes = (
  groupes: readonly { libelle: string | null; equipes: readonly EquipeVue[] }[],
  date: string,
): DonneesSlideObjet => {
  const equipes = groupes.flatMap((g) => g.equipes.map((e) => ({ e, portefeuille: g.libelle })))
  const periodes = trimestresDepuis(date, TRIMESTRES)
  const total = (t: string, cle: 'internes' | 'externes'): number =>
    equipes.reduce((s, { e }) => s + (equipeActiveAuTrimestre({ active: e.active, debut: e.debut ?? undefined, fin: e.fin ?? undefined }, t) ? (e[cle] ?? 0) : 0), 0)
  return {
    type: 'equipe',
    date,
    contenu: {
      titre: 'Équipes',
      aire: {
        titre: 'Capacité par trimestre',
        periodes: periodes.map((p) => `${p.slice(5)} ${p.slice(0, 4)}`),
        series: [
          { nom: 'Internes', ton: 'noir', valeurs: periodes.map((p) => total(p, 'internes')) },
          { nom: 'Externes', ton: 'orange', valeurs: periodes.map((p) => total(p, 'externes')) },
        ],
      },
      equipes: equipes.filter(({ e }) => e.active).slice(0, MAX_CARTES).map(({ e, portefeuille }) => ({
        nom: COURT(e.libelle),
        portefeuille: portefeuille === null ? null : COURT(portefeuille),
        internes: e.internes ?? 0,
        externes: e.externes ?? 0,
        cout_annuel_k: e.coutInternes === null && e.coutExternes === null ? null : Math.round(((e.coutInternes ?? 0) + (e.coutExternes ?? 0)) / 1000),
      })),
    },
  }
}

/**
 * Export pptx de la slide Équipes : la **même lecture** que l'écran des équipes (`lireEquipes`, mêmes droits), rendue par le service Python. Faits calculés
 * par le code, aucune IA. Rien n'est écrit : le fichier part dans la réponse.
 */
export const exporterSlideEquipes =
  (deps: DepsExportSlideEquipes) =>
  async (): Promise<Result<{ nom: string; contenu: Uint8Array }, ErreurCommande>> => {
    const acces = autoriser(deps, 'exporterSlideEquipes')
    if (!acces.ok) return acces
    const lecture = await lireEquipes(deps)()
    if (!lecture.ok) return lecture
    const date = deps.horloge.aujourdhui()
    const rendu = await deps.rendu.slideObjet(donneesSlideEquipes(lecture.valeur.groupes, date))
    if (!rendu.ok) return rendu
    return ok({ nom: nomExportSlideEquipes(date), contenu: rendu.valeur })
  }
