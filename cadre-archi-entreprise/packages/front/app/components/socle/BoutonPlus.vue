<script setup lang="ts">
import { useI18n } from 'vue-i18n'

/** Bouton « + » rond : ajoute un élément à une liste. Le libellé accessible est obligatoire (le signe est décoratif). */
const props = defineProps<{ libelle?: string; infobulle?: string; petit?: boolean }>()
const { t } = useI18n()
</script>

<template>
  <button
    type="button"
    class="plus"
    :aria-label="props.libelle ?? t('socle.bouton_plus')"
    :title="props.infobulle ?? props.libelle ?? t('socle.bouton_plus')"
    :class="{ 'plus--petit': props.petit }"
  />
</template>

<style scoped>
.plus {
  display: inline-grid; place-items: center; width: 2rem; height: 2rem; padding: 0; margin: 0; border: 1px solid var(--couleur-accent);
  border-radius: 50%; background: var(--surface); color: var(--couleur-accent); cursor: pointer; font: inherit; font-size: 1.25rem; line-height: 1;
}
.plus--petit { width: 1.5rem; height: 1.5rem; font-size: 1rem; }
.plus::before { content: '+'; }
.plus:hover { background: var(--couleur-accent); color: var(--couleur-sur-accent); }
.plus:focus-visible { outline: 2px solid var(--couleur-accent); outline-offset: 2px; }
</style>
