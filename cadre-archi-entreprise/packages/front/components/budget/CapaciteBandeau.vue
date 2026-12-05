<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import Infobulle from '~/components/socle/Infobulle.vue'
import { useFormatBudget } from '~/composables/useFormatBudget'
import type { CapaciteTrimestreApi, LigneEnveloppeApi } from '~/utils/campagne'
import { partiesTrimestre } from '~/utils/trimestres'

/**
 * « Capacité interne (ETP datées / dispo) » du bandeau : un indicateur par trimestre. ⚠ dès que le total **ou un portefeuille** dépasse sa
 * capacité (pas de compensation) ; l'infobulle donne le détail par portefeuille et nomme ceux qui dépassent. Servi seulement avec l'extension Capacité.
 */
const props = defineProps<{ capacite: readonly CapaciteTrimestreApi[]; portefeuilles: readonly LigneEnveloppeApi[]; libelle: (code: string) => string }>()
const { t } = useI18n()
const { formaterNombre } = useFormatBudget()
const ALERTE = '⚠'
const etp = (v: number): string => formaterNombre(v, 2)
const sur = (c: CapaciteTrimestreApi): string => (c.capaciteEtp === null ? etp(c.etpDatees) : t('budget.campagne.capacite.sur', { charge: etp(c.etpDatees), capacite: etp(c.capaciteEtp) }))
const nom = (code: string | null): string => (code === null ? t('budget.campagne.sans_portefeuille') : props.libelle(code))
const detail = (index: number): { libelle: string; valeur: string }[] =>
  props.portefeuilles.flatMap((p) => {
    const c = p.capacite?.[index]
    return c === undefined ? [] : [{ libelle: nom(p.portefeuille), valeur: `${sur(c)}${c.depasse ? ' ⚠' : ''}` }]
  })
</script>

<template>
  <div
    class="capacite"
    data-testid="capacite-bandeau"
  >
    <span class="titre">{{ t('budget.campagne.capacite.titre') }}</span>
    <Infobulle
      v-for="(c, i) in capacite"
      :key="c.trimestre"
      :titre="t('budget.campagne.capacite.trimestre', { trimestre: partiesTrimestre(c.trimestre).trimestre })"
      :lignes="detail(i)"
      :liste="c.portefeuillesEnDepassement.map(nom)"
      :titre-liste="t('budget.campagne.capacite.depassent')"
    >
      <span
        class="trimestre"
        :class="{ depasse: c.depasse }"
        :data-testid="`capacite-${c.trimestre}`"
      >
        {{ t('budget.campagne.capacite.trimestre', { trimestre: partiesTrimestre(c.trimestre).trimestre }) }}
        <strong>{{ sur(c) }}</strong>
        <span
          v-if="c.depasse"
          :aria-label="t('budget.campagne.capacite.depasse')"
          role="img"
        >{{ ALERTE }}</span>
      </span>
    </Infobulle>
  </div>
</template>

<style scoped>
.capacite { display: flex; align-items: center; flex-wrap: wrap; gap: 0.5rem 1.5rem; }
.titre { color: var(--texte-secondaire); font-size: 0.85rem; }
.trimestre { font-variant-numeric: tabular-nums; }
.trimestre.depasse { color: color-mix(in srgb, var(--statut-ecart) 75%, var(--texte)); }
</style>
