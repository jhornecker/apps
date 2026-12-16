<script setup lang="ts">
import { useApiIdees } from '~/api/idees'
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { useEnvoi } from '~/composables/useEnvoi'
import type { FicheIdee } from '~/utils/ideation'

/**
 * Ménage d'une idée par l'architecte : « Archiver » (motif facultatif, réversible) ou « Supprimer » (motif obligatoire, la fiche part dans la corbeille). Le serveur
 * annonce le geste et décide ; ici, on saisit le motif et on appelle la commande.
 */
const props = defineProps<{ fiche: FicheIdee; mode: 'archiver' | 'supprimer' }>()
const emit = defineEmits<{ ferme: []; fait: [] }>()
const { t } = useI18n()
const api = useApiIdees()
const { envoi, erreur, executer } = useEnvoi()
const motif = ref('')
const suppression = computed(() => props.mode === 'supprimer')
const pret = computed(() => !suppression.value || motif.value.trim() !== '')
const valider = async (): Promise<void> => {
  const id = props.fiche.idee.id
  const ok = await executer(() => suppression.value
    ? api.supprimerIdee({ id, motif: motif.value.trim() })
    : api.archiverIdees({ ids: [id], ...(motif.value.trim() === '' ? {} : { motif: motif.value.trim() }) }))
  if (ok) emit('fait')
}
</script>

<template>
  <Dialogue
    :titre="t(`ideation.menage.${mode}.titre`)"
    soumettre
    @ferme="emit('ferme')"
    @soumet="valider"
  >
    <p class="sous">
      {{ t(`ideation.menage.${mode}.intro`) }}
    </p>
    <label>{{ t(suppression ? 'ideation.menage.motif_obligatoire' : 'ideation.menage.motif') }}
      <textarea
        v-model="motif"
        rows="3"
        maxlength="500"
        :required="suppression"
      />
    </label>
    <MessageErreur :message="erreur" />
    <template #pied>
      <button
        type="button"
        class="bouton"
        @click="emit('ferme')"
      >
        {{ t('ideation.menage.annuler') }}
      </button>
      <button
        type="submit"
        class="bouton principal"
        :disabled="envoi || !pret"
      >
        {{ t(`ideation.menage.${mode}.valider`) }}
      </button>
    </template>
  </Dialogue>
</template>

<style scoped>
.sous { margin: 0 0 1rem; color: var(--texte-secondaire); font-size: 0.88rem; }
label { display: grid; gap: 0.3rem; font-weight: 600; font-size: 0.88rem; }
@media (max-width: 56.25rem) { label { grid-template-columns: minmax(0, 1fr); } }
textarea { font: inherit; font-weight: 400; width: 100%; padding: 0.45rem 0.6rem; color: var(--texte); background: var(--surface); border: 1px solid var(--bordure-controle); border-radius: var(--rayon-petit); resize: vertical; }
</style>
