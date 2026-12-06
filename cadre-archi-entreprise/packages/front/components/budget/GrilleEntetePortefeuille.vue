<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import { useFormatBudget } from '~/composables/useFormatBudget'
import type { EnteteGrilleApi } from '~/utils/grille'
import { partiesTrimestre } from '~/utils/trimestres'

/**
 * En-tête d'un portefeuille (affichage par portefeuille), sur deux lignes : enveloppe, total, écart, report, provisoire ; puis la charge de
 * l'exercice (reliquats compris) et, avec l'extension Capacité, les ETP par trimestre. Les chiffres viennent du serveur.
 */
defineProps<{ entete: EnteteGrilleApi; libelle: (code: string) => string }>()
const { t } = useI18n()
const { formaterK, formaterNombre } = useFormatBudget()
const APPROX = '≈'
</script>

<template>
  <div
    class="entete"
    :data-testid="`entete-${entete.portefeuille}`"
  >
    <div class="ligne1">
      <strong class="nom">{{ libelle(entete.portefeuille) }}</strong>
      <span>{{ t('budget.grille.entete.enveloppe') }} <b>{{ entete.enveloppe === null ? t('budget.grille.entete.sur_reserve', { montant: entete.reference === null ? '—' : formaterK(entete.reference) }) : formaterK(entete.enveloppe) }}</b></span>
      <span>{{ t('budget.grille.entete.total') }} <b>{{ formaterK(entete.total) }}</b>
        <span
          v-if="entete.ecart !== null"
          :class="entete.ecart < 0 ? 'ko' : 'ok'"
        >({{ entete.ecart > 0 ? '+' : '' }}{{ formaterK(entete.ecart) }}{{ entete.ecart < 0 ? ' ⚠' : '' }})</span>
      </span>
      <span>{{ t('budget.grille.entete.report') }} <b>{{ entete.report > 0 ? formaterK(entete.report) : '—' }}</b></span>
      <span
        v-if="entete.provisoire > 0"
        class="discret"
      >{{ t('budget.grille.entete.dont_provisoire', { montant: formaterK(entete.provisoire) }) }}</span>
    </div>
    <div class="ligne2">
      <span class="discret">{{ t('budget.grille.entete.charge') }}</span>
      <span>{{ t('budget.grille.entete.interne') }} <b>{{ formaterK(entete.charge.interneEuros) }}</b> {{ APPROX }} {{ t('budget.grille.entete.jh', { n: formaterNombre(entete.charge.interneJh, 0) }) }}</span>
      <span>{{ t('budget.grille.entete.externe') }} <b>{{ formaterK(entete.charge.externeEuros) }}</b></span>
      <span>{{ t('budget.grille.entete.accompagnement') }} <b>{{ formaterK(entete.charge.accompagnementEuros) }}</b> {{ APPROX }} {{ t('budget.grille.entete.jh', { n: formaterNombre(entete.charge.accompagnementJh, 0) }) }}</span>
      <span>{{ t('budget.grille.entete.run') }} <b>{{ formaterK(entete.charge.run) }}</b></span>
      <span
        v-if="entete.capacite !== null"
        class="capacite"
      >{{ t('budget.grille.entete.capacite') }}
        <span
          v-for="c in entete.capacite"
          :key="c.trimestre"
          :class="{ ko: c.depasse }"
        >{{ t('budget.campagne.capacite.trimestre', { trimestre: partiesTrimestre(c.trimestre).trimestre }) }} <b>{{ formaterNombre(c.etpDatees, 1) }}</b>{{ c.capaciteEtp === null ? '' : ` / ${formaterNombre(c.capaciteEtp, 1)}` }}{{ c.depasse ? ' ⚠' : '' }}</span>
      </span>
    </div>
  </div>
</template>

<style scoped>
.entete { display: grid; gap: 0.3rem; padding: 0.3rem 0; font-weight: 400; }
.ligne1, .ligne2 { display: flex; flex-wrap: wrap; gap: 0.2rem 1.25rem; align-items: baseline; }
.nom { font-size: 1.05rem; font-weight: 700; color: var(--grille-entete-texte); }
.entete { color: var(--grille-entete-texte); }
.discret { color: var(--grille-entete-discret); font-size: 0.85rem; }
.capacite { display: inline-flex; gap: 0.75rem; flex-wrap: wrap; }
.ko { color: var(--grille-entete-ko); }
.ok { color: var(--grille-entete-ok); }
</style>
