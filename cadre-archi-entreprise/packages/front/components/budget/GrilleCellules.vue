<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import ChampSaisie from '~/components/socle/ChampSaisie.vue'
import Infobulle from '~/components/socle/Infobulle.vue'
import Pill from '~/components/socle/Pill.vue'
import { useFormatBudget } from '~/composables/useFormatBudget'
import type { LigneGrilleApi } from '~/utils/grille'

/**
 * Cellules de chiffres et d'alertes de la grille : mise en forme seulement (K€, « hors cumul », barré et réduction), aucun calcul. Le build est une case
 * de saisie en k€ quand le serveur l'annonce modifiable (étaler, F06 : le plafond est contrôlé par le serveur, le refus s'affiche, rien n'est corrigé en
 * silence) ; le crayon du coût total ouvre l'onglet Réduire de la fiche commune.
 */
const props = withDefaults(defineProps<{ colonne: 'build' | 'total' | 'cumul' | 'coutTotal' | 'report' | 'alertes'; ligne: LigneGrilleApi; modifiable?: boolean; /** Refus de la dernière saisie du build de cette ligne. */ refus?: string }>(), { modifiable: false, refus: '' })
const emit = defineEmits<{ build: [kEuros: number | string | null]; reduire: [] }>()
const { t } = useI18n()
const { formaterK, formaterMontantK, formaterNombre } = useFormatBudget()
const reduction = (): string => (props.ligne.reduction === null ? '' : `−${formaterMontantK(props.ligne.reduction.montant)} · −${formaterNombre(props.ligne.reduction.pct, 0)} %`)
</script>

<template>
  <template v-if="colonne === 'build'">
    <ChampSaisie
      v-if="modifiable === true"
      :model-value="ligne.buildExercice / 1000"
      :etiquette="t('budget.grille.changer_build', { id: ligne.initiative })"
      :largeur="5"
      :erreur="refus"
      modifiable
      effacable
      @valider="(v) => emit('build', v)"
    />
    <template v-else>
      {{ formaterK(ligne.buildExercice) }}
    </template>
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
    <button
      v-if="modifiable === true"
      type="button"
      class="crayon"
      :aria-label="t('budget.grille.reduire_ouvrir', { id: ligne.initiative })"
      :data-testid="`reduire-${ligne.initiative}`"
      @click="emit('reduire')"
    >
      {{ t('budget.symbole.reduire') }}
    </button>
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
    <!-- L'annotation d'arbitrage (F07) : texte brut en infobulle, jamais de HTML injecté. -->
    <Infobulle
      v-if="ligne.annotation !== null && ligne.annotation !== ''"
      :titre="ligne.annotation"
    >
      <span
        class="icone note"
        role="img"
        :aria-label="t('budget.grille.annotation_ligne')"
        :data-testid="`annotation-ligne-${ligne.initiative}`"
      >{{ t('budget.symbole.annotation') }}</span>
    </Infobulle>
  </template>
</template>

<style scoped>
.discret { color: var(--texte-secondaire); display: block; font-size: 0.78rem; }
.crayon { font: inherit; border: 0; background: none; cursor: pointer; color: var(--texte-secondaire); padding: 0 0.2rem; }
.provisoire { font-style: italic; color: var(--texte-secondaire); }
.icone.note { color: var(--texte-secondaire); font-weight: 400; }
.icone { margin-right: 0.3rem; font-weight: 700; color: color-mix(in srgb, var(--statut-ecart) 75%, var(--texte)); }
</style>
