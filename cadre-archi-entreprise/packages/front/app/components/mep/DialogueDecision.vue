<script setup lang="ts">
import { computed, ref } from 'vue'
import { useApiMep } from '~/api/mep'
import { useI18n } from 'vue-i18n'
import Dialogue from '~/components/socle/Dialogue.vue'
import MessageErreur from '~/components/socle/MessageErreur.vue'
import { DECISIONS_COMITE, type DecisionComite, type ReleaseApi } from '~/utils/mep'
import { texteErreurMep } from '~/utils/mep-erreur'

/** Décision du comité sur une release : validée, rejetée ou reportée ; un rejet enregistre une non-conformité (bloquante ou non) associée à l'initiative. */
const props = defineProps<{ seance: string; release: ReleaseApi }>()
const emit = defineEmits<{ ferme: []; decide: [] }>()
const { t, te } = useI18n()
const api = useApiMep()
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
    await api.deciderRelease({
      release: props.release.id, seance: props.seance, decision: decision.value, ...(rejet.value ? { nc: { intitule: intitule.value, description: description.value, bloquante: bloquante.value } } : {}),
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
        class="bouton"
        @click="emit('ferme')"
      >
        {{ t('mep.comite.annuler') }}
      </button>
      <button
        type="submit"
        class="bouton principal"
        :disabled="envoi"
      >
        {{ t('mep.comite.enregistrer') }}
      </button>
    </template>
  </Dialogue>
</template>

<style scoped>
label { display: grid; gap: 0.3rem; font-weight: 600; font-size: 0.9rem; }
@media (max-width: 56.25rem) { label { grid-template-columns: minmax(0, 1fr); } }
input, select, textarea { min-width: 0; padding: 0.45rem 0.65rem; font: inherit; font-weight: 400; color: var(--texte); background: var(--surface); border: 1px solid var(--bordure-controle); border-radius: var(--rayon-petit); }
select:disabled, input:disabled { background: var(--surface-douce); cursor: default; }
fieldset { display: grid; gap: 0.6rem; margin: 0; padding: 0.75rem 0.9rem; border: 1px solid var(--bordure); border-radius: var(--rayon); }
@media (max-width: 56.25rem) { fieldset { grid-template-columns: minmax(0, 1fr); } }
legend { padding: 0 0.3rem; font-weight: 600; font-size: 0.8125rem; color: var(--texte-secondaire); }
.champs { display: grid; gap: 0.75rem; }
@media (max-width: 56.25rem) { .champs { grid-template-columns: minmax(0, 1fr); } }
.aide { margin: 0; color: var(--texte-secondaire); font-size: 0.85rem; }
</style>
