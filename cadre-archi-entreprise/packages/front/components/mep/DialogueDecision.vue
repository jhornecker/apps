<script setup lang="ts">
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import Dialogue from '~/components/socle/Dialogue.vue'
import MessageErreur from '~/components/socle/MessageErreur.vue'
import { DECISIONS_COMITE, type DecisionComite, type ReleaseApi } from '~/utils/mep'
import { texteErreurMep } from '~/utils/mep-erreur'

/** Décision du comité sur une release : validée, rejetée ou reportée ; un rejet enregistre une non-conformité (bloquante ou non) associée à l'initiative. Simulé en maquette. */
const props = defineProps<{ seance: string; release: ReleaseApi }>()
const emit = defineEmits<{ ferme: []; decide: [] }>()
const { t, te } = useI18n()
const api = useApi()
const decision = ref<DecisionComite>(props.release.decision ?? 'validee')
const intitule = ref('')
const description = ref('')
const bloquante = ref(true)
const erreur = ref('')
const envoi = ref(false)
const rejet = computed(() => decision.value === 'rejetee')
const enregistrer = async (): Promise<void> => {
  if (envoi.value) return
  envoi.value = true
  erreur.value = ''
  try {
    await api.ecrire(`simule/mep/seances/${encodeURIComponent(props.seance)}/decision`, 'POST', {
      release: props.release.id, decision: decision.value, ...(rejet.value ? { nc: { intitule: intitule.value, description: description.value, bloquante: bloquante.value } } : {}),
    })
    emit('decide')
  } catch (e) {
    erreur.value = texteErreurMep(e, t, te)
  } finally {
    envoi.value = false
  }
}
</script>

<template>
  <Dialogue
    :titre="t('mep.comite.decision', { version: release.version, initiative: release.initiative })"
    soumettre
    data-testid="dialogue-decision"
    @ferme="emit('ferme')"
    @soumet="enregistrer"
  >
    <div class="champs">
      <label>{{ t('mep.comite.colonne.decision') }}
        <select v-model="decision">
          <option
            v-for="d in DECISIONS_COMITE"
            :key="d"
            :value="d"
          >{{ t(`mep.comite.decision_choix.${d}`) }}</option>
        </select>
      </label>
      <fieldset v-if="rejet">
        <legend>{{ t('mep.comite.nc_titre') }}</legend>
        <label>{{ t('mep.comite.nc_intitule') }}<input
          v-model="intitule"
          type="text"
          maxlength="200"
          required
        ></label>
        <label>{{ t('mep.comite.nc_description') }}<textarea
          v-model="description"
          rows="3"
          maxlength="2000"
        /></label>
        <label>{{ t('mep.comite.nc_qualification') }}
          <select v-model="bloquante">
            <option :value="true">{{ t('mep.comite.nc_bloquante') }}</option>
            <option :value="false">{{ t('mep.comite.nc_non_bloquante') }}</option>
          </select>
        </label>
        <p class="aide">
          {{ t('mep.comite.nc_aide') }}
        </p>
      </fieldset>
      <MessageErreur :message="erreur" />
    </div>
    <template #pied>
      <button
        type="button"
        class="geste"
        @click="emit('ferme')"
      >
        {{ t('mep.comite.annuler') }}
      </button>
      <button
        type="submit"
        class="geste geste--principal"
        :disabled="envoi"
      >
        {{ t('mep.comite.enregistrer') }}
      </button>
    </template>
  </Dialogue>
</template>

<style scoped>
.champs { display: grid; gap: 0.75rem; }
label { display: grid; gap: 0.25rem; font-size: 0.85rem; }
fieldset { display: grid; gap: 0.5rem; border: 1px solid var(--bordure); border-radius: 8px; }
.aide { margin: 0; color: var(--texte-secondaire); font-size: 0.85rem; }
</style>
