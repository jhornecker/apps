<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { useFormat } from '~/composables/useFormat'
import type { LectureEvaluationApi, PageEvaluation } from '~/utils/evaluation'
import { nomAffiche } from '~/utils/personnes'

/** Étapes de l'évaluation (maquettes 03, 04) : 1 · Sources et graphe → 2 · Évaluation → 3 · Créations validées ; état à droite. */
const props = defineProps<{ lecture: LectureEvaluationApi; page: PageEvaluation }>()
const emit = defineEmits<{ aller: [page: PageEvaluation] }>()
const { t } = useI18n()
const { date } = useFormat()
const e = computed(() => props.lecture.evaluation)
const fait = (p: 'graphe' | 'regles' | 'creations'): boolean =>
  p === 'graphe' ? e.value.grapheValideLe !== null : p === 'regles' ? e.value.statut === 'validee' : props.lecture.decision !== null
</script>

<template>
  <div class="etapes">
    <nav :aria-label="t('evaluation.ecran.etapes.etiquette')">
      <ol>
        <li
          v-for="(p, i) in (['graphe', 'regles'] as const)"
          :key="p"
        >
          <button
            type="button"
            :class="{ actif: page === p, fait: fait(p) }"
            :aria-current="page === p ? 'step' : undefined"
            @click="emit('aller', p)"
          >
            <i>{{ fait(p) ? t('evaluation.ecran.etapes.fait') : i + 1 }}</i>{{ t(`evaluation.ecran.etapes.${p}`) }}
          </button>
          <span
            class="fleche"
            aria-hidden="true"
          >{{ t('evaluation.ecran.etapes.fleche') }}</span>
        </li>
        <li>
          <span
            class="etape"
            :class="{ fait: fait('creations') }"
          ><i>{{ fait('creations') ? t('evaluation.ecran.etapes.fait') : 3 }}</i>{{ t('evaluation.ecran.etapes.creations') }}</span>
        </li>
      </ol>
    </nav>
    <span class="etats">
      <Pill
        type="evaluation"
        :code="e.statut"
        :libelle="e.statut === 'validee' ? t('evaluation.ecran.etat.validee', { le: date(e.valideeLe), par: nomAffiche(lecture.noms, e.valideePar) }) : t('evaluation.ecran.etat.brouillon')"
      />
      <Pill
        :couleur="e.grapheValideLe ? 'conforme' : 'attente'"
        :libelle="e.grapheValideLe ? t('evaluation.ecran.etat.graphe_valide', { le: date(e.grapheValideLe), par: nomAffiche(lecture.noms, e.grapheValidePar) }) : t('evaluation.ecran.etat.graphe_non_valide')"
      />
    </span>
  </div>
</template>

<style scoped>
.etapes { display: flex; flex-wrap: wrap; gap: 0.75rem; align-items: center; justify-content: space-between; }
ol { display: flex; flex-wrap: wrap; gap: 0.4rem; align-items: center; margin: 0; padding: 0; list-style: none; }
li { display: flex; gap: 0.4rem; align-items: center; }
button, .etape { display: inline-flex; gap: 0.45rem; align-items: center; padding: 0.35rem 0.75rem; font: inherit; font-size: 0.88rem; color: var(--texte-secondaire); background: var(--surface); border: 1px solid var(--bordure); border-radius: 99px; }
button { cursor: pointer; }
button.actif { color: var(--texte); border-color: var(--couleur-accent); font-weight: 600; }
i { display: inline-grid; place-items: center; width: 1.3rem; height: 1.3rem; font-style: normal; font-size: 0.75rem; border-radius: 50%; background: var(--surface-douce); }
.actif i { background: var(--couleur-accent); color: var(--couleur-sur-accent); }
.fait i { background: var(--statut-conforme); color: var(--couleur-sur-statut); }
.fleche { color: var(--texte-secondaire); }
.etats { display: flex; flex-wrap: wrap; gap: 0.4rem; }
</style>
