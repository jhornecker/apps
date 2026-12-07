<script setup lang="ts">
import { ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { useEnvoi } from '~/composables/useEnvoi'
import { GRAVITES, VERDICTS, type RegleEvalueeApi } from '~/utils/evaluation'

/** Verdict d'une règle (`enregistrerVerdict`) : statut (ou aucun : retiré), gravité d'un écart, question, raison, explication ; le serveur valide. */
const props = defineProps<{ evaluation: string; regle: RegleEvalueeApi }>()
const emit = defineEmits<{ ferme: []; enregistre: [] }>()
const { t } = useI18n()
const api = useApi()
const { envoi, erreur, executer } = useEnvoi()
const v = props.regle.verdict
const s = ref({ statut: v?.statut ?? '', gravite: v?.gravite ?? 'moyenne', question: v?.question ?? '', raison: v?.raison ?? '', explication: v?.explication ?? '' })
const enregistrer = async (): Promise<void> => {
  const x = s.value
  const corps = x.statut === ''
    ? { id: props.evaluation, regle: props.regle.id, statut: null }
    : { id: props.evaluation, regle: props.regle.id, statut: x.statut, explication: x.explication, ...(x.statut === 'ecart' ? { gravite: x.gravite } : {}), ...(x.statut === 'a_confirmer' ? { question: x.question } : {}), ...(x.statut === 'non_applicable' ? { raison: x.raison } : {}), preuve: v?.preuve ?? null }
  if (await executer(() => api.ecrire('commandes/enregistrerVerdict', 'POST', corps))) emit('enregistre')
}
</script>

<template>
  <Dialogue
    :titre="t('evaluation.ecran.verdict.titre', { regle: `${regle.id} · ${regle.titre}` })"
    soumettre
    @ferme="emit('ferme')"
    @soumet="enregistrer"
  >
    <div class="champs">
      <label>{{ t('evaluation.ecran.verdict.statut') }}
        <select v-model="s.statut">
          <option value="">{{ t('evaluation.ecran.verdict.aucun') }}</option>
          <option
            v-for="x in VERDICTS"
            :key="x"
            :value="x"
          >{{ t(`evaluation.verdict.${x}`) }}</option>
        </select>
      </label>
      <label v-if="s.statut === 'ecart'">{{ t('evaluation.ecran.verdict.gravite') }}
        <select v-model="s.gravite">
          <option
            v-for="g in GRAVITES"
            :key="g"
            :value="g"
          >{{ t(`code.gravite.${g}`) }}</option>
        </select>
      </label>
      <label v-if="s.statut === 'a_confirmer'">{{ t('evaluation.ecran.verdict.question') }}
        <textarea
          v-model="s.question"
          maxlength="500"
        />
      </label>
      <label v-if="s.statut === 'non_applicable'">{{ t('evaluation.ecran.verdict.raison') }}
        <textarea
          v-model="s.raison"
          maxlength="500"
        />
      </label>
      <label v-if="s.statut !== ''">{{ t('evaluation.ecran.verdict.explication') }}
        <textarea
          v-model="s.explication"
          maxlength="1000"
        />
      </label>
    </div>
    <MessageErreur :message="erreur" />
    <template #pied>
      <button
        type="button"
        class="bouton"
        @click="emit('ferme')"
      >
        {{ t('evaluation.ecran.verdict.annuler') }}
      </button>
      <button
        type="submit"
        class="bouton principal"
        :disabled="envoi"
      >
        {{ t('evaluation.ecran.verdict.valider') }}
      </button>
    </template>
  </Dialogue>
</template>

<style scoped>
.champs { display: grid; gap: 0.75rem; }
label { display: grid; gap: 0.25rem; font-weight: 600; font-size: 0.88rem; }
select, textarea { font: inherit; font-weight: 400; padding: 0.35rem 0.5rem; color: var(--texte); background: var(--surface); border: 1px solid var(--bordure-controle); border-radius: var(--rayon-petit); }
textarea { min-height: 3.5rem; resize: vertical; }
</style>
