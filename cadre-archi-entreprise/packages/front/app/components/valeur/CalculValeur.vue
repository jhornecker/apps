<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import type { ApercuValeurApi } from '~/utils/valeur'

/**
 * Carte « Calculé » de l'onglet Valeur (UX-E08-F03, RG-OVA-04) : valeur moyenne, coût du retard, taille du brouillon, score WSJF, notes saisies. Tout vient
 * de l'aperçu serveur, rendu tel quel ; « — » quand une valeur est nulle. Le front ne calcule rien.
 */
const props = defineProps<{ apercu: ApercuValeurApi; taille: number | null; compact?: boolean }>()
const { t, n } = useI18n()
const vide = computed(() => t('valeur.calcul.vide'))
const valeur = computed(() => (props.apercu.niveau.valeur === null ? vide.value : t('valeur.calcul.sur_cinq', { valeur: n(props.apercu.niveau.valeur, 'dixieme') })))
const nombre = (x: number | null): string => (x === null ? vide.value : n(x, 'decimal'))
const wsjf = computed(() => t('valeur.wsjf.sigle'))
const notes = computed(() => (props.apercu.niveau.comptees === props.apercu.niveau.total ? t('valeur.calcul.toutes') : t('valeur.calcul.partielles', { n: props.apercu.niveau.comptees }, props.apercu.niveau.comptees)))
</script>

<template>
  <div>
    <dl class="calcul">
      <dt>{{ compact ? t('valeur.calcul.moyenne_de', { n: apercu.niveau.comptees }, apercu.niveau.comptees) : t('valeur.calcul.valeur') }}</dt>
      <dd class="fort">
        {{ valeur }}
      </dd>
      <dt>{{ compact ? t('valeur.calcul.cout_du_retard_court') : t('valeur.calcul.cout_du_retard', { wsjf }) }}</dt>
      <dd>{{ nombre(apercu.coutDuRetard) }}</dd>
      <dt v-if="!compact">
        {{ t('valeur.calcul.taille', { wsjf }) }}
      </dt>
      <dd v-if="!compact">
        {{ nombre(taille) }}
      </dd>
      <dt>{{ compact ? t('valeur.calcul.score_court') : t('valeur.calcul.score', { wsjf }) }}</dt>
      <dd>{{ nombre(apercu.score) }}</dd>
    </dl>
    <p
      v-if="!compact"
      class="notes"
    >
      {{ notes }}
    </p>
    <p
      v-if="!compact"
      class="renvoi"
    >
      {{ t('valeur.wsjf.renvoi', { traduction: t('valeur.wsjf.traduction') }) }}
    </p>
  </div>
</template>

<style scoped>
.calcul { display: grid; grid-template-columns: 1fr auto; gap: 0.35rem 0.8rem; margin: 0; font-size: 0.9rem; }
dd { margin: 0; text-align: right; font-variant-numeric: tabular-nums; white-space: nowrap; }
.fort { font-weight: 700; }
.notes { margin: 0.5rem 0 0; color: var(--texte-secondaire); font-size: 0.84rem; }
.renvoi { margin: 0.4rem 0 0; color: var(--texte-secondaire); font-size: 0.8rem; }
</style>
