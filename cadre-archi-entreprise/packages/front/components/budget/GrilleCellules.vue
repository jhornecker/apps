<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import Infobulle from '~/components/socle/Infobulle.vue'
import Pill from '~/components/socle/Pill.vue'
import { useFormatBudget } from '~/composables/useFormatBudget'
import type { LigneGrilleApi } from '~/utils/grille'

/** Cellules de chiffres et d'alertes de la grille : mise en forme seulement (K€, « hors cumul », barré et réduction), aucun calcul. */
const props = defineProps<{ colonne: 'build' | 'total' | 'cumul' | 'coutTotal' | 'report' | 'alertes'; ligne: LigneGrilleApi }>()
const { t } = useI18n()
const { formaterK, formaterMontantK, formaterNombre } = useFormatBudget()
const reduction = (): string => (props.ligne.reduction === null ? '' : `−${formaterMontantK(props.ligne.reduction.montant)} · −${formaterNombre(props.ligne.reduction.pct, 0)} %`)
</script>

<template>
  <template v-if="colonne === 'build'">
    {{ formaterK(ligne.buildExercice) }}
    <small
      v-if="ligne.etalee"
      class="discret"
    >{{ t('budget.grille.nominal', { montant: formaterK(ligne.buildNominal) }) }}</small>
    <small
      v-if="ligne.partAnterieure > 0"
      class="discret"
    >{{ t('budget.grille.part_anterieure', { montant: formaterK(ligne.partAnterieure) }) }}</small>
  </template>
  <template v-else-if="colonne === 'total'">
    {{ formaterK(ligne.totalExercice) }}
    <small
      v-if="ligne.runExercice !== 0"
      class="discret"
    >{{ t('budget.grille.dont_run', { montant: formaterK(ligne.runExercice) }) }}</small>
  </template>
  <template v-else-if="colonne === 'cumul'">
    <span
      v-if="ligne.cumul === null"
      class="discret"
    >{{ ligne.reliquat ? t('budget.grille.hors_cumul') : '—' }}</span>
    <span
      v-else
      :class="{ provisoire: !ligne.datee }"
    >{{ formaterK(ligne.cumul) }}</span>
  </template>
  <template v-else-if="colonne === 'coutTotal'">
    <template v-if="ligne.reduction !== null">
      <s class="discret">{{ formaterK(ligne.coutTotalDemande) }}</s> <b>{{ formaterK(ligne.coutTotalAlloue) }}</b>
      <Pill
        :libelle="reduction()"
        couleur="attente"
      />
    </template>
    <template v-else>
      {{ formaterK(ligne.coutTotalAlloue) }}
    </template>
  </template>
  <template v-else-if="colonne === 'report'">
    {{ ligne.report > 0 ? formaterK(ligne.report) : '—' }}
  </template>
  <template v-else>
    <Infobulle
      v-for="a in ligne.alertes"
      :key="a"
      :titre="t(`budget.grille.alerte.${a}`)"
      :liste="a === 'dependance_non_tenue' ? ligne.dependancesNonTenues : []"
    >
      <span
        class="icone"
        :data-testid="`alerte-ligne-${a}`"
      >{{ a === 'dependance_non_tenue' ? '⛓' : a === 'datee_sans_p1' ? '↑P1' : '⚠' }}</span>
    </Infobulle>
  </template>
</template>

<style scoped>
.discret { color: var(--texte-secondaire); display: block; font-size: 0.78rem; }
.provisoire { font-style: italic; color: var(--texte-secondaire); }
.icone { margin-right: 0.3rem; font-weight: 700; color: color-mix(in srgb, var(--statut-ecart) 75%, var(--texte)); }
</style>
