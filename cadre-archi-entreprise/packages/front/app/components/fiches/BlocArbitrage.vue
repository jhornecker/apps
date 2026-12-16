<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'

/** Écart et options d'un arbitrage proposé depuis une alerte : calculés par le code (jamais par l'assistant), affichés tels quels. */
type Option = { code: string; initiative: string | null; jours: number | null }
type Arbitrage = { nature: string; ecartJours: number | null; options: readonly Option[] }
const props = defineProps<{ arbitrage: Arbitrage }>()
const { t, te } = useI18n()
const libelle = (o: Option): string => {
  const base = te(`arbitrage.option.${o.code}`) ? t(`arbitrage.option.${o.code}`) : o.code
  return o.jours === null ? base : `${base} · ${t('arbitrage.jours', o.jours)}`
}
const ecart = computed(() => (props.arbitrage.ecartJours === null ? t('arbitrage.ecart_inconnu') : t('arbitrage.jours', props.arbitrage.ecartJours)))
</script>

<template>
  <Carte :titre="t('arbitrage.titre')">
    <p class="nature">
      {{ te(`arbitrage.nature.${arbitrage.nature}`) ? t(`arbitrage.nature.${arbitrage.nature}`) : arbitrage.nature }} · {{ t('arbitrage.ecart') }} : {{ ecart }}
    </p>
    <ul
      class="options"
      :aria-label="t('arbitrage.options')"
    >
      <li
        v-for="(o, i) in arbitrage.options"
        :key="i"
      >
        {{ libelle(o) }}
        <IdLink
          v-if="o.initiative"
          :id="o.initiative"
        />
      </li>
    </ul>
  </Carte>
</template>

<style scoped>
.nature { margin: 0 0 0.6rem; color: var(--texte-secondaire); }
.options { margin: 0; padding-left: 1.2rem; display: grid; gap: 0.3rem; }
@media (max-width: 56.25rem) { .options { grid-template-columns: minmax(0, 1fr); } }
</style>
