import { computed, ref } from 'vue'
import { placeDansFenetre } from '~/utils/piste'
import { anneesDisponibles, apercuPlacements, dureeDePeriode, enveloppe, externesDe, fenetrePlanning, lignesExternes, placementsServis } from '~/utils/planning-initiative'
import { estTrimestre, fenetreDepuisAnnee, indexTrimestre, trimestreDeDate, trimestreDepuisIndex } from '~/utils/trimestres'
import type { PlanningDonnees } from './donnees'

/**
 * Géométrie de l'onglet Planning : fenêtre de trimestres, placement des lots et des projets liés, barre de l'initiative, reste à
 * découper. Tout vient du serveur ou de `utils/planning-initiative.ts` ; ici on ne fait que placer.
 */
export const usePlanningGeometrie = ({ lots, deps }: PlanningDonnees, compact = false) => {
  const aujourdhui = new Date().toISOString().slice(0, 10)
  /** Ancrage de la fenêtre et du bloc fantôme : le démarrage de l'initiative (aucun lot n'en dépend au repos), à défaut le trimestre courant. */
  const departBase = computed(() => {
    const d = lots.value?.demarrage
    return estTrimestre(d) ? d : (trimestreDeDate(aujourdhui) ?? '2026-T1')
  })
  /** Décalage en cours de tirage de la barre de l'initiative (en trimestres) : tout le planning suit en direct. */
  const decalage = ref(0)
  const anneeFigee = ref<number | null>(null)
  const anneeChoisie = ref<number | null>(null)
  const depart = computed(() => trimestreDepuisIndex(indexTrimestre(departBase.value) + decalage.value))
  const externes = computed(() => externesDe(deps.value?.noeuds ?? []))

  /** Période d'un projet lié : celle de ses lots datés, sinon l'estimation que le serveur sert avec les dépendances (date souhaitée et durées de sa propre initiative). */
  const periodeExterne = (cle: string, propre: { debut: string; fin: string } | null): { debut: string; fin: string; estimee: boolean } | null => {
    if (propre !== null) return { ...propre, estimee: false }
    const p = deps.value?.periodesEstimees[cle]
    return p === undefined ? null : { ...p, estimee: true }
  }
  const lignes = computed(() => lignesExternes(externes.value).map((x) => ({ ...x, periodeAffichee: periodeExterne(x.cle, x.periode) })))

  /** Durée en cours de réglage (tirage du bord) par lot : les lots suivants se décalent en direct. */
  const apercu = ref<Record<string, number>>({})
  /** Au repos : les périodes que le serveur sert ; pendant un tirage seulement : l'aperçu local (la relecture du serveur fait foi au relâcher). */
  const placement = computed(() => {
    const lotsServis = lots.value?.lots ?? []
    return decalage.value === 0 && Object.keys(apercu.value).length === 0 ? placementsServis(lotsServis) : apercuPlacements(lotsServis, lots.value?.demarrage ?? null, decalage.value, apercu.value)
  })
  const englobe = computed(() => enveloppe(placement.value))
  const annees = computed(() => anneesDisponibles(depart.value, placement.value.flatMap((l) => (l.debut === null || l.fin === null ? [] : [{ debut: l.debut, fin: l.fin }])), lignes.value.map((x) => ({ periode: x.periodeAffichee }))))
  const modifiable = computed(() => lots.value?.modifiable === true)
  const aDesLots = computed(() => (lots.value?.lots.length ?? 0) > 0)
  /** Reste à découper et taille en cours de réglage (tirage du bord de l'initiative). */
  const resteApercu = ref<number | null>(null)
  const tailleApercu = ref<number | null>(null)
  const resteAffiche = computed(() => (aDesLots.value ? (resteApercu.value ?? lots.value?.reste ?? 0) : 0))
  const tailleSansLot = computed(() => tailleApercu.value ?? lots.value?.dureeTrimestres ?? 1)
  /** Barre de l'initiative : ses lots mis bout à bout ; sans lot, un seul bloc de la taille de l'initiative. */
  const enveloppeAffichee = computed(() =>
    aDesLots.value
      ? englobe.value
      : { debut: depart.value, duree: tailleSansLot.value, fin: trimestreDepuisIndex(indexTrimestre(depart.value) + tailleSansLot.value - 1) },
  )
  const tailleTotale = computed(() => (aDesLots.value ? (englobe.value?.duree ?? 0) + resteAffiche.value : tailleSansLot.value))

  /** Année de départ proposée : celle de la date souhaitée, ou du plus ancien projet lié ; l'utilisateur peut en choisir une autre. */
  const anneeAuto = computed(() => Number((fenetrePlanning(depart.value, lignes.value.flatMap((x) => (x.periodeAffichee === null ? [] : [x.periodeAffichee.debut])))[0] ?? depart.value).slice(0, 4)))
  const annee = computed(() => anneeFigee.value ?? anneeChoisie.value ?? anneeAuto.value)
  const fenetre = computed(() => fenetreDepuisAnnee(annee.value))
  const n = computed(() => fenetre.value.length)

  // Rangées : 0 initiative, 1..n lots, puis « nouveau lot », puis les autres projets.
  const rangeeLot = (i: number): number => 1 + i
  const rangeeNouveau = computed(() => 1 + placement.value.length)
  const rangeeExterne = (cle: string): number => rangeeNouveau.value + (compact ? 0 : 1) + lignes.value.findIndex((x) => x.cle === cle)
  const nbRangees = computed(() => Math.max(compact ? 2 : 3, rangeeNouveau.value + (compact ? 0 : 1) + lignes.value.length))

  const place = (debut: string, d: number) => placeDansFenetre(fenetre.value, debut, d)
  /** Emplacement d'un lot dans la fenêtre ; `null` : lot à dater (sans barre) ou hors de la période affichée. */
  const placeLot = (l: { debut: string | null; duree: number }) => (l.debut === null ? null : place(l.debut, l.duree))
  const gauche = (p: { colonne: number }): number => (p.colonne - 1) / n.value
  const droite = (p: { colonne: number; etendue: number }): number => (p.colonne - 1 + p.etendue) / n.value
  const colonnes = (p: { colonne: number; etendue: number }): string => `${String(p.colonne)} / span ${String(p.etendue)}`
  /** Un projet lié hors de la période affichée n'est pas perdu : un bloc d'un trimestre au bord de la grille, du côté où il se trouve, porte le lien. */
  const bordExterne = (cle: string): 'gauche' | 'droite' | null => {
    const p = lignes.value.find((x) => x.cle === cle)?.periodeAffichee
    const premier = fenetre.value[0]
    const dernier = fenetre.value.at(-1)
    if (p === null || p === undefined || premier === undefined || dernier === undefined || place(p.debut, dureeDePeriode(p)) !== null) return null
    return indexTrimestre(p.debut) > indexTrimestre(dernier) ? 'droite' : indexTrimestre(p.fin) < indexTrimestre(premier) ? 'gauche' : null
  }
  const blocExterne = (cle: string) => {
    const p = lignes.value.find((x) => x.cle === cle)?.periodeAffichee
    if (p === null || p === undefined) return null
    const direct = place(p.debut, dureeDePeriode(p))
    if (direct !== null) return direct
    const bord = bordExterne(cle)
    return bord === null ? null : place(bord === 'droite' ? (fenetre.value.at(-1) as string) : (fenetre.value[0] as string), 1)
  }

  /** Emplacement du lot à poser : le trimestre qui suit la fin du dernier lot (ou le début du planning), un trimestre de large. */
  const fantome = computed(() => {
    const fin = englobe.value?.fin
    const debut = fin === undefined ? depart.value : trimestreDepuisIndex(indexTrimestre(fin) + 1)
    return place(debut, aDesLots.value ? Math.max(1, lots.value?.reste ?? 1) : 1)
  })
  const blocEnveloppe = computed(() => {
    const e = enveloppeAffichee.value
    return e === null || e === undefined ? null : place(e.debut, e.duree)
  })
  /** Reste à découper, à la suite de la barre de l'initiative (borné à la période affichée). */
  const resteBloc = computed(() => {
    const p = blocEnveloppe.value
    if (p === null || !aDesLots.value || resteAffiche.value <= 0 || p.coupeApres) return null
    const colonne = p.colonne + p.etendue
    const etendue = Math.min(resteAffiche.value, n.value - colonne + 1)
    return etendue <= 0 ? null : { colonne, etendue }
  })
  /** Lots et projets liés qui ne tombent pas dans la période affichée : on le dit plutôt que de les laisser disparaître. */
  const horsFenetre = computed(
    () => placement.value.filter((l) => l.debut !== null && placeLot(l) === null).length + lignes.value.filter((x) => x.periodeAffichee !== null && blocExterne(x.cle) === null).length + (aDesLots.value && resteAffiche.value > 0 && resteBloc.value === null ? 1 : 0),
  )

  return {
    decalage, anneeFigee, anneeChoisie, depart, externes, lignes, apercu, placement, englobe, annees, modifiable, aDesLots,
    resteApercu, tailleApercu, resteAffiche, tailleSansLot, tailleTotale, anneeAuto, annee, fenetre, n,
    rangeeLot, rangeeNouveau, rangeeExterne, nbRangees, place, placeLot, gauche, droite, colonnes, bordExterne, blocExterne,
    fantome, blocEnveloppe, resteBloc, horsFenetre,
  }
}
export type PlanningGeometrie = ReturnType<typeof usePlanningGeometrie>
