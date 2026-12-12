<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import BoutonOuvrirExercice from '~/components/budget/BoutonOuvrirExercice.vue'
import EtatVide from '~/components/socle/EtatVide.vue'
import type { ResumeExerciceApi } from '~/utils/budget'

/** Page de campagne sans exercice (UX-E04-F17) : « Ouvrir un exercice » si le serveur l'annonce, sinon la demande à l'architecte. */
defineProps<{ peutCreer: boolean; exercices: readonly ResumeExerciceApi[] }>()
const emit = defineEmits<{ ouvert: [resultat: unknown] }>()
const { t } = useI18n()
</script>

<template>
  <EtatVide
    :titre="t('budget.aucun_exercice')"
    :texte="peutCreer ? t('budget.aucun_exercice_texte') : t('budget.aucun_exercice_demander')"
  >
    <template
      v-if="peutCreer"
      #action
    >
      <BoutonOuvrirExercice
        :peut-creer="peutCreer"
        :exercices="exercices"
        @ouvert="(r) => emit('ouvert', r)"
      />
    </template>
  </EtatVide>
</template>
