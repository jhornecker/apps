<script setup lang="ts">
import { ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { useApiRevues } from '~/api/revues'
import Dialogue from '~/components/socle/Dialogue.vue'
import MessageErreur from '~/components/socle/MessageErreur.vue'
import PiedDialogue from '~/components/socle/PiedDialogue.vue'
import { useEnvoi } from '~/composables/useEnvoi'

/** Rouvrir une porte tranchée : le motif est obligatoire ; `rouvrirPorte` crée la décision qui remplacera celle en vigueur (rien d'autre ne bouge avant son rendu). */
const props = defineProps<{ decision: string }>()
const emit = defineEmits<{ ferme: []; rouverte: [nouvelle: string | undefined] }>()
const { t } = useI18n()
const api = useApiRevues()
const { envoi, erreur, executer } = useEnvoi()
const motif = ref('')
const valider = async (): Promise<void> => {
  if (motif.value.trim() === '') return
  let nouvelle: string | undefined
  if (await executer(async () => { nouvelle = (await api.rouvrirPorte({ decision: props.decision, motif: motif.value.trim() })).id })) emit('rouverte', nouvelle)
}
</script>

<template>
  <Dialogue
    :titre="t('revue.porte_b.rouvrir_titre', { id: decision })"
    soumettre
    data-testid="dialogue-rouvrir"
    @ferme="emit('ferme')"
    @soumet="valider"
  >
    <p class="note">
      {{ t('revue.porte_b.rouvrir_aide', { id: decision }) }}
    </p>
    <label class="motif">
      {{ t('revue.porte_b.rouvrir_motif') }}
      <span class="note">{{ t('revue.porte_b.rouvrir_motif_aide') }}</span>
      <textarea
        v-model="motif"
        required
        maxlength="4000"
        data-testid="motif-rouvrir"
      />
    </label>
    <MessageErreur :message="erreur" />
    <template #pied>
      <PiedDialogue
        :valider="t('revue.porte_b.rouvrir_valider')"
        :envoi="envoi || motif.trim() === ''"
        @annule="emit('ferme')"
      />
    </template>
  </Dialogue>
</template>

<style scoped>
.motif { display: grid; gap: 0.35rem; font-weight: 600; }
@media (max-width: 56.25rem) { .motif { grid-template-columns: minmax(0, 1fr); } }
.motif textarea { font: inherit; font-weight: 400; min-height: 5rem; resize: vertical; padding: 0.45rem 0.6rem; color: var(--texte); background: var(--surface); border: 1px solid var(--bordure-controle); border-radius: var(--rayon-petit); }
.note { color: var(--texte-secondaire); font-size: 0.875rem; font-weight: 400; margin: 0; }
</style>
