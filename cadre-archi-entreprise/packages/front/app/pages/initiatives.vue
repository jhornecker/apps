<script setup lang="ts">
import { computed } from 'vue'
import InterrupteurNiveau, { type NiveauAffichage } from '~/components/socle/InterrupteurNiveau.vue'
import InterrupteurVue, { type VueInitiatives } from '~/components/socle/InterrupteurVue.vue'
import ListeInitiatives from '~/components/socle/ListeInitiatives.vue'
import ListeLots from '~/components/socle/ListeLots.vue'
import TableauPortefeuilles from '~/components/socle/TableauPortefeuilles.vue'

// Liste de la rubrique « initiatives » : tout est dans la configuration (utils/listes.ts) ; l'interrupteur bascule vers les lots,
// la bascule de vue vers les cartes par portefeuille (déplacer une carte rattache l'initiative).
// Les sous-vues sont dans l'adresse (`?vue=lots` ou `?vue=portefeuilles`, la liste étant la vue sans paramètre) : retour arrière, rechargement et lien direct rouvrent la même vue (UX-E27).
const route = useRoute()
const choisir = (v: 'lots' | 'portefeuilles' | undefined): void => { void navigateTo({ query: { ...route.query, vue: v } }) }
const niveau = computed<NiveauAffichage>({
  get: () => (route.query['vue'] === 'lots' ? 'lots' : 'initiatives'),
  set: (n) => { choisir(n === 'lots' ? 'lots' : undefined) },
})
const vue = computed<VueInitiatives>({
  get: () => (route.query['vue'] === 'portefeuilles' ? 'portefeuilles' : 'liste'),
  set: (v) => { choisir(v === 'portefeuilles' ? 'portefeuilles' : undefined) },
})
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
@media (max-width: 56.25rem) { .page { grid-template-columns: minmax(0, 1fr); } }
.commandes { display: flex; flex-wrap: wrap; gap: 1rem; align-items: center; }
</style>
