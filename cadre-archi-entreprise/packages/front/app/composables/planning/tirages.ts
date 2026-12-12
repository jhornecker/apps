import { ref, type Ref } from 'vue'
import type GrilleTemps from '~/components/roadmap/GrilleTemps.vue'
import { dureeApresRedimensionnement } from '~/utils/planning-initiative'
import type { PlanningDonnees } from './donnees'
import type { PlanningEdition } from './edition'
import type { PlanningGeometrie } from './geometrie'

const fleche = (e: KeyboardEvent): number => (e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0)

/** Gestes de tirage : bord d'un lot (durée), barre de l'initiative (démarrage), bord de l'initiative (taille ou reste) ; flèches au clavier. */
export const usePlanningTirages = (
  { lots, occupe }: PlanningDonnees,
  g: PlanningGeometrie,
  ed: PlanningEdition,
  grille: Ref<InstanceType<typeof GrilleTemps> | null>,
) => {
  const { modifiable, n, apercu, decalage, anneeFigee, annee, depart, aDesLots, resteApercu, tailleApercu, tailleSansLot } = g
  const largeurTrimestre = (): number => (grille.value?.zone?.getBoundingClientRect().width ?? 0) / Math.max(1, n.value)

  // --- Redimensionner un lot : tirer son bord droit (le trimestre est la graduation), ou ←/→ au clavier ---
  const tirage = ref<{ id: string; x0: number; d0: number; largeur: number } | undefined>(undefined)
  const commencerTirage = (e: PointerEvent, id: string, d0: number): void => {
    if (!modifiable.value || occupe.value) return
    const zone = grille.value?.zone
    const largeurZone = zone?.getBoundingClientRect().width ?? 0
    ;(e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId)
    tirage.value = { id, x0: e.clientX, d0, largeur: largeurZone / n.value }
    apercu.value = { ...apercu.value, [id]: d0 }
  }
  const tirer = (e: PointerEvent): void => {
    const x = tirage.value
    if (x === undefined) return
    apercu.value = { ...apercu.value, [x.id]: dureeApresRedimensionnement(x.d0, e.clientX - x.x0, x.largeur) }
  }
  const finirTirage = async (): Promise<void> => {
    const x = tirage.value
    if (x === undefined) return
    tirage.value = undefined
    const d = apercu.value[x.id] ?? x.d0
    if (d !== x.d0) await ed.poserDuree(x.id, d)
    apercu.value = Object.fromEntries(Object.entries(apercu.value).filter(([cle]) => cle !== x.id))
  }
  const surFleche = async (e: KeyboardEvent, id: string, d0: number): Promise<void> => {
    const delta = fleche(e)
    if (delta === 0 || !modifiable.value) return
    e.preventDefault()
    const d = Math.min(40, Math.max(1, d0 + delta))
    if (d !== d0) await ed.poserDuree(id, d)
  }

  // --- Date de démarrage : tirer la barre de l'initiative (un cran = un trimestre) ---
  const tirageDepart = ref<{ x0: number; largeur: number } | undefined>(undefined)
  const commencerDepart = (e: PointerEvent): void => {
    if (!modifiable.value || occupe.value) return
    ;(e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId)
    anneeFigee.value = annee.value
    tirageDepart.value = { x0: e.clientX, largeur: largeurTrimestre() }
    decalage.value = 0
  }
  const tirerDepart = (e: PointerEvent): void => {
    const x = tirageDepart.value
    if (x === undefined || !(x.largeur > 0)) return
    decalage.value = Math.round((e.clientX - x.x0) / x.largeur)
  }
  const finirDepart = async (): Promise<void> => {
    if (tirageDepart.value === undefined) return
    const cible = depart.value
    const change = decalage.value !== 0
    tirageDepart.value = undefined
    if (change) await ed.poserDepart(cible)
    decalage.value = 0
    anneeFigee.value = null
  }

  // --- Taille de l'initiative : tirer le bord de sa barre ; avec des lots, cela règle le reste à découper (jamais sous la somme des lots) ---
  const tirageTaille = ref<{ x0: number; largeur: number; reste0: number; taille0: number } | undefined>(undefined)
  const tailleVisee = (): number => (aDesLots.value ? (lots.value?.minimum ?? 1) + (resteApercu.value ?? lots.value?.reste ?? 0) : (tailleApercu.value ?? lots.value?.dureeTrimestres ?? 1))
  const regler = (reste: number, taille: number): void => {
    if (aDesLots.value) resteApercu.value = Math.max(0, reste)
    else tailleApercu.value = Math.min(40, Math.max(1, taille))
  }
  const commencerTaille = (e: PointerEvent): void => {
    if (!modifiable.value || occupe.value) return
    ;(e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId)
    const reste0 = lots.value?.reste ?? 0
    const taille0 = lots.value?.dureeTrimestres ?? tailleSansLot.value
    tirageTaille.value = { x0: e.clientX, largeur: largeurTrimestre(), reste0, taille0 }
    regler(reste0, taille0)
  }
  const tirerTaille = (e: PointerEvent): void => {
    const x = tirageTaille.value
    if (x === undefined || !(x.largeur > 0)) return
    const d = Math.round((e.clientX - x.x0) / x.largeur)
    regler(x.reste0 + d, x.taille0 + d)
  }
  const finirTaille = async (): Promise<void> => {
    const x = tirageTaille.value
    if (x === undefined) return
    tirageTaille.value = undefined
    const voulue = tailleVisee()
    const actuelle = aDesLots.value ? (lots.value?.minimum ?? 1) + x.reste0 : x.taille0
    if (voulue !== actuelle) await ed.poserTaille(voulue)
    resteApercu.value = null
    tailleApercu.value = null
  }
  const surFlecheTaille = async (e: KeyboardEvent): Promise<void> => {
    const delta = fleche(e)
    if (delta === 0 || !modifiable.value) return
    e.preventDefault()
    const actuelle = aDesLots.value ? (lots.value?.minimum ?? 1) + (lots.value?.reste ?? 0) : (lots.value?.dureeTrimestres ?? tailleSansLot.value)
    const plancher = aDesLots.value ? (lots.value?.minimum ?? 1) : 1
    const voulue = Math.min(40, Math.max(plancher, actuelle + delta))
    if (voulue !== actuelle) await ed.poserTaille(voulue)
  }
  return { tirageDepart, commencerTirage, tirer, finirTirage, surFleche, commencerDepart, tirerDepart, finirDepart, commencerTaille, tirerTaille, finirTaille, surFlecheTaille }
}
