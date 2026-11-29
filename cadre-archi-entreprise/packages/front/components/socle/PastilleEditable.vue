<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from 'vue'
import type { TypeObjet } from '~/composables/useI18nStatut'
import type { CouleurStatut } from '~/utils/statuts'

/**
 * Pastille qui, si on lui donne des options, s'ouvre d'un clic sur la liste des valeurs disponibles : le même geste pour un statut
 * comme pour toute valeur énumérée (catégorie, classement…). Sans option, c'est une simple pastille. Elle n'appelle rien : elle
 * annonce le choix (`choisi`), l'appelant écrit et affiche l'éventuelle erreur (`erreur`).
 */
export type PastilleOption = { valeur: string; type?: TypeObjet; code?: string; libelle?: string; couleur?: CouleurStatut }
defineProps<{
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
}>()
const emit = defineEmits<{ choisi: [valeur: string] }>()
const ouvert = ref(false)
const racine = ref<HTMLElement | null>(null)
const declencheur = ref<HTMLButtonElement | null>(null)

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
onBeforeUnmount(() => document.removeEventListener('click', clicDehors))
const choisir = (valeur: string): void => emit('choisi', valeur)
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
      @click.stop="ouvert = !ouvert"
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
    <ul
      v-if="ouvert"
      class="menu"
      role="menu"
      :aria-label="menu"
    >
      <li
        v-for="o in options"
        :key="o.valeur"
        role="none"
      >
        <button
          type="button"
          role="menuitem"
          :disabled="occupe"
          @click.stop="choisir(o.valeur)"
        >
          <Pill
            :type="o.type"
            :code="o.code"
            :libelle="o.libelle"
            :couleur="o.couleur"
          />
        </button>
      </li>
    </ul>
    <span
      v-if="erreur"
      class="erreur"
      role="alert"
    >{{ erreur }}</span>
  </span>
</template>

<style scoped>
.menu-statut { position: relative; display: inline-flex; align-items: center; gap: 0.5rem; }
.declencheur { display: inline-flex; align-items: center; gap: 0.25rem; padding: 0; border: 0; background: none; cursor: pointer; font: inherit; border-radius: 999px; }
.declencheur::after { content: ''; width: 0.4rem; height: 0.4rem; margin-left: 0.1rem; border-right: 2px solid var(--texte-secondaire); border-bottom: 2px solid var(--texte-secondaire); transform: translateY(-2px) rotate(45deg); }
.declencheur:hover { outline: 2px solid var(--bordure); outline-offset: 2px; }
.declencheur:focus-visible { outline: 2px solid var(--couleur-accent); outline-offset: 2px; }
.menu {
  position: absolute; top: calc(100% + 0.35rem); left: 0; z-index: 20; display: grid; gap: 0.25rem; min-width: 11rem; margin: 0; padding: 0.4rem; list-style: none;
  background: var(--surface); border: 1px solid var(--bordure); border-radius: var(--rayon); box-shadow: var(--ombre-panneau);
}
.menu button { width: 100%; padding: 0.3rem 0.5rem; border: 0; border-radius: var(--rayon-petit); background: none; text-align: left; cursor: pointer; font: inherit; }
.menu button:hover:not(:disabled), .menu button:focus-visible { background: var(--surface-douce); outline: none; }
.erreur { color: color-mix(in srgb, var(--statut-ecart) 70%, var(--texte)); font-size: 0.8125rem; }
</style>
