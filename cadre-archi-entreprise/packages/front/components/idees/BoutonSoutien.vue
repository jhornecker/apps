<script setup lang="ts">
import { useI18n } from 'vue-i18n'

/** Soutien (« +1 ») à une idée : le serveur dit si on peut voter (`ouvert`) ; le nombre et l'état viennent de lui. */
defineProps<{ votes: number; aVote: boolean; ouvert: boolean; occupe?: boolean }>()
const emit = defineEmits<{ bascule: [] }>()
const { t } = useI18n()
</script>

<template>
  <button
    v-if="ouvert"
    type="button"
    class="bouton soutien"
    :class="{ actif: aVote }"
    :aria-pressed="aVote"
    :disabled="occupe"
    @click="emit('bascule')"
  >
    {{ aVote ? t('ideation.vote.retirer') : t('ideation.vote.soutenir') }}
  </button>
  <!-- Vote fermé : la raison se lit au survol, au focus et par les lecteurs d'écran (pas seulement dans `title`). -->
  <Infobulle
    v-else
    :titre="t('ideation.vote.ferme')"
    :focalisable="false"
  >
    <button
      type="button"
      class="bouton soutien"
      aria-disabled="true"
    >
      {{ aVote ? t('ideation.vote.retirer') : t('ideation.vote.soutenir') }}<span class="cache"> · {{ t('ideation.vote.ferme') }}</span>
    </button>
  </Infobulle>
</template>

<style scoped>
.soutien[aria-disabled='true'] { opacity: 0.55; cursor: not-allowed; }
.cache { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); white-space: nowrap; }
.soutien { width: 100%; }
.soutien.actif { border-color: var(--couleur-accent); color: var(--couleur-accent); font-weight: 600; }
</style>
