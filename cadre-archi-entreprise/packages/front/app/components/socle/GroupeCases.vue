<script setup lang="ts">
/**
 * Groupe de cases à cocher d'un filtre (TECH-E02-F10) : une légende, une case par choix, les valeurs cochées en `v-model`. Libellés déjà traduits par
 * l'appelant ; l'ordre des choix est le sien. Le composant ne filtre rien : il annonce la nouvelle liste.
 */
const props = defineProps<{ legende: string; choix: readonly { valeur: string; libelle: string }[]; modelValue: readonly string[] }>()
const emit = defineEmits<{ 'update:modelValue': [string[]] }>()
const basculer = (valeur: string): void => {
  emit('update:modelValue', props.modelValue.includes(valeur) ? props.modelValue.filter((v) => v !== valeur) : [...props.modelValue, valeur])
}
</script>

<template>
  <fieldset class="groupe-cases">
    <legend>{{ legende }}</legend>
    <label
      v-for="c in choix"
      :key="c.valeur"
    ><input
      type="checkbox"
      :checked="modelValue.includes(c.valeur)"
      @change="basculer(c.valeur)"
    > {{ c.libelle }}</label>
  </fieldset>
</template>

<style scoped>
.groupe-cases { border: 0; margin: 0; padding: 0; display: grid; gap: 0.45rem; align-content: start; min-width: 0; }
@media (max-width: 56.25rem) { .groupe-cases { grid-template-columns: minmax(0, 1fr); } }
legend { font-size: 0.72rem; font-weight: 700; text-transform: uppercase; letter-spacing: 0.07em; color: var(--texte-secondaire); padding: 0; margin-bottom: 0.55rem; }
label { display: inline-flex; gap: 0.5rem; align-items: center; min-height: 1.75rem; font-size: 0.9rem; }
input[type='checkbox'] { width: 1.5rem; height: 1.5rem; margin: 0; flex: none; }
</style>
