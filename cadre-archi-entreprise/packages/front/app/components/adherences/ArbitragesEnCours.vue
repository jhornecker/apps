<script setup lang="ts">
import { useI18n } from 'vue-i18n'

/** Arbitrages non tranchés qui mettent des initiatives « en difficulté » (liste calculée par le serveur) : chacun mène à sa décision. */
defineProps<{ arbitrages: readonly { decision: string; initiatives: readonly string[] }[] }>()
const { t } = useI18n()
</script>

<template>
  <p
    v-if="arbitrages.length > 0"
    class="arbitrages"
    role="note"
    data-test="arbitrages-ouverts"
  >
    <b>{{ t('adherences.arbitrage_bloc_titre') }}</b>
    <template
      v-for="(a, i) in arbitrages"
      :key="a.decision"
    >
      <template v-if="i > 0">
        {{ t('adherences.conflits_separateur') }}
      </template>
      <i18n-t
        keypath="adherences.arbitrage_ligne"
        tag="span"
      >
        <template #decision>
          <IdLink :id="a.decision" />
        </template>
        <template #initiatives>
          <template
            v-for="(ini, j) in a.initiatives"
            :key="ini"
          >
            <template v-if="j > 0">
              ,
            </template><IdLink :id="ini" />
          </template>
        </template>
      </i18n-t>
    </template>
    — {{ t('adherences.arbitrage_bloc_fin') }}
  </p>
</template>

<style scoped>
.arbitrages { margin: 0.75rem 0 0; padding: 0.7rem 1rem; border-radius: var(--rayon); font-size: 0.88rem; line-height: 1.5; color: var(--texte); border: 1px solid color-mix(in srgb, var(--statut-ecart) 35%, var(--surface)); background: color-mix(in srgb, var(--statut-ecart) 7%, var(--surface)); }
b { color: color-mix(in srgb, var(--statut-ecart) 70%, var(--texte)); }
</style>
