<script setup lang="ts">
import { ref } from 'vue'

/**
 * Menu d'actions du design system : un bouton qui déplie une liste de choix (à la place d'une liste déroulante native).
 * Un choix émet sa valeur et referme le menu.
 */
defineProps<{ libelle: string; choix: readonly { valeur: string; libelle: string }[]; vide?: string }>()
const emit = defineEmits<{ choisir: [valeur: string] }>()
const ouvert = ref(false)
const prendre = (valeur: string): void => {
  ouvert.value = false
  emit('choisir', valeur)
}
</script>

<template>
  <span
    class="menu-choix"
    @keydown.esc="ouvert = false"
  >
    <button
      type="button"
      class="declencheur"
      aria-haspopup="menu"
      :aria-expanded="ouvert"
      @click="ouvert = !ouvert"
    >
      {{ libelle }}
    </button>
    <ul
      v-if="ouvert"
      class="liste"
      role="menu"
    >
      <li
        v-if="choix.length === 0"
        class="vide"
      >
        {{ vide }}
      </li>
      <li
        v-for="c in choix"
        :key="c.valeur"
        role="none"
      >
        <button
          type="button"
          role="menuitem"
          @click="prendre(c.valeur)"
        >
          {{ c.libelle }}
        </button>
      </li>
    </ul>
  </span>
</template>

<style scoped>
.menu-choix { position: relative; display: inline-block; }
.declencheur { font: inherit; padding: 0.3rem 0.8rem; border: 1px solid var(--couleur-accent); border-radius: var(--rayon-petit); background: var(--surface); color: var(--couleur-accent); cursor: pointer; }
.declencheur::after { content: ' \25BE'; }
.liste { position: absolute; z-index: 10; margin: 0.25rem 0 0; padding: 0.25rem; list-style: none; min-width: 16rem; border: 1px solid var(--bordure); border-radius: var(--rayon); background: var(--surface); }
.liste button { font: inherit; width: 100%; text-align: left; padding: 0.35rem 0.6rem; border: 0; border-radius: var(--rayon-petit); background: none; color: var(--texte); cursor: pointer; }
.liste button:hover, .liste button:focus-visible { background: var(--bordure); }
.vide { padding: 0.35rem 0.6rem; color: var(--texte-secondaire); }
</style>
