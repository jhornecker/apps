<script setup lang="ts">
import { computed, ref, watchEffect } from 'vue'

/**
 * Détail d'un trimestre des barres empilées (UX-E04-L6, R4) : `bulle` flottante sous le graphique (`role="tooltip"`, calée sur la colonne visée par une variable CSS posée par le CSSOM,
 * pas d'attribut `style`) ou `panneau` fixe à côté du graphique, région nommée `aria-live="polite"` ; sans colonne à montrer, le panneau affiche `texteVide`.
 * Le contenu est le slot par défaut, fourni par l'appelant.
 */
const props = defineProps<{ mode: 'bulle' | 'panneau'; libelle?: string; texteVide?: string; vide: boolean; gauchePct: number }>()
const racine = ref<HTMLElement | null>(null)
watchEffect(() => racine.value?.style.setProperty('--gauche', `${String(Math.min(Math.max(props.gauchePct, 15), 85))}%`), { flush: 'post' })
const panneau = computed(() => props.mode === 'panneau')
</script>

<template>
  <aside
    v-if="panneau"
    class="panneau"
    role="region"
    :aria-label="libelle"
    aria-live="polite"
    data-testid="panneau-trimestre"
  >
    <p
      v-if="vide"
      class="vide"
    >
      {{ texteVide }}
    </p>
    <slot v-else />
  </aside>
  <div
    v-else
    ref="racine"
    class="bulle"
    role="tooltip"
  >
    <slot />
  </div>
</template>

<style scoped>
.panneau { min-width: 0; padding: 0.6rem 0.85rem; background: var(--surface); color: var(--texte); border: 1px solid var(--bordure-forte); border-radius: var(--rayon); box-shadow: var(--ombre); }
.vide { margin: 0; color: var(--texte-secondaire); }
.bulle {
  left: var(--gauche, 50%); position: absolute; bottom: 2.2rem; z-index: 5; transform: translateX(-50%); min-width: 12rem; max-width: min(22rem, 90%); padding: 0.55rem 0.75rem; font-size: 0.8125rem;
  background: var(--surface); color: var(--texte); border: 1px solid var(--bordure-forte); border-radius: var(--rayon); box-shadow: var(--ombre); pointer-events: none;
}
</style>
