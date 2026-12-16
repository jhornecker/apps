<script setup lang="ts">
import { ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { useApiEnjeux } from '~/api/enjeux'
import { useEnvoi } from '~/composables/useEnvoi'
import ChoixPersonne from '~/components/socle/ChoixPersonne.vue'
import { decoderPersonne } from '~/utils/personnes'
import type { EnjeuStrategiqueApi } from '~/utils/enjeux-okr'

/** « + » d'un enjeu stratégique : un enjeu opérationnel (intitulé, porteur facultatif) rangé dessous. Le serveur valide et rend l'ID créé. */
const props = defineProps<{ strategique: EnjeuStrategiqueApi }>()
const emit = defineEmits<{ ferme: []; cree: [] }>()
const { t } = useI18n()
const api = useApiEnjeux()
const { envoi, erreur, executer } = useEnvoi()
const titre = ref('')
const porteur = ref('')
const creer = async (): Promise<void> => {
  const ok = await executer(() => api.creerEnjeu({ niveau: 'operationnel', strategique: props.strategique.id, titre: titre.value.trim(), ...(porteur.value.trim() === '' ? {} : { porteur: decoderPersonne(porteur.value) }), ...(props.strategique.horizon === null ? {} : { horizon: props.strategique.horizon }) }))
  if (ok) emit('cree')
}
</script>

<template>
  <Dialogue
    :titre="t('enjeux.operationnel.titre')"
    soumettre
    @ferme="emit('ferme')"
    @soumet="creer"
  >
    <p class="sous">
      {{ t('enjeux.operationnel.sous', { titre: strategique.titre }) }}
    </p>
    <div class="champs">
      <label>{{ t('enjeux.operationnel.libelle') }}
        <input
          v-model="titre"
          maxlength="200"
          required
        >
      </label>
      <div class="porteur">
        <label for="porteur-operationnel">{{ t('enjeux.operationnel.porteur') }}</label>
        <ChoixPersonne
          id="porteur-operationnel"
          v-model="porteur"
        />
      </div>
    </div>
    <MessageErreur :message="erreur" />
    <template #pied>
      <button
        type="button"
        class="bouton"
        @click="emit('ferme')"
      >
        {{ t('enjeux.operationnel.annuler') }}
      </button>
      <button
        type="submit"
        class="bouton principal"
        :disabled="envoi || titre.trim() === ''"
      >
        {{ t('enjeux.operationnel.valider') }}
      </button>
    </template>
  </Dialogue>
</template>

<style scoped>
.sous { margin: 0 0 0.75rem; color: var(--texte-secondaire); font-size: 0.88rem; }
.champs { display: grid; gap: 0.75rem; }
@media (max-width: 56.25rem) { .champs { grid-template-columns: minmax(0, 1fr); } }
.porteur { display: grid; gap: 0.3rem; }
@media (max-width: 56.25rem) { .porteur { grid-template-columns: minmax(0, 1fr); } }
label { display: grid; gap: 0.25rem; font-weight: 600; font-size: 0.88rem; }
@media (max-width: 56.25rem) { label { grid-template-columns: minmax(0, 1fr); } }
input { font: inherit; font-weight: 400; padding: 0.35rem 0.5rem; color: var(--texte); background: var(--surface); border: 1px solid var(--bordure-controle); border-radius: var(--rayon-petit); }
</style>
