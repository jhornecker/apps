<script setup lang="ts">
import { computed } from 'vue'
import Auteur from '~/components/socle/Auteur.vue'
import { nomAffiche, type NomsApi } from '~/utils/personnes'

/**
 * Une personne citée par un identifiant (auteur d'un geste) : son nom complet quand l'annuaire le rend (`noms`, servi par l'API), sinon son identifiant.
 * Avatar à initiales par défaut ; `sansAvatar` quand l'écran a déjà le sien.
 */
const props = defineProps<{ id: string; noms?: NomsApi | undefined; sansAvatar?: boolean }>()
const nom = computed(() => nomAffiche(props.noms, props.id))
</script>

<template>
  <span
    v-if="sansAvatar"
    class="nom-personne"
  >{{ nom }}</span>
  <Auteur
    v-else
    :nom="nom"
  />
</template>
