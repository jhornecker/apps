<script setup lang="ts">
import { ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { useApiEnjeux } from '~/api/enjeux'
import { useEnvoi } from '~/composables/useEnvoi'
import ChoixPersonne from '~/components/socle/ChoixPersonne.vue'
import { decoderPersonne } from '~/utils/personnes'

/** « + » du haut : un enjeu stratégique (intitulé, porteur facultatif, horizon). Le serveur valide, borne leur nombre et rend le code créé. */
const emit = defineEmits<{ ferme: []; cree: [] }>()
const { t } = useI18n()
const api = useApiEnjeux()
const { envoi, erreur, chemin, executer } = useEnvoi()
const titre = ref('')
const porteur = ref('')
const horizon = ref(new Date().getFullYear() + 2)
const creer = async (): Promise<void> => {
  const ok = await executer(() => api.creerEnjeu({ niveau: 'strategique', titre: titre.value.trim(), ...(porteur.value.trim() === '' ? {} : { porteur: decoderPersonne(porteur.value) }), horizon: horizon.value }))
  if (ok) emit('cree')
}
</script>

<template>
  <Dialogue
    :titre="t('enjeux.strategique_dialogue.titre')"
    soumettre
    @ferme="emit('ferme')"
    @soumet="creer"
  >
    <div class="champs">
      <label>{{ t('enjeux.strategique_dialogue.libelle') }}
        <input
          v-model="titre"
          maxlength="200"
          required
        >
      </label>
      <div class="porteur">
        <label for="porteur-strategique">{{ t('enjeux.strategique_dialogue.porteur') }}</label>
        <ChoixPersonne
          id="porteur-strategique"
          v-model="porteur"
        />
      </div>
      <label>{{ t('enjeux.strategique_dialogue.horizon') }}
        <input
          v-model.number="horizon"
          type="number"
          min="2000"
          max="2100"
          required
        >
        <small
          v-if="chemin === 'horizon'"
          class="erreur-champ"
          role="alert"
        >{{ erreur }}</small>
      </label>
    </div>
    <MessageErreur :message="chemin === 'horizon' ? '' : erreur" />
    <template #pied>
      <button
        type="button"
        class="bouton"
        @click="emit('ferme')"
      >
        {{ t('enjeux.strategique_dialogue.annuler') }}
      </button>
      <button
        type="submit"
        class="bouton principal"
        :disabled="envoi || titre.trim() === ''"
      >
        {{ t('enjeux.strategique_dialogue.valider') }}
      </button>
    </template>
  </Dialogue>
</template>

<style scoped>
.champs { display: grid; gap: 1rem; }
@media (max-width: 56.25rem) { .champs { grid-template-columns: minmax(0, 1fr); } }
.porteur { display: grid; gap: 0.3rem; }
@media (max-width: 56.25rem) { .porteur { grid-template-columns: minmax(0, 1fr); } }
label { display: grid; gap: 0.3rem; font-weight: 600; font-size: 0.88rem; }
@media (max-width: 56.25rem) { label { grid-template-columns: minmax(0, 1fr); } }
input { font: inherit; font-weight: 400; padding: 0.45rem 0.6rem; color: var(--texte); background: var(--surface); border: 1px solid var(--bordure-controle); border-radius: var(--rayon-petit); }
.note { margin: 0; color: var(--texte-secondaire); font-size: 0.78rem; }
.erreur-champ { font-weight: 400; font-size: 0.8rem; color: color-mix(in srgb, var(--statut-ecart) 75%, var(--texte)); }
</style>
