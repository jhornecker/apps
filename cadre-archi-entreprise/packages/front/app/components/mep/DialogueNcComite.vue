<script setup lang="ts">
import { ref } from 'vue'
import { useApiMep } from '~/api/mep'
import { useI18n } from 'vue-i18n'
import Dialogue from '~/components/socle/Dialogue.vue'
import MessageErreur from '~/components/socle/MessageErreur.vue'
import type { ReleaseApi } from '~/utils/mep'
import { texteErreurMep } from '~/utils/mep-erreur'

/** Le comité ouvre une non-conformité sur l'initiative d'une mise en production, sans rejeter : bloquante par défaut. */
const props = defineProps<{ release: ReleaseApi }>()
const emit = defineEmits<{ ferme: []; ouverte: [] }>()
const { t, te } = useI18n()
const api = useApiMep()
const intitule = ref('')
const description = ref('')
const bloquante = ref(true)
const erreur = ref('')
const envoi = ref(false)
const enregistrer = async (): Promise<void> => {
  if (envoi.value) return
  envoi.value = true
  erreur.value = ''
  try {
    await api.ouvrirNcComite({ initiative: props.release.initiative, release: props.release.id, intitule: intitule.value.trim(), ...(description.value.trim() === '' ? {} : { description: description.value.trim() }), bloquante: bloquante.value })
    emit('ouverte')
  } catch (e) {
    erreur.value = texteErreurMep(e, t, te)
  } finally {
    envoi.value = false
  }
}
</script>

<template>
  <Dialogue
    :titre="t('mep.comite.nc_ouvrir_titre', { version: release.version, initiative: release.initiative })"
    soumettre
    data-testid="dialogue-nc-comite"
    @ferme="emit('ferme')"
    @soumet="enregistrer"
  >
    <div class="champs">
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
        {{ t('mep.comite.nc_ouvrir_valider') }}
      </button>
    </template>
  </Dialogue>
</template>

<style scoped>
label { display: grid; gap: 0.3rem; font-weight: 600; font-size: 0.9rem; }
@media (max-width: 56.25rem) { label { grid-template-columns: minmax(0, 1fr); } }
input, select, textarea { min-width: 0; padding: 0.45rem 0.65rem; font: inherit; font-weight: 400; color: var(--texte); background: var(--surface); border: 1px solid var(--bordure-controle); border-radius: var(--rayon-petit); }
.champs { display: grid; gap: 0.75rem; }
@media (max-width: 56.25rem) { .champs { grid-template-columns: minmax(0, 1fr); } }
.aide { margin: 0; color: var(--texte-secondaire); font-size: 0.85rem; }
</style>
