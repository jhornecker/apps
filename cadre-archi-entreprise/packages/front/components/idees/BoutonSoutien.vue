<script setup lang="ts">
import { useI18n } from 'vue-i18n'

/** Soutien (« +1 ») à une idée : le serveur dit si on peut voter (`ouvert`) ; le nombre et l'état viennent de lui. */
defineProps<{ votes: number; aVote: boolean; ouvert: boolean; occupe?: boolean }>()
const emit = defineEmits<{ bascule: [] }>()
const { t } = useI18n()
</script>

<template>
  <button
    type="button"
    class="bouton soutien"
    :class="{ actif: aVote }"
    :aria-pressed="aVote"
    :disabled="!ouvert || occupe"
    :title="ouvert ? undefined : t('ideation.vote.ferme')"
    @click="emit('bascule')"
  >
    {{ aVote ? t('ideation.vote.retirer') : t('ideation.vote.soutenir') }}
  </button>
</template>

<style scoped>
.soutien { width: 100%; }
.soutien.actif { border-color: var(--couleur-accent); color: var(--couleur-accent); font-weight: 600; }
</style>
