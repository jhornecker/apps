<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import Dialogue from '~/components/socle/Dialogue.vue'
import PiedDialogue from '~/components/socle/PiedDialogue.vue'

/** Fenêtre de confirmation avant de retirer une option d'une décision (✕) : le retrait reste annulable ensuite, mais il ne part plus d'un clic seul. */
defineProps<{ option: string }>()
const emit = defineEmits<{ confirme: []; annule: [] }>()
const { t } = useI18n()
</script>

<template>
  <Dialogue
    :titre="t('geste_decision.options.confirmer_titre')"
    variante="simple"
    soumettre
    data-testid="confirmer-retrait"
    @ferme="emit('annule')"
    @soumet="emit('confirme')"
  >
    <p>{{ t('geste_decision.options.confirmer_texte', { option }) }}</p>
    <template #pied>
      <PiedDialogue
        :valider="t('geste_decision.options.confirmer_valider')"
        @annule="emit('annule')"
      />
    </template>
  </Dialogue>
</template>
