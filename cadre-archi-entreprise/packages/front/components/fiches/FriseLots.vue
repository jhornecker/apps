<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import { couleurStatutLot, type LotInitApi } from '~/utils/lots'

/**
 * Mini-frise des lots d'une initiative : un segment par lot, dans l'ordre de leurs ID, coloré par son statut. Elle ne dessine
 * aucune échelle de temps tant que les lots ne sont pas placés dans un scénario (L4-E08) ; sa lecture n'exige pas la couleur
 * (chaque segment porte son ID et son statut en texte).
 */
defineProps<{ lots: readonly LotInitApi[] }>()
const { t } = useI18n()
</script>

<template>
  <ol
    v-if="lots.length > 0"
    class="frise"
    :aria-label="t('lots.frise.titre')"
  >
    <li
      v-for="l in lots"
      :key="l.id"
      :class="`segment segment--${couleurStatutLot(l.statut)}`"
      :title="`${l.id} · ${l.titre}`"
    >
      <span class="id">{{ l.id.slice(l.id.lastIndexOf('-') + 1) }}</span>
      <span class="statut">{{ t(`lots.statut.${l.statut}`) }}</span>
    </li>
  </ol>
  <p
    v-else
    class="vide"
  >
    {{ t('lots.frise.vide') }}
  </p>
</template>

<style scoped>
.frise { display: flex; gap: 0.25rem; margin: 0; padding: 0; list-style: none; }
.segment {
  --segment-couleur: var(--statut-brouillon);
  flex: 1 1 0; min-width: 4rem; display: grid; gap: 0.1rem; padding: 0.4rem 0.6rem; border-radius: var(--rayon-petit);
  border-left: 4px solid var(--segment-couleur); background: color-mix(in srgb, var(--segment-couleur) 14%, var(--surface));
}
.segment--conforme { --segment-couleur: var(--statut-conforme); }
.segment--attente { --segment-couleur: var(--statut-attente); }
.segment--ecart { --segment-couleur: var(--statut-ecart); }
.segment--derogation { --segment-couleur: var(--statut-derogation); }
.id { font-weight: 600; }
.statut { font-size: 0.8125rem; color: var(--texte-secondaire); }
.vide { margin: 0; color: var(--texte-secondaire); }
</style>
