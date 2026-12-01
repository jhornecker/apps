<script setup lang="ts">
import { useId } from 'vue'
import { useI18n } from 'vue-i18n'

/**
 * Interrupteur de vue ou de densité (groupe de boutons radio ARIA, flèches pour changer). Générique : la page passe les choix et le
 * préfixe des libellés (ou, pour une vue d'extension, son libellé : `libelles`) ; une vue d'une extension inactive n'est tout simplement pas dans la liste (aucune trace).
 */
const props = defineProps<{ modelValue: string; choix: readonly string[]; etiquette: string; prefixe: string; libelles?: Readonly<Record<string, string>> }>()
const emit = defineEmits<{ 'update:modelValue': [valeur: string] }>()
const { t } = useI18n()
const base = useId()
const clavier = (e: KeyboardEvent, i: number): void => {
  const pasArriere = e.key === 'ArrowLeft' || e.key === 'ArrowUp' ? -1 : 0
  const pas = e.key === 'ArrowRight' || e.key === 'ArrowDown' ? 1 : pasArriere
  if (pas === 0) return
  e.preventDefault()
  const cible = props.choix[(i + pas + props.choix.length) % props.choix.length]
  if (cible !== undefined) {
    emit('update:modelValue', cible)
    document.getElementById(`${base}-${cible}`)?.focus()
  }
}
</script>

<template>
  <div
    class="interrupteur"
    role="radiogroup"
    :aria-label="etiquette"
  >
    <button
      v-for="(c, i) in choix"
      :id="`${base}-${c}`"
      :key="c"
      type="button"
      role="radio"
      :aria-checked="modelValue === c"
      :tabindex="modelValue === c ? 0 : -1"
      :class="{ actif: modelValue === c }"
      @click="emit('update:modelValue', c)"
      @keydown="clavier($event, i)"
    >
      {{ libelles?.[c] ?? t(`${prefixe}.${c}`) }}
    </button>
  </div>
</template>

<style scoped>
.interrupteur { display: inline-flex; border: 1px solid var(--bordure); border-radius: var(--rayon); overflow: hidden; background: var(--surface); }
.interrupteur button { font: inherit; font-size: 0.875rem; padding: 0.35rem 0.8rem; border: 0; background: transparent; color: var(--texte); cursor: pointer; }
.interrupteur button.actif { background: var(--surface-douce); color: var(--couleur-accent); font-weight: 600; }
</style>
