<script setup lang="ts">
import { ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { reinitialiser } from '#porte'

/** Bandeau du mode maquette (construction `build:maquette` seulement) : rappelle que les données sont fictives et permet de tout remettre à zéro. */
const { t } = useI18n()
const message = ref('')
const remettre = (): void => {
  reinitialiser?.()
  message.value = t('maquette.bandeau.reinitialise')
  // Les pages relisent leurs données au montage : on recharge la page courante.
  setTimeout(() => globalThis.location.reload(), 300)
}
</script>

<template>
  <div
    class="bandeau-maquette"
    role="region"
    :aria-label="t('maquette.bandeau.texte')"
  >
    <span>{{ t('maquette.bandeau.texte') }}</span>
    <button
      type="button"
      class="bouton"
      @click="remettre"
    >
      {{ t('maquette.bandeau.reinitialiser') }}
    </button>
    <span
      v-if="message"
      role="status"
    >{{ message }}</span>
  </div>
</template>

<style scoped>
.bandeau-maquette { display: flex; flex-wrap: wrap; align-items: center; gap: 0.75rem; padding: 0.4rem 1rem; color: var(--texte); background: color-mix(in srgb, var(--statut-ecart) 18%, var(--surface)); border-bottom: 1px solid var(--bordure); font-size: 0.9rem; }
.bandeau-maquette button { font: inherit; padding: 0.2rem 0.7rem; color: var(--couleur-accent); background: var(--surface); border: 1px solid var(--couleur-accent); border-radius: var(--rayon); cursor: pointer; }
</style>
