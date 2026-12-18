<script setup lang="ts">
import { useApiTechnologies } from '~/api/technologies'
import { ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { useEnvoi } from '~/composables/useEnvoi'
import RechercheProduit from '~/components/technologies/RechercheProduit.vue'
import { CATEGORIES_TECHNOLOGIE, champsRattachement, type CategorieTechnologie, type ChoixProduit } from '~/utils/technologies'

/** « + Technologie » (`creerTechnologie`) : nom, catégorie, produit endoflife.date ou « pas suivi » (un choix est exigé) ; le serveur valide et rend l'ID créé. */
const emit = defineEmits<{ ferme: []; cree: [id: string] }>()
const { t } = useI18n()
const api = useApiTechnologies()
const { envoi, erreur, executer } = useEnvoi()
const titre = ref('')
const categorie = ref<CategorieTechnologie>('socle_execution')
const choix = ref<ChoixProduit | null>(null)
const creer = async (): Promise<void> => {
  if (choix.value === null) return
  const { produitEndoflife, suiviEndoflife } = champsRattachement(choix.value)
  let id = ''
  const ok = await executer(async () => {
    const r = await api.creerTechnologie({ titre: titre.value.trim(), categorie: categorie.value, produitEndoflife, suiviEndoflife })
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
      <RechercheProduit
        :nom="titre"
        @choisi="(c) => (choix = c)"
      />
    </div>
    <MessageErreur :message="erreur" />
    <p
      v-if="choix === null || titre.trim() === ''"
      class="raison"
      data-testid="creation-raison"
    >
      {{ titre.trim() === '' ? t('technologie.ecran.creation.raison_nom') : t('technologie.ecran.creation.raison_produit') }}
    </p>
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
        :disabled="envoi || choix === null || titre.trim() === ''"
      >
        {{ t('technologie.ecran.creation.valider') }}
      </button>
    </template>
  </Dialogue>
</template>

<style scoped>
.champs { display: grid; gap: 0.75rem; }
@media (max-width: 56.25rem) { .champs { grid-template-columns: minmax(0, 1fr); } }
p.raison { margin: 0.5rem 0 0; font-size: 0.85rem; color: var(--texte-secondaire); }
label { display: grid; gap: 0.25rem; font-weight: 600; font-size: 0.88rem; }
@media (max-width: 56.25rem) { label { grid-template-columns: minmax(0, 1fr); } }
input, select { font: inherit; font-weight: 400; padding: 0.35rem 0.5rem; color: var(--texte); background: var(--surface); border: 1px solid var(--bordure-controle); border-radius: var(--rayon-petit); }
</style>
