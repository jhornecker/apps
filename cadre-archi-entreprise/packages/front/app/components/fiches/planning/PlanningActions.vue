<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import { lirePlanning } from '~/composables/planning/contexte'

/** Commandes de l'en-tête de la carte Planning : démarrage, année affichée, « + Lot » et « Lier un autre projet ». */
const { t } = useI18n()
const { identifiant, lots, modifiable, optionsDepart, annee, annees, anneeChoisie, nouveau, placement, choisi, changerDepart, libelleTrimestre, ouvrirNouveau, demarrerLien } = lirePlanning()
</script>

<template>
  <div class="actions">
    <label>
      <span class="sr-only">{{ t('planning.demarrage') }}</span>
      <select
        class="selecteur"
        :disabled="!modifiable"
        :title="t('planning.demarrage_aide')"
        :value="lots?.demarrage ?? ''"
        @change="changerDepart"
      >
        <option
          v-if="lots?.demarrage === null"
          value=""
        >{{ t('planning.demarrage_vide') }}</option>
        <option
          v-for="q in optionsDepart"
          :key="q"
          :value="q"
        >{{ t('planning.demarrage_valeur', { trimestre: libelleTrimestre(q) }) }}</option>
      </select>
    </label>
    <label>
      <span class="sr-only">{{ t('planning.annee') }}</span>
      <select
        class="selecteur"
        :value="annee"
        @change="anneeChoisie = Number(($event.target as HTMLSelectElement).value)"
      >
        <option
          v-for="a in annees"
          :key="a"
          :value="a"
          :selected="a === annee"
        >{{ t('planning.annee_valeur', { debut: a, fin: a + 1 }) }}</option>
      </select>
    </label>
    <template v-if="modifiable">
      <button
        type="button"
        class="bouton"
        @click="ouvrirNouveau(!nouveau)"
      >
        {{ t('planning.lot_plus') }}
      </button>
      <button
        type="button"
        class="bouton principal"
        @click="demarrerLien(choisi ?? placement[0]?.id ?? identifiant)"
      >
        {{ t('planning.dependance_plus') }}
      </button>
    </template>
  </div>
</template>

<style scoped>
.actions { display: flex; flex-wrap: wrap; align-items: flex-end; gap: 0.6rem; }
.sr-only { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); white-space: nowrap; }
</style>
