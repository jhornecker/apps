<script setup lang="ts">
import { useId } from 'vue'

/**
 * Choix d'un niveau en cartes radio (maquette 06) : titre et aide par carte, « — non renseigné » en tête quand le critère est facultatif.
 * Clavier : flèches entre les cartes (radios natifs du même nom). En lecture seule, les radios sont désactivés.
 */
export type CarteNiveau = { valeur: string; titre: string; aide?: string }
withDefaults(defineProps<{ modelValue: string; options: readonly CarteNiveau[]; etiquette: string; echelle?: boolean; modifiable?: boolean }>(), { echelle: false, modifiable: true })
const emit = defineEmits<{ 'update:modelValue': [valeur: string] }>()
const nom = `niveau-${useId()}`
</script>

<template>
  <div
    class="choix"
    :class="{ echelle }"
    role="radiogroup"
    :aria-label="etiquette"
  >
    <label
      v-for="o in options"
      :key="o.valeur"
      :class="{ coche: modelValue === o.valeur }"
    >
      <input
        type="radio"
        :name="nom"
        :value="o.valeur"
        :checked="modelValue === o.valeur"
        :disabled="!modifiable"
        @change="emit('update:modelValue', o.valeur)"
      >
      <b>{{ o.titre }}</b>
      <span v-if="o.aide">{{ o.aide }}</span>
    </label>
  </div>
</template>

<style scoped>
.choix { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(7rem, 100%), 1fr)); gap: 0.45rem; }
.choix.echelle { grid-template-columns: repeat(5, minmax(0, 1fr)); }
label { position: relative; display: flex; flex-direction: column; gap: 0.1rem; padding: 0.45rem 0.6rem; border: 1px solid var(--bordure-forte); border-radius: var(--rayon-petit); background: var(--surface); font-size: 0.84rem; cursor: pointer; }
.echelle label { align-items: center; text-align: center; padding: 0.5rem 0.3rem; }
.echelle b { font-size: 1.15rem; }
label b { display: block; font-size: 0.9rem; }
label b::first-letter { text-transform: uppercase; }
label span { color: var(--texte-secondaire); font-size: 0.78rem; }
label.coche { border-color: var(--couleur-accent); background: var(--surface-douce); box-shadow: 0 0 0 1px var(--couleur-accent); }
label:has(input:focus-visible) { outline: 2px solid var(--couleur-accent); outline-offset: 2px; }
label:has(input:disabled) { cursor: default; }
input { position: absolute; opacity: 0; pointer-events: none; }
@media (max-width: 47.5rem) { .echelle span { display: none; } }
</style>
