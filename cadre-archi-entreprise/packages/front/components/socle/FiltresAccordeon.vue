<script setup lang="ts">
import { ref, useId } from 'vue'
import { useI18n } from 'vue-i18n'

/**
 * Filtres d'une page dans un volet repliable : l'en-tête (toujours visible) dit combien de filtres sont actifs, le volet les range
 * en colonnes aérées. Fermé par défaut ; un filtre actif ne force pas l'ouverture (le compteur suffit).
 */
const props = defineProps<{ nombre: number; ouvertParDefaut?: boolean }>()
const { t } = useI18n()
const ouvert = ref(props.ouvertParDefaut === true)
const volet = useId()
</script>

<template>
  <section
    class="filtres"
    :class="{ ouvert }"
  >
    <button
      type="button"
      class="entete"
      :aria-expanded="ouvert"
      :aria-controls="volet"
      @click="ouvert = !ouvert"
    >
      <svg
        class="chevron"
        viewBox="0 0 24 24"
        width="16"
        height="16"
        fill="none"
        stroke="currentColor"
        stroke-width="2.5"
        stroke-linecap="round"
        stroke-linejoin="round"
        aria-hidden="true"
      >
        <path d="m9 6 6 6-6 6" />
      </svg>
      <span class="titre">{{ t('socle.filtres.titre') }}</span>
      <span
        v-if="nombre > 0"
        class="compteur"
      >{{ nombre }}</span>
      <span class="resume">{{ nombre === 0 ? t('socle.filtres.aucun') : t('socle.filtres.actifs', nombre) }}</span>
    </button>
    <div
      :id="volet"
      class="volet"
      :inert="!ouvert"
    >
      <div class="volet-interieur">
        <div class="grille">
          <slot />
        </div>
      </div>
    </div>
  </section>
</template>

<style scoped>
.filtres { flex: 1; min-width: 0; background: var(--surface); border: 1px solid var(--bordure); border-radius: var(--rayon); }
.entete {
  display: flex;
  align-items: center;
  gap: 0.6rem;
  width: 100%;
  padding: 0.7rem 1rem;
  font: inherit;
  color: var(--texte);
  background: none;
  border: 0;
  border-radius: var(--rayon);
  cursor: pointer;
  text-align: left;
}
.entete:hover { background: var(--surface-douce); }
.chevron { flex: none; color: var(--texte-secondaire); transition: transform var(--duree-effet) ease; }
.ouvert .chevron { transform: rotate(90deg); }
.titre { font-weight: 600; }
.compteur { min-width: 1.4rem; padding: 0 0.45rem; border-radius: 999px; text-align: center; font-size: 0.75rem; font-weight: 700; color: var(--couleur-sur-accent); background: var(--couleur-accent); }
.resume { color: var(--texte-secondaire); font-size: 0.875rem; }
/* Ouverture par la hauteur de grille (0fr vers 1fr) : pas de hauteur à mesurer, et le contenu replié reste inerte. */
.volet { display: grid; grid-template-rows: 0fr; transition: grid-template-rows 200ms ease; border-top: 1px solid transparent; }
.ouvert .volet { grid-template-rows: 1fr; border-top-color: var(--bordure); }
.volet-interieur { overflow: hidden; min-height: 0; }
:slotted(*:only-child) { grid-column: 1 / -1; }
.grille { display: grid; grid-template-columns: repeat(auto-fit, minmax(13rem, 1fr)); gap: 1.1rem 1.75rem; padding: 1.1rem 1rem 1.25rem; }
@media (prefers-reduced-motion: reduce) { .volet { transition: none; } }
</style>
