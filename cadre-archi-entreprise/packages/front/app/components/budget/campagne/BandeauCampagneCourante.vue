<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import Pill from '~/components/socle/Pill.vue'
import type { EtatCampagneApi } from '~/utils/exercice-campagnes'

/**
 * Bandeau « sur quelle campagne je travaille » (maquette campagnes-trimestrielles) : le nom de la campagne, sa période, sa portée et son état, sous la frise des étapes,
 * à l'annuelle comme à une campagne de période. Mise en forme seulement ; les libellés viennent de `useLibellesCampagne`.
 */
const props = defineProps<{ nom: string; mois: string; portee: string; etat: EtatCampagneApi | null }>()
const { t } = useI18n()
const detail = computed(() => [props.mois, props.portee].filter((x) => x !== '').join(' · '))
</script>

<template>
  <div
    class="bandeau-courante"
    role="status"
    :aria-label="t('budget.arbitrer.courante.etiquette')"
    data-testid="bandeau-campagne-courante"
  >
    <b>{{ nom }}</b>
    <span class="detail">{{ detail }}</span>
    <Pill
      v-if="etat !== null"
      :libelle="t(`budget.etat_campagne.${etat}`)"
      :couleur="etat === 'cloturee' ? 'conforme' : 'accent'"
    />
  </div>
</template>

<style scoped>
.bandeau-courante { display: flex; flex-wrap: wrap; align-items: center; gap: 0.25rem 0.75rem; padding: 0.5rem 0.75rem; border: 1px solid var(--couleur-accent); border-radius: 0.5rem; background: var(--fond-accent-doux, var(--fond-carte)); }
.detail { color: var(--texte-secondaire); font-size: 0.9rem; min-width: 0; }
</style>
