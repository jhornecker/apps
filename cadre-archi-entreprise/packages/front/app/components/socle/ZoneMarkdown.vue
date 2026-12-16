<script setup lang="ts">
import { computed, nextTick, onMounted, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { hauteurAuto } from '~/utils/personnes'

/**
 * Zone de texte markdown : « Écrire » (pleine largeur, grandit avec le texte puis défile, redimensionnable en hauteur) et
 * « Aperçu » (rendu assaini). La hauteur se règle par le CSSOM, jamais par un attribut `style` (CSP).
 */
const props = defineProps<{ modelValue: string; id: string; libelle: string; placeholder?: string | undefined }>()
const emit = defineEmits<{ 'update:modelValue': [texte: string]; envoyer: [] }>()
const { t } = useI18n()
const mode = ref<'ecrire' | 'apercu'>('ecrire')
const zone = ref<HTMLTextAreaElement | null>(null)
const MIN_PX = 140
const MAX_PX = 520
const texte = computed({ get: () => props.modelValue, set: (v: string) => emit('update:modelValue', v) })

const ajuster = (): void => {
  const z = zone.value
  if (z === null) return
  z.style.height = 'auto'
  z.style.height = `${String(hauteurAuto(z.scrollHeight, MIN_PX, MAX_PX))}px`
}
watch([() => props.modelValue, mode], async () => {
  await nextTick()
  ajuster()
})
onMounted(ajuster)
const clavier = (e: KeyboardEvent): void => {
  if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
    e.preventDefault()
    emit('envoyer')
  }
}
</script>

<template>
  <div class="zone-markdown">
    <div
      class="modes"
      role="group"
      :aria-label="t('socle.markdown.onglets')"
    >
      <button
        type="button"
        :aria-pressed="mode === 'ecrire'"
        @click="mode = 'ecrire'"
      >
        {{ t('socle.markdown.ecrire') }}
      </button>
      <button
        type="button"
        :aria-pressed="mode === 'apercu'"
        @click="mode = 'apercu'"
      >
        {{ t('socle.markdown.apercu') }}
      </button>
    </div>
    <label
      :for="id"
      class="visuel-cache"
    >{{ libelle }}</label>
    <textarea
      v-show="mode === 'ecrire'"
      :id="id"
      ref="zone"
      v-model="texte"
      rows="6"
      :placeholder="placeholder"
      @keydown="clavier"
    />
    <div
      v-if="mode === 'apercu'"
      class="apercu"
    >
      <Markdown
        v-if="modelValue.trim() !== ''"
        :source="modelValue"
      />
      <p
        v-else
        class="vide"
      >
        {{ t('socle.markdown.vide') }}
      </p>
    </div>
    <p class="aide">
      {{ t('socle.markdown.aide') }}
    </p>
  </div>
</template>

<style scoped>
.zone-markdown { display: grid; gap: 0.5rem; min-width: 0; }
@media (max-width: 56.25rem) { .zone-markdown { grid-template-columns: minmax(0, 1fr); } }
.modes { display: inline-flex; gap: 0.25rem; }
.modes button {
  font: inherit; padding: 0.25rem 0.8rem; border: 1px solid var(--bordure); border-radius: var(--rayon-petit); background: var(--surface);
  color: var(--texte-secondaire); cursor: pointer;
}
.modes button[aria-pressed='true'] { background: var(--surface-douce); color: var(--couleur-accent); border-color: var(--couleur-accent); }
textarea {
  box-sizing: border-box; width: 100%; min-height: 140px; max-height: 520px; resize: vertical; overflow-y: auto;
  font: inherit; line-height: 1.45; padding: 0.7rem 0.9rem; border: 1px solid var(--bordure); border-radius: var(--rayon); background: var(--surface); color: var(--texte);
}
textarea:focus-visible { outline: 2px solid var(--couleur-accent); outline-offset: 1px; border-color: var(--couleur-accent); }
.apercu { min-height: 140px; padding: 0.7rem 0.9rem; border: 1px dashed var(--bordure); border-radius: var(--rayon); overflow-wrap: anywhere; }
.vide, .aide { margin: 0; color: var(--texte-secondaire); font-size: 0.8125rem; }
.visuel-cache { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); }
</style>
