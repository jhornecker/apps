<script setup lang="ts">
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import BoutonGeste from '~/components/notation/BoutonGeste.vue'
import DialogueVerdict from '~/components/evaluation/DialogueVerdict.vue'
import { useEnvoi } from '~/composables/useEnvoi'
import { useFormat } from '~/composables/useFormat'
import type { LectureEvaluationApi, RegleEvalueeApi } from '~/utils/evaluation'

/**
 * « À créer après validation » (maquette 04, RG-VEV-07) : créer les NC des écarts (extension Architecture), rédiger le brouillon d'ADR des
 * points à trancher, cité par l'évaluation et inscrit à une séance ; valider l'évaluation. Puis les règles non applicables.
 */
const props = defineProps<{ lecture: LectureEvaluationApi }>()
const emit = defineEmits<{ change: [] }>()
const { t } = useI18n()
const { date } = useFormat()
const api = useApi()
const { envoi, erreur, executer } = useEnvoi()
const info = ref('')
const adr = ref(false)
const decideur = ref('')
const seance = ref(props.lecture.creations.prochaineSeance?.id ?? '')
const rendre = ref<RegleEvalueeApi | null>(null)
const id = computed(() => props.lecture.evaluation.id)
const c = computed(() => props.lecture.creations)
const points = computed(() => c.value.questions + props.lecture.compteurs.ecarts)
const nonApplicables = computed(() => props.lecture.familles.flatMap((f) => f.regles).filter((r) => r.effectif === 'non_applicable'))
const creerNc = async (): Promise<void> => {
  info.value = ''
  let n = 0
  if (await executer(async () => { n = (await api.ecrire<{ nc: unknown[] }>('commandes/creerNcDepuisEvaluation', 'POST', { id: id.value })).nc.length })) {
    info.value = t('evaluation.ecran.creations.nc_creees', { n })
    emit('change')
  }
}
const rediger = async (): Promise<void> => {
  const corps = { id: id.value, decideur: decideur.value.trim(), ...(seance.value === '' ? {} : { seance: seance.value }) }
  if (await executer(() => api.ecrire('commandes/redigerAdrEvaluation', 'POST', corps))) {
    adr.value = false
    emit('change')
  }
}
const valider = async (): Promise<void> => {
  if (await executer(() => api.ecrire('commandes/validerEvaluation', 'POST', { id: id.value }))) emit('change')
}
</script>

<template>
  <Carte :titre="t('evaluation.ecran.creations.titre')">
    <div class="gestes">
      <BoutonGeste
        :geste="lecture.gestes.creerNc"
        :libelle="t('evaluation.ecran.creations.nc', { n: c.nc })"
        :occupe="envoi"
        @clic="creerNc"
      />
      <BoutonGeste
        :geste="lecture.gestes.redigerAdr"
        :libelle="t('evaluation.ecran.creations.adr', { n: points })"
        @clic="adr = true"
      />
      <IdLink
        v-if="lecture.decision"
        :id="lecture.decision.id"
        :titre="lecture.decision.titre"
      />
    </div>
    <p class="discret">
      {{ c.prochaineSeance ? t('evaluation.ecran.creations.seance', { titre: c.prochaineSeance.titre }) : t('evaluation.ecran.creations.sans_seance') }}
    </p>
    <div class="gestes">
      <BoutonGeste
        :geste="lecture.gestes.validerEvaluation"
        :libelle="t('evaluation.ecran.creations.valider')"
        principal
        :occupe="envoi"
        @clic="valider"
      />
    </div>
    <MessageErreur :message="erreur" />
    <p
      v-if="info"
      class="discret"
      role="status"
    >
      {{ info }}
    </p>
    <h3>{{ t('evaluation.ecran.non_applicables.titre') }}</h3>
    <p
      v-if="nonApplicables.length === 0"
      class="discret"
    >
      {{ t('evaluation.ecran.non_applicables.vide') }}
    </p>
    <ul class="def">
      <li
        v-for="r in nonApplicables"
        :key="r.id"
      >
        <span>{{ r.verdict?.raison ? t('evaluation.ecran.non_applicables.raison', { regle: `${r.id} · ${r.titre}`, raison: r.verdict.raison }) : t('evaluation.ecran.non_applicables.sans_raison', { regle: `${r.id} · ${r.titre}` }) }}</span>
        <BoutonGeste
          :geste="lecture.gestes.verdicts"
          :libelle="t('evaluation.ecran.non_applicables.rendre')"
          petit
          @clic="rendre = r"
        />
      </li>
    </ul>
    <DialogueVerdict
      v-if="rendre"
      :evaluation="id"
      :regle="rendre"
      @ferme="rendre = null"
      @enregistre="rendre = null; emit('change')"
    />
    <Dialogue
      v-if="adr"
      :titre="t('evaluation.ecran.adr.titre')"
      soumettre
      @ferme="adr = false"
      @soumet="rediger"
    >
      <p class="discret">
        {{ t('evaluation.ecran.adr.aide') }}
      </p>
      <div class="champs">
        <label>{{ t('evaluation.ecran.adr.decideur') }}
          <input
            v-model="decideur"
            maxlength="200"
            required
          >
        </label>
        <label>{{ t('evaluation.ecran.adr.seance') }}
          <select v-model="seance">
            <option value="">{{ t('evaluation.ecran.adr.sans_seance') }}</option>
            <option
              v-if="c.prochaineSeance"
              :value="c.prochaineSeance.id"
            >{{ c.prochaineSeance.titre }} · {{ date(c.prochaineSeance.date) }}</option>
          </select>
        </label>
      </div>
      <MessageErreur :message="erreur" />
      <template #pied>
        <button
          type="button"
          class="bouton"
          @click="adr = false"
        >
          {{ t('evaluation.ecran.adr.annuler') }}
        </button>
        <button
          type="submit"
          class="bouton principal"
          :disabled="envoi"
        >
          {{ t('evaluation.ecran.adr.valider') }}
        </button>
      </template>
    </Dialogue>
  </Carte>
</template>

<style scoped>
.gestes { display: flex; flex-wrap: wrap; gap: 0.5rem; align-items: center; margin-bottom: 0.5rem; }
.discret { margin: 0.3rem 0 0.6rem; color: var(--texte-secondaire); font-size: 0.82rem; }
h3 { margin: 1rem 0 0.3rem; font-size: 0.8rem; text-transform: uppercase; letter-spacing: 0.03em; color: var(--texte-secondaire); }
.def { list-style: none; margin: 0; padding: 0; font-size: 0.85rem; }
.def li { display: flex; flex-wrap: wrap; gap: 0.5rem; align-items: center; justify-content: space-between; padding: 0.35rem 0; border-top: 1px solid var(--bordure); }
.def li:first-child { border-top: 0; }
.champs { display: grid; gap: 0.75rem; }
label { display: grid; gap: 0.25rem; font-weight: 600; font-size: 0.88rem; }
input, select { font: inherit; font-weight: 400; padding: 0.35rem 0.5rem; color: var(--texte); background: var(--surface); border: 1px solid var(--bordure-controle); border-radius: var(--rayon-petit); }
</style>
