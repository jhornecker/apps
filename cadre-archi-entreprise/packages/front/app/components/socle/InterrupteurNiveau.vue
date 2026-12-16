<script setup lang="ts">
import { useId } from 'vue'
import { useI18n } from 'vue-i18n'

/**
 * Interrupteur « initiatives / lots » : composant partagé des vues de pilotage (spec roadmap, « Lots d'initiative › Écran »).
 * Groupe de boutons radio ARIA ; les flèches déplacent le choix. Il ne charge rien : la page qui le porte choisit quoi afficher.
 */
export type NiveauAffichage = 'initiatives' | 'lots'
const props = defineProps<{ modelValue: NiveauAffichage }>()
const emit = defineEmits<{ 'update:modelValue': [niveau: NiveauAffichage] }>()
const { t } = useI18n()
const base = useId()
const NIVEAUX: readonly NiveauAffichage[] = ['initiatives', 'lots']
const choisir = (n: NiveauAffichage): void => emit('update:modelValue', n)
const clavier = (e: KeyboardEvent, i: number): void => {
  const pasArriere = e.key === 'ArrowLeft' || e.key === 'ArrowUp' ? -1 : 0
  const pas = e.key === 'ArrowRight' || e.key === 'ArrowDown' ? 1 : pasArriere
  if (pas === 0) return
  e.preventDefault()
  const cible = NIVEAUX[(i + pas + NIVEAUX.length) % NIVEAUX.length]
  if (cible !== undefined) {
    choisir(cible)
    document.getElementById(`${base}-${cible}`)?.focus()
  }
}
</script>

<template>
  <div
    class="interrupteur"
    role="radiogroup"
    :aria-label="t('lots.interrupteur.etiquette')"
  >
    <button
      v-for="(n, i) in NIVEAUX"
      :id="`${base}-${n}`"
      :key="n"
      type="button"
      role="radio"
      :aria-checked="props.modelValue === n"
      :tabindex="props.modelValue === n ? 0 : -1"
      :class="{ actif: props.modelValue === n }"
      @click="choisir(n)"
      @keydown="clavier($event, i)"
    >
      {{ t(`lots.interrupteur.${n}`) }}
    </button>
  </div>
</template>

<style scoped>
.interrupteur { display: inline-flex; border: 1px solid var(--bordure); border-radius: var(--rayon-petit); overflow: hidden; background: var(--surface); }
button { font: inherit; padding: 0.35rem 0.9rem; border: 0; background: none; color: var(--texte); cursor: pointer; }
button + button { border-left: 1px solid var(--bordure); }
button.actif { background: var(--couleur-accent); color: var(--couleur-sur-accent); }
button:focus-visible { outline: 2px solid var(--couleur-accent); outline-offset: -2px; }
@media (max-width: 56.25rem) {
  .interrupteur { max-width: 100%; min-width: 0; overflow-x: auto; }
  button { flex: none; white-space: nowrap; }
}
</style>
