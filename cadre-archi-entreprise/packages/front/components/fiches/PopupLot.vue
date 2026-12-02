<script setup lang="ts">
import { useId } from 'vue'
import { useI18n } from 'vue-i18n'

/** Fenêtre flottante d'un lot (livrables, alertes) : fermée par Échap, par le bouton ou par un clic hors de la fenêtre. */
defineProps<{ titre: string }>()
const emit = defineEmits<{ ferme: [] }>()
const { t } = useI18n()
const idTitre = useId()
</script>

<template>
  <div
    class="voile"
    @click.self="emit('ferme')"
    @keydown.esc="emit('ferme')"
  >
    <section
      class="popup"
      role="dialog"
      aria-modal="true"
      :aria-labelledby="idTitre"
    >
      <header>
        <h3 :id="idTitre">
          {{ titre }}
        </h3>
        <button
          type="button"
          class="fermer"
          :aria-label="t('lots.popup.fermer')"
          @click="emit('ferme')"
        >
          {{ t('lots.formulaire.croix') }}
        </button>
      </header>
      <slot />
    </section>
  </div>
</template>

<style scoped>
.voile { position: fixed; inset: 0; z-index: 50; display: grid; place-items: center; background: color-mix(in srgb, var(--texte) 35%, transparent); }
.popup { width: min(32rem, calc(100vw - 2rem)); max-height: 80vh; overflow: auto; padding: 1rem 1.25rem; border: 1px solid var(--bordure); border-radius: var(--rayon); background: var(--surface); }
header { display: flex; justify-content: space-between; align-items: center; gap: 1rem; margin-bottom: 0.75rem; }
h3 { margin: 0; font-size: 1.0625rem; }
.fermer { font: inherit; border: 0; background: transparent; color: var(--texte-secondaire); cursor: pointer; font-size: 1.25rem; }
</style>
