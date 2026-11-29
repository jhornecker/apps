<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import type { FicheVue } from '~/utils/fiches/types'

/** Bandeau de fiche : type, ID, statut et pastilles décrites par la configuration du type. */
defineProps<{ fiche: FicheVue }>()
const { t } = useI18n()
const formater = useFormatChamp()
</script>

<template>
  <div class="bandeau">
    <span class="type">{{ t(`fiche.type.${fiche.type}`) }}</span>
    <IdLink :id="fiche.id" />
    <Pill
      :type="fiche.type"
      :code="fiche.statut"
    />
    <Pill
      v-for="c in fiche.bandeau"
      :key="c.cle"
      :libelle="c.format === 'note10' ? t('fiche.bandeau_champ', { champ: t(`fiche.champ.${c.cle}`), valeur: formater(c) }) : formater(c)"
      couleur="brouillon"
    />
  </div>
</template>

<style scoped>
.bandeau { display: flex; flex-wrap: wrap; align-items: center; gap: 0.6rem; }
.type { color: var(--texte-secondaire); font-size: 0.875rem; }
</style>
