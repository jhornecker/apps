<script setup lang="ts">
import { useApiNotation } from '~/api/notation'
import { useI18n } from 'vue-i18n'
import BoutonGeste from '~/components/notation/BoutonGeste.vue'
import { useEnvoi } from '~/composables/useEnvoi'
import { useFormat } from '~/composables/useFormat'
import { useSignalRevue } from '~/composables/useSignalRevue'
import type { Geste, NotationApplication, SignalEcran } from '~/utils/notation'

/** Bloc « À revoir » (maquette 06) : signaux rendus par le serveur, revue planifiée, geste « Marquer comme revue ». Un signal, jamais un blocage. */
const props = defineProps<{ application: string; revue: NotationApplication['revue']; signaux: readonly SignalEcran[]; horizonMois: number; geste: Geste }>()
const emit = defineEmits<{ change: [] }>()
const { t } = useI18n()
const { date } = useFormat()
const api = useApiNotation()
const { envoi, erreur, executer } = useEnvoi()
const { texteSignal: texte } = useSignalRevue()
const marquer = async (): Promise<void> => {
  if (await executer(() => api.marquerNotationRevue({ id: props.application }))) emit('change')
}
</script>

<template>
  <Carte :titre="t('notation.revue.titre')">
    <template #action>
      <small class="sous">{{ t('notation.revue.sous') }}</small>
    </template>
    <div class="corps">
      <p
        v-if="signaux.length > 0"
        class="evenements"
      >
        <b>{{ t('notation.revue.sur_evenement') }}</b> :
        <span
          v-for="s in signaux"
          :key="`${s.motif}-${s.ref}`"
          class="signal"
        >{{ texte(s) }}</span>
      </p>
      <p v-else-if="!revue.aRevoir">
        {{ t('notation.revue.aucun') }}
      </p>
      <p>
        <b>{{ t('notation.revue.planifiee') }}</b> :
        {{ revue.revueLe ? t('notation.revue.planifiee_texte', { le: date(revue.revueLe), prochaine: date(revue.prochaineRevue) }) : t('notation.revue.planifiee_jamais') }}
      </p>
      <p class="discret">
        {{ t('notation.revue.autres', { mois: horizonMois }) }}
      </p>
      <BoutonGeste
        :geste="geste"
        :libelle="t('notation.revue.marquer')"
        :occupe="envoi"
        petit
        @clic="marquer"
      />
      <MessageErreur :message="erreur" />
    </div>
  </Carte>
</template>

<style scoped>
.sous { color: var(--texte-secondaire); font-size: 0.85rem; }
.corps { display: grid; gap: 0.5rem; justify-items: start; font-size: 0.85rem; }
.corps p { margin: 0; }
.signal { display: block; }
.discret { color: var(--texte-secondaire); }
</style>
