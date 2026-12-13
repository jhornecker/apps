<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import type { TuileFlash } from '~/utils/flash-profil'
import { useFormatBudget } from '~/composables/useFormatBudget'

/** Tuile du Flash par profil : libellé, grande valeur, précision, lien vers l'écran. Tout est rendu tel que le serveur le sert. */
const props = defineProps<{ tuile: TuileFlash }>()
const { t } = useI18n()
const { formaterMontant } = useFormatBudget()
const { nombre } = useFormat()
const valeur = computed(() => {
  const { format, valeur: v, sur } = props.tuile
  if (format === 'euros') return formaterMontant(v)
  if (format === 'fraction') return t('flash.fraction', { n: nombre(v), sur: nombre(sur ?? 0) })
  if (format === 'pourcentage') return t('flash.pourcentage', { n: nombre(v) })
  return nombre(v)
})
const precision = computed(() => {
  const p = props.tuile.precision
  if (!p) return undefined
  return t(`flash.precision.${p.code}`, { n: nombre(p.n ?? 0), m: p.m ?? 0, montant: formaterMontant(p.n ?? 0) })
})
</script>

<template>
  <div class="tuile-flash">
    <Indicateur
      :libelle="t(`flash.tuile.${tuile.code}`)"
      :valeur="valeur"
      :precision="precision"
      :couleur="tuile.couleur ?? undefined"
    />
    <NuxtLink
      class="lien"
      :to="tuile.lien.chemin"
    >
      {{ t(`flash.lien.${tuile.lien.cle}`) }} <span aria-hidden="true">{{ t('flash.fleche') }}</span>
    </NuxtLink>
  </div>
</template>

<style scoped>
.tuile-flash { position: relative; }
.tuile-flash :deep(.tuile) { padding-bottom: 2.6rem; height: 100%; box-sizing: border-box; }
.lien { position: absolute; left: 1.25rem; bottom: 0.8rem; font-size: 0.875rem; }
</style>
