<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import { lirePlanning } from '~/composables/planning/contexte'

/** Carte du lot choisi dans le graphique : sa durée, « Lier un projet » et le détail du lot. */
const { t } = useI18n()
const { lotChoisi, modifiable, dureeChoisi, occupe, modifierLot, enregistrerDuree, demarrerLien } = lirePlanning()
</script>

<template>
  <Carte
    v-if="lotChoisi"
    :titre="t('planning.lot_choisi', { id: lotChoisi.id })"
  >
    <p class="aide">
      {{ lotChoisi.titre }}
    </p>
    <div
      v-if="modifiable"
      class="actions"
    >
      <label class="ligne-duree">
        <span class="legende-champ">{{ t('planning.nouveau.duree') }}</span>
        <input
          v-model="dureeChoisi"
          type="text"
          inputmode="numeric"
          maxlength="2"
          class="court"
          @keydown.enter.prevent="enregistrerDuree"
        >
      </label>
      <button
        type="button"
        class="bouton"
        :disabled="occupe"
        @click="enregistrerDuree"
      >
        {{ t('planning.enregistrer_duree') }}
      </button>
      <button
        type="button"
        class="bouton"
        @click="demarrerLien(lotChoisi.id)"
      >
        {{ t('planning.lier_projet') }}
      </button>
      <button
        type="button"
        class="bouton"
        @click="modifierLot = lotChoisi.id"
      >
        {{ t('planning.detail_lot') }}
      </button>
    </div>
  </Carte>
</template>

<style scoped>
.actions { display: flex; flex-wrap: wrap; align-items: flex-end; gap: 0.6rem; }
.aide { margin: 0 0 0.9rem; padding: 0.6rem 0.9rem; border-radius: var(--rayon); background: var(--surface-douce); color: var(--texte); font-size: 0.9rem; }
.legende-champ { display: block; margin-bottom: 0.3rem; font-size: 0.72rem; font-weight: 700; letter-spacing: 0.07em; text-transform: uppercase; color: var(--texte-secondaire); }
.ligne-duree input { font: inherit; padding: 0.4rem 0.6rem; color: var(--texte); background: var(--surface); border: 1px solid var(--bordure-controle); border-radius: var(--rayon-petit); min-width: 16rem; }
.ligne-duree input.court { min-width: 0; width: 4rem; }
</style>
