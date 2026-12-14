<script setup lang="ts">
import type { ChampsParametresExercice, SaisieExercice } from '~/api/budget.types'
import { ref } from 'vue'
import { useI18n } from 'vue-i18n'
import IdLink from '~/components/socle/IdLink.vue'
import Carte from '~/components/socle/Carte.vue'
import ChampSaisie from '~/components/socle/ChampSaisie.vue'
import { useFormatBudget } from '~/composables/useFormatBudget'
import type { LectureExerciceApi } from '~/utils/budget'

/**
 * Enveloppe globale et charges fixes (maquette 30) : trois saisies en euros, les reliquats calculés et le calcul du disponible pour les
 * nouvelles demandes. Tout chiffre vient du serveur (`synthese.detail`) ; le composant émet les saisies (`saisir`).
 */
const props = defineProps<{ lecture: LectureExerciceApi; modifiable: boolean }>()
const emit = defineEmits<{ saisir: SaisieExercice }>()
const { t } = useI18n()
const { formaterK } = useFormatBudget()
const reprise = ref(false)
const e = (): LectureExerciceApi['exercice'] => props.lecture.exercice
const detail = (): LectureExerciceApi['synthese']['detail'] => props.lecture.synthese.detail
/** Saisie en k€ comme tous les montants affichés ; l'envoi reste en euros. */
const enK = (v: number | null | undefined): number | null => (v === null || v === undefined ? null : v / 1000)
const poser = (cle: 'enveloppe' | 'fraisStructure' | 'runExistant', v: number | string | null): void => {
  emit('saisir', 'definirParametresExercice', { [cle]: v === null ? null : Math.round(Number(v) * 1000) } as ChampsParametresExercice)
}
</script>

<template>
  <Carte :titre="t('budget.param.enveloppe_titre')">
    <template #action>
      <small class="aide">{{ t('budget.param.en_euros') }}</small>
    </template>
    <div class="lignes">
      <span>{{ t('budget.param.enveloppe_globale') }}</span>
      <ChampSaisie
        :model-value="enK(e().enveloppe)"
        unite="k€"
        :largeur="9"
        :modifiable="modifiable"
        :etiquette="t('budget.param.enveloppe_globale')"
        effacable
        @valider="poser('enveloppe', $event)"
      />
      <span>{{ t('budget.param.frais_structure') }} <span class="aide">· {{ t('budget.param.frais_structure_aide') }}</span></span>
      <ChampSaisie
        :model-value="enK(e().fraisStructure)"
        unite="k€"
        :largeur="9"
        :modifiable="modifiable"
        :etiquette="t('budget.param.frais_structure')"
        effacable
        @valider="poser('fraisStructure', $event)"
      />
      <span>{{ t('budget.param.run_existant') }} <span class="aide">· {{ t('budget.param.run_existant_aide') }}</span></span>
      <ChampSaisie
        :model-value="enK(e().runExistant)"
        unite="k€"
        :largeur="9"
        :modifiable="modifiable"
        :etiquette="t('budget.param.run_existant')"
        effacable
        @valider="poser('runExistant', $event)"
      />
      <span>{{ t('budget.param.reliquats') }} <span
        class="aide"
        data-testid="reliquats-aide"
      >· {{ t('budget.param.reliquats_aide', lecture.complements.reliquatsInitiatives) }}</span></span>
      <span class="calcule">{{ formaterK(detail().reliquatsEngages) }}</span>
    </div>
    <section
      v-if="lecture.reprise"
      class="reprise"
      data-testid="reprise"
    >
      <button
        type="button"
        class="bascule"
        :aria-expanded="reprise"
        @click="reprise = !reprise"
      >
        {{ t('budget.param.reprise_titre', { depuis: lecture.reprise.depuis, reconduit: formaterK(lecture.reprise.runExistantReconduit), bascule: formaterK(lecture.reprise.runBascule.reduce((s, b) => s + b.annuel, 0)) }) }}
      </button>
      <ul v-if="reprise">
        <li
          v-for="b in lecture.reprise.runBascule"
          :key="b.initiative"
        >
          <IdLink
            :id="b.initiative"
            :titre="b.titre"
          /> · {{ t(`budget.run_nature.${b.nature}`) }} : {{ formaterK(b.annuel) }}
        </li>
      </ul>
    </section>
    <dl class="calcul">
      <dt>{{ t('budget.param.calcul_enveloppe') }}</dt>
      <dd>{{ detail().enveloppe === null ? t('socle.cellule.vide') : formaterK(detail().enveloppe ?? 0) }}</dd>
      <dt>{{ t('budget.param.calcul_structure') }}</dt>
      <dd>{{ formaterK(detail().fraisStructure) }}</dd>
      <dt>{{ t('budget.param.calcul_run') }}</dt>
      <dd>{{ formaterK(detail().runExistant) }}</dd>
      <dt>{{ t('budget.param.calcul_reliquats') }}</dt>
      <dd>{{ formaterK(detail().reliquatsEngages) }}</dd>
      <dt class="total">
        {{ t('budget.param.calcul_disponible') }}
      </dt>
      <dd
        class="total"
        data-testid="disponible"
      >
        {{ detail().disponible === null ? t('socle.cellule.vide') : formaterK(detail().disponible ?? 0) }}
      </dd>
    </dl>
    <p class="aide note">
      {{ t('budget.param.enveloppe_note') }}
    </p>
  </Carte>
</template>

<style scoped>
.lignes { display: grid; grid-template-columns: 1fr auto; gap: 0.55rem 1rem; align-items: center; margin-bottom: 1rem; }
.reprise { margin: 0 0 1rem; font-size: 0.875rem; }
.bascule { font: inherit; padding: 0; border: 0; background: none; color: var(--couleur-accent); cursor: pointer; text-align: left; }
.reprise ul { margin: 0.4rem 0 0; padding-left: 1.1rem; }
.aide { color: var(--texte-secondaire); font-size: 0.8rem; }
.calcule { min-width: 5.5rem; text-align: right; padding: 0.25rem 0.55rem; border: 1px dashed var(--bordure-controle); border-radius: var(--rayon-petit); background: var(--surface-douce); font-variant-numeric: tabular-nums; }
.calcul { display: grid; grid-template-columns: 1fr auto; gap: 0.35rem 1rem; margin: 0 0 1rem; padding: 0.8rem 1rem; background: var(--surface-douce); border-radius: var(--rayon); font-variant-numeric: tabular-nums; }
.calcul dt, .calcul dd { margin: 0; }
.calcul dd { text-align: right; }
.total { border-top: 1px solid var(--bordure); padding-top: 0.4rem; font-weight: 700; }
.note { margin: 0; font-size: 0.82rem; }
</style>
