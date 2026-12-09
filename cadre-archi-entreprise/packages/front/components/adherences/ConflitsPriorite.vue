<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import type { ConflitPriorite } from '~/utils/adherences'

/** Bloc rosé sous la légende : chaque projet prioritaire qui dépend d'un prérequis moins prioritaire (liste calculée par `conflitsDePriorite`). */
defineProps<{ conflits: readonly ConflitPriorite[] }>()
const { t } = useI18n()
</script>

<template>
  <p
    v-if="conflits.length > 0"
    class="conflits"
    role="note"
    data-test="conflits"
  >
    <b>{{ t('adherences.conflits_bloc_titre') }}</b> {{ t('adherences.conflits_bloc_intro') }}
    <template
      v-for="(c, i) in conflits"
      :key="`${c.source}>${c.cible}`"
    >
      <template v-if="i > 0">
        {{ t('adherences.conflits_separateur') }}
      </template>
      <i18n-t
        keypath="adherences.conflit_ligne"
        tag="span"
        class="conflit"
      >
        <template #a>
          <IdLink :id="c.source" />
        </template>
        <template #prioA>
          {{ t(`adherences.priorite.${c.prioriteSource}`) }}
        </template>
        <template #b>
          <IdLink :id="c.cible" />
        </template>
        <template #prioB>
          {{ t(`adherences.priorite.${c.prioriteCible}`) }}
        </template>
      </i18n-t>
    </template>
    {{ t('adherences.conflits_tiret') }} {{ t('adherences.conflits_bloc_fin') }}
  </p>
</template>

<style scoped>
.conflits { margin: 1rem 0 0; padding: 0.7rem 1rem; border-radius: var(--rayon); font-size: 0.88rem; line-height: 1.5; color: var(--texte); border: 1px solid color-mix(in srgb, var(--statut-ecart) 35%, var(--surface)); background: color-mix(in srgb, var(--statut-ecart) 7%, var(--surface)); }
b { color: color-mix(in srgb, var(--statut-ecart) 70%, var(--texte)); }
</style>
