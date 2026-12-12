<script setup lang="ts">
import { ref } from 'vue'
import InterrupteurNiveau, { type NiveauAffichage } from '~/components/socle/InterrupteurNiveau.vue'
import InterrupteurVue, { type VueInitiatives } from '~/components/socle/InterrupteurVue.vue'
import ListeInitiatives from '~/components/socle/ListeInitiatives.vue'
import ListeLots from '~/components/socle/ListeLots.vue'
import TableauPortefeuilles from '~/components/socle/TableauPortefeuilles.vue'

// Liste de la rubrique « initiatives » : tout est dans la configuration (utils/listes.ts) ; l'interrupteur bascule vers les lots,
// la bascule de vue vers les cartes par portefeuille (déplacer une carte rattache l'initiative).
const niveau = ref<NiveauAffichage>('initiatives')
const vue = ref<VueInitiatives>('liste')
</script>

<template>
  <div class="page">
    <div class="commandes">
      <InterrupteurNiveau v-model="niveau" />
      <InterrupteurVue
        v-if="niveau === 'initiatives'"
        v-model="vue"
      />
    </div>
    <template v-if="niveau === 'initiatives'">
      <ListeInitiatives v-if="vue === 'liste'" />
      <Carte v-else>
        <TableauPortefeuilles />
      </Carte>
    </template>
    <ListeLots v-else />
  </div>
</template>

<style scoped>
.page { display: grid; gap: 1rem; }
.commandes { display: flex; flex-wrap: wrap; gap: 1rem; align-items: center; }
</style>
