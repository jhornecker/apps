<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import ChampCritere from '~/components/notation/ChampCritere.vue'
import ExplicationNote from '~/components/notation/ExplicationNote.vue'
import LigneChamp from '~/components/notation/LigneChamp.vue'
import type { Brouillon } from '~/composables/useNotationBrouillon'
import { CRITERES_ADEQUATION, type OngletNotationApi, type ApercuNotation } from '~/utils/notation'

/** Bloc « Adéquation fonctionnelle » de l'onglet Notation : complétude, satisfaction, contournements, note proposée. */
defineProps<{ lu: OngletNotationApi; apercu: ApercuNotation; modifiable: boolean }>()
/** Le brouillon de l'onglet (`useNotationBrouillon`), modifié sur place. */
const brouillon = defineModel<Brouillon>('brouillon', { required: true })
const { t } = useI18n()
</script>

<template>
  <Carte :titre="t('notation.onglet.adequation_titre')">
    <template #action>
      <span class="entete">
        <small>{{ t('notation.onglet.adequation_sous') }}</small>
        <span>{{ t('notation.onglet.proposee_entete', { note: apercu.adequation.proposition.note ?? t('notation.tiret') }) }}</span>
      </span>
    </template>
    <ChampCritere
      v-for="c in CRITERES_ADEQUATION"
      :key="c"
      v-model="brouillon.criteres[c]"
      :critere="c"
      :trace="lu.notation.criteres[c]"
      :modifiable="modifiable"
    />
    <LigneChamp :libelle="t('notation.onglet.note_proposee')">
      <ExplicationNote :proposition="apercu.adequation.proposition" />
    </LigneChamp>
  </Carte>
</template>

<style scoped>
.entete { display: flex; flex-wrap: wrap; gap: 0.75rem; align-items: baseline; color: var(--texte-secondaire); font-size: 0.85rem; }
</style>
