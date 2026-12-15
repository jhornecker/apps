<script setup lang="ts">
import { useApiNotation } from '~/api/notation'
import { ref } from 'vue'
import { useI18n } from 'vue-i18n'
import type { AdequationTechniqueApi } from '~/api/adequation.types'
import BoutonGeste from '~/components/notation/BoutonGeste.vue'
import { useEnvoi } from '~/composables/useEnvoi'

/**
 * Non-conformités depuis les verdicts « non conforme » de l'application (UX-E19) : la gravité se choisit ici, à l'ouverture ; une NC par verdict, liée à la règle
 * et à l'application. Geste immédiat : la fiche se relit ensuite. Le serveur dit quand le geste est possible (extension, rôle, aucun verdict sans NC).
 */
const props = defineProps<{ id: string; gestes: AdequationTechniqueApi['gestes'] }>()
const emit = defineEmits<{ change: [] }>()
const { t } = useI18n()
const api = useApiNotation()
const { envoi, erreur, executer } = useEnvoi()
const gravite = ref<'mineure' | 'moyenne' | 'majeure'>('moyenne')
const ouvrir = async (): Promise<void> => {
  if (await executer(() => api.ouvrirNcDepuisVerdict({ id: props.id, gravite: gravite.value }))) emit('change')
}
</script>

<template>
  <div
    v-if="gestes.ouvrirNc.raison !== 'extension_inactive' && gestes.ncAOuvrir > 0"
    class="nc"
  >
    <label for="gravite-nc">{{ t('adequation.nc.gravite') }}</label>
    <select
      id="gravite-nc"
      v-model="gravite"
      class="selecteur"
      :disabled="!gestes.ouvrirNc.permis"
    >
      <option
        v-for="g in (['mineure', 'moyenne', 'majeure'] as const)"
        :key="g"
        :value="g"
      >
        {{ t(`adequation.nc.${g}`) }}
      </option>
    </select>
    <BoutonGeste
      :geste="gestes.ouvrirNc"
      :libelle="t('adequation.nc.ouvrir', { n: gestes.ncAOuvrir })"
      petit
      :occupe="envoi"
      @clic="ouvrir"
    />
    <MessageErreur :message="erreur" />
  </div>
</template>

<style scoped>
.nc { display: flex; flex-wrap: wrap; gap: 0.5rem; align-items: center; margin-top: 0.7rem; font-size: 0.85rem; }
.selecteur { font: inherit; font-size: 0.85rem; padding: 0.3rem 0.5rem; }
</style>
