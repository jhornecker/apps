<script setup lang="ts">
import { ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { useApiChecklistMep } from '~/api/checklist-mep'
import Dialogue from '~/components/socle/Dialogue.vue'
import MessageErreur from '~/components/socle/MessageErreur.vue'
import PiedDialogue from '~/components/socle/PiedDialogue.vue'
import { useEnvoi } from '~/composables/useEnvoi'
import type { VueChecklistMepApi } from '~/utils/checklist-mep'

/** « Repartir du modèle Cadre » (UX-E37) : bouton et confirmation. Le serveur contrôle le rôle et rend le modèle écrit, transmis à l'onglet par `reinitialise`. */
defineProps<{ desactive: boolean }>()
const emit = defineEmits<{ reinitialise: [modele: VueChecklistMepApi['modele']] }>()
const { t } = useI18n()
const api = useApiChecklistMep()
const { envoi, erreur, executer } = useEnvoi()
const ouverte = ref(false)
const dialogue = ref<InstanceType<typeof Dialogue> | null>(null)

const reinitialiser = async (): Promise<void> => {
  const ok = await executer(async () => {
    emit('reinitialise', await api.reinitialiserChecklistMep())
  })
  if (ok) dialogue.value?.fermer()
}
</script>

<template>
  <button
    type="button"
    class="bouton"
    :disabled="desactive || envoi"
    @click="ouverte = true"
  >
    {{ t('checklist_mep.reinitialiser') }}
  </button>
  <Dialogue
    v-if="ouverte"
    ref="dialogue"
    :titre="t('checklist_mep.reinitialiser')"
    variante="simple"
    soumettre
    @ferme="ouverte = false"
    @soumet="reinitialiser"
  >
    <p>{{ t('checklist_mep.reinitialiser_confirme') }}</p>
    <MessageErreur :message="erreur" />
    <template #pied>
      <PiedDialogue
        :valider="t('checklist_mep.reinitialiser_valider')"
        :envoi="envoi"
        @annule="dialogue?.fermer()"
      />
    </template>
  </Dialogue>
</template>
