<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import Accordeon from '~/components/socle/Accordeon.vue'

/**
 * Filtres d'une page dans un volet repliable : l'en-tête (toujours visible) dit combien de filtres sont actifs, le volet les range
 * en colonnes aérées. Fermé par défaut ; un filtre actif ne force pas l'ouverture (le compteur suffit). Enveloppe d'`Accordeon` (L6).
 */
defineProps<{ nombre: number; ouvertParDefaut?: boolean }>()
const { t } = useI18n()
</script>

<template>
  <Accordeon
    :titre="t('socle.filtres.titre')"
    :compteur="nombre > 0 ? String(nombre) : undefined"
    :resume="nombre === 0 ? t('socle.filtres.aucun') : t('socle.filtres.actifs', nombre)"
    :ouvert-par-defaut="ouvertParDefaut === true"
  >
    <div class="grille">
      <slot />
    </div>
  </Accordeon>
</template>

<style scoped>
.grille { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(13rem, 100%), 1fr)); gap: 1.1rem 1.75rem; padding: 1.1rem 1rem 1.25rem; }
:slotted(*:only-child) { grid-column: 1 / -1; }
</style>
