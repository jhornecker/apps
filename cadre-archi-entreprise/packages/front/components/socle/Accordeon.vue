<script setup lang="ts">
import { ref, useId } from 'vue'

/**
 * Accordéon du socle (UX-E04-L6) : un en-tête toujours visible (titre précédé d'une icône facultative en slot `icone`, compteur en pastille, résumé) qui ouvre un volet. Mécanique extraite de
 * `FiltresAccordeon` : bouton `aria-expanded`, volet `inert` tant qu'il est fermé, chevron. Ton `alerte` : pastille `--statut-ecart`, texte `--couleur-sur-statut`.
 * L'état est local au composant (jamais mémorisé) ; le parent choisit l'ouverture initiale.
 */
const props = withDefaults(defineProps<{ titre: string; compteur?: string; resume?: string; ouvertParDefaut?: boolean; ton?: 'neutre' | 'alerte' }>(), { compteur: undefined, resume: undefined, ouvertParDefaut: false, ton: 'neutre' })
const ouvert = ref(props.ouvertParDefaut)
const volet = useId()
</script>

<template>
  <section
    class="accordeon"
    :class="[{ ouvert }, ton]"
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
      <slot name="icone" />
      <span class="titre">{{ titre }}</span>
      <span
        v-if="compteur !== undefined"
        class="compteur"
      >{{ compteur }}</span>
      <span
        v-if="resume !== undefined"
        class="resume"
      >{{ resume }}</span>
    </button>
    <div
      :id="volet"
      class="volet"
      :inert="!ouvert"
    >
      <div class="volet-interieur">
        <slot />
      </div>
    </div>
  </section>
</template>

<style scoped>
.accordeon { flex: 1; min-width: 0; background: var(--surface); border: 1px solid var(--bordure); border-radius: var(--rayon); }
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
.alerte .compteur { color: var(--couleur-sur-statut); background: var(--statut-ecart); }
.compteur { min-width: 1.4rem; padding: 0 0.45rem; border-radius: 999px; text-align: center; font-size: 0.75rem; font-weight: 700; color: var(--couleur-sur-accent); background: var(--couleur-accent); }
.resume { color: var(--texte-secondaire); font-size: 0.875rem; min-width: 0; }
/* Ouverture par la hauteur de grille (0fr vers 1fr) : pas de hauteur à mesurer, et le contenu replié reste inerte. */
.volet { display: grid; grid-template-rows: 0fr; transition: grid-template-rows 200ms ease; border-top: 1px solid transparent; }
.ouvert .volet { grid-template-rows: 1fr; border-top-color: var(--bordure); }
.volet-interieur { overflow: hidden; min-height: 0; }
@media (prefers-reduced-motion: reduce) { .volet { transition: none; } }
</style>
