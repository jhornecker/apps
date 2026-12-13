<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import PastillePosition from '~/components/technologies/PastillePosition.vue'
import { POSITIONS_TECHNOLOGIE } from '~/utils/technologies'

/** Cartes d'aide de la maquette 07 : effet sur les applications et sens des positions. */
const { t } = useI18n()
</script>

<template>
  <Carte :titre="t('technologie.ecran.effet.titre')">
    <ul class="def">
      <li>{{ t('technologie.ecran.effet.fin') }}</li>
      <li>{{ t('technologie.ecran.effet.critere') }}</li>
      <li>{{ t('technologie.ecran.effet.catalogue') }}</li>
    </ul>
  </Carte>
  <Carte :titre="t('technologie.ecran.positions.titre')">
    <ul class="def">
      <li
        v-for="p in POSITIONS_TECHNOLOGIE"
        :key="p"
      >
        <PastillePosition :position="p" /> {{ t(`technologie.ecran.positions.${p}`) }}
      </li>
    </ul>
  </Carte>
</template>

<style scoped>
.def { list-style: none; margin: 0; padding: 0; font-size: 0.85rem; }
.def li { padding: 0.3rem 0; border-top: 1px solid var(--bordure); }
.def li:first-child { border-top: 0; }
</style>
