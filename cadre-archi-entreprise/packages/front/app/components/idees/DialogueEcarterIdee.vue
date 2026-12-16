<script setup lang="ts">
import { useApiIdees } from '~/api/idees'
import { ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { useEnvoi } from '~/composables/useEnvoi'
import type { FicheIdee } from '~/utils/ideation'

/** Écart d'une idée : motif (liste annoncée par le serveur), explication, rattachement facultatif. La réponse reste visible sur la fiche et dans la liste des écartées. */
const props = defineProps<{ fiche: FicheIdee }>()
const emit = defineEmits<{ ferme: []; ecartee: [] }>()
const { t } = useI18n()
const api = useApiIdees()
const { envoi, erreur, executer } = useEnvoi()
const motif = ref(props.fiche.motifsEcart[0] ?? '')
const explication = ref('')
const rattachee = ref('')
const ecarter = async (): Promise<void> => {
  const ok = await executer(() => api.ecarterIdee({
    id: props.fiche.idee.id, motif: motif.value,
    explication: explication.value.trim() === '' ? null : explication.value.trim(),
    rattacheeA: rattachee.value === '' ? null : rattachee.value,
  }))
  if (ok) emit('ecartee')
}
</script>

<template>
  <Dialogue
    :titre="t('ideation.ecarter.titre')"
    soumettre
    @ferme="emit('ferme')"
    @soumet="ecarter"
  >
    <p class="sous">
      {{ t('ideation.ecarter.intro') }}
    </p>
    <div class="champs">
      <label>{{ t('ideation.ecarter.motif') }}
        <select
          v-model="motif"
          required
        >
          <option
            v-for="m in fiche.motifsEcart"
            :key="m"
            :value="m"
          >{{ t(`ideation.ecarter.motifs.${m}`) }}</option>
        </select>
      </label>
      <label>{{ t('ideation.ecarter.explication') }}
        <textarea
          v-model="explication"
          rows="4"
          maxlength="1000"
        />
      </label>
      <label>{{ t('ideation.ecarter.rattachee') }}
        <select v-model="rattachee">
          <option value="">{{ t('ideation.ecarter.aucun_rattachement') }}</option>
          <option
            v-for="r in fiche.rattachables"
            :key="r.id"
            :value="r.id"
          >{{ r.id }} · {{ r.titre }}</option>
        </select>
      </label>
    </div>
    <MessageErreur :message="erreur" />
    <template #pied>
      <button
        type="button"
        class="bouton"
        @click="emit('ferme')"
      >
        {{ t('ideation.ecarter.annuler') }}
      </button>
      <button
        type="submit"
        class="bouton principal"
        :disabled="envoi || motif === ''"
      >
        {{ t('ideation.ecarter.valider') }}
      </button>
    </template>
  </Dialogue>
</template>

<style scoped>
.sous { margin: 0 0 1rem; color: var(--texte-secondaire); font-size: 0.88rem; }
.champs { display: grid; gap: 1rem; }
@media (max-width: 56.25rem) { .champs { grid-template-columns: minmax(0, 1fr); } }
label { display: grid; gap: 0.3rem; font-weight: 600; font-size: 0.88rem; }
@media (max-width: 56.25rem) { label { grid-template-columns: minmax(0, 1fr); } }
input, select, textarea { font: inherit; font-weight: 400; padding: 0.45rem 0.6rem; color: var(--texte); background: var(--surface); border: 1px solid var(--bordure-controle); border-radius: var(--rayon-petit); }
</style>
