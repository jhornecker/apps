<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import { useModeEdition } from '~/composables/useModeEdition'
import { MODES_EDITION, type ModeEdition } from '~/utils/mode-edition'

/**
 * Bascule « Lecture | ✎ Édition » de la campagne (maquette 32) : un contrôle segmenté, commun à toutes les vues, mémorisé par
 * `useModeEdition`. Elle ne fait que masquer ou montrer les saisies ; le serveur reste l'autorité. À n'afficher que si l'extension
 * Budget est active (l'appelant en répond). `compact` : version de la fiche, sans marge. `desactive` : exercice clos, le mode ne se change plus.
 */
defineProps<{ compact?: boolean; desactive?: boolean }>()
const { t } = useI18n()
const { mode } = useModeEdition()
const choisir = (m: ModeEdition): void => {
  mode.value = m
}
</script>

<template>
  <div
    class="bascule-edition"
    :class="{ compact }"
    role="group"
    :aria-label="t('budget.mode.titre')"
    data-testid="bascule-edition"
  >
    <button
      v-for="m in MODES_EDITION"
      :key="m"
      type="button"
      class="segment"
      :class="{ actif: mode === m }"
      :aria-pressed="mode === m"
      :disabled="desactive"
      :data-mode="m"
      @click="choisir(m)"
    >
      {{ t(`budget.mode.${m}`) }}
    </button>
  </div>
</template>

<style scoped>
.bascule-edition { display: inline-flex; border: 1px solid var(--bordure); border-radius: var(--rayon-petit); overflow: hidden; font-size: 0.82rem; font-weight: 600; background: var(--surface); }
.segment { font: inherit; white-space: nowrap; padding: 0.3rem 0.7rem; border: 0; background: var(--surface); color: var(--texte-secondaire); cursor: pointer; }
.segment.actif { background: var(--couleur-accent); color: var(--couleur-sur-accent); }
.segment:focus-visible { outline: 2px solid var(--couleur-accent); outline-offset: -2px; }
.segment:disabled { cursor: not-allowed; opacity: 0.6; }
.compact .segment { padding: 0.2rem 0.55rem; }
</style>
