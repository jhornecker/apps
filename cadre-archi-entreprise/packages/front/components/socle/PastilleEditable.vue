<script setup lang="ts">
import { nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import MessageErreur from '~/components/socle/MessageErreur.vue'
import { positionMenu } from '~/utils/position-menu'
import { useEnvoi } from '~/composables/useEnvoi'
import type { TypeObjet } from '~/composables/useI18nStatut'
import type { CouleurStatut } from '~/utils/statuts'

/**
 * Pastille qui, si on lui donne des options, s'ouvre d'un clic sur la liste des valeurs disponibles : le même geste pour un statut
 * comme pour toute valeur énumérée (catégorie, classement…). Sans option, c'est une simple pastille. Deux usages : l'appelant écrit
 * lui-même (elle annonce le choix, `choisi`, et affiche l'éventuelle `erreur`), ou il donne `ecrire` et la pastille porte tout
 * l'envoi : un appel à la fois, message d'erreur traduit, menu refermé, puis `change` quand l'écriture a réussi. `ecrire` rend
 * `false` quand il n'a rien écrit (le choix est traité ailleurs, un dialogue de motif par exemple) : pas de `change` alors.
 */
export type PastilleOption = { valeur: string; type?: TypeObjet; code?: string; libelle?: string; couleur?: CouleurStatut }
const props = defineProps<{
  /** La pastille affichée. */
  type?: TypeObjet
  code?: string
  libelle?: string
  couleur?: CouleurStatut
  options: readonly PastilleOption[]
  /** Libellé accessible du déclencheur (« Changer le statut : En instruction »). */
  etiquette: string
  menu: string
  occupe?: boolean
  erreur?: string
  /** L'écriture du choix, confiée à la pastille (voir plus haut). */
  ecrire?: (valeur: string) => Promise<unknown>
}>()
const emit = defineEmits<{ choisi: [valeur: string]; change: [] }>()
const { envoi, erreur: erreurEnvoi, executer } = useEnvoi()
const ouvert = ref(false)
const racine = ref<HTMLElement | null>(null)
const declencheur = ref<HTMLButtonElement | null>(null)
const menuEl = ref<HTMLElement | null>(null)

/** Position fixe du menu, calculée sur le déclencheur (`positionMenu`) : jamais rogné par un conteneur à défilement ; posée par le CSSOM (pas d'attribut `style`, CSP). */
const positionner = (): void => {
  const m = menuEl.value
  const d = declencheur.value
  if (!ouvert.value || m === null || d === null) return
  const r = d.getBoundingClientRect()
  const taille = m.getBoundingClientRect()
  const p = positionMenu(r, taille, { width: window.innerWidth, height: window.innerHeight })
  m.style.top = `${p.top}px`
  m.style.left = `${p.left}px`
  m.dataset.dessus = String(p.dessus)
}
const defilement = (e: Event): void => {
  if (ouvert.value && !(e.target instanceof Node && menuEl.value?.contains(e.target))) fermer()
}
watch(ouvert, async (o) => {
  if (o) {
    await nextTick()
    positionner()
    window.addEventListener('scroll', defilement, true)
    window.addEventListener('resize', defilement)
  } else {
    window.removeEventListener('scroll', defilement, true)
    window.removeEventListener('resize', defilement)
  }
})

const fermer = (rendreLeFocus = false): void => {
  ouvert.value = false
  if (rendreLeFocus) declencheur.value?.focus()
}
defineExpose({ fermer })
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
  window.removeEventListener('scroll', defilement, true)
  window.removeEventListener('resize', defilement)
})
const choisir = async (valeur: string): Promise<void> => {
  emit('choisi', valeur)
  const ecrire = props.ecrire
  if (ecrire === undefined || envoi.value) return
  let ecrit = true
  const ok = await executer(async () => {
    ecrit = (await ecrire(valeur)) !== false
  })
  fermer()
  if (ok && ecrit) emit('change')
}
</script>

<template>
  <span
    ref="racine"
    class="menu-statut"
    @keydown="clavier"
  >
    <button
      v-if="options.length > 0"
      ref="declencheur"
      type="button"
      class="declencheur"
      aria-haspopup="menu"
      :aria-expanded="ouvert"
      :aria-label="etiquette"
      @click="ouvert = !ouvert"
    >
      <Pill
        :type="type"
        :code="code"
        :libelle="libelle"
        :couleur="couleur"
      />
    </button>
    <Pill
      v-else
      :type="type"
      :code="code"
      :libelle="libelle"
      :couleur="couleur"
    />
    <div
      v-if="ouvert"
      ref="menuEl"
      class="menu"
      role="menu"
      :aria-label="menu"
    >
      <button
        v-for="o in options"
        :key="o.valeur"
        type="button"
        role="menuitem"
        :disabled="occupe || envoi"
        @click.stop="choisir(o.valeur)"
      >
        <Pill
          :type="o.type"
          :code="o.code"
          :libelle="o.libelle"
          :couleur="o.couleur"
        />
      </button>
    </div>
    <MessageErreur
      :message="erreur || erreurEnvoi"
      balise="span"
    />
  </span>
</template>

<style scoped>
.menu-statut { position: relative; display: inline-flex; align-items: center; gap: 0.5rem; }
.declencheur { display: inline-flex; align-items: center; min-height: 1.5rem; gap: 0.25rem; padding: 0; border: 0; background: none; cursor: pointer; font: inherit; border-radius: 999px; }
.declencheur::after { content: ''; width: 0.4rem; height: 0.4rem; margin-left: 0.1rem; border-right: 2px solid var(--texte-secondaire); border-bottom: 2px solid var(--texte-secondaire); transform: translateY(-2px) rotate(45deg); }
.declencheur:hover { outline: 2px solid var(--bordure); outline-offset: 2px; }
.declencheur:focus-visible { outline: 2px solid var(--couleur-accent); outline-offset: 2px; }
.menu {
  position: fixed; top: 0; left: 0; z-index: 50; display: grid; gap: 0.25rem; min-width: 11rem; margin: 0; padding: 0.4rem;
  background: var(--surface); border: 1px solid var(--bordure); border-radius: var(--rayon); box-shadow: var(--ombre-panneau);
}
.menu button { width: 100%; padding: 0.3rem 0.5rem; border: 0; border-radius: var(--rayon-petit); background: none; text-align: left; cursor: pointer; font: inherit; }
.menu button:hover:not(:disabled), .menu button:focus-visible { background: var(--surface-douce); outline: none; }
.erreur { font-size: 0.8125rem; }
</style>
