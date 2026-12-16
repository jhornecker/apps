<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import Carte from '~/components/socle/Carte.vue'
import { useFormatBudget } from '~/composables/useFormatBudget'
import type { EtApresApi } from '~/utils/cloture-campagne'

/**
 * « Et après » (UX-E04-F19, RG-CLO-06) : la campagne suivante sur les mêmes portefeuilles. Enveloppes, passé, base au prorata, reste à faire des engagées, marge
 * pour de nouvelles initiatives, atterrissage ; un dépassement est signalé (le serveur le dit), Cadre ne décide pas. Lien vers la page Budget pour l'ouvrir.
 */
const props = defineProps<{ etApres: EtApresApi; annee: number; court: string; portee: string; atterrissageEcart: number | null }>()
const { t } = useI18n()
const f = useFormatBudget()
const suivante = computed(() => t(`budget.periode_campagne.${props.etApres.periode}`))
const k = (v: number | null): string => (v === null ? t('budget.roadmap.indefini') : f.formaterK(v))
</script>

<template>
  <Carte
    :titre="t('budget.cloture.apres.titre', { nom: t('budget.arbitrer.nom', { periode: suivante, annee }) })"
    data-testid="cloture-apres"
  >
    <div class="deux">
      <dl class="calc">
        <dt>{{ t('budget.cloture.apres.enveloppes', { portee }) }}</dt><dd>{{ k(etApres.enveloppes) }}</dd>
        <dt>{{ t('budget.cloture.apres.passe', { periode: court }) }}</dt><dd>{{ f.formaterK(etApres.passe) }}</dd>
        <dt class="base">
          <b>{{ t('budget.cloture.apres.base', { periode: suivante }) }}</b>
        </dt><dd class="base">
          <b>{{ k(etApres.base) }}</b>
        </dd>
        <dt>{{ t('budget.cloture.apres.deja_pris', { periode: suivante }) }}</dt><dd>{{ f.formaterK(etApres.dejaPris) }}</dd>
        <dt
          class="egal"
          :class="{ depasse: etApres.depasse }"
        >
          {{ t('budget.cloture.apres.marge') }}
        </dt><dd
          class="egal"
          :class="{ depasse: etApres.depasse }"
        >
          {{ f.ecartK(etApres.marge) }}
        </dd>
        <dt :class="{ depasse: (atterrissageEcart ?? 0) > 0 }">
          {{ t('budget.cloture.apres.atterrissage') }}
        </dt><dd :class="{ depasse: (atterrissageEcart ?? 0) > 0 }">
          {{ t('budget.cloture.apres.atterrissage_ecart', { atterrissage: k(etApres.atterrissage), ecart: f.ecartK(atterrissageEcart) }) }}
        </dd>
      </dl>
      <div class="texte">
        <p>
          <b
            v-if="etApres.depasse"
            class="depasse"
            data-testid="apres-depasse"
          >{{ t('budget.cloture.apres.alerte', { montant: f.formaterMontantK(etApres.depassement ?? 0) }) }}</b>
          {{ t('budget.cloture.apres.explication', { periode: suivante, close: court }) }}
        </p>
        <p class="aide">
          {{ t('budget.cloture.apres.comite', { periode: suivante }) }}
        </p>
        <NuxtLink
          v-if="!etApres.ouverte"
          class="bouton"
          to="/budget"
          data-testid="ouvrir-suivante"
        >
          {{ t('budget.cloture.apres.ouvrir', { periode: suivante }) }}
        </NuxtLink>
      </div>
    </div>
  </Carte>
</template>

<style scoped>
.deux { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(16rem, 100%), 1fr)); gap: 1rem 1.5rem; }
.calc { display: grid; grid-template-columns: minmax(0, 1fr) auto; gap: 0.3rem 1rem; margin: 0; font-size: 0.875rem; font-variant-numeric: tabular-nums; }
.calc dd { margin: 0; text-align: right; }
.base { color: var(--couleur-accent); }
.egal { border-top: 1px solid var(--bordure-forte); padding-top: 0.3rem; font-weight: 600; }
.depasse { color: var(--texte-ecart); }
.texte { display: grid; gap: 0.5rem; align-content: start; font-size: 0.875rem; }
@media (max-width: 56.25rem) { .texte { grid-template-columns: minmax(0, 1fr); } }
.texte p { margin: 0; }
.aide { color: var(--texte-secondaire); font-size: 0.8125rem; }
.bouton { justify-self: start; }
</style>
