<script setup lang="ts">
import { useI18n } from 'vue-i18n'

/** Bascule « coût × valeur / liste / portefeuilles » : groupe de boutons radio ARIA, la page choisit quoi afficher. */
export type VueInitiatives = 'liste' | 'portefeuilles' | 'cout_valeur'
const props = defineProps<{ modelValue: VueInitiatives }>()
const emit = defineEmits<{ 'update:modelValue': [vue: VueInitiatives] }>()
const { t } = useI18n()
const VUES: readonly VueInitiatives[] = ['cout_valeur', 'liste', 'portefeuilles']
</script>

<template>
  <div
    class="interrupteur"
    role="radiogroup"
    :aria-label="t('portefeuilles.vue.etiquette')"
  >
    <button
      v-for="v in VUES"
      :key="v"
      type="button"
      role="radio"
      :aria-checked="props.modelValue === v"
      :class="{ actif: props.modelValue === v }"
      @click="emit('update:modelValue', v)"
    >
      {{ v === 'cout_valeur' ? t('initiatives_cv.vue.cout_valeur') : t(`portefeuilles.vue.${v}`) }}
    </button>
  </div>
</template>

<style scoped>
.interrupteur { display: inline-flex; border: 1px solid var(--bordure-controle); border-radius: var(--rayon-petit); overflow: hidden; background: var(--surface); }
button { font: inherit; padding: 0.35rem 0.9rem; border: 0; background: none; color: var(--texte); cursor: pointer; }
button + button { border-left: 1px solid var(--bordure-controle); }
button.actif { background: var(--couleur-accent); color: var(--couleur-sur-accent); }
button:focus-visible { outline: 2px solid var(--couleur-accent); outline-offset: -2px; }
@media (max-width: 56.25rem) {
  .interrupteur { max-width: 100%; min-width: 0; overflow-x: auto; }
  button { flex: none; white-space: nowrap; }
}
</style>
