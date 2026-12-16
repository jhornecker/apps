<script setup lang="ts">
import { computed, ref, useId } from 'vue'
import { useI18n } from 'vue-i18n'
import { useApiDonneesMaitres } from '~/api/donnees-maitres'
import { useEnvoi } from '~/composables/useEnvoi'

/**
 * « + Ajouter une donnée maître » (`creerDonneeMaitre`) et stylo de la fiche (`modifierDonneeMaitre`) : nom, domaine (propositions des domaines déjà
 * utilisés, saisie libre), résumé d'une ligne et description. Les bornes sont celles du serveur, qui valide et rend l'ID.
 */
const props = defineProps<{ domaines: readonly string[]; donnee?: { id: string; titre: string; domaine: string; resume: string; description: string } }>()
const emit = defineEmits<{ ferme: []; enregistre: [id: string] }>()
const { t } = useI18n()
const api = useApiDonneesMaitres()
const { envoi, erreur, executer } = useEnvoi()
const idListe = `domaines-${useId()}`
const titre = ref(props.donnee?.titre ?? '')
const domaine = ref(props.donnee?.domaine ?? '')
const resume = ref(props.donnee?.resume ?? '')
const description = ref(props.donnee?.description ?? '')
const valide = computed(() => titre.value.trim() !== '' && domaine.value.trim() !== '')
const valider = async (): Promise<void> => {
  if (!valide.value) return
  const d = props.donnee
  const champs = { titre: titre.value.trim(), domaine: domaine.value.trim(), resume: resume.value.trim(), description: description.value.trim() }
  let id = d?.id ?? ''
  const ok = await executer(async () => {
    if (d === undefined) {
      id = (await api.creerDonneeMaitre(champs)).id
      return
    }
    const modifies = Object.fromEntries(Object.entries(champs).filter(([k, v]) => v !== d[k as keyof typeof champs]))
    if (Object.keys(modifies).length > 0) await api.modifierDonneeMaitre({ id: d.id, ...modifies })
  })
  if (ok) emit('enregistre', id)
}
</script>

<template>
  <Dialogue
    :titre="donnee === undefined ? t('donnees_maitres.dialogue.titre_creation') : t('donnees_maitres.dialogue.titre_modification')"
    soumettre
    @ferme="emit('ferme')"
    @soumet="valider"
  >
    <div class="champs">
      <label>{{ t('donnees_maitres.dialogue.nom') }}
        <input
          v-model="titre"
          maxlength="80"
          required
        >
      </label>
      <label>{{ t('donnees_maitres.dialogue.domaine') }}
        <input
          v-model="domaine"
          maxlength="60"
          required
          :list="idListe"
        >
        <datalist :id="idListe">
          <option
            v-for="d in domaines"
            :key="d"
            :value="d"
          />
        </datalist>
        <small>{{ t('donnees_maitres.dialogue.domaine_aide') }}</small>
      </label>
      <label>{{ t('donnees_maitres.dialogue.resume') }}
        <input
          v-model="resume"
          maxlength="80"
        >
      </label>
      <label>{{ t('donnees_maitres.dialogue.description') }}
        <textarea
          v-model="description"
          rows="4"
          maxlength="600"
        />
      </label>
    </div>
    <MessageErreur :message="erreur" />
    <template #pied>
      <button
        type="button"
        class="bouton"
        @click="emit('ferme')"
      >
        {{ t('donnees_maitres.dialogue.annuler') }}
      </button>
      <button
        type="submit"
        class="bouton principal"
        :disabled="envoi || !valide"
      >
        {{ donnee === undefined ? t('donnees_maitres.dialogue.creer') : t('donnees_maitres.dialogue.enregistrer') }}
      </button>
    </template>
  </Dialogue>
</template>

<style scoped>
.champs { display: grid; gap: 0.75rem; }
@media (max-width: 56.25rem) { .champs { grid-template-columns: minmax(0, 1fr); } }
label { display: grid; gap: 0.25rem; font-weight: 600; font-size: 0.88rem; }
@media (max-width: 56.25rem) { label { grid-template-columns: minmax(0, 1fr); } }
small { font-weight: 400; color: var(--texte-secondaire); }
input, textarea { font: inherit; font-weight: 400; padding: 0.35rem 0.5rem; color: var(--texte); background: var(--surface); border: 1px solid var(--bordure-controle); border-radius: var(--rayon-petit); }
textarea { resize: vertical; }
</style>
