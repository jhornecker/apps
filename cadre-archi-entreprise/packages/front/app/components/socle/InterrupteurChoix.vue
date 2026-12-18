<script setup lang="ts">
import Infobulle from '~/components/socle/Infobulle.vue'

/**
 * Bascule à segments (groupe de boutons radio ARIA) pour un choix fermé : vue de la campagne, affichage, ordre. Un segment `desactive` reste
 * affiché (`aria-disabled`, la barre ne change pas de forme) et dit pourquoi dans son infobulle ; il ne répond à aucun clic.
 */
export type OptionChoix = { cle: string; libelle: string; desactive?: boolean; raison?: string }
/** `pastilles` : les choix passent à la ligne comme des pastilles séparées (filtre à nombreux choix dans un panneau étroit, UX-E13-L4) ; sans elle, rendu inchangé. */
const props = defineProps<{ modelValue: string; options: readonly OptionChoix[]; etiquette: string; pastilles?: boolean }>()
const emit = defineEmits<{ 'update:modelValue': [cle: string] }>()
const choisir = (o: OptionChoix): void => {
  if (o.desactive !== true && o.cle !== props.modelValue) emit('update:modelValue', o.cle)
}
</script>

<template>
  <div
    class="interrupteur"
    :class="{ pastilles }"
    role="radiogroup"
    :aria-label="etiquette"
  >
    <template
      v-for="o in options"
      :key="o.cle"
    >
      <Infobulle
        v-if="o.desactive && o.raison"
        :titre="o.raison"
        :focalisable="false"
      >
        <button
          type="button"
          role="radio"
          aria-checked="false"
          aria-disabled="true"
          class="desactive"
          :data-cle="o.cle"
        >
          {{ o.libelle }}
        </button>
      </Infobulle>
      <button
        v-else
        type="button"
        role="radio"
        :aria-checked="modelValue === o.cle"
        :aria-disabled="o.desactive === true ? 'true' : undefined"
        :class="{ actif: modelValue === o.cle, desactive: o.desactive }"
        :data-cle="o.cle"
        @click="choisir(o)"
      >
        {{ o.libelle }}
      </button>
    </template>
  </div>
</template>

<style scoped>
.interrupteur { display: inline-flex; border: 1px solid var(--bordure-controle); border-radius: var(--rayon-petit); background: var(--surface); }
button { font: inherit; padding: 0.35rem 0.9rem; border: 0; background: none; color: var(--texte); cursor: pointer; }
.interrupteur > :first-child, .interrupteur > :first-child > button { border-top-left-radius: var(--rayon-petit); border-bottom-left-radius: var(--rayon-petit); }
.interrupteur > :last-child, .interrupteur > :last-child > button { border-top-right-radius: var(--rayon-petit); border-bottom-right-radius: var(--rayon-petit); }
.interrupteur > * + * { border-left: 1px solid var(--bordure-controle); }
button.actif { background: var(--couleur-accent); color: var(--couleur-sur-accent); }
button.desactive { color: var(--texte-secondaire); cursor: not-allowed; opacity: 0.7; }
button:focus-visible { outline: 2px solid var(--couleur-accent); outline-offset: -2px; }
.interrupteur.pastilles { display: flex; flex-wrap: wrap; gap: 0.4rem; border: 0; background: none; }
.interrupteur.pastilles button { padding: 0.25rem 0.8rem; font-size: 0.85rem; border: 1px solid var(--bordure-controle); border-radius: 999px; background: var(--surface); }
.interrupteur.pastilles button.actif { background: var(--surface); color: var(--couleur-accent); border-color: var(--couleur-accent); font-weight: 600; }
.interrupteur.pastilles button:focus-visible { outline-offset: 2px; }
@media (max-width: 56.25rem) {
  .interrupteur { max-width: 100%; min-width: 0; overflow-x: auto; }
  button { flex: none; white-space: nowrap; }
}
</style>
