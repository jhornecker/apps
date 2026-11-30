<script setup lang="ts">
import { ref } from 'vue'
import { useI18n } from 'vue-i18n'
import type { CibleSuppression } from '~/utils/capacites'
import DialogueSuppression from './DialogueSuppression.vue'

/**
 * Geste « Supprimer » d'une capacité : un bouton compact et son dialogue de confirmation. À n'afficher que pour l'architecte
 * (le serveur contrôle de toute façon le rôle). `supprimee` : la capacité n'existe plus, l'écran recharge ou quitte la fiche.
 */
const props = defineProps<{ cible: CibleSuppression }>()
const emit = defineEmits<{ supprimee: [] }>()
const { t } = useI18n()
const ouvert = ref(false)
const fait = (): void => {
  ouvert.value = false
  emit('supprimee')
}
</script>

<template>
  <span class="geste">
    <button
      type="button"
      class="supprimer"
      :aria-label="t('capacites.supprimer.libelle_de', { titre: props.cible.titre })"
      :title="t('capacites.supprimer.libelle_de', { titre: props.cible.titre })"
      @click="ouvert = true"
    >
      {{ t('capacites.supprimer.bouton') }}
    </button>
    <DialogueSuppression
      v-if="ouvert"
      :cible="cible"
      @supprimee="fait"
      @ferme="ouvert = false"
    />
  </span>
</template>

<style scoped>
.geste { display: inline-flex; }
.supprimer {
  font: inherit; font-size: 0.8125rem; padding: 0.1rem 0.6rem; border: 1px solid var(--statut-ecart); border-radius: var(--rayon-petit);
  background: var(--surface); color: color-mix(in srgb, var(--statut-ecart) 70%, var(--texte)); cursor: pointer; white-space: nowrap;
}
.supprimer:hover { background: color-mix(in srgb, var(--statut-ecart) 14%, var(--surface)); }
.supprimer:focus-visible { outline: 2px solid var(--couleur-accent); outline-offset: 2px; }
</style>
