import { nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { positionMenu } from '~/utils/position-menu'

/**
 * Menu flottant d'une pastille (TECH-E02-F10), commun à `PastilleEditable` et `PastilleRole` : position fixe calculée sur le déclencheur (`positionMenu`, posée par
 * le CSSOM : la CSP interdit l'attribut `style`, et un conteneur à défilement ne rogne jamais le menu), fermeture au clic extérieur, au défilement hors du menu,
 * au redimensionnement et par Échap (focus rendu au déclencheur). Le composant lie `racine`, `declencheur` et `menuEl` par `ref` et pose `clavier` sur sa racine.
 */
export const useMenuFlottant = () => {
  const ouvert = ref(false)
  const racine = ref<HTMLElement | null>(null)
  const declencheur = ref<HTMLButtonElement | null>(null)
  const menuEl = ref<HTMLElement | null>(null)

  const positionner = (): void => {
    const m = menuEl.value
    const d = declencheur.value
    if (!ouvert.value || m === null || d === null) return
    const p = positionMenu(d.getBoundingClientRect(), m.getBoundingClientRect(), { width: window.innerWidth, height: window.innerHeight })
    m.style.top = `${p.top}px`
    m.style.left = `${p.left}px`
    m.dataset['dessus'] = String(p.dessus)
  }
  const fermer = (rendreLeFocus = false): void => {
    ouvert.value = false
    if (rendreLeFocus) declencheur.value?.focus()
  }
  const defilement = (e: Event): void => {
    if (ouvert.value && !(e.target instanceof Node && menuEl.value?.contains(e.target))) fermer()
  }
  const ecouter = (actif: boolean): void => {
    const methode = actif ? 'addEventListener' : 'removeEventListener'
    window[methode]('scroll', defilement, true)
    window[methode]('resize', defilement)
  }
  watch(ouvert, async (o) => {
    if (o) {
      await nextTick()
      positionner()
    }
    ecouter(o)
  })
  const clicDehors = (e: MouseEvent): void => {
    if (ouvert.value && !racine.value?.contains(e.target as Node | null)) fermer()
  }
  const clavier = (e: KeyboardEvent): void => {
    if (e.key === 'Escape' && ouvert.value) {
      e.stopPropagation()
      fermer(true)
    }
  }
  onMounted(() => document.addEventListener('click', clicDehors))
  onBeforeUnmount(() => {
    document.removeEventListener('click', clicDehors)
    ecouter(false)
  })
  return { ouvert, racine, declencheur, menuEl, fermer, clavier }
}
