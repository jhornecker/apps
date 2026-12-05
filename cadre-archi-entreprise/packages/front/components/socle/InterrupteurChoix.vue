<script setup lang="ts">
import Infobulle from '~/components/socle/Infobulle.vue'

/**
 * Bascule à segments (groupe de boutons radio ARIA) pour un choix fermé : vue de la campagne, affichage, ordre. Un segment `desactive` reste
 * affiché (`aria-disabled`, la barre ne change pas de forme) et dit pourquoi dans son infobulle ; il ne répond à aucun clic.
 */
export type OptionChoix = { cle: string; libelle: string; desactive?: boolean; raison?: string }
const props = defineProps<{ modelValue: string; options: readonly OptionChoix[]; etiquette: string }>()
const emit = defineEmits<{ 'update:modelValue': [cle: string] }>()
const choisir = (o: OptionChoix): void => {
  if (o.desactive !== true && o.cle !== props.modelValue) emit('update:modelValue', o.cle)
}
</script>

<template>
  <div
    class="interrupteur"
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
</style>
