<script setup lang="ts">
import { useApiNotation } from '~/api/notation'
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import BoutonGeste from '~/components/notation/BoutonGeste.vue'
import { useEnvoi } from '~/composables/useEnvoi'
import type { ContradictionApi, LectureEvaluationApi } from '~/utils/evaluation'

/**
 * Contradictions entre sources (maquette 03) : les versions face à face ; retenir l'une, ignorer, ou laisser une question à la prochaine
 * revue (`trancherContradiction`). Les contradictions tranchées se rouvrent.
 */
const props = defineProps<{ lecture: LectureEvaluationApi }>()
const emit = defineEmits<{ change: [] }>()
const { t } = useI18n()
const api = useApiNotation()
const { envoi, erreur, executer } = useEnvoi()
const toutes = computed(() => props.lecture.evaluation.graphe.contradictions)
// Ouvertes : celles que le serveur annonce (`contradictionsOuvertes`) ; les autres sont tranchées.
const ouvertes = computed(() => toutes.value.filter((c) => props.lecture.contradictionsOuvertes.includes(c.cle)))
const tranchees = computed(() => toutes.value.filter((c) => !props.lecture.contradictionsOuvertes.includes(c.cle)))
const geste = computed(() => props.lecture.gestes.modifierGraphe)
const enQuestion = ref<ContradictionApi | null>(null)
const question = ref('')
const trancher = async (cle: string, corps: Record<string, unknown>): Promise<void> => {
  if (await executer(() => api.trancherContradiction({ id: props.lecture.evaluation.id, cle, ...corps }))) {
    enQuestion.value = null
    emit('change')
  }
}
const ouvrirQuestion = (c: ContradictionApi): void => {
  enQuestion.value = c
  question.value = c.question ?? c.sujet
}
const detail = (issue: string, d: string): string => t('evaluation.ecran.contradictions.issue_detail', { issue: t(`evaluation.issue.${issue}`), detail: d })
const issue = (c: ContradictionApi): string =>
  c.issue === 'retenue' && c.retenue !== null ? detail('retenue', c.versions[c.retenue]?.source ?? '') : c.issue === 'question' ? detail('question', c.question ?? '') : t(`evaluation.issue.${c.issue ?? 'ignoree'}`)
</script>

<template>
  <Carte :titre="t('evaluation.ecran.contradictions.titre')">
    <template #action>
      <Pill
        :couleur="ouvertes.length > 0 ? 'ecart' : 'conforme'"
        :libelle="String(ouvertes.length)"
      />
      <span class="discret">{{ t('evaluation.ecran.contradictions.aide') }}</span>
    </template>
    <p
      v-if="ouvertes.length === 0"
      class="discret"
    >
      {{ t('evaluation.ecran.contradictions.aucune') }}
    </p>
    <article
      v-for="c in ouvertes"
      :key="c.cle"
      class="contradiction"
      :data-cle="c.cle"
    >
      <h3>{{ c.sujet }}</h3>
      <div class="versions">
        <blockquote
          v-for="(v, i) in c.versions"
          :key="i"
        >
          <b>{{ v.source }}</b><span v-if="v.repere">{{ t('notation.symbole.point') }}{{ v.repere }}</span>
          <q v-if="v.extrait">{{ v.extrait }}</q>
        </blockquote>
      </div>
      <div class="gestes">
        <BoutonGeste
          v-for="(v, i) in c.versions"
          :key="i"
          :geste="geste"
          :libelle="t('evaluation.ecran.contradictions.retenir', { source: v.repere ?? v.source })"
          petit
          :occupe="envoi"
          @clic="trancher(c.cle, { issue: 'retenue', retenue: i })"
        />
        <BoutonGeste
          :geste="geste"
          :libelle="t('evaluation.ecran.contradictions.ignorer')"
          petit
          :occupe="envoi"
          @clic="trancher(c.cle, { issue: 'ignoree' })"
        />
        <BoutonGeste
          :geste="geste"
          :libelle="t('evaluation.ecran.contradictions.question')"
          petit
          :occupe="envoi"
          @clic="ouvrirQuestion(c)"
        />
      </div>
    </article>
    <ul
      v-if="tranchees.length > 0"
      class="tranchees"
      :aria-label="t('evaluation.ecran.contradictions.tranchee', tranchees.length)"
    >
      <li
        v-for="c in tranchees"
        :key="c.cle"
      >
        {{ t('evaluation.ecran.contradictions.issue', { sujet: c.sujet, issue: issue(c) }) }}
        <BoutonGeste
          :geste="geste"
          :libelle="t('evaluation.ecran.contradictions.rouvrir')"
          petit
          :occupe="envoi"
          @clic="trancher(c.cle, { issue: null })"
        />
      </li>
    </ul>
    <MessageErreur :message="erreur" />
    <Dialogue
      v-if="enQuestion"
      :titre="t('evaluation.ecran.contradictions.question_titre')"
      soumettre
      @ferme="enQuestion = null"
      @soumet="trancher(enQuestion.cle, { issue: 'question', question: question.trim() })"
    >
      <label class="champ">
        {{ t('evaluation.ecran.contradictions.question_libelle') }}
        <textarea
          v-model="question"
          maxlength="500"
          required
        />
      </label>
      <MessageErreur :message="erreur" />
      <template #pied>
        <button
          type="button"
          class="bouton"
          @click="enQuestion = null"
        >
          {{ t('evaluation.ecran.contradictions.annuler') }}
        </button>
        <button
          type="submit"
          class="bouton principal"
          :disabled="envoi"
        >
          {{ t('evaluation.ecran.contradictions.valider') }}
        </button>
      </template>
    </Dialogue>
  </Carte>
</template>

<style scoped>
.discret { color: var(--texte-secondaire); font-size: 0.82rem; margin: 0; }
.contradiction { padding: 0.75rem 0; border-top: 1px solid var(--bordure); }
.contradiction:first-of-type { border-top: 0; }
h3 { margin: 0 0 0.5rem; font-size: 0.92rem; }
.versions { display: grid; grid-template-columns: repeat(auto-fit, minmax(14rem, 1fr)); gap: 0.6rem; }
blockquote { display: block; margin: 0; padding: 0.55rem 0.7rem; font-size: 0.85rem; background: var(--surface-douce); border-left: 3px solid color-mix(in srgb, var(--statut-ecart) 60%, var(--bordure)); border-radius: var(--rayon-petit); }
q { display: block; margin-top: 0.25rem; color: var(--texte-secondaire); font-style: italic; }
.gestes { display: flex; flex-wrap: wrap; gap: 0.4rem; margin-top: 0.6rem; }
.tranchees { margin: 0.5rem 0 0; padding: 0; list-style: none; font-size: 0.84rem; }
.tranchees li { display: flex; flex-wrap: wrap; gap: 0.5rem; align-items: center; justify-content: space-between; padding: 0.35rem 0; border-top: 1px solid var(--bordure); }
.champ { display: grid; gap: 0.3rem; font-weight: 600; }
.champ textarea { font: inherit; font-weight: 400; min-height: 4rem; padding: 0.45rem 0.6rem; color: var(--texte); background: var(--surface); border: 1px solid var(--bordure-controle); border-radius: var(--rayon-petit); }
</style>
