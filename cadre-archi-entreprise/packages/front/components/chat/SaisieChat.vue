<script setup lang="ts">
import { computed, nextTick, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { touchePourEnvoyer } from '~/utils/chat'
import { hauteurAuto } from '~/utils/personnes'

/**
 * Zone de saisie multiligne : Entrée envoie, Maj+Entrée saute une ligne. Elle grandit avec le texte (puis défile), par le CSSOM
 * (jamais d'attribut `style`, CSP). Désactivée pendant un tour ou sans assistant.
 */
const props = defineProps<{ modelValue: string; desactive: boolean; occupe: boolean; max: number }>()
const emit = defineEmits<{ 'update:modelValue': [texte: string]; envoyer: [] }>()
const { t } = useI18n()
const zone = ref<HTMLTextAreaElement | null>(null)
const MIN_PX = 44
const MAX_PX = 160
const texte = computed({ get: () => props.modelValue, set: (v: string) => emit('update:modelValue', v) })
const restant = computed(() => props.max - props.modelValue.length)

const ajuster = (): void => {
  const z = zone.value
  if (z === null) return
  z.style.height = 'auto'
  z.style.height = `${String(hauteurAuto(z.scrollHeight, MIN_PX, MAX_PX))}px`
}
watch(() => props.modelValue, async () => {
  await nextTick()
  ajuster()
})
const clavier = (e: KeyboardEvent): void => {
  if (touchePourEnvoyer(e)) {
    e.preventDefault()
    if (!props.desactive && !props.occupe && props.modelValue.trim() !== '') emit('envoyer')
  }
}
defineExpose({ focus: (): void => zone.value?.focus() })
</script>

<template>
  <form
    class="saisie"
    @submit.prevent="emit('envoyer')"
  >
    <label
      for="chat-saisie"
      class="visuel-cache"
    >{{ t('chat.saisie') }}</label>
    <textarea
      id="chat-saisie"
      ref="zone"
      v-model="texte"
      rows="1"
      :maxlength="max"
      :disabled="desactive"
      :placeholder="t('chat.saisie_placeholder')"
      aria-describedby="chat-saisie-aide"
      @keydown="clavier"
    />
    <button
      type="submit"
      class="envoyer"
      :disabled="desactive || occupe || modelValue.trim() === ''"
    >
      {{ occupe ? t('chat.en_cours') : t('chat.envoyer') }}
    </button>
    <p
      id="chat-saisie-aide"
      class="aide"
    >
      {{ t('chat.saisie_aide') }}
      <span
        v-if="restant < 200"
        class="restant"
      >{{ restant }}</span>
    </p>
  </form>
</template>

<style scoped>
.saisie { display: grid; grid-template-columns: minmax(0, 1fr) auto; gap: 0.4rem 0.6rem; align-items: end; }
textarea {
  width: 100%; resize: none; min-height: 2.75rem; padding: 0.6rem 0.75rem; font: inherit; color: var(--texte); background: var(--surface);
  border: 1px solid var(--bordure); border-radius: var(--rayon); line-height: 1.4;
}
textarea:focus-visible { outline: 2px solid var(--couleur-accent); outline-offset: 1px; border-color: var(--couleur-accent); }
textarea:disabled { background: var(--surface-douce); color: var(--texte-secondaire); cursor: not-allowed; }
.envoyer {
  font: inherit; min-height: 2.75rem; padding: 0 1.1rem; border-radius: var(--rayon); border: 1px solid var(--couleur-accent);
  background: var(--couleur-accent); color: var(--couleur-sur-accent); cursor: pointer; font-weight: 600;
}
.envoyer:disabled { opacity: 0.55; cursor: not-allowed; }
.aide { grid-column: 1 / -1; margin: 0; font-size: 0.75rem; color: var(--texte-secondaire); }
.restant { margin-left: 0.5rem; font-variant-numeric: tabular-nums; }
.visuel-cache { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); }
@media (max-width: 520px) { .aide { display: none; } }
</style>
