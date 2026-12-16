<script setup lang="ts">
import { useApiNotation } from '~/api/notation'
import { ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { useEnvoi } from '~/composables/useEnvoi'
import type { Axe } from '~/utils/notation'

/** Forcer une note depuis le parc : le motif (fortement conseillé) puis `retenirNotes` en mode forcée. */
const props = defineProps<{ application: string; titre: string; axe: Axe; note: number; motif?: string | null }>()
const emit = defineEmits<{ ferme: []; enregistre: [] }>()
const { t } = useI18n()
const api = useApiNotation()
const { envoi, erreur, executer } = useEnvoi()
const texte = ref(props.motif ?? '')
const valider = async (): Promise<void> => {
  const motif = texte.value.trim() === '' ? null : texte.value.trim()
  if (await executer(() => api.retenirNotes({ id: props.application, [props.axe]: { mode: 'forcee', note: props.note, motif } }))) emit('enregistre')
}
</script>

<template>
  <Dialogue
    :titre="t('notation.parc.motif_titre', { axe: t(`notation.axe.${axe}`), app: `${application} · ${titre}`, note })"
    soumettre
    @ferme="emit('ferme')"
    @soumet="valider"
  >
    <label class="motif">
      {{ t('notation.resultat.motif') }} <span class="discret">{{ t('notation.resultat.motif_conseil') }}</span>
      <textarea
        v-model="texte"
        maxlength="500"
      />
    </label>
    <MessageErreur :message="erreur" />
    <template #pied>
      <button
        type="button"
        class="bouton"
        @click="emit('ferme')"
      >
        {{ t('notation.parc.motif_annuler') }}
      </button>
      <button
        type="submit"
        class="bouton principal"
        :disabled="envoi"
      >
        {{ t('notation.parc.motif_valider') }}
      </button>
    </template>
  </Dialogue>
</template>

<style scoped>
.motif { display: grid; gap: 0.35rem; font-weight: 600; }
@media (max-width: 56.25rem) { .motif { grid-template-columns: minmax(0, 1fr); } }
.motif textarea { font: inherit; font-weight: 400; min-height: 5rem; resize: vertical; padding: 0.45rem 0.6rem; color: var(--texte); background: var(--surface); border: 1px solid var(--bordure-controle); border-radius: var(--rayon-petit); }
.discret { color: var(--texte-secondaire); font-weight: 400; }
</style>
