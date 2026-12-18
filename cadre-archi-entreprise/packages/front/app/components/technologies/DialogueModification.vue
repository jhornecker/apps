<script setup lang="ts">
import { useApiTechnologies } from '~/api/technologies'
import { ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { useEnvoi } from '~/composables/useEnvoi'
import { CATEGORIES_TECHNOLOGIE, type CategorieTechnologie } from '~/utils/technologies'

/** « Modifier » d'une technologie (panneau latéral) : nom et catégorie (`modifierTechnologie`) ; le rattachement endoflife.date n'y change pas. */
const props = defineProps<{ id: string; titre: string; categorie: CategorieTechnologie }>()
const emit = defineEmits<{ ferme: []; enregistre: [] }>()
const { t } = useI18n()
const api = useApiTechnologies()
const { envoi, erreur, executer } = useEnvoi()
const nom = ref(props.titre)
const cat = ref<CategorieTechnologie>(props.categorie)
const valider = async (): Promise<void> => {
  if (await executer(() => api.modifierTechnologie({ id: props.id, titre: nom.value.trim(), categorie: cat.value }))) emit('enregistre')
}
</script>

<template>
  <Dialogue
    :titre="t('technologie.ecran.modification.titre')"
    soumettre
    @ferme="emit('ferme')"
    @soumet="valider"
  >
    <div class="champs">
      <label>{{ t('technologie.ecran.modification.nom') }}
        <input
          v-model="nom"
          maxlength="200"
          required
        >
      </label>
      <label>{{ t('technologie.ecran.modification.categorie') }}
        <select v-model="cat">
          <option
            v-for="c in CATEGORIES_TECHNOLOGIE"
            :key="c"
            :value="c"
          >{{ t(`technologie.categorie.${c}`) }}</option>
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
        {{ t('technologie.ecran.modification.annuler') }}
      </button>
      <button
        type="submit"
        class="bouton principal"
        :disabled="envoi || nom.trim() === ''"
      >
        {{ t('technologie.ecran.modification.valider') }}
      </button>
    </template>
  </Dialogue>
</template>

<style scoped>
.champs { display: grid; gap: 0.75rem; }
label { display: grid; gap: 0.25rem; font-weight: 600; font-size: 0.88rem; }
input, select { font: inherit; font-weight: 400; padding: 0.35rem 0.5rem; color: var(--texte); background: var(--surface); border: 1px solid var(--bordure-controle); border-radius: var(--rayon-petit); }
</style>
