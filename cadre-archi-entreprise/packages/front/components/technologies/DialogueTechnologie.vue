<script setup lang="ts">
import { ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { useEnvoi } from '~/composables/useEnvoi'
import { CATEGORIES_TECHNOLOGIE, type CategorieTechnologie } from '~/utils/technologies'

/** « + Technologie » (`creerTechnologie`) : nom, catégorie, produit endoflife.date facultatif ; le serveur valide et rend l'ID créé. */
const emit = defineEmits<{ ferme: []; cree: [id: string] }>()
const { t } = useI18n()
const api = useApi()
const { envoi, erreur, executer } = useEnvoi()
const titre = ref('')
const categorie = ref<CategorieTechnologie>('socle_execution')
const produit = ref('')
const creer = async (): Promise<void> => {
  let id = ''
  const ok = await executer(async () => {
    const r = await api.ecrire<{ id: string }>('commandes/creerTechnologie', 'POST', { titre: titre.value.trim(), categorie: categorie.value, produitEndoflife: produit.value.trim() === '' ? null : produit.value.trim() })
    id = r.id
  })
  if (ok) emit('cree', id)
}
</script>

<template>
  <Dialogue
    :titre="t('technologie.ecran.creation.titre')"
    soumettre
    @ferme="emit('ferme')"
    @soumet="creer"
  >
    <div class="champs">
      <label>{{ t('technologie.ecran.creation.nom') }}
        <input
          v-model="titre"
          maxlength="200"
          required
        >
      </label>
      <label>{{ t('technologie.ecran.creation.categorie') }}
        <select v-model="categorie">
          <option
            v-for="c in CATEGORIES_TECHNOLOGIE"
            :key="c"
            :value="c"
          >{{ t(`technologie.categorie.${c}`) }}</option>
        </select>
      </label>
      <label>{{ t('technologie.ecran.creation.produit') }}
        <input
          v-model="produit"
          maxlength="100"
        >
        <small>{{ t('technologie.ecran.creation.produit_aide') }}</small>
      </label>
    </div>
    <MessageErreur :message="erreur" />
    <template #pied>
      <button
        type="button"
        class="bouton"
        @click="emit('ferme')"
      >
        {{ t('technologie.ecran.creation.annuler') }}
      </button>
      <button
        type="submit"
        class="bouton principal"
        :disabled="envoi"
      >
        {{ t('technologie.ecran.creation.valider') }}
      </button>
    </template>
  </Dialogue>
</template>

<style scoped>
.champs { display: grid; gap: 0.75rem; }
label { display: grid; gap: 0.25rem; font-weight: 600; font-size: 0.88rem; }
small { font-weight: 400; color: var(--texte-secondaire); }
input, select { font: inherit; font-weight: 400; padding: 0.35rem 0.5rem; color: var(--texte); background: var(--surface); border: 1px solid var(--bordure-controle); border-radius: var(--rayon-petit); }
</style>
