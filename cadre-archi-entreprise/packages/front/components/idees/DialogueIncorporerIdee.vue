<script setup lang="ts">
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { useEnvoi } from '~/composables/useEnvoi'
import type { FicheIdee } from '~/utils/ideation'

/** Incorporation d'une idée : le serveur propose les portefeuilles permis et les catégories ; il crée l'initiative et contrôle le périmètre. */
const props = defineProps<{ fiche: FicheIdee }>()
const emit = defineEmits<{ ferme: []; incorpore: [initiative: string] }>()
const { t } = useI18n()
const api = useApi()
const { envoi, erreur, executer } = useEnvoi()
const titre = ref(props.fiche.idee.titre)
const portefeuille = ref(props.fiche.idee.portefeuille ?? props.fiche.portefeuillesProposes[0]?.code ?? '')
const categorie = ref(props.fiche.categories[0] ?? '')
const pret = computed(() => portefeuille.value !== '' && categorie.value !== '' && titre.value.trim() !== '')
const incorporer = async (): Promise<void> => {
  let initiative = ''
  const ok = await executer(async () => {
    const r = await api.ecrire<{ initiative: string }>('commandes/incorporerIdee', 'POST', { id: props.fiche.idee.id, titre: titre.value.trim(), portefeuille: portefeuille.value, categorie: categorie.value })
    initiative = r.initiative
  })
  if (ok) emit('incorpore', initiative)
}
</script>

<template>
  <Dialogue
    :titre="t('ideation.incorporer.titre')"
    soumettre
    @ferme="emit('ferme')"
    @soumet="incorporer"
  >
    <p class="sous">
      {{ t('ideation.incorporer.intro') }}
    </p>
    <div class="champs">
      <label>{{ t('ideation.incorporer.titre_initiative') }}
        <input
          v-model="titre"
          maxlength="200"
          required
        >
      </label>
      <label>{{ t('ideation.incorporer.portefeuille') }}
        <select
          v-model="portefeuille"
          required
        >
          <option
            v-for="p in fiche.portefeuillesProposes"
            :key="p.code"
            :value="p.code"
          >{{ p.libelle }}</option>
        </select>
      </label>
      <label>{{ t('ideation.incorporer.categorie') }}
        <select
          v-model="categorie"
          required
        >
          <option
            v-for="c in fiche.categories"
            :key="c"
            :value="c"
          >{{ t(`ideation.incorporer.categories.${c}`) }}</option>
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
        {{ t('ideation.incorporer.annuler') }}
      </button>
      <button
        type="submit"
        class="bouton principal"
        :disabled="envoi || !pret"
      >
        {{ t('ideation.incorporer.valider') }}
      </button>
    </template>
  </Dialogue>
</template>

<style scoped>
.sous { margin: 0 0 1rem; color: var(--texte-secondaire); font-size: 0.88rem; }
.champs { display: grid; gap: 1rem; }
label { display: grid; gap: 0.3rem; font-weight: 600; font-size: 0.88rem; }
input, select { font: inherit; font-weight: 400; padding: 0.45rem 0.6rem; color: var(--texte); background: var(--surface); border: 1px solid var(--bordure-controle); border-radius: var(--rayon-petit); }
</style>
