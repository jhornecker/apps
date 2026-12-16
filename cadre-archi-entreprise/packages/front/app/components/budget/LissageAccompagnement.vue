<script setup lang="ts">
import type { ChampsParametresExercice, SaisieExercice } from '~/api/budget.types'
import { useI18n } from 'vue-i18n'
import Carte from '~/components/socle/Carte.vue'
import ChampSaisie from '~/components/socle/ChampSaisie.vue'
import { useFormatBudget } from '~/composables/useFormatBudget'
import { type AlerteExerciceApi, type LectureExerciceApi } from '~/utils/budget'

/**
 * Lissage et accompagnement (maquette 30) : trois paramètres de l'exercice saisissables, puis les alertes de l'exercice
 * (enveloppes au-delà du disponible…), qui n'empêchent jamais une saisie.
 */
const props = defineProps<{ lecture: LectureExerciceApi; modifiable: boolean; libelle: (code: string) => string }>()
const emit = defineEmits<{ saisir: SaisieExercice }>()
const { t } = useI18n()
const { formaterMontantK } = useFormatBudget()
const k = (euros: number): string => formaterMontantK(euros)
const saisir = (champ: 'accompagnementExternePct' | 'plafondMonteeChargePct' | 'coutIntegrationEtpJours', v: number | string | null): void => {
  if (v !== null) emit('saisir', 'definirParametresExercice', { [champ]: Number(v) } as ChampsParametresExercice)
}
/** Paramètres du message d'une alerte : montants en k€, portefeuilles par leur libellé. */
const parametres = (a: AlerteExerciceApi): Record<string, string> => {
  switch (a.code) {
    case 'enveloppes_depassent_disponible': return { somme: k(a.somme), disponible: k(a.disponible) }
    case 'disponible_negatif': return { disponible: k(a.disponible) }
    case 'portefeuille_inconnu':
    case 'portefeuille_sans_parametres': return { portefeuille: props.libelle(a.portefeuille) }
  }
}
</script>

<template>
  <Carte :titre="t('budget.param.lissage_titre')">
    <div class="lignes">
      <span>{{ t('budget.param.accompagnement') }} <span class="aide">· {{ t('budget.param.accompagnement_aide') }}</span></span>
      <span class="valeur">
        <ChampSaisie
          :model-value="lecture.exercice.accompagnementExternePct"
          :modifiable="modifiable"
          :etiquette="t('budget.param.accompagnement')"
          :largeur="4"
          @valider="saisir('accompagnementExternePct', $event)"
        /> {{ t('budget.unite.pourcent') }}
      </span>
      <span>{{ t('budget.param.plafond') }} <span class="aide">· {{ t('budget.param.plafond_aide') }}</span></span>
      <span class="valeur">
        <ChampSaisie
          :model-value="lecture.exercice.plafondMonteeChargePct"
          :modifiable="modifiable"
          :etiquette="t('budget.param.plafond')"
          :largeur="4"
          @valider="saisir('plafondMonteeChargePct', $event)"
        /> {{ t('budget.unite.pourcent') }}
      </span>
      <span>{{ t('budget.param.integration') }} <span class="aide">· {{ t('budget.param.integration_aide') }}</span></span>
      <span class="valeur">
        <ChampSaisie
          :model-value="lecture.exercice.coutIntegrationEtpJours"
          :modifiable="modifiable"
          :etiquette="t('budget.param.integration')"
          :largeur="4"
          @valider="saisir('coutIntegrationEtpJours', $event)"
        /> {{ t('budget.unite.jours') }}
      </span>
    </div>
    <ul
      v-if="lecture.synthese.alertes.length > 0"
      class="alertes"
      :aria-label="t('budget.param.alertes')"
    >
      <li
        v-for="(a, i) in lecture.synthese.alertes"
        :key="`${a.code}-${i}`"
        role="status"
        class="alerte"
      >
        <span aria-hidden="true">{{ t('budget.symbole.alerte') }}</span> {{ t(`budget.alerte.${a.code}`, parametres(a)) }}
      </li>
    </ul>
    <p class="aide note">
      {{ t('budget.param.transfert_note') }}
    </p>
  </Carte>
</template>

<style scoped>
.lignes { display: grid; grid-template-columns: 1fr auto; gap: 0.55rem 1rem; align-items: center; margin-bottom: 1rem; }
.valeur { display: inline-flex; align-items: center; gap: 0.3rem; }
.aide { color: var(--texte-secondaire); font-size: 0.8rem; }
.alertes { list-style: none; margin: 0 0 1rem; padding: 0; display: grid; gap: 0.5rem; }
@media (max-width: 56.25rem) { .alertes { grid-template-columns: minmax(0, 1fr); } }
.alerte { padding: 0.6rem 0.8rem; border-radius: var(--rayon); border: 1px solid color-mix(in srgb, var(--statut-attente) 50%, var(--bordure)); background: color-mix(in srgb, var(--statut-attente) 14%, var(--surface)); font-size: 0.86rem; }
.note { margin: 0; }
</style>
